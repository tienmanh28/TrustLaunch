import {Buffer} from 'node:buffer';
import type {Hex} from 'viem';

export const MAX_STORED_CURSOR_BYTES = 4096;
const MAX_BLOCK = '9007199254740991';
function invalid(): never {throw new Error('Invalid stored indexer cursor');}
function safeDigits(digits: string): string {
  const value = digits.replace(/^0+/, '') || '0';
  if (value.length > MAX_BLOCK.length || value.length === MAX_BLOCK.length && value > MAX_BLOCK) invalid();
  return value;
}
function decimalString(value: string): string {
  if (!value || [...value].some(char => char < '0' || char > '9')) invalid();
  return safeDigits(value);
}

// This regex validates ONE token isolated by the structural parser below.
// No JSON number is passed to Number/JSON.parse before its exact value is known.
function numberToken(token: string): string {
  const match = /^(-?)(0|[1-9][0-9]*)(?:\.([0-9]+))?(?:[eE]([+-]?)([0-9]+))?$/.exec(token);
  if (!match || match[0] !== token) return invalid();
  const fraction = match[3] || '';
  let digits = (match[2] + fraction).replace(/^0+/, '');
  // True zero, including numeric -0, retains its historical block-zero meaning.
  // A nonzero coefficient never takes this path, even with a huge exponent.
  if (!digits) return '0';
  if (match[1] === '-') return invalid();
  const exponentDigits = (match[5] || '').replace(/^0+/, '');
  // Input is <=4096 bytes. An exponent with >4 significant digits cannot
  // cancel the bounded coefficient/fraction into a nonzero safe integer.
  if (exponentDigits.length > 4) return invalid();
  let exponent = 0;
  for (const char of exponentDigits) exponent = exponent * 10 + char.charCodeAt(0) - 48;
  if (match[4] === '-') exponent = -exponent;
  const shift = exponent - fraction.length;
  if (shift < 0) {
    const cut = digits.length + shift;
    if (cut <= 0 || /[1-9]/.test(digits.slice(cut))) return invalid();
    digits = digits.slice(0, cut);
  } else {
    if (digits.length + shift > MAX_BLOCK.length) return invalid();
    digits += '0'.repeat(shift);
  }
  return safeDigits(digits);
}

// Dedicated grammar for the flat {block, hash} storage schema. It deliberately
// rejects unknown/nested fields and duplicate decoded keys, without recursion.
// Native JSON.parse is used only for isolated JSON STRING tokens (escapes).
export function parseStoredCursor(raw: unknown): {block: bigint; hash: Hex} {
  if (typeof raw !== 'string' || raw.length > MAX_STORED_CURSOR_BYTES
    || Buffer.byteLength(raw, 'utf8') > MAX_STORED_CURSOR_BYTES) return invalid();
  let position = 0;
  const whitespace = () => {
    while (position < raw.length && ' \t\r\n'.includes(raw[position])) position++;
  };
  const expect = (char: string) => {
    whitespace();
    if (raw[position++] !== char) invalid();
  };
  const string = (): string => {
    whitespace();
    const start = position;
    if (raw[position++] !== '"') return invalid();
    while (position < raw.length) {
      const char = raw[position++];
      if (char === '"') {
        try {return JSON.parse(raw.slice(start, position)) as string;}
        catch {return invalid();}
      }
      if (char === '\\') position++; // Native parser validates the escaped token.
    }
    return invalid();
  };
  expect('{');
  const seen = new Set<string>();
  let block: string | undefined, hash: string | undefined;
  for (let field = 0; field < 2; field++) {
    if (field) expect(',');
    const key = string();
    if (seen.has(key) || key !== 'block' && key !== 'hash') return invalid();
    seen.add(key);
    expect(':');
    whitespace();
    if (key === 'hash') hash = string();
    else if (raw[position] === '"') block = decimalString(string());
    else {
      const start = position;
      while (position < raw.length && !' \t\r\n,}'.includes(raw[position])) position++;
      block = numberToken(raw.slice(start, position));
    }
  }
  expect('}');
  whitespace();
  if (position !== raw.length || block === undefined || hash === undefined
    || hash.length !== 66 || !/^0x[0-9a-fA-F]{64}$/.test(hash)) return invalid();
  return {block: BigInt(block), hash: hash as Hex};
}
