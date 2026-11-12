/**
 * P6-POW-01: bounded educational SHA-256 nonce search, NOT Bitcoin/Ethash/consensus.
 * No I/O, clock, randomness, scheduling, Worker, UI, wallet or persistent state.
 * Reuse the existing viem-backed SHA-256 helper; never implement a hash primitive.
 *
 * Canonical v1 header: exactly 131 bytes, zero-based offsets (end exclusive):
 *   [0,19)    UTF8("TrustLaunch:PoW:v1\0") (version is in this fixed domain)
 *   [19,51)   previousHash, bytes32
 *   [51,83)   payloadHash, bytes32 (NOT a Merkle root)
 *   [83,115)  target, uint256 big-endian, 1..2^256-1
 *   [115,123) height, uint64 big-endian
 *   [123,131) nonce, uint64 big-endian
 * Digest = SHA-256(header bytes), ONCE. Read the 32 digest bytes as an unsigned
 * big-endian integer; valid iff hashValue < target (equality FAILS).
 * Payload hashing separately accepts exact well-formed UTF-8 text, including empty,
 * at most 1024 bytes, without trimming/normalization or replacement surrogates.
 * No implicit previousHash/height/nonce: callers must explicitly supply the fields.
 *
 * Preset bits d=1..20 -> target=2^(256-d); d is a lab convention. Larger d reduces
 * the accepted hash range. Target is also hashed, so a particular harder header
 * need not take more attempts; this is a probability statement, not a guarantee.
 *
 * A search session encapsulates one validated immutable input and finite budget.
 * Each explicit step hashes at most 256 candidates, in increasing nonce order.
 * It never schedules/loops through subsequent batches itself. Cancel BETWEEN
 * steps; a synchronous batch cannot process browser messages mid-call. P6-POW-02
 * must yield in a Worker between steps and terminate it for immediate hard cancel.
 * No browser-thread fallback loop. Snapshots are immutable, not authenticated
 * checkpoints; a new session from nextNonce is a new, explicitly bounded job.
 */
import {hexToBytes, type Hex} from 'viem';
import {sha256Hex} from './hashLab';

export const POW_DOMAIN = 'TrustLaunch:PoW:v1\0';
export const POW_HEADER_BYTES = 131;
export const POW_UINT64_MAX = (1n << 64n) - 1n;
export const POW_UINT256_MAX = (1n << 256n) - 1n;
export const POW_LIMITS = Object.freeze({payloadBytes: 1024, defaultDifficultyBits: 8,
  maxDifficultyBits: 20, defaultAttempts: 4096, maxAttempts: 100_000, batchAttempts: 256});
const DOMAIN_BYTES = new TextEncoder().encode(POW_DOMAIN);
const TEMPLATE_FIELDS = ['previousHash', 'payloadHash', 'target', 'height'];

export class PowInputError extends TypeError {
  constructor(public readonly path: string, message: string) {super(path + ': ' + message); this.name = 'PowInputError';}
}
const bad = (path: string, message: string): never => {throw new PowInputError(path, message);};
function record(value: unknown, required: string[], optional: string[], path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return bad(path, 'Expected a plain object.');
  const keys = Reflect.ownKeys(value);
  if (keys.length > required.length + optional.length || keys.some(k => typeof k !== 'string' || ![...required, ...optional].includes(k)
    || !('value' in Object.getOwnPropertyDescriptor(value, k)!)) || required.some(k => !Object.hasOwn(value, k))) {
    return bad(path, 'Missing, unsupported or accessor fields.');
  }
  return value as Record<string, unknown>;
}
/** Safe numbers, bigint, decimal strings or canonical 0x quantities; no rounding. */
function uint(value: unknown, maximum: bigint, path: string): bigint {
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0)) return bad(path, 'Expected a safe unsigned integer.');
  if (typeof value === 'string' && (value.length > 78 || !/^(?:0|[1-9][0-9]*|0x(?:0|[1-9a-fA-F][0-9a-fA-F]*))$/.test(value))) return bad(path, 'Expected a decimal or canonical hex quantity.');
  if (!['bigint', 'number', 'string'].includes(typeof value)) return bad(path, 'Expected an unsigned integer.');
  const n = BigInt(value as bigint | number | string);
  if (n < 0n || n > maximum) return bad(path, 'Unsigned integer outside its allowed range.');
  return n;
}
function target(value: unknown, path: string): bigint {
  const n = uint(value, POW_UINT256_MAX, path);
  return n > 0n ? n : bad(path, 'Target must be nonzero.');
}
function bytes32(value: unknown, path: string): Hex {
  if (typeof value !== 'string' || value.length !== 66 || !/^0x[0-9a-fA-F]{64}$/.test(value)) return bad(path, 'Expected exactly 32 hex bytes.');
  return value.toLowerCase() as Hex;
}

