/**
 * P6-POS-01: bounded educational stake-weighted proposer selection, NOT Ethereum
 * Beacon consensus, staking, Sybil resistance or production consensus security.
 * Eligibility is an INPUT gate; selection does not implement attestations,
 * fork choice, finality or slashing. Public deterministic seeds are predictable
 * and grindable: SHA-256 here supplies replay, NOT manipulation resistance.
 * No I/O, wallet, RPC, clock, RNG, scheduling, Worker, UI or persistent state.
 *
 * v1 serialization (all integers unsigned, fixed-width BIG-ENDIAN):
 * snapshot = UTF8("TrustLaunch:PoS:validators:v1\0") || count:u16 || records
 * record   = idLength:u8 || ASCII(id) || eligible:u8(0/1) || stake:u256
 * draw     = UTF8("TrustLaunch:PoS:ticket:v1\0") || seed:bytes32 ||
 *            SHA256(snapshot):bytes32 || round:u64 || drawCounter:u32
 * A draw is exactly 102 bytes. Hash ONCE with the existing viem-backed helper;
 * read the digest as uint256 big-endian. Counter starts at 0 EACH round.
 * Keep input order, ID case and all records, including zero/ineligible, in the
 * snapshot. Reordering changes its hash and MAY change the proposer sequence.
 * Seed: 0x + 64 hex digits, normalized to lowercase bytes, never JSON hashing.
 *
 * Stake is bigint (or canonical decimal text parsed exactly), NEVER Number.
 * Each stake and total eligible stake T fit uint256; T must be positive.
 * Eligible positive stakes form half-open cumulative intervals [lower,upper).
 * N=2^256, L=floor(N/T)*T; reject digest values x>=L, otherwise ticket=x%T.
 * L may equal N (an exclusive bound, NOT a uint256 value to clamp/serialize).
 * This mapping adds no modulo bias under a uniform-source assumption; it does
 * not turn a public seed into secure/unpredictable consensus randomness.
 * At most 128 draws/round. Exhaustion has NO ticket/proposer or modulo fallback.
 *
 * A session processes <=1024 rounds, <=16 per explicit synchronous step (default
 * 1). No implicit continuation. Cancel BETWEEN steps; a step cannot consume
 * browser cancellation messages mid-call. A future UI must yield in a Worker
 * between steps. A cancelled session is terminal; starting from nextRound is a
 * NEW bounded job, not an authenticated checkpoint or a global resource quota.
 * Completed means all requested rounds were processed, including explicit
 * sampling-exhausted rounds. Sum(frequency counts)=selectedRounds, while
 * processedRounds=selectedRounds+samplingExhaustedRounds. Observed shares use
 * selectedRounds as denominator (null before any selection); they need not
 * equal theoretical weight/T in a finite run. All fractions remain exact.
 */
import {bytesToHex, hexToBytes, type Hex} from 'viem';
import {sha256Hex} from './hashLab';

export const POS_VALIDATOR_DOMAIN = 'TrustLaunch:PoS:validators:v1\0';
export const POS_TICKET_DOMAIN = 'TrustLaunch:PoS:ticket:v1\0';
export const POS_HASH_SPACE = 1n << 256n;
export const POS_UINT256_MAX = POS_HASH_SPACE - 1n;
export const POS_UINT64_MAX = (1n << 64n) - 1n;
export const POS_DRAW_BYTES = 102;
export const POS_LIMITS = Object.freeze({validators: 128, idBytes: 64, maxRounds: 1024,
  defaultRounds: 64, maxDraws: 128, batchRounds: 16, defaultBatchRounds: 1});
const VALIDATOR_BYTES = new TextEncoder().encode(POS_VALIDATOR_DOMAIN);
const TICKET_BYTES = new TextEncoder().encode(POS_TICKET_DOMAIN);

