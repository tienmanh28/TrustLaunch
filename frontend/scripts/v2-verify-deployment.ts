/** Read-only check of a v2 deployment through two RPCs, at a finalized block:
 * runtime bytecode (with every immutable) equals a clean local build, links are correct, projectCount() is 0.
 *   bun run v2:verify-deployment -- --chain <id> [--manifest <file>] [--allow-projects] [--fork-rpc <loopback url>] */
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {encodeDeployData, encodeFunctionData, getAddress, getContractAddress, keccak256, type Address, type Hex} from 'viem';
import {coreLinks, decodeRead, isLoopback, meets, nftLinks, type Artifacts, type ChainConfig, type ContractName, type Expectation, type PlanContext} from '../src/preflight/v2Deploy';
import type {Rpc, Verification} from '../src/preflight/v2Queue';
import {DEPLOYMENTS, httpRpc, json, loadArtifacts, loadChain, loadDemo, parseArgs, readJson, requirePins, startAnvil} from './v2-common';
import {CONTRACT_KEYS, type Manifest} from './v2-manifest';

const num = (v: Hex) => Number(BigInt(v));
/** Replay the two deployments on an empty local chain with the same chain id, sender and nonces. The result is what the chain must
 * hold, immutables included, without trusting any value read from the chain. */
export async function expectedRuntime(chainId: number, chain: ChainConfig, artifacts: Artifacts, nonces: {core: number; nft: number}, tokenCode: Hex) {
  const anvil = await startAnvil(['--chain-id', String(chainId), '--gas-limit', '300000000', '--hardfork', 'prague']);
  try {
    const rpc = httpRpc(anvil.url), deployer = getAddress(chain.roles.deployer.address), token = getAddress(chain.fundingToken);
    await rpc.call('anvil_setCode', [token, tokenCode]); await rpc.call('anvil_setBalance', [deployer, '0x56bc75e2d63100000']); await rpc.call('anvil_impersonateAccount', [deployer]);
    const deploy = async (nonce: number, data: Hex) => {
      await rpc.call('anvil_setNonce', [deployer, `0x${nonce.toString(16)}`]);
      const hash = await rpc.call<Hex>('eth_sendTransaction', [{from: deployer, data, gas: '0x8f0d180'}]);
      let receipt: {status: Hex; contractAddress: Address; gasUsed: Hex} | null = null;
      for (let i = 0; !receipt && i < 100; i++) {receipt = await rpc.call('eth_getTransactionReceipt', [hash]); if (!receipt) await new Promise(done => setTimeout(done, 50));} // Anvil mines just after it answers
      if (receipt?.status !== '0x1') throw Error(`Deploy mẫu trên Anvil cục bộ thất bại: ${receipt ? `status ${receipt.status}, gas ${num(receipt.gasUsed)}` : 'không có receipt'}`);
      return getAddress(receipt.contractAddress);
    };
    const helper = await deploy(nonces.core, encodeDeployData({...artifacts.V2CoreDeployment, args: [token]}));
    const registry = getContractAddress({from: helper, nonce: 1n}), coordinator = getContractAddress({from: helper, nonce: 2n}), staking = getContractAddress({from: coordinator, nonce: 1n});
    const nft = await deploy(nonces.nft, encodeDeployData({...artifacts.CredentialNFT, args: [coordinator]}));
    const addresses = {v2CoreDeployment: helper, projectRegistry: registry, reviewCoordinator: coordinator, reviewerStaking: staking, credentialNFT: nft};
    const code = Object.fromEntries(await Promise.all(Object.entries(addresses).map(async ([k, a]) => [k, await rpc.call<Hex>('eth_getCode', [a, 'latest'])]))) as Record<keyof typeof addresses, Hex>;
    const policyHash = await rpc.call<Hex>('eth_call', [{to: coordinator, data: encodeFunctionData({abi: artifacts.ReviewCoordinator.abi, functionName: 'policyHash'})}, 'latest']);
    return {addresses, code, policyHash};
  } finally {anvil.stop();}
}

