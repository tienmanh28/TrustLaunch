/** Bounded input/display/protocol adapters. No selection loop on the UI thread. */
import {createPosSimulation, hashPosDraw, mapPosCandidate, POS_UINT64_MAX, PosInputError,
  type PosRatio, type PosSimulationProgress, type PosSnapshot, type PosValidator} from './posModel';

export interface PosValidatorForm {id: string; stake: string; eligible: boolean}
export interface PosForm {validators: PosValidatorForm[]; seed: string; startRound: string; roundCount: string}
export const POS_PUBLIC_SEED = '0x000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
export const POS_ALTERNATE_SEED = '0x' + 'ff'.repeat(32);
export const createPosForm = (): PosForm => ({seed: POS_PUBLIC_SEED, startRound: '0', roundCount: '64', validators: [
  {id: 'A', stake: '10', eligible: true}, {id: 'B', stake: '30', eligible: true}, {id: 'C', stake: '60', eligible: true},
  {id: 'Zero', stake: '0', eligible: true}, {id: 'Excluded', stake: '1000', eligible: false},
]});
export function posPreset(name: 'reference' | 'large' | 'rejection' | 'controls'): PosForm {
  const form = createPosForm();
  if (name === 'controls') form.roundCount = '1024';
  if (name === 'large') form.validators = [
    {id: 'large_A', stake: ((1n << 200n) + 3n).toString(), eligible: true},
    {id: 'large_B', stake: ((1n << 199n) + 7n).toString(), eligible: true},
    {id: 'large_C', stake: ((1n << 198n) + 11n).toString(), eligible: true},
    {id: 'zero', stake: '0', eligible: true}, {id: 'ineligible', stake: ((1n << 256n) - 1n).toString(), eligible: false},
  ];
  if (name === 'rejection') form.validators = [{id: 'R0', stake: (1n << 254n).toString(), eligible: true},
    {id: 'R1', stake: ((1n << 254n) + 1n).toString(), eligible: true}];
  return form;
}
export interface PreparedPos {form: PosForm; snapshot: PosSnapshot; seed: string; startRound: bigint; roundCount: number; initialProgress: PosSimulationProgress}
export function preparePosForm(input: unknown): PreparedPos {
  const keys = ['validators', 'seed', 'startRound', 'roundCount'];
  if (!input || typeof input !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(input))
    || Reflect.ownKeys(input).length !== keys.length || keys.some(k => !Object.hasOwn(input, k) || !('value' in Object.getOwnPropertyDescriptor(input, k)!))
    || ['seed', 'startRound', 'roundCount'].some(k => typeof (input as Record<string, unknown>)[k] !== 'string')) throw new PosInputError('form', 'Expected the bounded form fields.');
  const form = input as PosForm;
  const job = createPosSimulation(form), initialProgress = job.snapshot();
  if (form.validators.some(v => typeof v.stake !== 'string')) throw new PosInputError('validators', 'Expected text stake fields.');
  return {form: structuredClone(form), snapshot: job.validatorSnapshot, seed: job.seed, startRound: initialProgress.startRound, roundCount: job.roundCount, initialProgress};
}
export function posInputError(error: unknown): {path: string; message: string} {
  const path = error instanceof PosInputError ? error.path : 'form';
  const message = error instanceof PosInputError && error.code === 'NO_ELIGIBLE_STAKE' ? 'Cần ít nhất một validator eligible có stake dương; tổng eligible stake phải lớn hơn 0.'
    : path.endsWith('.id') ? error instanceof PosInputError && error.message.includes('Duplicate') ? 'ID validator bị trùng. Mỗi validator cần một ID duy nhất.' : 'ID cần 1–64 ký tự ASCII (chữ, số, _ hoặc -); không trim hay gộp ID.'
      : path.endsWith('.stake') ? 'Stake cần số nguyên decimal từ 0 đến 2²⁵⁶ − 1, không âm, float, hex hoặc leading zero.'
        : path.endsWith('.eligible') ? 'Eligibility cần boolean rõ ràng.'
          : path === 'totalEligibleStake' ? 'Tổng eligible stake phải lớn hơn 0 và không vượt 2²⁵⁶ − 1.'
            : path === 'seed' ? 'Seed cần 0x và đúng 64 ký tự hex (32 bytes); đây là seed mẫu công khai.'
              : path === 'roundCount' ? 'Số rounds/job phải là số nguyên từ 1 đến 1024.'
                : path === 'startRound' || path === 'round' ? 'Round index cần số nguyên uint64, không dùng số âm hoặc float.'
                  : path === 'simulation.range' ? 'Start round + số rounds vượt miền uint64; giảm index hoặc budget.'
                    : path.startsWith('validators') ? 'Danh sách cần 1–128 validators hợp lệ, không fields phụ hoặc ID trùng.'
                      : 'Dữ liệu không hợp lệ; kiểm tra validators, seed và round budget.';
  return {path, message};
}
export const posFraction = (r: PosRatio | null) => r ? `${r.numerator} / ${r.denominator}` : 'Chưa có selection';
/** Round to 2 decimal percent ONLY for text/CSS. Never used for model selection. */
export function posPercent(r: PosRatio | null): string {
  if (!r) return 'Chưa có selection';
  if (typeof r.numerator !== 'bigint' || typeof r.denominator !== 'bigint' || r.denominator <= 0n
    || r.numerator > r.denominator || r.numerator < -r.denominator) throw Error('Invalid display ratio');
  const n = r.numerator < 0n ? -r.numerator : r.numerator, scaled = (n * 10000n + r.denominator / 2n) / r.denominator;
  return `${r.numerator < 0n ? '−' : ''}${scaled / 100n}.${(scaled % 100n).toString().padStart(2, '0')}%`;
}
export function posBarWidth(r: PosRatio | null): string {
  if (!r) return '0%';
  const text = posPercent(r); return text.startsWith('−') ? '0%' : text;
}
export type PosCommand = {type: 'START'; jobId: number; form: PosForm} | {type: 'PAUSE' | 'RESUME' | 'CANCEL'; jobId: number};
export type PosEvent = {type: 'RUNNING' | 'PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED'; jobId: number; progress: PosSimulationProgress; reason?: 'user' | 'time-budget'}
  | {type: 'INPUT_ERROR'; jobId: number; error: {path: string; message: string}} | {type: 'WORKER_ERROR'; jobId: number};