export class PosInputError extends TypeError {
  constructor(public readonly path: string, message: string,
    public readonly code: 'INVALID_INPUT' | 'NO_ELIGIBLE_STAKE' = 'INVALID_INPUT') {
    super(path + ': ' + message); this.name = 'PosInputError';
  }
}
const bad = (path: string, message: string): never => {throw new PosInputError(path, message);};
function record(value: unknown, required: string[], optional: string[], path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return bad(path, 'Expected a plain object.');
  const keys = Reflect.ownKeys(value), allowed = [...required, ...optional];
  if (keys.length > allowed.length || keys.some(k => typeof k !== 'string' || !allowed.includes(k)
    || !('value' in Object.getOwnPropertyDescriptor(value, k)!)) || required.some(k => !Object.hasOwn(value, k))) {
    return bad(path, 'Missing, unsupported or accessor fields.');
  }
  return value as Record<string, unknown>;
}
/** Decimal/bigint only for stake/ticket arithmetic; safe numbers only for indices/counts. */
function uint(value: unknown, maximum: bigint, path: string, safeNumber = false): bigint {
  if (typeof value === 'number') {
    if (!safeNumber || !Number.isSafeInteger(value) || value < 0) return bad(path, 'Expected an exact unsigned integer, without Number stake coercion.');
  } else if (typeof value === 'string') {
    if (value.length > 78 || !/^(?:0|[1-9][0-9]*)$/.test(value)) return bad(path, 'Expected bounded canonical decimal text.');
  } else if (typeof value !== 'bigint') return bad(path, 'Expected an unsigned bigint or canonical decimal text.');
  const n = BigInt(value as bigint | number | string);
  return n >= 0n && n <= maximum ? n : bad(path, 'Unsigned integer outside its allowed range.');
}
function positiveTotal(value: unknown): bigint {
  const total = uint(value, POS_UINT256_MAX, 'totalEligibleStake');
  if (!total) throw new PosInputError('totalEligibleStake', 'Total eligible stake must be positive.', 'NO_ELIGIBLE_STAKE');
  return total;
}
function bytes32(value: unknown, path: string): Hex {
  return typeof value === 'string' && value.length === 66 && /^0x[0-9a-fA-F]{64}$/.test(value)
    ? value.toLowerCase() as Hex : bad(path, 'Expected exactly 32 hex bytes with 0x prefix.');
}
function writeBE(bytes: Uint8Array, offset: number, size: number, n: bigint) {
  for (let i = offset + size - 1; i >= offset; i--) {bytes[i] = Number(n & 255n); n >>= 8n;}
}
export interface PosRatio {readonly numerator: bigint; readonly denominator: bigint}
const ratio = (numerator: bigint, denominator: bigint): PosRatio => Object.freeze({numerator, denominator});
export interface PosValidator {
  readonly id: string; readonly stake: bigint; readonly eligible: boolean;
  readonly weight: bigint; readonly lower: bigint; readonly upper: bigint;
  readonly theoreticalShare: PosRatio;
}
interface Weights {readonly validators: readonly PosValidator[]; readonly totalEligibleStake: bigint}
export interface PosSnapshot extends Weights {
  readonly encoding: Hex; readonly hash: Hex; readonly samplingLimit: bigint;
}
function normalize(input: unknown): Weights {
  if (!Array.isArray(input) || input.length < 1 || input.length > POS_LIMITS.validators) return bad('validators', 'Expected 1..128 validators.');
  if (Reflect.ownKeys(input).length !== input.length + 1) return bad('validators', 'Expected a dense array without extra fields.');
  const seen = new Set<string>(), rows: {id: string; stake: bigint; eligible: boolean; weight: bigint; lower: bigint; upper: bigint}[] = [];
  let total = 0n;
  for (let i = 0; i < input.length; i++) {
    const path = `validators[${i}]`, descriptor = Object.getOwnPropertyDescriptor(input, i);
    if (!descriptor || !('value' in descriptor)) return bad(path, 'Missing or accessor array element.');
    const v = record(descriptor.value, ['id', 'stake', 'eligible'], [], path);
    if (typeof v.id !== 'string' || v.id.length > POS_LIMITS.idBytes || !/^[A-Za-z0-9_-]{1,64}$/.test(v.id)) return bad(path + '.id', 'Expected 1..64 ASCII letters, digits, underscore or hyphen.');
    if (seen.has(v.id)) return bad(path + '.id', 'Duplicate validator ID.');
    seen.add(v.id);
    const stake = uint(v.stake, POS_UINT256_MAX, path + '.stake');
    if (typeof v.eligible !== 'boolean') return bad(path + '.eligible', 'Expected an explicit boolean.');
    const weight = v.eligible ? stake : 0n, lower = total;
    total += weight;
    if (total > POS_UINT256_MAX) return bad('totalEligibleStake', 'Total eligible stake exceeds uint256.');
    rows.push({id: v.id, stake, eligible: v.eligible, weight, lower, upper: total});
  }
  positiveTotal(total);
  return Object.freeze({validators: Object.freeze(rows.map(v => Object.freeze({...v, theoreticalShare: ratio(v.weight, total)}))), totalEligibleStake: total});
}
function encodeValidators(v: Weights): Uint8Array {
  const bytes = new Uint8Array(VALIDATOR_BYTES.length + 2 + v.validators.reduce((n, row) => n + 34 + row.id.length, 0));
  bytes.set(VALIDATOR_BYTES); writeBE(bytes, VALIDATOR_BYTES.length, 2, BigInt(v.validators.length));
  let offset = VALIDATOR_BYTES.length + 2;
  for (const row of v.validators) {
    bytes[offset++] = row.id.length;
    for (let i = 0; i < row.id.length; i++) bytes[offset++] = row.id.charCodeAt(i);
    bytes[offset++] = row.eligible ? 1 : 0;
    writeBE(bytes, offset, 32, row.stake); offset += 32;
  }
  return bytes;
}
/** Strict validators array; fresh bytes, includes zero/ineligible records in input order. */
export function encodePosValidators(input: unknown): Uint8Array {return encodeValidators(normalize(input));}
export function createPosSnapshot(input: unknown): PosSnapshot {
  const weights = normalize(input), bytes = encodeValidators(weights);
  return Object.freeze({...weights, encoding: bytesToHex(bytes), hash: sha256Hex(bytes),
    samplingLimit: POS_HASH_SPACE / weights.totalEligibleStake * weights.totalEligibleStake});
}
export function parsePosSeed(input: unknown): Hex {return bytes32(input, 'seed');}
function encodeDraw(seed: Hex, snapshotHash: Hex, round: bigint, drawCounter: bigint): Uint8Array {
  const bytes = new Uint8Array(POS_DRAW_BYTES), offset = TICKET_BYTES.length;
  bytes.set(TICKET_BYTES); bytes.set(hexToBytes(seed), offset); bytes.set(hexToBytes(snapshotHash), offset + 32);
  writeBE(bytes, offset + 64, 8, round); writeBE(bytes, offset + 72, 4, drawCounter);
  return bytes;
}
/** Serialization probe supports full uint32 counters; selection only uses 0..127. */
export function encodePosDraw(input: unknown): Uint8Array {
  const v = record(input, ['seed', 'snapshotHash', 'round', 'drawCounter'], [], 'draw');
  return encodeDraw(parsePosSeed(v.seed), bytes32(v.snapshotHash, 'snapshotHash'),
    uint(v.round, POS_UINT64_MAX, 'round', true), uint(v.drawCounter, (1n << 32n) - 1n, 'drawCounter', true));
}
export function hashPosDraw(input: unknown): Hex {return sha256Hex(encodePosDraw(input));}

