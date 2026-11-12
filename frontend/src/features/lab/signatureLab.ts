/**
 * P6-SIG-01: offline EIP-712 / EOA learning model. No signing, I/O or wallet.
 * Hashing/encoding and secp256k1 recovery are provided by the existing viem.
 * https://eips.ethereum.org/EIPS/eip-712
 *
 * The lab requires name/version/chainId/verifyingContract, in canonical domain
 * field order. An optional explicit EIP712Domain schema must match that order.
 * Other domain fields, recursive type definitions and domain-only messages are
 * outside this MVP; reject them rather than hash a silently altered document.
 * Supported values: EIP-712 scalars, acyclic structs, fixed/dynamic arrays.
 * Integer inputs: bigint, safe integer number, or decimal string; never float.
 * Strings preserve exact UTF-8 (no trim/normalization); reject lone surrogates.
 * Bounds below are lab workload limits, not restrictions of EIP-712 itself.
 *
 * Signatures are 65-byte r || s || v, v = 0/1/27/28. Recovery accepts valid
 * high-s signatures too: EIP-712 does not require a unique signature encoding.
 * This is EOA recovery only, without ERC-1271/4337 or contract authorization.
 * A recoverable signature for another address does NOT verify the expected
 * signer. Nor does a matching signer establish application authorization.
 *
 * Policy is a SEPARATE, stateless illustration: signed top-level uint256 nonce
 * and deadline, caller-supplied expectedNonce and now (Unix seconds). Inclusive
 * deadline: now <= deadline. No clock, nonce consumption/persistence or automatic
 * replay protection. Repeating the same inputs repeats the same acceptance.
 */
import {getAddress, hashDomain, hashStruct, hashTypedData, isAddress, parseSignature, recoverAddress,
  type Address, type Hex} from 'viem';

export const SIGNATURE_LAB_LIMITS = Object.freeze({types: 16, fields: 32, depth: 8,
  arrayLength: 256, values: 1024, valueBytes: 1024, totalBytes: 16_384});
const DOMAIN_FIELDS = [{name: 'name', type: 'string'}, {name: 'version', type: 'string'},
  {name: 'chainId', type: 'uint256'}, {name: 'verifyingContract', type: 'address'}] as const;
const reserved = new Set(['__proto__', 'constructor', 'prototype']);
const own = (object: object, key: string) => Object.hasOwn(object, key);

