/** The three demo files and the values the queue will write on chain for them, taken from the calldata of the queue's own steps.
 *   bun run v2:demo-files                 print JSON
 *   bun run v2:demo-files -- --published  also download each file by CID from public gateways and compare the bytes
 * `python3 scripts/verify_demo_pins.py` (repository root) computes the CIDs without this code and compares them with this output. */
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodeFunctionData, zeroHash} from 'viem';
import {STEPS, type PlanContext} from '../src/preflight/v2Deploy';
import type {PublicFile} from '../src/preflight/v2Queue';
import {json, loadArtifacts, loadChain, loadDemo, parseArgs} from './v2-common';
import {publishedCheck} from './v2-published';

export function onChainValues() {
  const {chain} = loadChain('11155111'), artifacts = loadArtifacts(), {demo, files} = loadDemo(), a = '0x0000000000000000000000000000000000000001';
  const c: PlanContext = {chain, artifacts, demo, timestamp: 1_800_000_000, values: {helper: a, registry: a, coordinator: a, staking: a, nft: a, escrow: a, projectId: zeroHash, reviewId: zeroHash}};
  const args = (id: string) => {const step = STEPS.find(s => s.id === id)!; return decodeFunctionData({abi: artifacts[step.contract].abi, data: step.build(c).data}).args as any[];};
  const [project] = args('create-project'), [, evidenceHash, evidenceURI] = args('submit-evidence'), [, , rationaleHash] = args('record-decision');
  const chainValues: Record<string, {step: string; hash: string; uri?: string}> = {'metadata.json': {step: 'create-project', hash: project.metadataHash, uri: project.metadataURI},
    'evidence.md': {step: 'submit-evidence', hash: evidenceHash, uri: evidenceURI}, 'rationale.md': {step: 'record-decision', hash: rationaleHash}};
  return files.map(f => ({name: f.name, bytes: f.bytes.length, cid: f.cid, onChain: chainValues[f.name]}));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2), ['published'], []), rows = onChainValues(), check = publishedCheck(loadDemo().files);
  console.log(json(args.published ? await Promise.all(rows.map(async r => ({...r, published: await check(r.name as PublicFile).then(detail => ({ok: true, detail}), (e: Error) => {process.exitCode = 1; return {ok: false, detail: e.message};})}))) : rows));
}
