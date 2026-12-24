/**
 * A closed copy of the v2 stack for browser tests: a local Anvil with chain ID 11155111 on which the token and the
 * v2 contracts sit at their real Sepolia addresses (same deployer, same nonce, same initcode). Nothing leaves the
 * machine: every RPC host the page knows is answered from Anvil, and the "MetaMask" is a fake EIP-6963 provider
 * backed by Anvil impersonation, so no key exists anywhere.
 *
 * Two switches for the rehearsal before a release (never set in CI):
 * V2_FORK=1          run on a private fork of Sepolia as it is now, with the live v2 contracts; public nodes are only read.
 * V2_WALLET=wrapped  the wallet sends each call through MetaMask's DelegationManager, as the owner's wallet sometimes did. Needs V2_FORK.
 */
import type {BrowserContext, Page, Route} from '@playwright/test';
import {createPublicClient, encodeDeployData, encodeFunctionData, encodePacked, getAddress, http, keccak256, parseAbi, parseEventLogs, toBytes, type Address, type Hex} from 'viem';
import {readFileSync} from 'node:fs';
import {ROOT, loadChain, readJson, startAnvil} from '../scripts/v2-common';
import {forkSource} from '../scripts/v2-fork-source';

// Read as text: importing the module would pull in JSON files that Node refuses without import attributes.
const SEPOLIA_RPC_ENDPOINTS = readFileSync(`${ROOT}/frontend/src/blockchain/rpcTransport.ts`, 'utf8').split('SEPOLIA_RPC_ENDPOINTS = [')[1].split(']')[0].match(/https:\/\/[^']+/g)!;
const multicall3Bytecode = readFileSync(`${ROOT}/frontend/node_modules/viem/_esm/constants/contracts.js`, 'utf8').match(/multicall3Bytecode = '(0x[0-9a-f]+)'/)![1] as Hex;

type ContractFile = 'MockUSDC' | 'V2CoreDeployment' | 'ProjectRegistry' | 'ReviewCoordinator' | 'ReviewerStaking' | 'CredentialNFT' | 'MilestoneEscrow';
const artifact = (name: ContractFile) => {const a = readJson(`${ROOT}/contracts/out/${name}.sol/${name}.json`); return {abi: a.abi as any[], bytecode: a.bytecode.object as Hex};};
export const M = 1_000_000n, HOUR = 3_600, DAY = 86_400;
export const ADDRESSES = {
  usdc: '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609', registry: '0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619',
  coordinator: '0xb799944E3110574BB2D6A00dCE78B49ada914008', staking: '0x1c7691F52e918240c6c60cF42848fa2E2D9ad746', nft: '0xdaa6a38EC9AAB0b87A4279ED7219d499405eD5AF',
} as const satisfies Record<string, Address>;
const TOKEN_DEPLOYER = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce'), V2_DEPLOYER = getAddress('0x778e766f6A761914e1B5363108F4F2a3F732F008');
/** Addresses nobody holds a key for: hashes of a sentence. */
export const person = (name: string) => getAddress(`0x${keccak256(toBytes(`TrustLaunch browser test: ${name}`)).slice(-40)}`);

const FORK = process.env.V2_FORK === '1', WRAPPED = process.env.V2_WALLET === 'wrapped';
if (WRAPPED && !FORK) throw Error('V2_WALLET=wrapped needs V2_FORK=1: only Sepolia has the DelegationManager');
const DELEGATION_MANAGER = getAddress('0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3');
/** The code that the owner's accounts carry on Sepolia: an EIP-7702 pointer to MetaMask's smart-account implementation. */
const SMART_ACCOUNT = '0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b';
const redeem = parseAbi(['function redeemDelegations(bytes[] permissionContexts, bytes32[] modes, bytes[] executionCallDatas)']);
const NO_DELEGATION = `0x${'20'.padStart(64, '0')}${'0'.repeat(64)}` as Hex; // abi.encode(new Delegation[](0)): the account acts for itself
const wrap = (tx: {from: Address; to: Address; data: Hex; value?: Hex}) => ({from: tx.from, to: DELEGATION_MANAGER, data: encodeFunctionData({abi: redeem, args: [[NO_DELEGATION], [`0x${'0'.repeat(64)}`],
  [encodePacked(['address', 'uint256', 'bytes'], [tx.to, BigInt(tx.value ?? 0), tx.data])]]})});

export type V2Chain = Awaited<ReturnType<typeof startV2Chain>>;
export async function startV2Chain() {
  // Starts after the block of the real deployment, because the page asks for events from that block on.
  const anvil = await startAnvil(FORK ? ['--fork-url', (await forkSource(loadChain('11155111').chain.rpcs)).url, '--chain-id', '11155111', '--block-time', '1', '--slots-in-an-epoch', '1', '--no-storage-caching']
    : ['--chain-id', '11155111', '--number', '12398570', '--balance', '1000']);
  let id = 0;
  const rpc = async (method: string, params: unknown[] = []): Promise<any> => {
    const body = await (await fetch(anvil.url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: ++id, method, params})})).json();
    if (body.error) throw Object.assign(Error(`${method}: ${body.error.message}`), {code: body.error.code, data: body.error.data});
    return body.result;
  };
  const client = createPublicClient({transport: http(anvil.url)});
  const funded = new Set<string>();
  const wake = async (who: Address) => {if (funded.has(who)) return; funded.add(who); await rpc('anvil_setBalance', [who, '0x56bc75e2d63100000']); await rpc('anvil_impersonateAccount', [who]); if (WRAPPED) await rpc('anvil_setCode', [who, SMART_ACCOUNT]);};
  const sendRaw = async (from: Address, to: Address | undefined, data: Hex) => {
    await wake(from);
    const gas = BigInt(await rpc('eth_estimateGas', [{from, to, data}])) * 13n / 10n;
    const hash = await rpc('eth_sendTransaction', [{from, to, data, gas: `0x${gas.toString(16)}`}]) as Hex;
    const receipt = await client.waitForTransactionReceipt({hash, pollingInterval: 50});
    if (receipt.status !== 'success') throw Error(`Transaction reverted: ${hash}`);
    return receipt;
  };
  const deploy = async (from: Address, nonce: number, name: ContractFile, args: unknown[], expected?: Address) => {
    await rpc('anvil_setNonce', [from, `0x${nonce.toString(16)}`]);
    const receipt = await sendRaw(from, undefined, encodeDeployData({...artifact(name), args}));
    if (expected && getAddress(receipt.contractAddress!) !== expected) throw Error(`${name} landed at ${receipt.contractAddress}, expected ${expected}`);
  };
  try {
    if (!FORK) {
      // viem ships Multicall3 as creation code: let Anvil run it once, then copy the result to the well-known address.
      const tool = person('multicall'); await wake(tool);
      const made = await sendRaw(tool, undefined, multicall3Bytecode);
      await rpc('anvil_setCode', ['0xcA11bde05977b3631167028862bE2a173976CA11', await rpc('eth_getCode', [made.contractAddress, 'latest'])]);
      await deploy(TOKEN_DEPLOYER, 7, 'MockUSDC', [0n], ADDRESSES.usdc);
      await deploy(V2_DEPLOYER, 16, 'V2CoreDeployment', [ADDRESSES.usdc]);
      await deploy(V2_DEPLOYER, 17, 'CredentialNFT', [ADDRESSES.coordinator], ADDRESSES.nft);
    }
    for (const at of [ADDRESSES.registry, ADDRESSES.coordinator, ADDRESSES.staking]) if (await rpc('eth_getCode', [at, 'latest']) === '0x') throw Error(`No v2 contract at ${at}`);
  } catch (error) {anvil.stop(); throw error;}

  const NAMES: Record<string, ContractFile> = {[ADDRESSES.usdc]: 'MockUSDC', [ADDRESSES.registry]: 'ProjectRegistry', [ADDRESSES.coordinator]: 'ReviewCoordinator', [ADDRESSES.staking]: 'ReviewerStaking', [ADDRESSES.nft]: 'CredentialNFT'};
  const abiAt = (at: Address) => artifact(NAMES[at] ?? 'MilestoneEscrow').abi;
  const send = (from: Address, to: Address, functionName: string, args: unknown[] = []) => sendRaw(from, to, encodeFunctionData({abi: abiAt(to), functionName, args}));
  const read = <T = any>(to: Address, functionName: string, args: unknown[] = []) => client.readContract({address: to, abi: abiAt(to), functionName, args}) as Promise<T>;
  const now = async () => Number((await client.getBlock()).timestamp);
  const chain = {
    url: anvil.url, rpc, client, send, sendRaw, read, wake, now, stop: anvil.stop,
    /** Moves the chain clock. The page follows block time, so deadlines pass for it too. */
    async warp(seconds: number) {await rpc('evm_increaseTime', [seconds]); await rpc('evm_mine');},
    async tokens(who: Address) {if (await read<bigint>(ADDRESSES.usdc, 'balanceOf', [who]) < 100n * M) await send(who, ADDRESSES.usdc, 'faucet');},
    async createProject(creator: Address, slug: string, {goal = 10n, milestones = 1, metadataURI = 'https://files.example/project.json', metadataHash = keccak256(toBytes('metadata')) as Hex, criteriaHash = keccak256(toBytes('criteria')) as Hex, fundingDays = 7} = {}) {
      const funding = await now() + fundingDays * DAY;
      const receipt = await send(creator, ADDRESSES.registry, 'createProject', [{slug, metadataHash, metadataURI, reviewer: ADDRESSES.coordinator, fundingGoal: goal * M * BigInt(milestones), fundingDeadline: BigInt(funding), reviewPeriod: BigInt(2 * DAY), retryPeriod: BigInt(2 * DAY),
        milestones: Array.from({length: milestones}, (_, i) => ({allocation: goal * M, submissionDeadline: BigInt(funding + (10 + i * 10) * DAY), criteriaHash}))}]);
      const [event] = parseEventLogs({abi: artifact('ProjectRegistry').abi, eventName: 'ProjectCreated', logs: receipt.logs}) as any[];
      return {id: event.args.projectId as Hex, escrow: getAddress(event.args.escrow), goal: goal * M * BigInt(milestones), milestones, creator};
    },
    async enroll(p: {id: Hex; milestones: number; creator: Address}) {
      await chain.tokens(p.creator); await send(p.creator, ADDRESSES.usdc, 'approve', [ADDRESSES.coordinator, 20n * M * BigInt(p.milestones)]); await send(p.creator, ADDRESSES.coordinator, 'registerProject', [p.id]);
    },
    async fund(p: {escrow: Address; goal: bigint}, contributor: Address) {
      await chain.tokens(contributor); await send(contributor, ADDRESSES.usdc, 'approve', [p.escrow, p.goal]); await send(contributor, p.escrow, 'contribute', [p.goal]);
    },
    async stake(reviewer: Address, amount = 100n * M) {await chain.tokens(reviewer); await send(reviewer, ADDRESSES.usdc, 'approve', [ADDRESSES.staking, amount]); await send(reviewer, ADDRESSES.staking, 'stake', [amount]);},
    async submit(p: {escrow: Address; creator: Address}, milestone = 0n, hash = keccak256(toBytes('evidence')) as Hex, uri = 'https://files.example/evidence.md') {await send(p.creator, p.escrow, 'submitEvidence', [milestone, hash, uri]);},
    async propose(p: {id: Hex; creator: Address}, reviewer: Address, milestone = 0n) {
      const receipt = await send(p.creator, ADDRESSES.coordinator, 'proposeReview', [p.id, milestone, reviewer]);
      return ((parseEventLogs({abi: artifact('ReviewCoordinator').abi, eventName: 'ReviewProposed', logs: receipt.logs}) as any[])[0].args.proposalId) as Hex;
    },
  };
  return chain;
}