export class SignatureLabInputError extends TypeError {
  constructor(public readonly path: string, message: string) {
    super(path + ': ' + message); this.name = 'SignatureLabInputError';
  }
}
const bad = (path: string, message: string): never => {throw new SignatureLabInputError(path, message);};

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return bad(path, 'Expected a plain data object.');
  }
  if (Reflect.ownKeys(value).some(key => typeof key !== 'string' || reserved.has(key)
    || !('value' in Object.getOwnPropertyDescriptor(value, key)!))) return bad(path, 'Unsupported object property.');
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, expected: readonly string[], path: string) {
  const actual = Object.getOwnPropertyNames(value);
  if (actual.length !== expected.length || expected.some(key => !own(value, key))) bad(path, 'Missing or unexpected fields.');
}
function identifier(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length > 64 || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(value) || reserved.has(value)) {
    return bad(path, 'Invalid identifier.');
  }
  return value;
}
function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.length > SIGNATURE_LAB_LIMITS.valueBytes) return bad(path, 'Expected bounded UTF-8 text.');
  for (let i = 0; i < value.length; i++) {
    const unit = value.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) bad(path, 'Unpaired UTF-16 surrogate.');
    } else if (unit >= 0xdc00 && unit <= 0xdfff) bad(path, 'Unpaired UTF-16 surrogate.');
  }
  if (new TextEncoder().encode(value).length > SIGNATURE_LAB_LIMITS.valueBytes) bad(path, 'UTF-8 byte limit exceeded.');
  return value;
}
function integer(value: unknown, bits: number, signed: boolean, path: string): bigint {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return bad(path, 'Number must be a safe integer.');
  if (typeof value === 'string' && (value.length > 79 || !/^-?\d+$/.test(value))) return bad(path, 'Expected a decimal integer.');
  if (!['bigint', 'number', 'string'].includes(typeof value)) return bad(path, 'Expected an integer.');
  const n = BigInt(value as bigint | number | string), bound = 1n << BigInt(signed ? bits - 1 : bits);
  if (n < (signed ? -bound : 0n) || n >= bound) bad(path, 'Integer outside its declared range.');
  return n;
}
function address(value: unknown, path: string): Address {
  if (typeof value !== 'string' || !isAddress(value)) return bad(path, 'Invalid address or mixed-case checksum.');
  return getAddress(value);
}
function scalar(type: string): boolean {
  if (['address', 'bool', 'string', 'bytes'].includes(type)) return true;
  const bytes = /^bytes(\d+)$/.exec(type), int = /^(u?int)(\d+)$/.exec(type);
  return !!bytes && Number(bytes[1]) >= 1 && Number(bytes[1]) <= 32 && String(Number(bytes[1])) === bytes[1]
    || !!int && Number(int[2]) >= 8 && Number(int[2]) <= 256 && Number(int[2]) % 8 === 0 && String(Number(int[2])) === int[2];
}
function baseType(type: unknown, path: string): string {
  if (typeof type !== 'string' || type.length > 128) return bad(path, 'Invalid field type.');
  let base = type, dimensions = 0;
  while (base.endsWith(']')) {
    const match = /^(.*)\[([1-9][0-9]*|)\]$/.exec(base);
    if (!match || ++dimensions > SIGNATURE_LAB_LIMITS.depth || Number(match[2]) > SIGNATURE_LAB_LIMITS.arrayLength) {
      return bad(path, 'Invalid or excessive array dimensions.');
    }
    base = match[1];
  }
  return identifier(base, path);
}

type Document = {domain: {name: string; version: string; chainId: bigint; verifyingContract: Address};
  types: Record<string, {name: string; type: string}[]>; primaryType: string; message: Record<string, unknown>};