export type PosTicketMapping = Readonly<{value: bigint; limit: bigint} & (
  {accepted: true; ticket: bigint} | {accepted: false; ticket: null})>;
/** Candidate and total are bigint/canonical decimal, never rounded Numbers. */
export function mapPosCandidate(candidate: unknown, totalEligibleStake: unknown): PosTicketMapping {
  const value = uint(candidate, POS_UINT256_MAX, 'candidate'), total = positiveTotal(totalEligibleStake);
  const limit = POS_HASH_SPACE / total * total;
  return value < limit ? Object.freeze({value, limit, accepted: true, ticket: value % total})
    : Object.freeze({value, limit, accepted: false, ticket: null});
}
function indexForTicket(snapshot: Weights, ticket: bigint): number {
  return snapshot.validators.findIndex(row => ticket < row.upper);
}
/** Pure interval selection for explaining/testing tickets; no hashing or sampling. */
export function selectPosByTicket(validators: unknown, ticket: unknown): PosValidator {
  const weights = normalize(validators), value = uint(ticket, weights.totalEligibleStake - 1n, 'ticket');
  return weights.validators[indexForTicket(weights, value)];
}
interface RoundBase {
  readonly round: bigint; readonly seed: Hex; readonly snapshotHash: Hex;
  readonly totalEligibleStake: bigint; readonly limit: bigint;
  readonly draws: number; readonly drawCounter: number; readonly hash: Hex; readonly hashValue: bigint;
}
export type PosRoundResult = Readonly<RoundBase & (
  {status: 'selected'; ticket: bigint; proposerIndex: number; proposer: PosValidator}
  | {status: 'sampling-exhausted'; ticket: null; proposerIndex: null; proposer: null})>;
