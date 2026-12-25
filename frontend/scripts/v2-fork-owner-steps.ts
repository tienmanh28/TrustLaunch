/** Steps 9–20 of the v2 signing plan, clicked in the Full DApp on a private fork of Sepolia as it is now: the live v2 contracts, the live
 * demo project and the repository's own deployment bundle. Nothing is deployed again.
 *   LD_LIBRARY_PATH=<browser libs> bun scripts/v2-fork-owner-steps.ts --wallet normal|wrapped|failing --out <dir> [--site <Full DApp build>]
 * normal : the wallet sends each call straight to the TrustLaunch contract.
 * wrapped: the wallet sends each call through MetaMask's DelegationManager.redeemDelegations, as it did in step 8.
 * failing: before each wrapped call, the wallet first sends one whose inner call reverts while the transaction itself succeeds (ERC-7579 "try"
 *          mode). The page must say that nothing was done, and the chain must not have changed.
 * Step 9 is sent by the creator, not by the deployer as in the signing plan: the contract accepts any wallet, the website only the creator.
 * --expect-false-success: for a build without the event check. It stops after the first failing call and requires the page to call it confirmed.
 * Differences from the real wallet: the demo accounts are impersonated, so nothing is signed. The permission context holds no delegation (the account acts for
 * itself), and MetaMask's balance guards and the EIP-7702 authorization of step 8 are not repeated.
 * Every step is checked by reading the fork. The build must use the real bundle; no key is read and nothing is sent to a real network. */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium, type Locator} from 'playwright';
import {createPublicClient, encodeFunctionData, encodePacked, getAddress, http, parseAbi, parseEventLogs, type Address, type Hex} from 'viem';
import {DELEGATION_MANAGER} from '../src/features/guided/WrappedCallNote';
import {SEPOLIA_RPC_ENDPOINTS} from '../src/blockchain/rpcTransport';
import {DEPLOYMENTS, ROOT, httpRpc, json, loadChain, loadDemo, parseArgs, readJson, startAnvil} from './v2-common';
import {forkSource} from './v2-fork-source';
import {serve} from './v2-fork-web';

const args = parseArgs(process.argv.slice(2), ['expect-false-success'], ['wallet', 'out', 'site']), mode = args.wallet as 'normal' | 'wrapped' | 'failing';
if (!['normal', 'wrapped', 'failing'].includes(mode) || typeof args.out !== 'string') throw Error('Cần --wallet normal|wrapped|failing và --out <thư mục>');
const out = resolve(args.out), dist = resolve(typeof args.site === 'string' ? args.site : resolve(import.meta.dirname, '../dist-full-fork')); mkdirSync(out, {recursive: true});
if (!existsSync(resolve(dist, 'index.html'))) throw Error(`Chưa có bản build ${dist}`);

const M = 1_000_000n, {chain, chainId} = loadChain('11155111'), {demo, files} = loadDemo(), manifest = readJson(resolve(DEPLOYMENTS, '11155111/v2.json'));
const abi = (name: string) => readJson(resolve(ROOT, `contracts/out/${name}.sol/${name}.json`)).abi;
const registry = getAddress(manifest.contracts.projectRegistry.address), coordinator = getAddress(manifest.contracts.reviewCoordinator.address), staking = getAddress(manifest.contracts.reviewerStaking.address);
const nft = getAddress(manifest.contracts.credentialNFT.address), token = getAddress(chain.fundingToken);
const deployer = getAddress(chain.roles.deployer.address), creator = getAddress(chain.roles.creator.address), reviewer = getAddress(chain.roles.reviewer.address);
const text = (name: string) => new TextDecoder().decode(files.find(x => x.name === name)!.bytes);
const check = (ok: unknown, message: string) => {if (!ok) throw new Error(message);};

const anvil = await startAnvil(['--fork-url', (await forkSource(chain.rpcs)).url, '--chain-id', String(chainId), '--block-time', '1', '--slots-in-an-epoch', '1', '--no-storage-caching']);
process.once('exit', () => anvil.stop()); for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => process.exit(1));
const node = httpRpc(anvil.url), fork = createPublicClient({transport: http(anvil.url, {timeout: 60_000}), cacheTime: 0}), startBlock = await fork.getBlockNumber();
const read = (address: Address, name: string, functionName: string, params: unknown[] = []) => fork.readContract({address, abi: abi(name), functionName, args: params}) as Promise<any>;
const balance = (who: Address) => read(token, 'MockUSDC', 'balanceOf', [who]) as Promise<bigint>;
for (const who of [deployer, creator, reviewer]) await node.call('anvil_impersonateAccount', [who]);

