import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {keccak256} from 'viem';

const files = ['milestone-0-report-v1.md', 'milestone-1-report-v1.md'] as const;
const flags = ['--cid-0', '--cid-1'] as const;
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const cids = flags.map(flag => process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : undefined);
if (cids.some(Boolean) && !cids.every(Boolean)) throw new Error('Provide both --cid-0 and --cid-1 for public readback');
const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
function base32(data: Uint8Array): string {
  let bits = 0, value = 0, out = '';
  for (const byte of data) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { out += alphabet[(value >>> (bits -= 5)) & 31]; }
  }
  if (bits) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}
for (let i = 0; i < files.length; i++) {
  const bytes = new Uint8Array(readFileSync(resolve(root, files[i])));
  const content = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
  const criterion = `Publish the Phase 2 project B milestone ${i + 1} report`;
  if (!content.includes(`Criterion: ${criterion}.`)) throw new Error(`${files[i]}: canonical criterion mismatch`);
  const digest = createHash('sha256').update(bytes).digest();
  const localCid = `b${base32(new Uint8Array([1, 0x55, 0x12, 0x20, ...digest]))}`;
  const result: Record<string, unknown> = {file: files[i], bytes: bytes.length, keccak256: keccak256(bytes),
    localRawCid: localCid, status: 'LOCAL_BYTES_ONLY'};
  const cid = cids[i];
  if (cid) {
    if (cid !== localCid) throw new Error(`${files[i]}: submitted CID does not match exact local bytes`);
    for (const gateway of ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/']) {
      const response = await fetch(`${gateway}${cid}`, {signal: AbortSignal.timeout(15000)});
      if (!response.ok) throw new Error(`${files[i]}: ${gateway} HTTP ${response.status}`);
      const remote = new Uint8Array(await response.arrayBuffer());
      if (!Buffer.from(remote).equals(Buffer.from(bytes)) || keccak256(remote) !== result.keccak256) {
        throw new Error(`${files[i]}: public bytes/hash mismatch at ${gateway}`);
      }
    }
    result.uri = `ipfs://${cid}`;
    result.status = 'PUBLIC_BYTES_VERIFIED_ON_TWO_GATEWAYS';
  }
  console.log(JSON.stringify(result));
}
