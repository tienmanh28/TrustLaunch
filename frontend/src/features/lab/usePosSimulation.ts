import {useEffect, useRef, useState} from 'react';
import type {PosSimulationProgress} from './posModel';
import {posInputError, posTerminal, preparePosForm, validatePosEvent, type PosCommand, type PosEvent, type PosForm, type PreparedPos} from './posLabUi';

export type PosUiState = 'IDLE' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'INPUT ERROR' | 'WORKER ERROR';
type Mode = 'single' | 'batch';
type Pending = 'start' | 'pause' | 'resume' | 'cancel' | null;
export interface PosRun {state: PosUiState; prepared: PreparedPos | null; progress: PosSimulationProgress | null;
  mode?: Mode; error?: {path: string; message: string}; reason?: 'user' | 'time-budget'; lastReportOnly?: boolean}
interface Active {worker: Worker; jobId: number; prepared: PreparedPos; progress: PosSimulationProgress;
  mode: Mode; state: PosUiState; pending: Pending; guard?: ReturnType<typeof setTimeout>}
let sequence = 0;
const idle = (): PosRun => ({state: 'IDLE', prepared: null, progress: null});

/** One owned Worker/watchdog. Invalidate ownership BEFORE clearing listeners and
 * terminating; captured callbacks also check mount lifetime and job identity. */
export function usePosSimulation() {
  const [run, setRun] = useState<PosRun>(idle), [pending, setPending] = useState<Pending>(null);
  const active = useRef<Active | null>(null), alive = useRef(true);
  function destroy() {
    const job = active.current; active.current = null;
    if (job) {clearTimeout(job.guard); job.worker.onmessage = null; job.worker.onerror = null; job.worker.onmessageerror = null; job.worker.terminate();}
  }
  useEffect(() => {alive.current = true; return () => {alive.current = false; destroy();};}, []);
  const current = (job: Active) => alive.current && active.current === job;
  function invalidate() {destroy(); setPending(null); setRun(idle());}
  function finish(job: Active, result: PosRun) {if (!current(job)) return; destroy(); setPending(null); setRun({...result, mode: job.mode});}
  function fail(job: Active) {finish(job, {state: 'WORKER ERROR', prepared: job.prepared, progress: null});}
  function arm(job: Active, milliseconds: number, callback: () => void) {
    clearTimeout(job.guard); job.guard = setTimeout(() => {if (current(job)) callback();}, milliseconds);
  }
  function start(form: PosForm, mode: Mode = 'batch') {
    destroy(); setPending(null);
    let prepared: PreparedPos;
    try {prepared = preparePosForm({...form, roundCount: mode === 'single' ? '1' : form.roundCount});}
    catch (error) {setRun({state: 'INPUT ERROR', prepared: null, progress: null, error: posInputError(error), mode}); return;}
    try {
      const worker = new Worker(new URL('./posLab.worker.ts', import.meta.url), {type: 'module'});
      const job: Active = {worker, jobId: ++sequence, prepared, progress: prepared.initialProgress, mode, state: 'RUNNING', pending: 'start'};
      active.current = job; setPending('start'); setRun({state: 'RUNNING', prepared, progress: job.progress, mode});
      worker.onerror = event => {event.preventDefault(); if (current(job)) fail(job);};
      worker.onmessageerror = () => {if (current(job)) fail(job);};
      worker.onmessage = ({data}: MessageEvent<PosEvent>) => {
        if (!current(job) || !data || data.jobId !== job.jobId) return;
        try {validatePosEvent(data, prepared, job.progress);} catch {fail(job); return;}
        if (data.type === 'WORKER_ERROR') {fail(job); return;}
        if (data.type === 'INPUT_ERROR') {finish(job, {state: 'INPUT ERROR', prepared, progress: null, error: data.error}); return;}
        const progress = structuredClone(data.progress); job.progress = progress;
        if (job.pending === 'cancel') {
          if (posTerminal(data.type)) finish(job, {state: 'CANCELLED', prepared, progress, reason: 'user'});
          else setRun({state: job.state, prepared, progress, mode});
          return;
        }
        if (data.type === 'PAUSED' && job.pending !== 'pause' && job.state !== 'PAUSED'
          || data.type === 'PROGRESS' && job.state === 'PAUSED'
          || data.type === 'RUNNING' && job.state === 'PAUSED' && job.pending !== 'resume') {fail(job); return;}
        const state: PosUiState = data.type === 'PROGRESS' ? 'RUNNING' : data.type; job.state = state;
        if (posTerminal(data.type)) {finish(job, {state, prepared, progress, reason: data.reason}); return;}
        if (data.type === 'PAUSED' || data.type === 'RUNNING' && ['start', 'resume'].includes(job.pending ?? '')) {job.pending = null; setPending(null); clearTimeout(job.guard);}
        setRun({state, prepared, progress, mode});
        if (state === 'RUNNING' && job.pending === null) arm(job, 4000, () => fail(job));
      };
      arm(job, 4000, () => fail(job));
      worker.postMessage({type: 'START', jobId: job.jobId, form: prepared.form} satisfies PosCommand);
    } catch {destroy(); setPending(null); setRun({state: 'WORKER ERROR', prepared, progress: null, mode});}
  }
  function command(type: 'PAUSE' | 'RESUME' | 'CANCEL') {
    const job = active.current; if (!job || job.pending === 'cancel') return;
    if (type === 'PAUSE' && (job.state !== 'RUNNING' || job.pending) || type === 'RESUME' && (job.state !== 'PAUSED' || job.pending)) return;
    job.pending = type.toLowerCase() as Pending; setPending(job.pending);
    arm(job, type === 'CANCEL' ? 500 : 4000, () => type === 'CANCEL'
      ? finish(job, {state: 'CANCELLED', prepared: job.prepared, progress: job.progress, reason: 'user', lastReportOnly: true}) : fail(job));
    try {job.worker.postMessage({type, jobId: job.jobId} satisfies PosCommand);} catch {fail(job);}
  }
  return {run, pending, start, invalidate, pause: () => command('PAUSE'), resume: () => command('RESUME'), cancel: () => command('CANCEL')};
}