export interface PowTemplate {
  readonly previousHash: Hex; readonly payloadHash: Hex; readonly target: bigint; readonly height: bigint;
}
export interface PowProof {readonly nonce: bigint; readonly hash: Hex}
function templateFields(v: Record<string, unknown>): PowTemplate {
  return Object.freeze({previousHash: bytes32(v.previousHash, 'header.previousHash'), payloadHash: bytes32(v.payloadHash, 'header.payloadHash'),
    target: target(v.target, 'header.target'), height: uint(v.height, POW_UINT64_MAX, 'header.height')});
}
function parseTemplate(input: unknown): PowTemplate {
  return templateFields(record(input, TEMPLATE_FIELDS, [], 'header'));
}
function writeBigEndian(bytes: Uint8Array, offset: number, size: number, n: bigint) {
  for (let i = offset + size - 1; i >= offset; i--) {bytes[i] = Number(n & 255n); n >>= 8n;}
}
function encode(template: PowTemplate, nonce: bigint): Uint8Array {
  const bytes = new Uint8Array(POW_HEADER_BYTES);
  bytes.set(DOMAIN_BYTES); bytes.set(hexToBytes(template.previousHash), 19); bytes.set(hexToBytes(template.payloadHash), 51);
  writeBigEndian(bytes, 83, 32, template.target); writeBigEndian(bytes, 115, 8, template.height); writeBigEndian(bytes, 123, 8, nonce);
  return bytes;
}

/** Returns a fresh byte array; no JSON hashing or platform-dependent endianness. */
export function encodePowHeader(input: unknown): Uint8Array {
  const v = record(input, [...TEMPLATE_FIELDS, 'nonce'], [], 'header');
  return encode(templateFields(v), uint(v.nonce, POW_UINT64_MAX, 'header.nonce'));
}
export function hashPowHeader(input: unknown): Hex {return sha256Hex(encodePowHeader(input));}
export function hashPowPayload(input: unknown): Hex {
  if (typeof input !== 'string') return bad('payload', 'Expected text.');
  if (input.length > POW_LIMITS.payloadBytes) return bad('payload', 'Payload exceeds 1024 UTF-8 bytes.');
  for (let i = 0; i < input.length; i++) {
    const unit = input.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = input.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) return bad('payload', 'Unpaired UTF-16 surrogate.');
    } else if (unit >= 0xdc00 && unit <= 0xdfff) return bad('payload', 'Unpaired UTF-16 surrogate.');
  }
  const bytes = new TextEncoder().encode(input);
  if (bytes.length > POW_LIMITS.payloadBytes) return bad('payload', 'Payload exceeds 1024 UTF-8 bytes.');
  return sha256Hex(bytes);
}
export function parsePowTarget(input: unknown): bigint {return target(input, 'target');}
export function targetForDifficulty(input: unknown): bigint {
  const bits = uint(input, BigInt(POW_LIMITS.maxDifficultyBits), 'difficultyBits');
  return bits > 0n ? 1n << (256n - bits) : bad('difficultyBits', 'Difficulty bits must be between 1 and 20.');
}
export function powHashValue(input: unknown): bigint {return BigInt(bytes32(input, 'hash'));}
export function powHashMeetsTarget(hash: unknown, targetInput: unknown): boolean {
  return powHashValue(hash) < parsePowTarget(targetInput);
}
/** Recompute against the caller's EXPECTED template, never trust a supplied digest. */
export function verifyPowProof(templateInput: unknown, proofInput: unknown): boolean {
  try {
    const template = parseTemplate(templateInput), p = record(proofInput, ['nonce', 'hash'], [], 'proof');
    const nonce = uint(p.nonce, POW_UINT64_MAX, 'proof.nonce'), claimed = bytes32(p.hash, 'proof.hash');
    const actual = sha256Hex(encode(template, nonce));
    return claimed === actual && powHashValue(actual) < template.target;
  } catch (error) {if (error instanceof PowInputError) return false; throw error;}
}