function parseDocument(input: unknown): Document {
  const source = record(input, 'typedData'); keys(source, ['domain', 'types', 'primaryType', 'message'], 'typedData');
  const domain = record(source.domain, 'domain'); keys(domain, DOMAIN_FIELDS.map(f => f.name), 'domain');
  const normalizedDomain = {name: text(domain.name, 'domain.name'), version: text(domain.version, 'domain.version'),
    chainId: integer(domain.chainId, 256, false, 'domain.chainId'), verifyingContract: address(domain.verifyingContract, 'domain.verifyingContract')};
  const rawTypes = record(source.types, 'types'), names = Object.keys(rawTypes);
  if (!names.length || names.length > SIGNATURE_LAB_LIMITS.types) bad('types', 'Type count outside lab limits.');
  const types: Document['types'] = Object.create(null);
  for (const name of names) {
    identifier(name, 'types');
    if (scalar(name) || /^(bytes|u?int)/.test(name)) bad('types', 'A struct cannot shadow viem scalar type names/prefixes.');
    const fields = rawTypes[name];
    if (!Array.isArray(fields) || fields.length > SIGNATURE_LAB_LIMITS.fields) return bad('types.' + name, 'Invalid or excessive field list.');
    const seen = new Set<string>(); types[name] = [];
    for (let i = 0; i < fields.length; i++) {
      const field = record(fields[i], 'types.' + name); keys(field, ['name', 'type'], 'types.' + name);
      const label = identifier(field.name, 'field.name');
      if (seen.has(label)) bad('types.' + name, 'Duplicate field name.');
      seen.add(label); baseType(field.type, 'field.type');
      types[name].push({name: label, type: field.type as string});
    }
  }
  if (own(types, 'EIP712Domain') && JSON.stringify(types.EIP712Domain) !== JSON.stringify(DOMAIN_FIELDS)) {
    bad('types.EIP712Domain', 'The lab requires its four canonical domain fields.');
  }
  types.EIP712Domain = DOMAIN_FIELDS.map(field => ({...field}));
  const primaryType = identifier(source.primaryType, 'primaryType');
  if (primaryType === 'EIP712Domain' || !own(types, primaryType)) bad('primaryType', 'Expected a declared message struct.');
  const visiting = new Set<string>(), heights = new Map<string, number>();
  function checkType(name: string): number {
    if (visiting.has(name)) return bad('types', 'Recursive types are outside this lab.');
    if (heights.has(name)) return heights.get(name)!;
    visiting.add(name); let height = 1;
    for (const field of types[name]) {
      const base = baseType(field.type, 'field.type');
      if (scalar(base)) continue;
      if (!own(types, base) || base === 'EIP712Domain') bad('field.type', 'Unknown or unsupported referenced type.');
      height = Math.max(height, 1 + checkType(base));
    }
    if (height > SIGNATURE_LAB_LIMITS.depth) bad('types', 'Type depth limit exceeded.');
    visiting.delete(name); heights.set(name, height); return height;
  }
  for (const name of Object.keys(types)) checkType(name);
  let values = 0, bytes = new TextEncoder().encode(normalizedDomain.name + normalizedDomain.version).length;
  function normalize(type: string, value: unknown, path: string, depth: number): unknown {
    if (++values > SIGNATURE_LAB_LIMITS.values || depth > SIGNATURE_LAB_LIMITS.depth) bad(path, 'Value/depth limit exceeded.');
    const array = /^(.*)\[([0-9]*)\]$/.exec(type);
    if (array) {
      if (!Array.isArray(value) || value.length > SIGNATURE_LAB_LIMITS.arrayLength || array[2] && value.length !== Number(array[2])) {
        return bad(path, 'Array does not match its declared size or lab limits.');
      }
      const result: unknown[] = [];
      for (let i = 0; i < value.length; i++) result.push(normalize(array[1], value[i], path + '[' + i + ']', depth + 1));
      return result;
    }
    if (own(types, type)) {
      const data = record(value, path); keys(data, types[type].map(f => f.name), path);
      const result: Record<string, unknown> = {};
      for (const field of types[type]) result[field.name] = normalize(field.type, data[field.name], path + '.' + field.name, depth + 1);
      return result;
    }
    if (type === 'address') return address(value, path);
    if (type === 'bool') {if (typeof value !== 'boolean') bad(path, 'Expected a boolean.'); return value;}
    const int = /^(u?int)(\d+)$/.exec(type);
    if (int) return integer(value, Number(int[2]), int[1] === 'int', path);
    let length: number;
    if (type === 'string') {value = text(value, path); length = new TextEncoder().encode(value as string).length;}
    else {
      if (typeof value !== 'string' || value.length > 2 + SIGNATURE_LAB_LIMITS.valueBytes * 2 || !/^0x(?:[a-fA-F0-9]{2})*$/.test(value)) {
        return bad(path, 'Expected bounded, even-length hex bytes.');
      }
      length = (value.length - 2) / 2;
      if (type !== 'bytes' && length !== Number(type.slice(5))) bad(path, 'Bytes length does not match its type.');
    }
    bytes += length;
    if (bytes > SIGNATURE_LAB_LIMITS.totalBytes) bad(path, 'Total payload byte limit exceeded.');
    return value;
  }
  const message = normalize(primaryType, source.message, 'message', 0) as Record<string, unknown>;
  return {domain: normalizedDomain, types, primaryType, message};
}

export interface SignatureHashes {
  domainSeparator: Hex;
  /** hashStruct(message), including its type hash; not a plain text hash. */
  messageHash: Hex;
  signingDigest: Hex;
}
function hashes(document: Document): SignatureHashes {
  const types = document.types;
  return {domainSeparator: hashDomain({domain: document.domain, types}),
    messageHash: hashStruct({data: document.message, primaryType: document.primaryType, types}),
    signingDigest: hashTypedData({...document, types})}; // Keccak(0x1901 || domainSeparator || messageHash), NOT personal_sign.
}
export function hashSignatureTypedData(input: unknown): SignatureHashes {return hashes(parseDocument(input));}