export const posTerminal = (type: PosEvent['type']) => ['COMPLETED', 'CANCELLED', 'INPUT_ERROR', 'WORKER_ERROR'].includes(type);
const sameRatio = (a: PosRatio | null, b: PosRatio | null) => a === null || b === null ? a === b : a?.numerator === b.numerator && a?.denominator === b.denominator;
function sameValidator(a: PosValidator, b: PosValidator): boolean {
  return !!a && a.id === b.id && a.stake === b.stake && a.eligible === b.eligible && a.weight === b.weight && a.lower === b.lower
    && a.upper === b.upper && sameRatio(a.theoreticalShare, b.theoreticalShare);
}
/** One digest per NEW result; no rejection/search replay on the UI thread.
 * Checks captured snapshot, accepted draw/cutoff/interval and cumulative stats.
 * Prior rejected draws are executed by the trusted model IN THE Worker, not
 * independently re-mined here. Exhaustion checks its bounded final rejected draw.
 */
export function validatePosEvent(event: PosEvent, prepared: PreparedPos, previous: PosSimulationProgress): void {
  if (!Number.isSafeInteger(event.jobId) || event.jobId < 1) throw Error('Invalid job ID');
  if (event.type === 'WORKER_ERROR') return;
  if (event.type === 'INPUT_ERROR') {
    if (!event.error || typeof event.error.path !== 'string' || event.error.path.length > 100 || typeof event.error.message !== 'string' || event.error.message.length > 240) throw Error('Invalid error');
    return;
  }
  if (!['RUNNING', 'PROGRESS', 'PAUSED', 'COMPLETED', 'CANCELLED'].includes(event.type)) throw Error('Unknown event');
  if (event.type === 'CANCELLED' ? !['user', 'time-budget'].includes(event.reason ?? '') : event.reason !== undefined) throw Error('Invalid reason');
  const p = event.progress, s = prepared.snapshot;
  if (!p || !Number.isSafeInteger(p.processedRounds) || p.processedRounds < previous.processedRounds || p.processedRounds > prepared.roundCount
    || p.startRound !== prepared.startRound || p.remainingRounds !== prepared.roundCount - p.processedRounds
    || !Array.isArray(p.results) || p.results.length !== p.processedRounds || !Array.isArray(p.frequencies) || p.frequencies.length !== s.validators.length) throw Error('Invalid progress');
  const next = prepared.startRound + BigInt(p.processedRounds);
  if (p.nextRound !== (next <= POS_UINT64_MAX ? next : null)) throw Error('Invalid cursor');
  if (event.type === 'COMPLETED' ? p.status !== 'completed' || p.processedRounds !== prepared.roundCount
    : event.type === 'CANCELLED' ? p.status !== 'cancelled' : !['ready', 'running'].includes(p.status) || p.processedRounds === prepared.roundCount) throw Error('Invalid status');
  const counts = s.validators.map(() => 0); let selected = 0, exhausted = 0, draws = 0;
  for (let i = 0; i < p.results.length; i++) {
    const r = p.results[i], old = previous.results[i];
    if (!r || r.round !== prepared.startRound + BigInt(i) || r.seed !== prepared.seed || r.snapshotHash !== s.hash || r.totalEligibleStake !== s.totalEligibleStake
      || r.limit !== s.samplingLimit || !Number.isSafeInteger(r.draws) || r.draws < 1 || r.draws > 128 || r.drawCounter !== r.draws - 1
      || typeof r.hash !== 'string' || !/^0x[0-9a-f]{64}$/.test(r.hash) || r.hashValue !== BigInt(r.hash)) throw Error('Invalid round');
    if (old && (r.hash !== old.hash || r.draws !== old.draws || r.status !== old.status || r.ticket !== old.ticket || r.proposerIndex !== old.proposerIndex)) throw Error('Rewritten history');
    if (!old && hashPosDraw({seed: prepared.seed, snapshotHash: s.hash, round: r.round, drawCounter: r.drawCounter}) !== r.hash) throw Error('Invalid digest');
    const mapped = mapPosCandidate(r.hashValue, s.totalEligibleStake);
    if (r.status === 'selected') {
      if (!mapped.accepted || r.ticket !== mapped.ticket || !Number.isSafeInteger(r.proposerIndex) || r.proposerIndex < 0 || r.proposerIndex >= counts.length) throw Error('Invalid ticket');
      const row = s.validators[r.proposerIndex];
      if (!sameValidator(r.proposer, row) || row.weight === 0n || r.ticket < row.lower || r.ticket >= row.upper) throw Error('Invalid proposer');
      selected++; counts[r.proposerIndex]++;
    } else if (r.status === 'sampling-exhausted') {
      if (r.draws !== 128 || mapped.accepted || r.ticket !== null || r.proposer !== null || r.proposerIndex !== null) throw Error('False exhaustion');
      exhausted++;
    } else throw Error('Unknown round status');
    draws += r.draws;
  }
  if (p.selectedRounds !== selected || p.samplingExhaustedRounds !== exhausted || p.totalDraws !== draws) throw Error('Invalid totals');
  for (let i = 0; i < counts.length; i++) {
    const f = p.frequencies[i], row = s.validators[i];
    const observed = selected ? {numerator: BigInt(counts[i]), denominator: BigInt(selected)} : null;
    const difference = selected ? {numerator: BigInt(counts[i]) * s.totalEligibleStake - row.weight * BigInt(selected), denominator: BigInt(selected) * s.totalEligibleStake} : null;
    if (!f || f.id !== row.id || f.selections !== counts[i] || !sameRatio(f.theoreticalShare, row.theoreticalShare)
      || !sameRatio(f.observedShare, observed) || !sameRatio(f.difference, difference)) throw Error('Invalid frequency');
  }
}