const id = await read(registry, 'ProjectRegistry', 'projectIdFor', [creator, demo.slug]) as Hex, escrow = getAddress((await read(registry, 'ProjectRegistry', 'getProject', [id])).escrow);
const start = {block: startBlock, nonces: await Promise.all([deployer, creator, reviewer].map(address => fork.getTransactionCount({address}))), escrow, id, held: await balance(escrow), state: Number(await read(escrow, 'MilestoneEscrow', 'projectState'))};
console.log(`START ${json(start).replace(/\s+/g, ' ')}`); check(start.state === 0 && start.held === 10n * M, 'Sepolia is no longer at the point right after step 8');

/** What the owner's wallet does with the page's request. `sabotage` breaks the inner selector, so that only the inner call reverts. */
const redeem = parseAbi(['function redeemDelegations(bytes[] permissionContexts, bytes32[] modes, bytes[] executionCallDatas)']);
const NO_DELEGATION = `0x${'20'.padStart(64, '0')}${'0'.repeat(64)}` as Hex; // abi.encode(new Delegation[](0)): the account acts for itself
let current: Address | undefined, authorized = false, sabotage = false; const sent: {hash: Hex; to: Address; asked: Address}[] = [];
const wrap = (tx: any) => ({from: tx.from, to: DELEGATION_MANAGER, data: encodeFunctionData({abi: redeem, args: [[NO_DELEGATION], [sabotage ? `0x0001${'0'.repeat(60)}` : `0x${'0'.repeat(64)}`],
  [encodePacked(['address', 'uint256', 'bytes'], [tx.to, BigInt(tx.value ?? 0), sabotage ? `0xdeadbeef${tx.data.slice(10)}` : tx.data])]]})});
async function rpc(method: string, params: unknown[]) {
  const reply = await (await fetch(anvil.url, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})})).json() as any;
  if (reply.error) throw Object.assign(new Error(reply.error.message), reply.error); return reply.result;
}

