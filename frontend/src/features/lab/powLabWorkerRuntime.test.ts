import {afterEach, describe, expect, it, vi} from 'vitest';
import * as hashUtils from './hashLab';
import {POW_VECTORS as REF} from './powModel.fixtures';
import {createPowWorkerRuntime, POW_WORKER_LIMITS} from './powLabWorkerRuntime';
import {createPowForm, powPreset, preparePowForm, validatePowEvent, type PowEvent} from './powLabUi';
function harness() {
  let clock = 0, sequence = 0;
  const queue = new Map<number, {fn: () => void; at: number}>(), posts: {at: number; event: PowEvent}[] = [];
  const runtime = createPowWorkerRuntime({now: () => clock, schedule(fn, delay) {const id = ++sequence; queue.set(id, {fn, at: clock + delay}); return id;},
    clear: id => queue.delete(id as number), post: event => posts.push({at: clock, event: structuredClone(event)})});
  return {runtime, queue, posts, setClock(n: number) {clock = n;},
    next() {const item = [...queue.entries()].sort((a, b) => a[1].at - b[1].at)[0]; if (!item) throw Error('No queued batch'); queue.delete(item[0]); clock = Math.max(clock, item[1].at); item[1].fn();},
    start(form = createPowForm()) {runtime.receive({type: 'START', jobId: 31, form});},
    command(type: string, jobId = 31) {runtime.receive({type, jobId});},
    last() {return posts.at(-1)!.event;},
  };
}
afterEach(() => vi.restoreAllMocks());
describe('real-model Worker scheduler, lifecycle and finite resources', () => {
  it('schedules one bounded batch per task and finds the independent solution', () => {
    const h = harness(); h.start(); expect(h.last().type).toBe('RUNNING'); expect(h.queue.size).toBe(1);
    h.next(); expect(h.queue.size).toBe(1); h.next(); expect(h.queue.size).toBe(0);
    expect(h.last()).toMatchObject({type: 'FOUND', jobId: 31, progress: {attempts: 377, solution: {nonce: 376n, hash: REF.main.solution.hash}}});
    expect(() => validatePowEvent(h.last(), preparePowForm(createPowForm()), 0)).not.toThrow();
  });
  it('exhausts only the actual attempted range, including the maximum workload', () => {
    const h = harness(); h.start(powPreset('exhausted')); h.next(); h.next();
    expect(h.last()).toMatchObject({type: 'EXHAUSTED', progress: {attempts: 376, nextNonce: 376n, solution: null}});
    const full = harness(); full.start(powPreset('controls'));
    for (let i = 0; i < 391; i++) full.next();
    expect(full.last()).toMatchObject({type: 'EXHAUSTED', progress: {attempts: 100000, nextNonce: 100000n}}); expect(full.queue.size).toBe(0);
  });
  it('pauses between batches, keeps the cursor and excludes paused wall time', () => {
    const h = harness(); h.start(powPreset('controls')); h.next(); h.command('PAUSE');
    expect(h.last()).toMatchObject({type: 'PAUSED', progress: {attempts: 256, nextNonce: 256n}}); expect(h.queue.size).toBe(0);
    h.setClock(50000); h.command('RESUME'); expect(h.queue.size).toBe(1); h.next(); h.command('PAUSE');
    expect(h.last()).toMatchObject({type: 'PAUSED', progress: {attempts: 512, nextNonce: 512n}});
    h.command('RESUME'); h.command('RESUME'); expect(h.queue.size).toBe(1);
  });
  it('can pause/cancel before the first candidate without a fabricated attempt', () => {
    const h = harness(); h.start(); h.command('PAUSE'); expect(h.last()).toMatchObject({type: 'PAUSED', progress: {attempts: 0}});
    h.command('CANCEL'); expect(h.last()).toMatchObject({type: 'CANCELLED', reason: 'user', progress: {attempts: 0, solution: null}}); expect(h.queue.size).toBe(0);
    h.command('RESUME'); expect(h.last().type).toBe('CANCELLED');
  });
  it('cancels after work with accurate counts and never schedules another batch', () => {
    const h = harness(); h.start(powPreset('controls')); h.next(); h.command('CANCEL');
    expect(h.last()).toMatchObject({type: 'CANCELLED', progress: {attempts: 256, nextNonce: 256n, lastAttempt: {nonce: 255n}}}); expect(h.queue.size).toBe(0);
  });
  it('bounds progress emissions while control and terminal acknowledgements are immediate', () => {
    const h = harness(); h.start(powPreset('controls')); for (let i = 0; i < 50; i++) h.next();
    const progress = h.posts.filter(p => p.event.type === 'PROGRESS'); expect(progress.length).toBeGreaterThan(1);
    for (let i = 1; i < progress.length; i++) expect(progress[i].at - progress[i - 1].at).toBeGreaterThanOrEqual(100);
    h.command('PAUSE'); expect(h.last().type).toBe('PAUSED');
    expect(POW_WORKER_LIMITS).toEqual({batchAttempts: 256, yieldMs: 8, progressMs: 100, activeMs: 5000});
  });
  it('labels active-time cancellation separately from nonce/budget exhaustion', () => {
    const h = harness(); h.start(powPreset('controls')); h.setClock(5000); h.next();
    expect(h.last()).toMatchObject({type: 'CANCELLED', reason: 'time-budget', progress: {attempts: 0, remainingAttempts: 100000}}); expect(h.queue.size).toBe(0);
  });
  it('uses uint64 max once and returns a null next nonce', () => {
    const h = harness(); h.start(powPreset('boundary')); h.next();
    expect(h.last()).toMatchObject({type: 'EXHAUSTED', progress: {attempts: 1, nextNonce: null, exhaustionReason: 'nonce-space',
      lastAttempt: {nonce: 18446744073709551615n, hash: '0x513170e9381c3faee38ec265ec91513b28680c3a16f9043a62d81c9f5ddaa53f'}}});
  });
  it.each([{maxAttempts: '100001'}, {maxAttempts: '0'}, {difficultyBits: '21'}, {startNonce: '-1'}, {previousHash: 'bad'}, {payload: 'a'.repeat(1025)}])('returns sanitized input errors and no timer case %#', change => {
    const h = harness(); h.start({...createPowForm(), ...change}); expect(h.last().type).toBe('INPUT_ERROR'); expect(h.queue.size).toBe(0);
  });
  it('ignores stale IDs and rejects a duplicate START without accumulating timers', () => {
    const h = harness(); h.start(powPreset('controls')); h.command('PAUSE', 30); h.command('CANCEL', 32); h.command('START', 32);
    expect(h.queue.size).toBe(1); expect(h.posts).toHaveLength(1);
    h.start(); expect(h.last().type).toBe('WORKER_ERROR'); expect(h.queue.size).toBe(0);
  });
  it('stops on malformed commands, unexpected model errors and disposal', () => {
    const h = harness(); h.runtime.receive(null); h.runtime.receive({type: 'START', jobId: NaN}); expect(h.posts).toHaveLength(0);
    h.start(); h.command('UNKNOWN'); expect(h.last().type).toBe('WORKER_ERROR'); expect(h.queue.size).toBe(0);
    const other = harness(); other.start(); vi.spyOn(hashUtils, 'sha256Hex').mockImplementation(() => {throw Error('PRIVATE INPUT');});
    other.next(); expect(other.last()).toEqual({type: 'WORKER_ERROR', jobId: 31}); expect(other.queue.size).toBe(0);
    vi.restoreAllMocks(); const disposed = harness(); disposed.start(); const staleTick = [...disposed.queue.values()][0].fn;
    disposed.runtime.dispose(); staleTick(); disposed.start(); expect(disposed.posts).toHaveLength(1); expect(disposed.queue.size).toBe(0);
  });
});
