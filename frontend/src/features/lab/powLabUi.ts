/** Small bounded adapters around the approved model; no nonce loop on the main thread. */
import {bytesToHex, type Hex} from 'viem';
import {createPowSearch, encodePowHeader, hashPowHeader, hashPowPayload, parsePowTarget, POW_UINT64_MAX,
  PowInputError, powHashValue, targetForDifficulty, verifyPowProof, type PowProof, type PowSearchProgress, type PowTemplate} from './powModel';

export interface PowForm {payload: string; previousHash: string; height: string; startNonce: string; difficultyBits: string; maxAttempts: string}
export interface PowTamperForm {nonce: string; previousHash: string; payloadHash: string; target: string}
export const createPowForm = (): PowForm => ({payload: 'abc', previousHash: '0x' + '00'.repeat(32), height: '1', startNonce: '0', difficultyBits: '8', maxAttempts: '4096'});
export function powPreset(name: 'reference' | 'exhausted' | 'controls' | 'boundary'): PowForm {
  const form = createPowForm();
  if (name === 'exhausted') form.maxAttempts = '376';
  if (name === 'controls') {form.difficultyBits = '20'; form.maxAttempts = '100000';}
  if (name === 'boundary') {form.startNonce = '18446744073709551615'; form.maxAttempts = '1';}
  return form;
}
export const powHex256 = (value: bigint) => ('0x' + value.toString(16).padStart(64, '0')) as Hex;
export interface PreparedPow {
  template: PowTemplate; startNonce: bigint; maxAttempts: number; difficultyBits: number; probabilityDenominator: bigint;
  targetHex: Hex; headerHex: Hex; initialHash: Hex; initialProgress: PowSearchProgress;
}
export function preparePowForm(input: unknown): PreparedPow {
  const keys = ['payload', 'previousHash', 'height', 'startNonce', 'difficultyBits', 'maxAttempts'];
  if (!input || typeof input !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(input))
    || Reflect.ownKeys(input).length !== keys.length || keys.some(k => !Object.hasOwn(input, k)
    || !('value' in Object.getOwnPropertyDescriptor(input, k)!) || typeof (input as Record<string, unknown>)[k] !== 'string')) throw new PowInputError('form', 'Expected the bounded text fields.');
  const form = input as PowForm, target = targetForDifficulty(form.difficultyBits), payloadHash = hashPowPayload(form.payload);
  const session = createPowSearch({template: {previousHash: form.previousHash, payloadHash, target, height: form.height}, startNonce: form.startNonce, maxAttempts: form.maxAttempts});
  const initialProgress = session.snapshot(), header = {...session.template, nonce: initialProgress.startNonce};
  return {template: session.template, startNonce: initialProgress.startNonce, maxAttempts: session.maxAttempts,
    difficultyBits: Number(BigInt(form.difficultyBits)), probabilityDenominator: 1n << BigInt(form.difficultyBits),
    targetHex: powHex256(target), headerHex: bytesToHex(encodePowHeader(header)), initialHash: hashPowHeader(header), initialProgress};
}
export function powInputError(error: unknown): {path: string; message: string} {
  const path = error instanceof PowInputError ? error.path : 'form';
  const message = path === 'payload' ? 'Payload cần UTF-8 hợp lệ, tối đa 1024 bytes; không thay thế surrogate lỗi.'
    : /Hash/.test(path) ? 'Hash cần đúng 32 byte hex (0x và 64 ký tự hex).'
      : /difficulty/.test(path) ? 'Difficulty bits phải là số nguyên từ 1 đến 20.'
        : /maxAttempts/.test(path) ? 'Budget phải là số nguyên từ 1 đến 100000 attempts.'
          : /range/.test(path) ? 'Start nonce + budget vượt miền uint64; giảm budget hoặc start nonce.'
            : /target/.test(path) ? 'Target cần số nguyên từ 1 đến 2²⁵⁶ − 1; có thể dùng canonical hex quantity.'
              : /nonce|Nonce|height/.test(path) ? 'Nonce/height cần số nguyên uint64; dùng chuỗi để giữ chính xác, không số âm hoặc float.'
                : 'Dữ liệu không hợp lệ trong phạm vi model. Hãy kiểm tra lại các trường.';
  return {path, message};
}
export type PowCommand = {type: 'START'; jobId: number; form: PowForm} | {type: 'PAUSE' | 'RESUME' | 'CANCEL'; jobId: number};
export type PowEvent = {type: 'RUNNING' | 'PROGRESS' | 'PAUSED' | 'FOUND' | 'EXHAUSTED' | 'CANCELLED'; jobId: number; progress: PowSearchProgress; reason?: 'user' | 'time-budget'}
  | {type: 'INPUT_ERROR'; jobId: number; error: {path: string; message: string}}
  | {type: 'WORKER_ERROR'; jobId: number};
