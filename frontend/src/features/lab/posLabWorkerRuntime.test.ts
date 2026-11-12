import {afterEach, describe, expect, it, vi} from 'vitest';
import {bytesToHex, type Hex} from 'viem';
import * as hashes from './hashLab';
import {POS_VECTORS as REF} from './posModel.fixtures';
import {createPosWorkerRuntime, POS_WORKER_LIMITS} from './posLabWorkerRuntime';
import {createPosForm, posPreset, type PosEvent} from './posLabUi';
afterEach(() => vi.restoreAllMocks());
function setup(form = createPosForm()) {
  let time = 0, sequence = 0;
  const queue = new Map<number, {at: number; fn: () => void}>(), events: PosEvent[] = [];
  const runtime = createPosWorkerRuntime({now: () => time, schedule: (fn, delay) => {const id = ++sequence; queue.set(id, {at: time + delay, fn}); return id;},
    clear: id => queue.delete(id as number), post: event => events.push(structuredClone(event))});
  const tick = (n = 1) => {for (let i = 0; i < n; i++) {const first = [...queue.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (!first) throw Error('No Worker task'); queue.delete(first[0]); time = Math.max(time, first[1].at); first[1].fn();}};
  return {runtime, queue, events, tick, advance: (ms: number) => {time += ms;},
    start: () => runtime.receive({type: 'START', jobId: 7, form: structuredClone(form)}),
    command: (type: string, jobId = 7) => runtime.receive({type, jobId}),
    progress: () => {const last = events.at(-1)!; if (!('progress' in last)) throw Error('No progress'); return last.progress;}};
}
describe('real PoS model in a bounded Worker scheduler with lossless messages', () => {
  it('publishes finite limits and does not select any proposer until an explicit timer step', () => {
    expect(POS_WORKER_LIMITS).toEqual({batchRounds: 4, yieldMs: 8, progressMs: 100, activeMs: 10000});
    const h = setup(); h.start(); expect(h.events[0].type).toBe('RUNNING'); expect(h.progress().processedRounds).toBe(0);
    expect(h.queue.size).toBe(1); h.tick(); h.command('PAUSE'); expect(h.progress().processedRounds).toBe(4);
    expect(typeof h.progress().results[0].proposer!.stake).toBe('bigint'); expect(typeof h.progress().frequencies[0].theoreticalShare.numerator).toBe('bigint');
  });
  it('completes the independent 1024-round sequence and exact tallies, then clears its timer', () => {
    const h = setup(posPreset('controls')); h.start(); h.tick(256);
    expect(h.events.at(-1)?.type).toBe('COMPLETED'); expect(h.queue.size).toBe(0);
    const p = h.progress(); expect(p.processedRounds).toBe(1024); expect(p.results.map(r => r.proposer?.id).join('')).toBe(REF.main.simulation1024.proposers);
    expect(Object.fromEntries(p.frequencies.map(f => [f.id, f.selections]))).toEqual(REF.main.simulation1024.tallies);
    expect(p.totalDraws).toBe(REF.main.simulation1024.totalDraws); const count = h.events.length;
    h.command('RESUME'); h.command('CANCEL'); expect(h.events).toHaveLength(count);
  });
  it('trims the final step, reports progress sparingly and never skips a round', () => {
    const h = setup({...createPosForm(), roundCount: '61'}); h.start(); h.tick(16);
    const p = h.progress(); expect(p.processedRounds).toBe(61); expect(p.nextRound).toBe(61n);
    expect(p.results.map(r => r.round)).toEqual(Array.from({length: 61}, (_, i) => BigInt(i)));
    expect(h.events.map(e => e.type)).toEqual(['RUNNING', 'PROGRESS', 'COMPLETED']); expect(h.queue.size).toBe(0);
  });
  it('pauses between steps with no timer, resumes the same cursor, and excludes paused wall time', () => {
    const h = setup(); h.start(); h.tick(2); h.command('PAUSE'); expect(h.queue.size).toBe(0); expect(h.progress().processedRounds).toBe(8);
    h.advance(20000); h.command('PAUSE'); expect(h.progress().processedRounds).toBe(8);
    h.command('RESUME'); h.command('RESUME'); expect(h.queue.size).toBe(1); h.tick(); h.command('PAUSE');
    expect(h.progress().processedRounds).toBe(12); expect(h.progress().results.map(r => r.proposer?.id)).toEqual(REF.main.rounds.slice(0, 12).map(r => r.proposerId));
  });
  it.each(['running', 'paused'])('acknowledges Cancel while %s and leaves no tasks', state => {
    const h = setup(); h.start(); h.tick(); if (state === 'paused') h.command('PAUSE'); h.command('CANCEL');
    expect(h.events.at(-1)).toMatchObject({type: 'CANCELLED', reason: 'user', progress: {status: 'cancelled', processedRounds: 4, nextRound: 4n}});
    expect(h.queue.size).toBe(0); const count = h.events.length; h.command('RESUME'); h.command('CANCEL'); expect(h.events).toHaveLength(count);
  });
  it('uses its active-time budget as acknowledged cancellation, without inventing remaining results', () => {
    const h = setup(); h.start(); h.advance(10000); h.tick();
    expect(h.events.at(-1)).toMatchObject({type: 'CANCELLED', reason: 'time-budget', progress: {processedRounds: 0, selectedRounds: 0, remainingRounds: 64}});
    expect(h.queue.size).toBe(0);
  });
  it.each([null, {type: 'START', jobId: 0}, {type: 'START', jobId: 1.5}, {type: 'START', jobId: '7'}])('ignores invalid job envelopes %#', input => {
    const h = setup(); h.runtime.receive(input); expect(h.events).toEqual([]); expect(h.queue.size).toBe(0);
  });
  it('ignores other IDs and duplicate Resume, but fails a duplicate current START/unknown command safely', () => {
    const h = setup(); h.start(); h.command('CANCEL', 8); h.command('PAUSE', 8); expect(h.queue.size).toBe(1);
    h.runtime.receive({type: 'START', jobId: 8, form: createPosForm()}); expect(h.events).toHaveLength(1); h.start();
    expect(h.events.at(-1)?.type).toBe('WORKER_ERROR'); expect(h.queue.size).toBe(0);
    const other = setup(); other.start(); other.command('UNKNOWN'); expect(other.events.at(-1)?.type).toBe('WORKER_ERROR'); expect(other.queue.size).toBe(0);
  });
  it.each([{roundCount: '1025'}, {seed: 'bad'}, {validators: []}, {validators: [{id: 'zero', stake: '0', eligible: true}]}])('rejects invalid START before scheduling %#', change => {
    const h = setup({...createPosForm(), ...change}); h.start(); expect(h.events[0].type).toBe('INPUT_ERROR'); expect(h.queue.size).toBe(0);
  });
  it('runs natural rejection in the real model and returns its independent fifth accepted draw', () => {
    const h = setup({...posPreset('rejection'), roundCount: '1'}); h.start(); h.tick();
    const r = h.progress().results[0]; expect(r).toMatchObject({status: 'selected', draws: 5, hash: REF.rejection.traceResult.hash,
      ticket: BigInt(REF.rejection.traceResult.ticket), proposer: {id: REF.rejection.traceResult.proposerId}});
  });
  it('reports sampling exhaustion as a failed round, with no fake proposer/fallback or missing accounting', () => {
    const original = hashes.sha256Hex, counters: string[] = [];
    vi.spyOn(hashes, 'sha256Hex').mockImplementation(bytes => {
      if (bytes instanceof Uint8Array && bytes.length === 102) {counters.push(bytesToHex(bytes.subarray(98))); return ('0x' + 'ff'.repeat(32)) as Hex;}
      return original(bytes);
    });
    const h = setup({...posPreset('rejection'), roundCount: '1'}); h.start(); h.tick(); const p = h.progress();
    expect(p).toMatchObject({status: 'completed', processedRounds: 1, selectedRounds: 0, samplingExhaustedRounds: 1, totalDraws: 128});
    expect(p.results[0]).toMatchObject({status: 'sampling-exhausted', ticket: null, proposer: null, proposerIndex: null});
    expect(p.frequencies.every(f => f.selections === 0 && f.observedShare === null)).toBe(true); expect(counters).toHaveLength(128);
    expect(counters[0]).toBe('0x00000000'); expect(counters.at(-1)).toBe('0x0000007f');
  });
  it('clears resources on internal failure or explicit dispose and rejects later commands', () => {
    const h = setup(); h.start(); const original = hashes.sha256Hex;
    vi.spyOn(hashes, 'sha256Hex').mockImplementation(bytes => {if (bytes instanceof Uint8Array && bytes.length === 102) throw Error('forced model failure'); return original(bytes);});
    h.tick(); expect(h.events.at(-1)?.type).toBe('WORKER_ERROR'); expect(h.queue.size).toBe(0);
    vi.restoreAllMocks(); const fresh = setup(); fresh.start(); fresh.runtime.dispose(); expect(fresh.queue.size).toBe(0);
    fresh.start(); fresh.command('RESUME'); expect(fresh.events).toHaveLength(1);
  });
});