function signatureBytes(value: unknown): Hex {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]{130}$/.test(value)) return bad('signature', 'Expected 65-byte r || s || v hex.');
  if (![0, 1, 27, 28].includes(Number('0x' + value.slice(-2)))) bad('signature', 'Unsupported recovery byte.');
  return value as Hex;
}
async function recoverDigestSigner(digest: Hex, signature: Hex): Promise<Address | null> {
  try {return getAddress(await recoverAddress({hash: digest, signature: parseSignature(signature)}));}
  catch {return null;} // Well-shaped but invalid scalars/curve point; no input is logged.
}
export async function recoverSignatureSigner(input: unknown, signature: unknown): Promise<Address | null> {
  const document = parseDocument(input), encoded = signatureBytes(signature);
  return recoverDigestSigner(hashes(document).signingDigest, encoded);
}
export interface SignatureVerification extends SignatureHashes {
  status: 'valid' | 'signer-mismatch' | 'invalid-signature';
  /** Valid for this document AND expected signer, not merely a recoverable point. */
  cryptographicallyValid: boolean;
  recoveredSigner: Address | null;
  expectedSigner: Address;
}
async function verifyDocument(document: Document, signature: unknown, expected: unknown): Promise<SignatureVerification> {
  const expectedSigner = address(expected, 'expectedSigner'), encoded = signatureBytes(signature), result = hashes(document);
  const recoveredSigner = await recoverDigestSigner(result.signingDigest, encoded);
  const matches = recoveredSigner !== null && recoveredSigner === expectedSigner;
  return {...result, expectedSigner, recoveredSigner, cryptographicallyValid: matches,
    status: matches ? 'valid' : recoveredSigner ? 'signer-mismatch' : 'invalid-signature'};
}
/** Malformed input throws SignatureLabInputError; a well-shaped invalid signature returns a diagnostic result. */
export async function verifySignatureTypedData(input: unknown, signature: unknown, expectedSigner: unknown): Promise<SignatureVerification> {
  return verifyDocument(parseDocument(input), signature, expectedSigner);
}

export type SignaturePolicyReason = 'signature-not-valid' | 'nonce-used' | 'unexpected-nonce' | 'deadline-expired';
export interface SignaturePolicyResult extends SignatureVerification {
  nonceValid: boolean; deadlineValid: boolean; policyAccepted: boolean; reasons: SignaturePolicyReason[];
}
/** Pure sequential-nonce policy demonstration. It neither consumes a nonce nor persists state. */
export async function evaluateSignaturePolicy(input: unknown, signature: unknown, expectedSigner: unknown, policy: unknown): Promise<SignaturePolicyResult> {
  const document = parseDocument(input), context = record(policy, 'policy'); keys(context, ['expectedNonce', 'now'], 'policy');
  for (const name of ['nonce', 'deadline']) {
    if (!document.types[document.primaryType].some(field => field.name === name && field.type === 'uint256')) {
      bad('message.' + name, 'Policy requires a signed, top-level uint256 field.');
    }
  }
  const nonce = document.message.nonce as bigint, deadline = document.message.deadline as bigint;
  const expectedNonce = integer(context.expectedNonce, 256, false, 'policy.expectedNonce'), now = integer(context.now, 256, false, 'policy.now');
  const verification = await verifyDocument(document, signature, expectedSigner), reasons: SignaturePolicyReason[] = [];
  if (!verification.cryptographicallyValid) reasons.push('signature-not-valid');
  if (nonce !== expectedNonce) reasons.push(nonce < expectedNonce ? 'nonce-used' : 'unexpected-nonce');
  if (now > deadline) reasons.push('deadline-expired');
  return {...verification, nonceValid: nonce === expectedNonce, deadlineValid: now <= deadline,
    policyAccepted: reasons.length === 0, reasons};
}