export type PowSearchStatus = 'ready' | 'searching' | 'found' | 'exhausted' | 'cancelled';
export interface PowSearchProgress {
  readonly status: PowSearchStatus;
  readonly startNonce: bigint;
  /** First UNTRIED nonce, even for a terminal job; null after uint64 max. */
  readonly nextNonce: bigint | null;
  readonly attempts: number;
  /** Unspent budget, not permission to resume a terminal/cancelled session. */
  readonly remainingAttempts: number;
  readonly lastAttempt: PowProof | null;
  readonly solution: PowProof | null;
  readonly exhaustionReason: 'attempt-budget' | 'nonce-space' | null;
}
export interface PowBatchResult {readonly attemptedThisBatch: number; readonly progress: PowSearchProgress}
export interface PowSearch {
  readonly template: PowTemplate; readonly maxAttempts: number;
  snapshot(): PowSearchProgress;
  /** 1..256 attempts. No implicit continuation or scheduling. */
  step(batchAttempts?: unknown): PowBatchResult;
  /** Terminal cancellation between steps; idempotent after any terminal state. */
  cancel(): PowSearchProgress;
}

/** Request: {template, startNonce, maxAttempts?}. No nonce is silently defaulted.
 * The half-open range [startNonce,startNonce+maxAttempts) must fit uint64 space.
 * The default TOTAL job budget is 4096; no step may exceed 256 or the remainder.
 * State stays in this closure, so ordinary callers cannot forge counters/cursors,
 * accidentally replay a returned cursor, mutate the template, or bypass the cap.
 * Creating a new job is always an explicit new bounded operation, not a global
 * CPU/security quota. Do not serialize/reconstruct these closures as checkpoints.
 */
export function createPowSearch(input: unknown): PowSearch {
  const v = record(input, ['template', 'startNonce'], ['maxAttempts'], 'search'), template = parseTemplate(v.template);
  const startNonce = uint(v.startNonce, POW_UINT64_MAX, 'startNonce');
  const budget = Object.hasOwn(v, 'maxAttempts') ? uint(v.maxAttempts, BigInt(POW_LIMITS.maxAttempts), 'maxAttempts') : BigInt(POW_LIMITS.defaultAttempts);
  if (!budget) return bad('maxAttempts', 'Attempt budget must be between 1 and 100000.');
  if (startNonce + budget > POW_UINT64_MAX + 1n) return bad('search.range', 'Search range exceeds uint64 nonce space.');
  const maxAttempts = Number(budget), bytes = encode(template, startNonce);
  let cursor = startNonce, attempts = 0, status: PowSearchStatus = 'ready';
  let lastAttempt: PowProof | null = null, solution: PowProof | null = null;
  const terminal = () => status === 'found' || status === 'exhausted' || status === 'cancelled';
  const snapshot = (): PowSearchProgress => Object.freeze({status, startNonce,
    nextNonce: cursor <= POW_UINT64_MAX ? cursor : null, attempts, remainingAttempts: maxAttempts - attempts, lastAttempt, solution,
    exhaustionReason: status === 'exhausted' ? cursor > POW_UINT64_MAX ? 'nonce-space' : 'attempt-budget' : null});
  return Object.freeze({template, maxAttempts, snapshot,
    step(batchAttempts: unknown = POW_LIMITS.batchAttempts): PowBatchResult {
      const size = uint(batchAttempts, BigInt(POW_LIMITS.batchAttempts), 'batchAttempts');
      if (!size) return bad('batchAttempts', 'Batch size must be between 1 and 256.');
      let attemptedThisBatch = 0;
      if (!terminal()) {
        const count = Math.min(Number(size), maxAttempts - attempts);
        status = 'searching';
        for (let i = 0; i < count; i++) {
          writeBigEndian(bytes, 123, 8, cursor);
          const hash = sha256Hex(bytes);
          lastAttempt = Object.freeze({nonce: cursor, hash});
          attempts++; attemptedThisBatch++; cursor++;
          if (powHashValue(hash) < template.target) {solution = lastAttempt; status = 'found'; break;}
        }
        if (status !== 'found' && attempts === maxAttempts) status = 'exhausted';
      }
      return Object.freeze({attemptedThisBatch, progress: snapshot()});
    },
    cancel(): PowSearchProgress {if (!terminal()) status = 'cancelled'; return snapshot();},
  });
}
