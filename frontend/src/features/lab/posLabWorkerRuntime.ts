import {createPosSimulation, PosInputError, type PosSimulation} from './posModel';
import {posInputError, posTerminal, preparePosForm, type PosCommand, type PosEvent} from './posLabUi';

export const POS_WORKER_LIMITS = Object.freeze({batchRounds: 4, yieldMs: 8, progressMs: 100, activeMs: 10000});
interface Environment {now(): number; schedule(fn: () => void, delay: number): unknown; clear(handle: unknown): void; post(event: PosEvent): void}
/** One session and timer. Scheduling/clock never participate in seed derivation. */
export function createPosWorkerRuntime(env: Environment) {
  let jobId: number | null = null, session: PosSimulation | null = null, timer: unknown = null;
  let running = false, done = false, disposed = false, startedAt = 0, spent = 0, lastProgress = 0;
  const clear = () => {if (timer !== null) env.clear(timer); timer = null;};
  const stop = () => {clear(); running = false; done = true;};
  function emit(type: 'RUNNING' | 'PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED', reason?: 'user' | 'time-budget') {
    if (posTerminal(type)) stop();
    env.post({type, jobId: jobId!, progress: session!.snapshot(), ...(reason ? {reason} : {})});
  }
  function fail() {stop(); if (jobId !== null && !disposed) env.post({type: 'WORKER_ERROR', jobId});}
  function tick() {
    timer = null;
    if (!running || done || disposed || !session) return;
    try {
      if (spent + env.now() - startedAt >= POS_WORKER_LIMITS.activeMs) {session.cancel(); emit('CANCELLED', 'time-budget'); return;}
      const result = session.step(POS_WORKER_LIMITS.batchRounds);
      if (result.progress.status === 'completed') {emit('COMPLETED'); return;}
      if (env.now() - lastProgress >= POS_WORKER_LIMITS.progressMs) {lastProgress = env.now(); emit('PROGRESS');}
      timer = env.schedule(tick, POS_WORKER_LIMITS.yieldMs);
    } catch {fail();}
  }
  return {
    receive(data: unknown) {
      if (done || disposed || !data || typeof data !== 'object') return;
      const command = data as PosCommand;
      if (!Number.isSafeInteger(command.jobId) || command.jobId < 1) return;
      if (command.type === 'START') {
        if (jobId !== null) {if (jobId === command.jobId) fail(); return;}
        jobId = command.jobId;
        try {const prepared = preparePosForm(command.form); session = createPosSimulation(prepared.form);}
        catch (error) {if (error instanceof PosInputError) {stop(); env.post({type: 'INPUT_ERROR', jobId, error: posInputError(error)});} else fail(); return;}
        running = true; startedAt = env.now(); lastProgress = startedAt; emit('RUNNING');
        timer = env.schedule(tick, POS_WORKER_LIMITS.yieldMs); return;
      }
      if (command.jobId !== jobId || !session) return;
      if (command.type === 'CANCEL') {session.cancel(); emit('CANCELLED', 'user'); return;}
      if (command.type === 'PAUSE') {if (running) {spent += env.now() - startedAt; running = false; clear();} emit('PAUSED'); return;}
      if (command.type === 'RESUME') {
        if (!running) {running = true; startedAt = env.now(); lastProgress = startedAt; emit('RUNNING'); timer = env.schedule(tick, POS_WORKER_LIMITS.yieldMs);}
        return;
      }
      fail();
    },
    dispose() {disposed = true; stop(); session = null;},
  };
}