const site = await serve(dist), browser = await chromium.launch(), context = await browser.newContext({locale: 'vi-VN', viewport: {width: 1440, height: 900}, reducedMotion: 'reduce'}), errors: string[] = [], external = new Set<string>();
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS'};
await context.route(url => url.hostname !== '127.0.0.1' && url.protocol.startsWith('http'), async route => {
  const request = route.request(), url = request.url();
  if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
  if (SEPOLIA_RPC_ENDPOINTS.some(endpoint => url.replace(/\/$/, '') === endpoint.replace(/\/$/, ''))) {
    const reply = await fetch(anvil.url, {method: 'POST', headers: {'content-type': 'application/json'}, body: request.postData()});
    return route.fulfill({status: reply.status, headers: {...cors, 'content-type': 'application/json'}, body: await reply.text()});
  }
  if (/(^|\.)(ipfs\.io|dweb\.link|ipfs\.filebase\.io|gateway\.pinata\.cloud)$/.test(new URL(url).hostname) && request.method() === 'GET') return route.continue();
  external.add(url); return route.abort();
});
await context.exposeFunction('__forkWallet', async (method: string, params: any[] = []) => {
  if (method === 'eth_chainId') return {result: '0xaa36a7'};
  if (method === 'eth_requestAccounts') authorized = true;
  if (method === 'eth_accounts' || method === 'eth_requestAccounts') return {result: current && authorized ? [current] : []};
  try {
    if (method !== 'eth_sendTransaction') return {result: await rpc(method, params)};
    check(params[0].from.toLowerCase() === current?.toLowerCase(), 'The page asked another account to send');
    const tx = mode === 'normal' ? params[0] : wrap(params[0]), gas = BigInt(await rpc('eth_estimateGas', [tx])) * 125n / 100n;
    const hash = await rpc(method, [{...tx, gas: `0x${gas.toString(16)}`}]) as Hex; sent.push({hash, to: getAddress(tx.to), asked: getAddress(params[0].to)}); return {result: hash};
  } catch (error: any) {console.log(`fake wallet ${method}: ${error.message}`.slice(0, 400)); return {error: {message: error.message, code: error.code ?? -32000, data: error.data}};}
});
await context.addInitScript(() => {
  localStorage.setItem('trustlaunch.onboarding', 'seen'); localStorage.setItem('trustlaunch.presentation', 'advanced');
  const listeners: Record<string, ((value: unknown) => void)[]> = {}, w = window as any;
  w.ethereum = {isMetaMask: true, request: async ({method, params}: any) => {const reply = await w.__forkWallet(method, params ?? []); if (reply.error) throw Object.assign(new Error(reply.error.message), reply.error); return reply.result;},
    on: (event: string, fn: any) => {(listeners[event] ??= []).push(fn);}, removeListener: (event: string, fn: any) => {listeners[event] = (listeners[event] ?? []).filter(x => x !== fn);}};
  w.__changed = (accounts: string[]) => {for (const fn of listeners.accountsChanged ?? []) fn(accounts);};
  const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: Object.freeze({info: {uuid: '6f3c5a0e-0000-4000-8000-000000000001', name: 'MetaMask', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', rdns: 'io.metamask'}, provider: w.ethereum})}));
  window.addEventListener('eip6963:requestProvider', announce); announce();
});
const page = await context.newPage(); page.setDefaultTimeout(15_000); page.on('dialog', dialog => void dialog.accept());
page.on('pageerror', error => errors.push(`pageerror: ${error.message}`)); page.on('console', message => {if (message.type() === 'error') errors.push(`console: ${message.text()} ${message.location().url}`);});

const button = (name: string | RegExp) => page.getByRole('button', {name, ...(typeof name === 'string' ? {exact: true} : {})}), WALLET = 'Tiếp tục đến ví';
const use = async (who: Address) => {current = who; if (page.url().startsWith('http')) await page.evaluate(x => (window as any).__changed?.([x]), who);};
const project = async (who: Address) => {
  await use(who); await page.goto(`${site}/sepolia/projects/${id}`); await page.getByText(/^Đọc trực tiếp từ Sepolia · block/).first().waitFor({timeout: 30_000});
  const connect = button(/^Kết nối (?!lại)/).first(); if (await connect.count() && await connect.isVisible()) await connect.click();
  await page.locator('.topbar-wallet').filter({hasText: new RegExp(who.slice(0, 6), 'i')}).waitFor({timeout: 30_000}); await page.waitForTimeout(800);
};
const reviewerPage = async () => { // the page may reconnect by itself while the button is being clicked; the last wait decides
  await use(reviewer); await page.goto(`${site}/sepolia/reviewer`); const connect = button(/^Kết nối ví Reviewer/).first(), ready = page.locator('.reviewer-wallet-context');
  await connect.or(ready).first().waitFor({timeout: 30_000}); if (await connect.count()) await connect.click({timeout: 5_000}).catch(() => undefined); await ready.waitFor({timeout: 30_000});
};
const DONE = /✓ Thao tác đã xác nhận|✓ Thao tác hoàn tất|^Đã xác nhận/, NOT_DONE = /thao tác chưa được thực hiện/;
type Step = {no: number; name: string; who: Address; to: Address; open: () => Promise<void>; fill?: () => Promise<void>; button: () => Locator; confirm: string | RegExp; proof: () => Promise<Record<string, unknown>>};
const steps: Record<string, unknown>[] = [];

/** One click in the page, one confirmation in its dialog, one wallet request. */
async function click(step: Step, label: string): Promise<Awaited<ReturnType<typeof fork.waitForTransactionReceipt>>> {
  const count = sent.length; await step.button().click({timeout: 30_000}); const dialog = page.getByRole('dialog');
  await dialog.getByTestId('wrapped-call-note').waitFor({timeout: args['expect-false-success'] ? 1 : 15_000}).catch(error => {if (!args['expect-false-success']) throw error;});
  if (label === 'ok') {await page.screenshot({path: resolve(out, `step-${step.no}-dialog.png`)}); writeFileSync(resolve(out, `step-${step.no}-dialog.txt`), await dialog.innerText());}
  await dialog.getByRole('button', {name: step.confirm, ...(typeof step.confirm === 'string' ? {exact: true} : {})}).click();
  for (const since = Date.now(); sent.length === count; await page.waitForTimeout(100)) check(Date.now() - since < 40_000, `Step ${step.no}: no transaction. Page alerts: ${(await page.getByRole('alert').allInnerTexts()).join(' | ')}`);
  const tx = sent.at(-1)!, receipt = await fork.waitForTransactionReceipt({hash: tx.hash, timeout: 60_000});
  check(receipt.status === 'success', `Step ${step.no}: the outer transaction failed`); check(tx.asked === step.to, `Step ${step.no}: the page called ${tx.asked}`);
  check(tx.to === (mode === 'normal' ? step.to : DELEGATION_MANAGER), 'The wallet did not send what this run is about'); return receipt;
}
async function run(step: Step) {
  await step.open(); await step.fill?.();
  if (mode === 'failing') {
    const before = json(await step.proof().catch(() => 'not yet')); sabotage = true; const receipt = await click(step, 'failing'); sabotage = false;
    if (args['expect-false-success']) {
      await page.getByText(DONE).first().waitFor({timeout: 40_000}); await page.screenshot({path: resolve(out, 'false-success.png'), fullPage: true});
      check(json(await step.proof().catch(() => 'not yet')) === before, 'The failing call changed the chain'); console.log(`FALSE SUCCESS step ${step.no}: the page says confirmed, the chain has not changed. tx ${receipt.transactionHash}`); return false;
    }
    await page.getByText(NOT_DONE).first().waitFor({timeout: 40_000}); check(!await page.getByText(DONE).count(), `Step ${step.no}: the page also reports success`);
    await page.screenshot({path: resolve(out, `step-${step.no}-not-executed.png`), fullPage: true});
    check(json(await step.proof().catch(() => 'not yet')) === before, 'The failing call changed the chain'); steps.push({step: step.no, name: step.name, outcome: 'inner call failed, page said so', tx: receipt.transactionHash});
    console.log(`OK ${step.no} ${step.name}: inner failure reported as not executed`); await step.open(); await step.fill?.();
  }
  const receipt = await click(step, 'ok'); await page.getByText(DONE).first().waitFor({timeout: 40_000}); check(!await page.getByText(NOT_DONE).count(), `Step ${step.no}: the page reports a failure`);
  await page.waitForTimeout(600); await page.screenshot({path: resolve(out, `step-${step.no}-done.png`), fullPage: true});
  const proof = await step.proof(); steps.push({step: step.no, name: step.name, outcome: 'done', wallet: step.who, to: receipt.to, gas: receipt.gasUsed, tx: receipt.transactionHash, ...proof}); console.log(`OK ${step.no} ${step.name} ${json(proof).replace(/\s+/g, ' ')}`); return true;
}

const must = async (value: Promise<unknown>, expected: unknown, what: string) => {const got = await value; check(got === expected, `${what}: ${got}, expected ${expected}`); return {[what]: got};};
const logged = async (address: Address, name: string, eventName: string) => {const logs = await fork.getLogs({address, fromBlock: startBlock + 1n}); const found = (parseEventLogs({abi: abi(name), eventName, logs}) as any[]).at(-1); check(found, `${eventName} was not emitted`); return found.args;};
const review = () => page.getByRole('article', {name: 'Đánh giá milestone'}), creatorBefore = await balance(creator); let rewardBefore = 0n;
const plan: Step[] = [
  {no: 9, name: 'activateProject', who: creator, to: escrow, open: () => project(creator), button: () => button('Kích hoạt dự án'), confirm: WALLET, proof: () => must(read(escrow, 'MilestoneEscrow', 'projectState').then(Number), 1, 'projectState')},
  {no: 10, name: 'faucet', who: reviewer, to: token, open: () => project(reviewer), button: () => button('Nhận 1.000 mUSDC thử'), confirm: WALLET, proof: () => must(balance(reviewer), 1_000n * M, 'reviewer balance')},
  {no: 11, name: 'approve stake', who: reviewer, to: token, open: reviewerPage, fill: () => page.locator('#stake-amount').fill('100'), button: () => button('1. Cấp quyền mUSDC'), confirm: WALLET, proof: () => must(read(token, 'MockUSDC', 'allowance', [reviewer, staking]), 100n * M, 'allowance')},
  {no: 12, name: 'stake', who: reviewer, to: staking, open: reviewerPage, fill: () => page.locator('#stake-amount').fill('100'), button: () => button('2. Stake mUSDC'), confirm: WALLET, proof: () => must(read(staking, 'ReviewerStaking', 'availableStake', [reviewer]), 100n * M, 'availableStake')},
  {no: 13, name: 'submitEvidence', who: creator, to: escrow, open: () => project(creator), fill: async () => {
    await page.getByLabel('Nạp file bằng chứng gốc (UTF-8)').setInputFiles(resolve(DEPLOYMENTS, 'demo-v2/pin/evidence.md')); await page.getByLabel('Đường dẫn bằng chứng (URI)').fill(demo.evidenceURI);
  }, button: () => button('Nộp bằng chứng'), confirm: WALLET, proof: async () => {const x = await logged(escrow, 'MilestoneEscrow', 'EvidenceSubmitted'); check(x.evidenceHash === demo.evidenceHash && x.evidenceURI === demo.evidenceURI, `Evidence ${x.evidenceHash} ${x.evidenceURI}`); return {evidenceHash: x.evidenceHash, evidenceURI: x.evidenceURI};}},
  {no: 14, name: 'proposeReview', who: creator, to: coordinator, open: () => project(creator), fill: () => page.locator('#proposal-reviewer').fill(reviewer), button: () => page.locator('#review').getByRole('button', {name: 'Mời reviewer', exact: true}), confirm: 'Gửi lời mời đánh giá',
    proof: async () => {const x = await logged(coordinator, 'ReviewCoordinator', 'ReviewProposed'); check(x.projectId === id && x.proposedReviewer === reviewer, 'Another invitation'); return {proposalId: x.proposalId};}},
  {no: 15, name: 'acceptReview', who: reviewer, to: coordinator, open: reviewerPage, button: () => page.getByRole('article', {name: 'Lời mời đánh giá'}).getByRole('button', {name: 'Nhận đánh giá', exact: true}), confirm: 'Nhận đánh giá và khóa bảo đảm',
    proof: async () => {const x = await logged(coordinator, 'ReviewCoordinator', 'ReviewAccepted'); check(x.assignedReviewer === reviewer, 'Another reviewer'); return {reviewId: x.reviewId};}},
  {no: 16, name: 'recordDecision', who: reviewer, to: coordinator, open: reviewerPage, fill: async () => {await review().getByRole('checkbox').check({timeout: 30_000}); await review().getByRole('textbox').fill(text('rationale.md'));},
    button: () => review().getByRole('button', {name: 'Duyệt milestone', exact: true}), confirm: 'Duyệt milestone', proof: async () => {const x = await logged(coordinator, 'ReviewCoordinator', 'DecisionForwarded'); check(x.approved && x.rationaleHash === demo.rationaleHash, `Rationale hash ${x.rationaleHash}`); return {approved: x.approved, rationaleHash: x.rationaleHash};}},
  {no: 17, name: 'finalizeMilestone', who: deployer, to: escrow, open: () => project(deployer), button: () => button('Chốt milestone'), confirm: WALLET, proof: () => must(read(escrow, 'MilestoneEscrow', 'projectState').then(Number), 3, 'projectState')},
  {no: 18, name: 'issue', who: deployer, to: nft, open: () => project(deployer), button: () => page.getByRole('region', {name: 'Credential hoàn tất dự án'}).getByRole('button', {name: 'Mint credential', exact: true}), confirm: 'Mint credential',
    proof: async () => must(read(nft, 'CredentialNFT', 'ownerOf', [await read(nft, 'CredentialNFT', 'tokenIdFor', [id])]), creator, 'credential owner')},
  {no: 19, name: 'withdrawReleasedFunds', who: creator, to: escrow, open: () => project(creator), button: () => button(/^Creator rút tiền/), confirm: WALLET, proof: async () => ({...await must(balance(escrow), 0n, 'escrow balance'), ...await must(balance(creator).then(x => x - creatorBefore), 10n * M, 'creator received')})},
  {no: 20, name: 'claimRewards', who: reviewer, to: coordinator, open: async () => {rewardBefore ||= await balance(reviewer); await reviewerPage();}, button: () => page.locator('section[aria-label="Phần thưởng reviewer"]').getByRole('button', {name: 'Nhận phần thưởng reviewer', exact: true}), confirm: 'Xác nhận: Nhận phần thưởng reviewer',
    proof: () => must(balance(reviewer).then(x => x - rewardBefore), 10n * M, 'reviewer received')},
];
let failed: unknown;
try {
  for (const step of plan) if (!await run(step)) break;
  if (!args['expect-false-success']) {await project(deployer); await page.waitForTimeout(1_500); await page.screenshot({path: resolve(out, 'completed.png'), fullPage: true});}
  console.log(`ALL STEPS ${mode}: ${steps.filter(x => x.outcome === 'done').length} done, ${steps.filter(x => x.outcome !== 'done').length} inner failures reported`);
} catch (error) {
  failed = error; await page.screenshot({path: resolve(out, 'failure.png'), fullPage: true}).catch(() => undefined); writeFileSync(resolve(out, 'failure.txt'), await page.locator('body').innerText().catch(() => ''));
}
writeFileSync(resolve(out, 'result.json'), json({mode, site: dist, start, steps, sent, errors, external: [...external], failed: failed ? String(failed) : null}));
if (errors.length) console.log(`Page errors: ${json([...new Set(errors)]).slice(0, 3000)}`); if (external.size) console.log(`Blocked: ${[...external].join(' ')}`);
await browser.close(); if (failed) {console.error(failed); process.exit(1);} process.exit(0);
