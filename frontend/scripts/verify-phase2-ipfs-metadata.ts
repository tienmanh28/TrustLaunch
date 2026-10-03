import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {keccak256} from 'viem';
import {verifyProjectMetadata} from '../src/blockchain/registry';

const files = [
  {name: 'project-a-v1.json', flag: '--cid-a'},
  {name: 'project-b-v1.json', flag: '--cid-b'},
] as const;
const directory = resolve(import.meta.dirname, '../../docs/metadata/phase2-sepolia');
const cids = files.map(({flag}) => {
  const index = process.argv.indexOf(flag);
  return index < 0 ? undefined : process.argv[index + 1];
});
if (cids.some(Boolean) && !cids.every(Boolean)) throw new Error('Provide both --cid-a and --cid-b, or neither for local-only check');
if (cids.some(cid => cid && !/^(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(cid))) {
  throw new Error('CID must be a plain CIDv1 Base32 or CIDv0 Base58 string, without path or gateway URL');
}

for (const [index, {name}] of files.entries()) {
  const local = new Uint8Array(readFileSync(resolve(directory, name)));
  const hash = keccak256(local);
  const metadata = verifyProjectMetadata(local, hash);
  const canonical = new TextEncoder().encode(JSON.stringify(metadata));
  if (!Buffer.from(local).equals(Buffer.from(canonical))) {
    throw new Error(`${name} is not the exact no-newline canonical JSON.stringify byte sequence`);
  }
  const result: Record<string, unknown> = {file: name, bytes: local.length, keccak256: hash,
    title: metadata.title, criteria: metadata.milestones.map(item => item.criteria), status: 'LOCAL_ONLY'};
  const cid = cids[index];
  if (cid) {
    const gateways = ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/'];
    for (const gateway of gateways) {
      const response = await fetch(`${gateway}${cid}`, {signal: AbortSignal.timeout(15_000)});
      if (!response.ok) throw new Error(`${name}: ${gateway} returned HTTP ${response.status}`);
      const publicBytes = new Uint8Array(await response.arrayBuffer());
      if (!Buffer.from(publicBytes).equals(Buffer.from(local)) || keccak256(publicBytes) !== hash) {
        throw new Error(`${name}: public bytes or hash differ at ${gateway}`);
      }
    }
    result.cid = cid;
    result.uri = `ipfs://${cid}`;
    result.status = 'PUBLIC_BYTES_VERIFIED_ON_TWO_GATEWAYS';
  }
  console.log(JSON.stringify(result));
}
