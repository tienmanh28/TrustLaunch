import {keccak256, type Hex} from 'viem';
import {messages} from '../i18n';

const t = () => messages('core').evidenceFile;

export const MAX_EVIDENCE_FILE_BYTES = 1_000_000;

export interface EvidenceFile {
  name: string;
  byteLength: number;
  hash: Hex;
  preview: string;
}

// Commit to the original file bytes, never a textarea's normalized representation.
export function prepareEvidenceFile(name: string, bytes: Uint8Array): EvidenceFile {
  if (bytes.length === 0 || bytes.length > MAX_EVIDENCE_FILE_BYTES) {
    throw new Error(t().size);
  }
  let preview: string;
  try { preview = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes); }
  catch { throw new Error(t().notText); }
  return {name, byteLength: bytes.length, hash: keccak256(bytes), preview};
}