function selectRound(snapshot: PosSnapshot, seed: Hex, round: bigint): PosRoundResult {
  const bytes = encodeDraw(seed, snapshot.hash, round, 0n);
  const base = {round, seed, snapshotHash: snapshot.hash, totalEligibleStake: snapshot.totalEligibleStake, limit: snapshot.samplingLimit};
  let last: {draws: number; drawCounter: number; hash: Hex; hashValue: bigint} | null = null;
  for (let counter = 0; counter < POS_LIMITS.maxDraws; counter++) {
    writeBE(bytes, POS_DRAW_BYTES - 4, 4, BigInt(counter));
    const hash = sha256Hex(bytes), hashValue = BigInt(hash);
    last = {draws: counter + 1, drawCounter: counter, hash, hashValue};
    if (hashValue < snapshot.samplingLimit) {
      const ticket = hashValue % snapshot.totalEligibleStake, proposerIndex = indexForTicket(snapshot, ticket);
      return Object.freeze({...base, ...last, status: 'selected', ticket, proposerIndex, proposer: snapshot.validators[proposerIndex]});
    }
  }
  return Object.freeze({...base, ...last!, status: 'sampling-exhausted', ticket: null, proposerIndex: null, proposer: null});
}
/** Request {validators, seed, round}; a single bounded round, no RNG override. */
export function selectPosProposer(input: unknown): PosRoundResult {
  const v = record(input, ['validators', 'seed', 'round'], [], 'selection');
  const seed = parsePosSeed(v.seed), round = uint(v.round, POS_UINT64_MAX, 'round', true);
  return selectRound(createPosSnapshot(v.validators), seed, round);
}

export interface PosFrequency {
  readonly id: string; readonly selections: number; readonly theoreticalShare: PosRatio;
  /** Share among successful selections; null if selectedRounds=0. */
  readonly observedShare: PosRatio | null;
  /** observedShare - theoreticalShare, exact signed numerator; no float/rounding. */
  readonly difference: PosRatio | null;
}
export type PosSimulationStatus = 'ready' | 'running' | 'completed' | 'cancelled';
export interface PosSimulationProgress {
  readonly status: PosSimulationStatus; readonly startRound: bigint;
  /** First UNPROCESSED round, null after uint64 max; not a resumable old session. */
  readonly nextRound: bigint | null;
  readonly processedRounds: number; readonly selectedRounds: number; readonly samplingExhaustedRounds: number;
  readonly remainingRounds: number; readonly totalDraws: number;
  readonly results: readonly PosRoundResult[]; readonly frequencies: readonly PosFrequency[];
}
export interface PosBatchResult {readonly processedThisBatch: number; readonly progress: PosSimulationProgress}
export interface PosSimulation {
  readonly validatorSnapshot: PosSnapshot; readonly seed: Hex; readonly roundCount: number;
  snapshot(): PosSimulationProgress;
  /** Explicit bounded work, default 1 and at most 16 rounds, no scheduling. */
  step(batchRounds?: unknown): PosBatchResult;
  /** Terminal cancellation between steps; no more hashes after this call. */
  cancel(): PosSimulationProgress;
}
/** Request {validators, seed, startRound, roundCount?}; total budget defaults to 64.
 * Each new session is independently bounded. Resume explicitly with nextRound,
 * the SAME validators/seed and a new budget; its local tallies start at zero.
 */
