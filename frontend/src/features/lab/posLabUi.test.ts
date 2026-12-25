import {afterEach, describe, expect, it, vi} from 'vitest';
import {messages} from '../../i18n';
import * as hashes from './hashLab';
import {labErrorText} from './labErrorText';
import {createPosSimulation, PosInputError} from './posModel';
import {POS_VECTORS as REF} from './posModel.fixtures';
import {createPosForm, POS_ALTERNATE_SEED, posBarWidth, posFraction, posInputError, posPercent, posPreset, posTerminal, preparePosForm, validatePosEvent, type PosEvent} from './posLabUi';
afterEach(() => vi.restoreAllMocks());
const event = (rounds = 16) => {
  const form = {...createPosForm(), roundCount: String(rounds)}, prepared = preparePosForm(form), job = createPosSimulation(form);
  return {prepared, job, complete: {type: 'COMPLETED', jobId: 1, progress: job.step(rounds).progress} as PosEvent};
};
describe('PoS text adapters, exact preview and display-only percentages', () => {
  it('matches the approved independent snapshot without selecting a proposer', () => {
    const p = preparePosForm(createPosForm()); expect(p.snapshot.hash).toBe(REF.main.snapshot.hash);
    expect(p.snapshot.encoding).toBe(REF.main.snapshot.bytes); expect(p.snapshot.totalEligibleStake).toBe(100n);
    expect(p.initialProgress.results).toEqual([]); expect(p.initialProgress.totalDraws).toBe(0);
    expect(p.initialProgress.frequencies.map(f => f.observedShare)).toEqual([null, null, null, null, null]);
  });
  it.each(['large', 'rejection'] as const)('uses real bigint %s fixture inputs, without importing golden data into production UI', name => {
    const p = preparePosForm(posPreset(name)); expect(p.snapshot.hash).toBe(REF[name].snapshot.hash);
    expect(p.snapshot.totalEligibleStake).toBe(BigInt(REF[name].snapshot.total));
  });
  it('keeps controls bounded and seeded, with detached form snapshots', () => {
    expect(preparePosForm(posPreset('controls')).roundCount).toBe(1024);
    const form = createPosForm(), p = preparePosForm(form); form.validators[0].stake = '999'; form.seed = POS_ALTERNATE_SEED;
    expect(p.form.validators[0].stake).toBe('10'); expect(p.seed).toBe(REF.main.seed);
  });
  it.each([null, [], {}, {...createPosForm(), extra: 1}, {...createPosForm(), seed: 1}, {...createPosForm(), roundCount: '1025'},
    {...createPosForm(), validators: [{id: 'A', stake: 1n, eligible: true}]}, {...createPosForm(), validators: []}])('rejects malformed or oversized forms %#', input => {
    expect(() => preparePosForm(input)).toThrow(PosInputError);
  });
  it('rejects accessor form/array/validator values without invoking getters', () => {
    const getter = vi.fn(() => '10'), form = createPosForm();
    expect(() => preparePosForm(Object.defineProperty(form, 'seed', {get: getter}))).toThrow(PosInputError);
    const rows = Object.defineProperty(createPosForm().validators, '0', {get: getter});
    expect(() => preparePosForm({...createPosForm(), validators: rows})).toThrow(PosInputError);
    expect(() => preparePosForm({...createPosForm(), validators: [Object.defineProperty({...createPosForm().validators[0]}, 'stake', {get: getter})]})).toThrow(PosInputError);
    expect(getter).not.toHaveBeenCalled();
  });
  it.each([[1n, 3n, '33.33%'], [2n, 3n, '66.67%'], [1n, 20000n, '0.01%'], [1n, 20001n, '0.00%'],
    [-1n, 6n, '−16.67%'], [0n, 99n, '0.00%'], [1n << 200n, 1n << 200n, '100.00%']] as const)('formats exact %s/%s without Number stake coercion', (n, d, text) => {
    expect(posPercent({numerator: n, denominator: d})).toBe(text); expect(posFraction({numerator: n, denominator: d})).toBe(`${n} / ${d}`);
  });
  it('keeps undefined ratios distinct from zero and bars only display rounded nonnegative shares', () => {
    const empty = messages('lab').posLabPage.noSelection; expect(posFraction(null, empty)).toBe('Chưa có selection'); expect(posPercent(null, empty)).toBe('Chưa có selection'); expect(posBarWidth(null)).toBe('0%');
    expect(posBarWidth({numerator: 1n, denominator: 3n})).toBe('33.33%'); expect(posBarWidth({numerator: -1n, denominator: 3n})).toBe('0%');
    for (const r of [{numerator: 1n, denominator: 0n}, {numerator: 2n, denominator: 1n}, {numerator: -2n, denominator: 1n}]) expect(() => posPercent(r)).toThrow();
  });
  it('maps model error paths to bounded Vietnamese guidance without echoing raw inputs', () => {
    expect(labErrorText('posLabUi', posInputError(new PosInputError('validators[1].id', 'Duplicate validator ID.')).message)).toContain('bị trùng');
    expect(labErrorText('posLabUi', posInputError(new PosInputError('totalEligibleStake', 'zero', 'NO_ELIGIBLE_STAKE')).message)).toContain('lớn hơn 0');
    for (const path of ['validators[0].stake', 'validators[0].eligible', 'seed', 'startRound', 'roundCount', 'simulation.range', 'validators']) {
      expect(posInputError(new PosInputError(path, 'PRIVATE-POS-INPUT')).message).not.toContain('PRIVATE-POS-INPUT');
    }
    expect(posInputError(Error('PRIVATE-POS-INPUT')).path).toBe('form');
  });
});
describe('lossless Worker progress, captured input and exact frequency validation', () => {
  it('accepts structured-cloned model progress with bigint, exact frequencies and terminal state', () => {
    const {prepared, complete} = event(); const copy = structuredClone(complete);
    expect(() => validatePosEvent(copy, prepared, prepared.initialProgress)).not.toThrow();
    if (copy.type !== 'COMPLETED') throw Error('Expected completion');
    expect(typeof copy.progress.results[0].proposer!.stake).toBe('bigint');
    expect(copy.progress.results.map(r => r.proposer?.id)).toEqual(REF.main.rounds.map(r => r.proposerId));
  });
  it('hashes only newly reported accepted draws, never replays the rejected search/history on main thread', () => {
    const form = {...posPreset('rejection'), roundCount: '1'}, prepared = preparePosForm(form), job = createPosSimulation(form), progress = job.step().progress;
    expect(progress.results[0].draws).toBe(5); const spy = vi.spyOn(hashes, 'sha256Hex');
    validatePosEvent({type: 'COMPLETED', jobId: 1, progress}, prepared, prepared.initialProgress); expect(spy).toHaveBeenCalledTimes(1);
    const more = event(16), previous = more.job.snapshot(); spy.mockClear();
    validatePosEvent(more.complete, more.prepared, previous); expect(spy).not.toHaveBeenCalled();
  });
  it.each(['cursor', 'processed', 'remaining', 'selected', 'failed', 'draws', 'seed', 'snapshot', 'round', 'digest', 'candidate', 'counter', 'ticket', 'interval', 'probability', 'frequency', 'observed', 'difference', 'status', 'reason'])(
    'rejects corrupted progress: %s', kind => {
      const {prepared, complete} = event(1), e = structuredClone(complete);
      if (e.type !== 'COMPLETED') throw Error('Expected completion');
      const p = e.progress as any, r = p.results[0];
      switch (kind) {
        case 'cursor': p.nextRound = 99n; break; case 'processed': p.processedRounds = 1025; break; case 'remaining': p.remainingRounds = 1; break;
        case 'selected': p.selectedRounds++; break; case 'failed': p.samplingExhaustedRounds++; break; case 'draws': p.totalDraws++; break;
        case 'seed': r.seed = POS_ALTERNATE_SEED; break; case 'snapshot': r.snapshotHash = '0x' + '00'.repeat(32); break;
        case 'round': r.round = 1n; break; case 'digest': r.hash = '0x' + '00'.repeat(32); r.hashValue = 0n; break;
        case 'candidate': r.hashValue = String(r.hashValue); break; case 'counter': r.drawCounter++; break; case 'ticket': r.ticket++; break;
        case 'interval': r.proposer.lower = 999n; break; case 'probability': r.proposer.theoreticalShare.numerator++; break;
        case 'frequency': p.frequencies[0].selections++; break; case 'observed': p.frequencies[0].observedShare.denominator++; break;
        case 'difference': p.frequencies[0].difference.numerator++; break; case 'status': p.status = 'running'; break; case 'reason': (e as any).reason = 'user'; break;
      }
      expect(() => validatePosEvent(e, prepared, prepared.initialProgress)).toThrow();
    });
  it('rejects history rewrites, regressing counts and false completion', () => {
    const form = createPosForm(), prepared = preparePosForm(form), job = createPosSimulation(form), previous = job.step(4).progress, progress = job.step(4).progress;
    expect(() => validatePosEvent({type: 'PROGRESS', jobId: 1, progress}, prepared, previous)).not.toThrow();
    const rewritten: any = structuredClone(progress); rewritten.results[0].draws++; rewritten.results[0].drawCounter++;
    expect(() => validatePosEvent({type: 'PROGRESS', jobId: 1, progress: rewritten}, prepared, previous)).toThrow();
    expect(() => validatePosEvent({type: 'RUNNING', jobId: 1, progress: prepared.initialProgress}, prepared, previous)).toThrow();
    expect(() => validatePosEvent({type: 'COMPLETED', jobId: 1, progress}, prepared, previous)).toThrow();
  });
  it('validates bounded error messages, job IDs and acknowledged cancellation', () => {
    const {prepared} = event(1), job = createPosSimulation(prepared.form), progress = job.cancel();
    validatePosEvent({type: 'CANCELLED', jobId: 1, progress, reason: 'user'}, prepared, prepared.initialProgress);
    validatePosEvent({type: 'INPUT_ERROR', jobId: 1, error: {path: 'seed', message: 'Sai seed'}}, prepared, prepared.initialProgress);
    expect(() => validatePosEvent({type: 'WORKER_ERROR', jobId: 0}, prepared, prepared.initialProgress)).toThrow();
    expect(() => validatePosEvent({type: 'INPUT_ERROR', jobId: 1, error: {path: 'seed', message: 'x'.repeat(241)}}, prepared, prepared.initialProgress)).toThrow();
    expect(() => validatePosEvent({type: 'CANCELLED', jobId: 1, progress}, prepared, prepared.initialProgress)).toThrow();
    expect(posTerminal('CANCELLED')).toBe(true); expect(posTerminal('COMPLETED')).toBe(true); expect(posTerminal('PAUSED')).toBe(false);
  });
});
