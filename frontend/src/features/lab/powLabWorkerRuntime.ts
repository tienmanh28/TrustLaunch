import {createPowSearch, PowInputError, type PowSearch} from './powModel';
import {powInputError, powTerminal, preparePowForm, type PowCommand, type PowEvent} from './powLabUi';

export const POW_WORKER_LIMITS = Object.freeze({batchAttempts: 256, yieldMs: 8, progressMs: 100, activeMs: 5000});
interface RuntimeEnvironment {now(): number; schedule(callback: () => void, delay: number): unknown; clear(handle: unknown): void; post(event: PowEvent): void}
/** Testable Worker orchestration; a real module Worker supplies timers/clock/post.
 * One session, at most one timer, at most one model batch per event-loop task. */
export function createPowWorkerRuntime(env: RuntimeEnvironment) {
  let jobId: number | null = null, session: PowSearch | null = null, timer: unknown = null;
  let running = false, done = false, disposed = false, startedAt = 0, activeSpent = 0, lastProgress = 0;
  const clear = () => {if (timer !== null) env.clear(timer); timer = null;};
  const stop = () => {clear(); running = false; done = true;};
  function emit(type: 'RUNNING' | 'PROGRESS' | 'PAUSED' | 'FOUND' | 'EXHAUSTED' | 'CANCELLED', reason?: 'user' | 'time-budget') {
    if (powTerminal(type)) stop();
    env.post({type, jobId: jobId!, progress: session!.snapshot(), ...(reason ? {reason} : {})});
  }
  function fail() {stop(); if (jobId !== null && !disposed) env.post({type: 'WORKER_ERROR', jobId});}
  function tick() {
    timer = null;
    if (!running || done || disposed || !session) return;
    try {
      if (activeSpent + env.now() - startedAt >= POW_WORKER_LIMITS.activeMs) {session.cancel(); emit('CANCELLED', 'time-budget'); return;}
      const result = session.step(POW_WORKER_LIMITS.batchAttempts);
      if (result.progress.status === 'found') {emit('FOUND'); return;}
      if (result.progress.status === 'exhausted') {emit('EXHAUSTED'); return;}
      if (env.now() - lastProgress >= POW_WORKER_LIMITS.progressMs) {lastProgress = env.now(); emit('PROGRESS');}
      timer = env.schedule(tick, POW_WORKER_LIMITS.yieldMs);
    } catch {fail();}
  }
  return {
    receive(data: unknown) {
      if (done || disposed || !data || typeof data !== 'object') return;
      const command = data as PowCommand;
      if (!Number.isSafeInteger(command.jobId) || command.jobId < 1) return;
      if (command.type === 'START') {
        if (jobId !== null) {if (command.jobId === jobId) fail(); return;}
        jobId = command.jobId;
        try {
          const prepared = preparePowForm(command.form);
          session = createPowSearch({template: prepared.template, startNonce: prepared.startNonce, maxAttempts: prepared.maxAttempts});
        } catch (error) {if (error instanceof PowInputError) {stop(); env.post({type: 'INPUT_ERROR', jobId, error: powInputError(error)});} else fail(); return;}
        running = true; startedAt = env.now(); lastProgress = startedAt; emit('RUNNING');
        timer = env.schedule(tick, POW_WORKER_LIMITS.yieldMs); return;
      }
      if (command.jobId !== jobId || !session) return;
      if (command.type === 'CANCEL') {session.cancel(); emit('CANCELLED', 'user'); return;}
      if (command.type === 'PAUSE') {
        if (running) {activeSpent += env.now() - startedAt; running = false; clear();}
        emit('PAUSED'); return;
      }
      if (command.type === 'RESUME') {
        if (!running) {running = true; startedAt = env.now(); lastProgress = startedAt; emit('RUNNING'); timer = env.schedule(tick, POW_WORKER_LIMITS.yieldMs);}
        return;
      }
      fail();
    },
    dispose() {disposed = true; stop(); session = null;},
  };
}