export type VerifyReport = Verification & {block?: number; policyHash?: Hex; projectCount?: number; runtime?: Record<string, {address: Address; bytes: number; keccak256: Hex}>; checks?: string[]};
export async function verifyDeployment(d: {chainId: number; chain: ChainConfig; rpcs: Rpc[]; artifacts: Artifacts; manifest: Manifest; allowProjects?: boolean}): Promise<VerifyReport> {
  const {manifest: m, rpcs, artifacts, chain} = d, both = <T>(method: string, params: unknown[] = []) => Promise.all(rpcs.map(r => r.call<T>(method, params)));
  if (rpcs.length !== 2) throw Error('Cần đúng hai RPC');
  if (m.chainId !== d.chainId || (await both<Hex>('eth_chainId')).some(id => num(id) !== d.chainId)) throw Error('Sai chain id');
  const heads = (await both<{number: Hex}>('eth_getBlockByNumber', ['finalized', false])).map(b => num(b.number));
  const deployed = Math.max(...Object.values(m.contracts).map(c => c.blockNumber)), block = Math.min(...heads), tag = `0x${block.toString(16)}`;
  if (block < deployed) return {status: 'WAITING', detail: `Chờ block ${deployed} thành finalized (đang ở ${block}, thường mất khoảng 15 phút).`};
  const errors: string[] = [], checks: string[] = [];
  const check = (ok: boolean, text: string) => {(ok ? checks : errors).push(text);};
  const hashes = await both<{hash: Hex}>('eth_getBlockByNumber', [tag, false]); check(hashes[0].hash === hashes[1].hash, `hai RPC cùng block finalized ${block}`);

  const inputs: Record<string, Hex> = {core: encodeDeployData({...artifacts.V2CoreDeployment, args: [getAddress(chain.fundingToken)]}), credentialNFT: encodeDeployData({...artifacts.CredentialNFT, args: [m.contracts.reviewCoordinator.address]})};
  for (const [key, tx] of Object.entries(m.transactions)) for (const [i, seen] of (await both<{input: Hex; from: string; nonce: Hex; to: string | null} | null>('eth_getTransactionByHash', [tx.hash])).entries())
    check(!!seen && !seen.to && seen.input.toLowerCase() === inputs[key].toLowerCase() && seen.from.toLowerCase() === m.deployer.toLowerCase() && num(seen.nonce) === tx.nonce, `${rpcs[i].name}: giao dịch ${key} đúng initcode, ví và nonce`);

  const tokenCode = (await both<Hex>('eth_getCode', [chain.fundingToken, tag])); check(tokenCode[0] === tokenCode[1] && tokenCode[0] !== '0x', 'token có code giống nhau trên hai RPC');
  const expected = await expectedRuntime(d.chainId, chain, artifacts, {core: m.transactions.core.nonce, nft: m.transactions.credentialNFT.nonce}, tokenCode[0]);
  const runtime: VerifyReport['runtime'] = {};
  for (const [key, name] of CONTRACT_KEYS) {
    const address = m.contracts[key].address; check(address === expected.addresses[key], `${name} đúng địa chỉ suy ra từ ví và nonce`);
    for (const [i, code] of (await both<Hex>('eth_getCode', [address, tag])).entries()) check(code === expected.code[key], `${rpcs[i].name}: runtime ${name} khớp từng byte với bản build, gồm mọi immutable`);
    runtime[key] = {address, bytes: (expected.code[key].length - 2) / 2, keccak256: keccak256(expected.code[key])};
  }
  const c: PlanContext = {chain, artifacts, demo: loadDemo().demo, timestamp: 0, values: {helper: m.contracts.v2CoreDeployment.address, registry: m.contracts.projectRegistry.address,
    coordinator: m.contracts.reviewCoordinator.address, staking: m.contracts.reviewerStaking.address, nft: m.contracts.credentialNFT.address}};
  const read = async (e: Expectation) => (await both<Hex>('eth_call', [{to: e.to, data: encodeFunctionData({abi: artifacts[e.contract].abi, functionName: e.fn, args: e.args ?? []})}, tag])).map(raw => decodeRead(artifacts, e, raw));
  const policy: Expectation = {label: 'ReviewCoordinator.policyHash', contract: 'ReviewCoordinator', to: c.values.coordinator!, fn: 'policyHash', expected: expected.policyHash};
  for (const e of [...coreLinks(c), ...nftLinks(c), policy]) for (const [i, actual] of (await read(e)).entries()) check(meets(e, actual), `${rpcs[i].name}: ${e.label} = ${actual}${meets(e, actual) ? '' : `, cần ${e.expected}`}`);

  const at = (contract: ContractName, to: string, fn: string, args: unknown[] = [], field?: string) => read({label: `${contract}.${fn}`, contract, to, fn, args, field, expected: ''});
  const counts = (await at('ProjectRegistry', c.values.registry!, 'projectCount')).map(Number), projectCount = Math.max(...counts);
  check(counts[0] === counts[1] && (projectCount === 0 || !!d.allowProjects), `projectCount() = ${counts.join(' và ')}`);
  // Atomic deployment makes foreign projects harmless; with --allow-projects each one must still prove its enrollment binding.
  if (projectCount > 0 && d.allowProjects) for (let i = 0; i < projectCount; i++) {
    const [id] = await at('ProjectRegistry', c.values.registry!, 'projectIdAt', [BigInt(i)]), [escrow] = await at('ProjectRegistry', c.values.registry!, 'getProject', [id], 'escrow');
    const [reviewer] = await at('MilestoneEscrow', escrow, 'reviewer'), [bound] = await at('MilestoneEscrow', escrow, 'enrollmentRegistry');
    check(getAddress(reviewer) !== c.values.coordinator || getAddress(bound) === c.values.registry, `dự án ${id} gắn đúng Registry`);
  }
  return {status: errors.length ? 'FAILED' : 'OK', detail: errors.length ? errors.join('; ') : `${checks.length} phép kiểm khớp tại block finalized ${block}`, block, policyHash: expected.policyHash, projectCount, runtime, checks};
}

async function main() {
  const args = parseArgs(process.argv.slice(2), ['allow-projects'], ['chain', 'manifest', 'fork-rpc']), {chainId, chain} = loadChain(args.chain), artifacts = loadArtifacts();
  requirePins(artifacts);
  const fork = args['fork-rpc'] as string | undefined; if (fork && !isLoopback(fork)) throw Error('--fork-rpc phải là http://127.0.0.1:<cổng>');
  const manifest = readJson<Manifest>(resolve((args.manifest as string | undefined) ?? resolve(DEPLOYMENTS, `${chainId}/v2.json`)));
  const report = await verifyDeployment({chainId, chain, artifacts, manifest, rpcs: (fork ? [fork, fork] : chain.rpcs.slice(0, 2)).map(u => httpRpc(u)), allowProjects: !!args['allow-projects']});
  console.log(json(report)); if (report.status !== 'OK') process.exitCode = 1;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(cause => {console.error(`DỪNG: ${cause instanceof Error ? cause.message : cause}`); process.exit(1);});