export type Visitor = Awaited<ReturnType<typeof visit>>;
/** Opens the built site for one person. `delay` holds back every RPC answer, as a slow provider would. */
export async function visit(context: BrowserContext, chain: V2Chain, {account, advanced = false, theme}: {account?: Address; advanced?: boolean; theme?: 'light' | 'dark'} = {}) {
  let current = account, authorized = false, reject = 0;
  const files = new Map<string, string>(), outside: string[] = [], wallet: string[] = [], hashes: Hex[] = [], errors: string[] = [], state = {delay: 0, down: false};
  const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS'};
  await context.route(url => url.protocol.startsWith('http') && !['127.0.0.1', 'localhost'].includes(url.hostname), async (route: Route) => {
    const request = route.request(), url = request.url();
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
    if (SEPOLIA_RPC_ENDPOINTS.some(endpoint => url.replace(/\/$/, '') === endpoint.replace(/\/$/, ''))) {
      if (state.down) return route.abort();
      const {delay} = state; if (delay) await new Promise(done => setTimeout(done, delay));
      try {
        const reply = await fetch(chain.url, {method: 'POST', headers: {'content-type': 'application/json'}, body: request.postData()});
        return await route.fulfill({status: reply.status, headers: {...cors, 'content-type': 'application/json'}, body: await reply.text()});
      } catch {return route.abort().catch(() => {});} // the page gave up on this answer, or the test is over and its chain is gone
    }
    const file = files.get(url) ?? files.get(url.replace(/^https:\/\/[^/]+\/ipfs\//, 'ipfs://'));
    if (file !== undefined) return route.fulfill({status: 200, headers: {...cors, 'content-type': 'text/plain; charset=utf-8'}, body: file});
    outside.push(url); return route.abort();
  });
  await context.exposeFunction('__testWallet', async (method: string, params: any[] = []) => {
    wallet.push(method);
    if (method === 'eth_chainId') return {result: '0xaa36a7'};
    if (method === 'eth_requestAccounts') authorized = true;
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return {result: current && authorized ? [current] : []};
    try {
      if (method !== 'eth_sendTransaction') return {result: await chain.rpc(method, params)};
      if (reject > 0) {reject--; return {error: {code: 4001, message: 'User rejected the request.'}};}
      const [asked] = params; if (getAddress(asked.from) !== current) throw Error('The page asked another account to send');
      await chain.wake(current); const {from, to, data, value} = WRAPPED ? {...wrap(asked), value: undefined} : asked;
      const gas = BigInt(await chain.rpc('eth_estimateGas', [{from, to, data, value}])) * 13n / 10n;
      const hash = await chain.rpc(method, [{from, to, data, value, gas: `0x${gas.toString(16)}`}]) as Hex; hashes.push(hash);
      return {result: hash};
    } catch (error: any) {return {error: {message: error.message, code: error.code ?? -32000, data: error.data}};}
  });
  await context.addInitScript(({advanced, theme}) => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    if (!localStorage.getItem('trustlaunch.presentation')) localStorage.setItem('trustlaunch.presentation', advanced ? 'advanced' : 'guided');
    if (theme) localStorage.setItem('trustlaunch-theme', theme);
    const listeners: Record<string, ((value: unknown) => void)[]> = {}, w = window as any;
    w.ethereum = {isMetaMask: true, request: async ({method, params}: any) => {
      const reply = await w.__testWallet(method, params ?? []);
      if (reply.error) throw Object.assign(new Error(reply.error.message), reply.error);
      return reply.result;
    }, on: (event: string, fn: any) => {(listeners[event] ??= []).push(fn);}, removeListener: (event: string, fn: any) => {listeners[event] = (listeners[event] ?? []).filter(x => x !== fn);}};
    w.__accounts = (accounts: string[]) => {for (const fn of listeners.accountsChanged ?? []) fn(accounts);};
    const detail = Object.freeze({info: {uuid: '6f3c5a0e-0000-4000-8000-000000000002', name: 'MetaMask', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', rdns: 'io.metamask'}, provider: w.ethereum});
    const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail}));
    window.addEventListener('eip6963:requestProvider', announce); announce();
  }, {advanced, theme});
  const page: Page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return {
    page, files, outside, wallet, hashes, errors, state,
    /** The next `n` requests to sign are turned down, as with "Reject" in MetaMask. */
    rejectNext(n = 1) {reject = n;},
    async use(next: Address | undefined) {current = next; await page.evaluate(accounts => (window as any).__accounts?.(accounts), next ? [next] : []);},
    /** What the browser tells the page when the person goes to another window and comes back. */
    async switchAwayAndBack() {
      await page.evaluate(() => {
        const set = (value: string) => Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => value});
        set('hidden'); window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange'));
        set('visible'); document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'));
      });
    },
  };
}