export function createPosSimulation(input: unknown): PosSimulation {
  const v = record(input, ['validators', 'seed', 'startRound'], ['roundCount'], 'simulation');
  const seed = parsePosSeed(v.seed), startRound = uint(v.startRound, POS_UINT64_MAX, 'startRound', true);
  const budget = Object.hasOwn(v, 'roundCount') ? uint(v.roundCount, BigInt(POS_LIMITS.maxRounds), 'roundCount', true) : BigInt(POS_LIMITS.defaultRounds);
  if (!budget) return bad('roundCount', 'Round count must be between 1 and 1024.');
  if (startRound + budget > POS_UINT64_MAX + 1n) return bad('simulation.range', 'Requested rounds exceed uint64 index space.');
  const validatorSnapshot = createPosSnapshot(v.validators), roundCount = Number(budget);
  let cursor = startRound, selectedRounds = 0, exhaustedRounds = 0, totalDraws = 0, status: PosSimulationStatus = 'ready';
  const results: PosRoundResult[] = [], counts = validatorSnapshot.validators.map(() => 0);
  const terminal = () => status === 'completed' || status === 'cancelled';
  const snapshot = (): PosSimulationProgress => Object.freeze({status, startRound,
    nextRound: cursor <= POS_UINT64_MAX ? cursor : null, processedRounds: results.length,
    selectedRounds, samplingExhaustedRounds: exhaustedRounds, remainingRounds: roundCount - results.length, totalDraws,
    results: Object.freeze([...results]), frequencies: Object.freeze(validatorSnapshot.validators.map((row, i) => Object.freeze({
      id: row.id, selections: counts[i], theoreticalShare: row.theoreticalShare,
      observedShare: selectedRounds ? ratio(BigInt(counts[i]), BigInt(selectedRounds)) : null,
      difference: selectedRounds ? ratio(BigInt(counts[i]) * validatorSnapshot.totalEligibleStake - row.weight * BigInt(selectedRounds),
        BigInt(selectedRounds) * validatorSnapshot.totalEligibleStake) : null,
    }))),
  });
  return Object.freeze({validatorSnapshot, seed, roundCount, snapshot,
    step(batchRounds: unknown = POS_LIMITS.defaultBatchRounds): PosBatchResult {
      const size = uint(batchRounds, BigInt(POS_LIMITS.batchRounds), 'batchRounds', true);
      if (!size) return bad('batchRounds', 'Batch size must be between 1 and 16.');
      let processedThisBatch = 0;
      if (!terminal()) {
        status = 'running';
        const count = Math.min(Number(size), roundCount - results.length);
        for (let i = 0; i < count; i++) {
          const result = selectRound(validatorSnapshot, seed, cursor);
          results.push(result); cursor++; processedThisBatch++; totalDraws += result.draws;
          if (result.status === 'selected') {selectedRounds++; counts[result.proposerIndex]++;} else exhaustedRounds++;
        }
        if (results.length === roundCount) status = 'completed';
      }
      return Object.freeze({processedThisBatch, progress: snapshot()});
    },
    cancel(): PosSimulationProgress {if (!terminal()) status = 'cancelled'; return snapshot();},
  });
}