export const powTerminal = (type: PowEvent['type']) => ['FOUND', 'EXHAUSTED', 'CANCELLED', 'INPUT_ERROR', 'WORKER_ERROR'].includes(type);

/** Verify counters, last candidate and FOUND against the captured input. One hash,
 * never replay the search history on the UI thread. Instance/job guards live in UI. */
export function validatePowEvent(event: PowEvent, prepared: PreparedPow, previousAttempts: number): void {
  if (event.type === 'INPUT_ERROR') {
    if (!event.error || typeof event.error.message !== 'string' || event.error.message.length > 240 || typeof event.error.path !== 'string' || event.error.path.length > 100) throw Error('Invalid error');
    return;
  }
  if (event.type === 'WORKER_ERROR') return;
  if (!['RUNNING', 'PROGRESS', 'PAUSED', 'FOUND', 'EXHAUSTED', 'CANCELLED'].includes(event.type)) throw Error('Unknown event');
  const p = event.progress;
  if (!p || !Number.isSafeInteger(p.attempts) || p.attempts < previousAttempts || p.attempts > prepared.maxAttempts
    || p.remainingAttempts !== prepared.maxAttempts - p.attempts || p.startNonce !== prepared.startNonce) throw Error('Invalid counters');
  const next = prepared.startNonce + BigInt(p.attempts);
  if (p.nextNonce !== (next <= POW_UINT64_MAX ? next : null)) throw Error('Invalid cursor');
  if (p.attempts === 0) {if (p.lastAttempt !== null) throw Error('Unexpected candidate');}
  else if (!p.lastAttempt || p.lastAttempt.nonce !== next - 1n || hashPowHeader({...prepared.template, nonce: p.lastAttempt.nonce}) !== p.lastAttempt.hash) throw Error('Invalid candidate');
  const status = event.type === 'FOUND' ? 'found' : event.type === 'EXHAUSTED' ? 'exhausted' : event.type === 'CANCELLED' ? 'cancelled' : null;
  if (status ? p.status !== status : !['ready', 'searching'].includes(p.status)) throw Error('Invalid status');
  if (event.type === 'FOUND') {
    if (!p.solution || p.attempts < 1 || p.solution.nonce !== p.lastAttempt?.nonce || p.solution.hash !== p.lastAttempt?.hash
      || !verifyPowProof(prepared.template, p.solution)) throw Error('Unverified solution');
  } else if (p.solution !== null) throw Error('Unexpected proof');
  const reason = event.type === 'EXHAUSTED' ? next > POW_UINT64_MAX ? 'nonce-space' : 'attempt-budget' : null;
  if (p.exhaustionReason !== reason || event.type === 'EXHAUSTED' && p.attempts !== prepared.maxAttempts) throw Error('False exhaustion');
}
export function createPowTamper(template: PowTemplate, proof: PowProof): PowTamperForm {
  return {nonce: proof.nonce.toString(), previousHash: template.previousHash, payloadHash: template.payloadHash, target: template.target.toString()};
}
export function verifyPowTamper(original: PowTemplate, claimed: PowProof, form: PowTamperForm) {
  const target = parsePowTarget(form.target);
  const session = createPowSearch({template: {...original, previousHash: form.previousHash, payloadHash: form.payloadHash, target}, startNonce: form.nonce, maxAttempts: 1});
  const template = session.template, nonce = session.snapshot().startNonce, hash = hashPowHeader({...template, nonce});
  return {nonce, hash, targetHex: powHex256(target), headerHex: bytesToHex(encodePowHeader({...template, nonce})),
    hashValue: powHashValue(hash), target, valid: verifyPowProof(template, {nonce, hash}), originalMatches: verifyPowProof(template, {nonce, hash: claimed.hash})};
}
export function flipPowHash(hash: string): string {
  return '0x' + (Number.parseInt(hash.slice(2, 4), 16) ^ 1).toString(16).padStart(2, '0') + hash.slice(4);
}
