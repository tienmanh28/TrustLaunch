import {useEffect, useRef, useState} from 'react';
import type {PowSearchProgress} from './powModel';
import {powInputError, powTerminal, preparePowForm, validatePowEvent, type PowCommand, type PowEvent, type PowForm, type PreparedPow} from './powLabUi';

export type PowUiState = 'IDLE' | 'RUNNING' | 'PAUSED' | 'FOUND' | 'EXHAUSTED' | 'CANCELLED' | 'INPUT ERROR' | 'WORKER ERROR';
type Pending = 'start' | 'pause' | 'resume' | 'cancel' | null;
export interface PowRun {state: PowUiState; prepared: PreparedPow | null; progress: PowSearchProgress | null;
  error?: {path: string; message: string}; reason?: 'user' | 'time-budget'; lastReportOnly?: boolean}
interface Active {worker: Worker; jobId: number; prepared: PreparedPow; progress: PowSearchProgress; state: PowUiState; pending: Pending; guard?: ReturnType<typeof setTimeout>}
let sequence = 0;
const idle = (): PowRun => ({state: 'IDLE', prepared: null, progress: null});
const cancelled = (p: PowSearchProgress): PowSearchProgress => ({...p, status: 'cancelled', solution: null, exhaustionReason: null});

/** One owned Worker and one watchdog. Every async callback checks instance,
 * job ID and mount lifetime. Editing/reset/unmount invalidate ownership first. */
export function usePowSimulation() {
  const [run, setRun] = useState<PowRun>(idle), [pending, setPending] = useState<Pending>(null);
  const active = useRef<Active | null>(null), alive = useRef(true);
  function destroy() {
    const current = active.current; active.current = null;
    if (current) {clearTimeout(current.guard); current.worker.terminate();}
  }
  useEffect(() => {alive.current = true; return () => {alive.current = false; destroy();};}, []);
  function invalidate() {destroy(); setRun(idle()); setPending(null);}
  const current = (job: Active) => alive.current && active.current === job;
  function finish(job: Active, result: PowRun) {if (!current(job)) return; destroy(); setPending(null); setRun(result);}
  function fail(job: Active) {finish(job, {state: 'WORKER ERROR', prepared: job.prepared, progress: null});}
  function arm(job: Active, milliseconds: number, callback: () => void) {
    clearTimeout(job.guard); job.guard = setTimeout(() => {if (current(job)) callback();}, milliseconds);
  }
  function start(form: PowForm) {
    destroy(); setPending(null);
    let prepared: PreparedPow;
    try {prepared = preparePowForm(form);}
    catch (error) {setRun({state: 'INPUT ERROR', prepared: null, progress: null, error: powInputError(error)}); return;}
    try {
      const worker = new Worker(new URL('./powLab.worker.ts', import.meta.url), {type: 'module'});
      const job: Active = {worker, jobId: ++sequence, prepared, progress: prepared.initialProgress, state: 'RUNNING', pending: 'start'};
      active.current = job; setPending('start'); setRun({state: 'RUNNING', prepared, progress: job.progress});
      worker.onerror = event => {event.preventDefault(); if (current(job)) fail(job);};
      worker.onmessageerror = () => {if (current(job)) fail(job);};
      worker.onmessage = ({data}: MessageEvent<PowEvent>) => {
        if (!current(job) || !data || data.jobId !== job.jobId) return;
        try {validatePowEvent(data, prepared, job.progress.attempts);} catch {fail(job); return;}
        if (data.type === 'WORKER_ERROR') {fail(job); return;}
        if (data.type === 'INPUT_ERROR') {finish(job, {state: 'INPUT ERROR', prepared, progress: null, error: data.error}); return;}
        const progress = structuredClone(data.progress); job.progress = progress;
        // User cancellation wins a completion racing with the Cancel command.
        if (job.pending === 'cancel') {
          if (powTerminal(data.type)) finish(job, {state: 'CANCELLED', prepared, progress: cancelled(progress), reason: 'user'});
          else setRun({state: job.state, prepared, progress});
          return;
        }
        if (data.type === 'PAUSED' && job.pending !== 'pause' && job.state !== 'PAUSED'
          || data.type === 'PROGRESS' && job.state === 'PAUSED'
          || data.type === 'RUNNING' && job.state === 'PAUSED' && job.pending !== 'resume') {fail(job); return;}
        const state: PowUiState = data.type === 'PROGRESS' ? 'RUNNING' : data.type;
        job.state = state;
        if (powTerminal(data.type)) {finish(job, {state, prepared, progress, reason: data.reason}); return;}
        if (data.type === 'PAUSED' || data.type === 'RUNNING' && ['start', 'resume'].includes(job.pending ?? '')) {job.pending = null; setPending(null); clearTimeout(job.guard);}
        setRun({state, prepared, progress});
        if (state === 'RUNNING' && job.pending === null) arm(job, 4000, () => fail(job));
      };
      arm(job, 4000, () => fail(job));
      worker.postMessage({type: 'START', jobId: job.jobId, form: {...form}} satisfies PowCommand);
    } catch {destroy(); setPending(null); setRun({state: 'WORKER ERROR', prepared, progress: null});}
  }
  function command(type: 'PAUSE' | 'RESUME' | 'CANCEL') {
    const job = active.current; if (!job) return;
    job.pending = type.toLowerCase() as Pending; setPending(job.pending);
    if (type === 'CANCEL') arm(job, 500, () => finish(job, {state: 'CANCELLED', prepared: job.prepared,
      progress: cancelled(job.progress), reason: 'user', lastReportOnly: true}));
    else arm(job, 4000, () => fail(job));
    try {job.worker.postMessage({type, jobId: job.jobId} satisfies PowCommand);} catch {fail(job);}
  }
  return {run, pending, start, invalidate, pause: () => command('PAUSE'), resume: () => command('RESUME'), cancel: () => command('CANCEL')};
}
