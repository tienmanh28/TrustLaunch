/** Drives the two websites that scripts/v2-fork-web.ts serves, with a fake wallet, on the private fork only.
 *   LD_LIBRARY_PATH=<browser libs> bun scripts/v2-fork-e2e.ts --web <dir>/fork-web.json --part flow|pages --out <dir>
 * flow : create, enroll, contribute, activate, review, finalize, withdraw, claim reward, mint; then a second project that is
 *        funded but never activated, up to the refund. Every step is clicked in the page and then read back from the chain.
 * pages: every changed page at 1440, 768 and 390 px. No sideways scrolling, no console error, no axe violation, and no wallet
 *        request before Connect. Run flow first: it leaves both projects on the fork and writes <out>/flow.json.
 * The browser's public RPC addresses are answered by the fork, so nothing here reaches a real network with a transaction. */
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import axe from 'axe-core';
import {chromium, type Browser, type BrowserContext, type Page} from 'playwright';
import {createPublicClient, http, parseEventLogs, type Address, type Hex} from 'viem';
import {SEPOLIA_RPC_ENDPOINTS} from '../src/blockchain/rpcTransport';
import type {ForkWeb} from './v2-fork-web';
import {ROOT, json, parseArgs, readJson} from './v2-common';

const SIZES = [[1440, 900], [768, 1024], [390, 844]] as const;
const IPFS = /(^|\.)(ipfs\.io|dweb\.link|ipfs\.filebase\.io|gateway\.pinata\.cloud)$/;
const M = 1_000_000n, FILES = 'https://files.example.test/';
const abi = (name: string) => readJson(resolve(ROOT, `contracts/out/${name}.sol/${name}.json`)).abi;
const values = parseArgs(process.argv.slice(2), [], ['web', 'part', 'out', 'only']) as Record<'web' | 'part' | 'out' | 'only', string>;
const f = readJson<ForkWeb>(values.web), out = resolve(values.out); mkdirSync(out, {recursive: true});
if (new URL(f.anvil).hostname !== '127.0.0.1') throw new Error('Only a local fork may be driven');
/** Like a wallet's own node: the page must see the original error code and revert data. */
async function rpc(method: string, params: unknown[] = []): Promise<unknown> {
  const reply = await (await fetch(f.anvil, {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})})).json() as {result?: unknown; error?: {message: string}};
  if (reply.error) throw Object.assign(new Error(reply.error.message), reply.error);
  return reply.result;
}
const chain = createPublicClient({transport: http(f.anvil), cacheTime: 0});
const read = (address: Address, name: string, functionName: string, args: unknown[] = []) => chain.readContract({address, abi: abi(name), functionName, args}) as Promise<any>;
const check = (ok: unknown, message: string) => {if (!ok) throw new Error(message);};

type Site = {context: BrowserContext; page: Page; errors: string[]; wallet: string[]; external: string[]; files: Map<string, string>; hashes: Hex[]; waiting: Map<object, [string, number]>; use: (account?: Address) => Promise<void>};
/** One browser context. `inject` adds the fake MetaMask; without it the visitor has no wallet at all. */
async function open(browser: Browser, {inject = true, advanced = true, width = 1440, height = 900, account}: {inject?: boolean; advanced?: boolean; width?: number; height?: number; account?: Address} = {}): Promise<Site> {
  const context = await browser.newContext({locale: 'vi-VN', viewport: {width, height}, reducedMotion: 'reduce'});
  const site: Site = {context, page: undefined as never, errors: [], wallet: [], external: [], files: new Map(), hashes: [], waiting: new Map(), use: async () => {}};
  let current = account, authorized = false; // like a real wallet, no account is revealed before Connect
  const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS'};
  await context.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol.startsWith('http'), async route => {
    const request = route.request(), url = request.url();
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers: cors});
    if (SEPOLIA_RPC_ENDPOINTS.some(endpoint => url.replace(/\/$/, '') === endpoint.replace(/\/$/, ''))) {
      const asked = Date.now(); site.waiting.set(route, ['page read', asked]);
      const reply = await fetch(f.anvil, {method: 'POST', headers: {'content-type': 'application/json'}, body: request.postData()}), body = await reply.text().finally(() => site.waiting.delete(route));
      // Reverts are normal answers; anything else (the fork's upstream refusing, for example) explains a later failure.
      for (const item of [JSON.parse(body)].flat()) if (item.error && item.error.code !== 3) console.log(`fork RPC error after ${Date.now() - asked} ms: ${JSON.stringify(item.error).slice(0, 900)}`);
      return route.fulfill({status: reply.status, headers: {...cors, 'content-type': 'application/json'}, body});
    }
    if (site.files.has(url)) return route.fulfill({status: 200, headers: {...cors, 'content-type': 'application/json'}, body: site.files.get(url)});
    if (IPFS.test(new URL(url).hostname) && request.method() === 'GET') return route.continue(); // public v1 metadata, read exactly as a visitor's browser reads it
    site.external.push(url); return route.abort();
  });
  await context.exposeFunction('__forkWallet', async (method: string, params: any[] = []) => {
    site.wallet.push(method);
    if (method === 'eth_chainId') return {result: '0xaa36a7'};
    if (method === 'eth_requestAccounts') authorized = true;
    const call = {}; if (method === 'eth_sendTransaction') site.waiting.set(call, ['wallet', Date.now()]);
    if (method === 'eth_accounts' || method === 'eth_requestAccounts') return {result: current && authorized ? [current] : []};
    try {
      if (method !== 'eth_sendTransaction') return {result: await rpc(method, params)};
      check(params[0].from.toLowerCase() === current?.toLowerCase(), 'The page asked another account to send');
      const gas = BigInt(await rpc('eth_estimateGas', [params[0]]) as string) * 125n / 100n;
      const hash = await rpc(method, [{...params[0], gas: `0x${gas.toString(16)}`}]) as Hex; site.hashes.push(hash);
      return {result: hash};
    } catch (error: any) {console.log(`fake wallet ${method}: ${error.message}`.slice(0, 400)); return {error: {message: error.message, code: error.code ?? -32000, data: error.data}};}
    finally {site.waiting.delete(call);}
  });
  await context.addInitScript(({inject, advanced}) => {
    localStorage.setItem('trustlaunch.onboarding', 'seen'); localStorage.setItem('trustlaunch.presentation', sessionStorage.getItem('fork-e2e.presentation') ?? (advanced ? 'advanced' : 'guided'));
    if (!inject) return;
    const listeners: Record<string, ((value: unknown) => void)[]> = {}, w = window as any;
    w.ethereum = {isMetaMask: true, request: async ({method, params}: any) => {
      const reply = await w.__forkWallet(method, params ?? []);
      if (reply.error) throw Object.assign(new Error(reply.error.message), reply.error);
      return reply.result;
    }, on: (event: string, fn: any) => {(listeners[event] ??= []).push(fn);}, removeListener: (event: string, fn: any) => {listeners[event] = (listeners[event] ?? []).filter(x => x !== fn);}};
    w.__changed = (accounts: string[]) => {for (const fn of listeners.accountsChanged ?? []) fn(accounts);};
    const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: Object.freeze({info: {uuid: '6f3c5a0e-0000-4000-8000-000000000001', name: 'MetaMask', icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>', rdns: 'io.metamask'}, provider: w.ethereum})}));
    window.addEventListener('eip6963:requestProvider', announce); announce();
  }, {inject, advanced});
  const page = site.page = await context.newPage(); page.setDefaultTimeout(12_000);
  page.on('dialog', dialog => void dialog.accept());
  page.on('pageerror', error => site.errors.push(`pageerror: ${error.message}`));
  page.on('console', message => {if (message.type() === 'error') site.errors.push(`console: ${message.text()} ${message.location().url}`);});
  site.use = async next => {current = next; if (page.url().startsWith('http')) await page.evaluate(accounts => (window as any).__changed?.(accounts), next ? [next] : []);};
  return site;
}

type Finding = {page: string; width: number; theme: string; overflow: number; broken: string[]; axe: {id: string; targets: string[]}[]; errors: string[]};
/** Words split over two lines and one-line labels cut off by their box: what a reader sees as broken text. Hashes, links and addresses may wrap. */
const brokenText = () => {
  const out = new Set<string>(), walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const box = node.parentElement!; if (!box.checkVisibility({visibilityProperty: true, opacityProperty: true}) || box.closest('[aria-hidden="true"],pre,option,.sr-only')) continue;
    for (const word of (node.textContent ?? '').matchAll(/[\p{L}\p{N}]{2,20}/gu)) {
      const range = document.createRange(); range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const tops = [...range.getClientRects()].filter(r => r.width > 0).map(r => Math.round(r.top));
      if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 6 && !/^(0x|baf)|[0-9a-f]{12}/i.test(word[0])) {
        const text = node.textContent ?? '', from = text.lastIndexOf(' ', word.index) + 1, token = text.slice(from, (text.indexOf(' ', word.index) + 1 || text.length + 1) - 1); // the whole unspaced run, so the tail of a wrapped hash is not a word
        if (!/0x[0-9a-f]|:\/\/|baf/i.test(token)) out.add(`split: ${text.slice(Math.max(0, word.index - 12), word.index + word[0].length + 12)}`);
      }
    }
    const style = getComputedStyle(box); if (/hidden|clip/.test(style.overflowX) && box.scrollWidth > box.clientWidth + 1 && box.clientWidth > 1 && !/0x[0-9a-f]/i.test(box.textContent ?? '')) out.add(`cut: ${(box.textContent ?? '').slice(0, 60)}`);
  }
  return [...out];
};
/** Measures the page as it stands at all three widths, light and dark, and saves one full-page image each time. */
async function measure(site: Site, name: string): Promise<Finding[]> {
  const {page} = site, found: Finding[] = [], before = page.viewportSize()!;
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  for (const look of ['light', 'dark']) for (const [width, height] of SIZES) {
    await page.evaluate(value => {document.documentElement.dataset.theme = value; scrollTo(0, 0);}, look);
    await page.setViewportSize({width, height}); await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (!await page.evaluate(() => 'axe' in window)) await page.addScriptTag({content: axe.source});
    const violations = await page.evaluate(async () => (await (window as any).axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}})).violations.map((v: any) => ({id: v.id, targets: v.nodes.map((n: any) => String(n.target))})));
    await page.screenshot({path: resolve(out, `${name}-${width}-${look}.png`), fullPage: true});
    found.push({page: name, width, theme: look, overflow, broken: await page.evaluate(brokenText), axe: violations, errors: [...site.errors]});
  }
  await page.evaluate(value => {if (value) document.documentElement.dataset.theme = value; else delete document.documentElement.dataset.theme;}, theme); await page.setViewportSize(before);
  return found;
}
const bad = (list: Finding[]) => list.filter(x => x.overflow > 0 || x.broken.length || x.axe.length || x.errors.length);

async function flow(browser: Browser) {
  const site = await open(browser, {account: f.accounts.creator}), {page} = site, steps: Record<string, unknown>[] = [], measured: Finding[] = [];
  const {creator, contributor, reviewer, visitor} = f.accounts, balance = (who: Address) => read(f.token, 'MockUSDC', 'balanceOf', [who]) as Promise<bigint>;
  const say = (step: string, proof: Record<string, unknown> = {}) => {steps.push({step, ...proof}); console.log(`OK ${step} ${json(proof).replace(/\s+/g, ' ')}`);};
  /** Clicks, confirms in the page's own dialog, and returns the mined transaction that the click produced. */
  const send = async (button: ReturnType<Page['locator']>, confirm?: string | RegExp) => {
    const count = site.hashes.length; await button.click({timeout: 20_000});
    if (confirm) await page.getByRole('dialog').getByRole('button', {name: confirm, ...(typeof confirm === 'string' ? {exact: true} : {})}).click();
    // 20 s for the page. More only while the fork itself still owes an answer (it reads a public RPC, which can hang); the page waits 90 s for its wallet.
    const clicked = Date.now(), waited = () => Date.now() - clicked;
    while (site.hashes.length === count) {
      const owed = [...site.waiting.values()].filter(x => Date.now() - x[1] > 2_000).map(([what, since]) => `${what} ${Date.now() - since} ms`);
      check(waited() < (owed.length ? 80_000 : 20_000), `No transaction after the click. Waiting for the fork: ${owed.join(', ') || 'nothing'}. Page alerts: ${(await page.getByRole('alert').allInnerTexts()).join(' | ')}`);
      await page.waitForTimeout(100);
    }
    if (waited() > 20_000) console.log(`SLOW FORK: the transaction hash took ${waited()} ms`);
    const receipt = await chain.waitForTransactionReceipt({hash: site.hashes.at(-1)!}); check(receipt.status === 'success', `Transaction failed: ${receipt.transactionHash}`);
    return receipt;
  };
  const button = (name: string | RegExp) => page.getByRole('button', {name, ...(typeof name === 'string' ? {exact: true} : {})});
  const wallet = 'Tiếp tục đến ví';
  const project = async (id: Hex, who?: Address) => {
    await site.use(who); await page.goto(`${f.full}/sepolia/projects/${id}`);
    await page.getByText(/^Đọc trực tiếp từ Sepolia · block/).first().waitFor({timeout: 20_000});
    const connect = button(/^Kết nối (?!lại)/).first(); if (who && await connect.count() && await connect.isVisible()) await connect.click();
    // Connecting makes every panel read the wallet again and closes a dialog opened meanwhile; the header shows the address once that is over.
    if (who) {await page.locator('.topbar-wallet').filter({hasText: new RegExp(who.slice(0, 6), 'i')}).waitFor({timeout: 20_000}); await page.waitForTimeout(800);}
  };
  const state = async (escrow: Address) => Number(await read(escrow, 'MilestoneEscrow', 'projectState'));

  /** A newcomer's path: beginner mode, one date preset, and every other term left at what the form proposes. */
  async function create(name: string, goal: number): Promise<{id: Hex; escrow: Address}> {
    await site.use(creator); if (!page.url().startsWith(f.full)) await page.goto(f.full);
    const mode = (value: string | null) => page.evaluate(next => {if (next) sessionStorage.setItem('fork-e2e.presentation', next); else sessionStorage.removeItem('fork-e2e.presentation');}, value);
    await mode('guided'); await page.goto(`${f.full}/sepolia/create`);
    const fill = (label: string, value: string) => page.getByLabel(label, {exact: true}).fill(value), next = () => button('Tiếp tục').click();
    await fill('Tên dự án', `Dự án thử ${name}`); await page.getByLabel('Mô tả dự án').fill('Dự án chỉ dùng để kiểm giao diện trên fork.'); await next();
    await fill('Mục tiêu huy động (mUSDC)', String(goal));
    // A limit must be reported while typing, before any wallet is involved.
    const far = new Date(Date.now() + 120 * 86_400_000), two = (value: number) => String(value).padStart(2, '0');
    await button('Tùy chọn').click(); await fill('Hạn huy động · Ngày kết thúc', `${two(far.getDate())}/${two(far.getMonth() + 1)}/${far.getFullYear()}`); await fill('Hạn huy động · Giờ kết thúc', '12:00');
    await page.getByRole('alert').filter({hasText: '90 ngày'}).first().waitFor();
    if (name.endsWith('-a')) measured.push(...await measure(site, 'create-over-limit'));
    await button('+3 ngày').click(); check(await page.getByRole('alert').filter({hasText: '90 ngày'}).count() === 0, 'The limit message stayed after a valid date'); await next();
    await fill('Cột mốc 1: số tiền (mUSDC)', String(goal)); await fill('Tiêu chí hoàn thành', 'Bản thử chạy được trên fork');
    if (name.endsWith('-a')) measured.push(...await measure(site, 'create-milestones')); await next();
    await page.getByTestId('locked-periods').filter({hasText: '48 giờ'}).waitFor(); check(!await page.getByRole('checkbox', {name: /Dùng reviewer khác/}).count(), 'Beginner mode offers another reviewer');
    if (name.endsWith('-a')) measured.push(...await measure(site, 'create-reviewer')); await next();
    // The upload service does not exist on the fork, so the file goes through the manual route of the same step.
    // The wallet card above grows once the wallet has been read; a click made during that shift lands beside the control.
    await page.waitForTimeout(800);
    const storage = page.locator('details.create-storage-advanced'); const opened = () => storage.evaluate(node => (node as HTMLDetailsElement).open);
    // Loading the same address again restores which panels were open, so a click here could close it.
    if (!await opened()) await storage.locator('summary').click(); await page.waitForTimeout(300);
    check(await opened(), 'The storage options closed by themselves');
    const [download] = await Promise.all([page.waitForEvent('download'), button('Tải file metadata').click()]);
    const uri = `${FILES}${name}.json`; site.files.set(uri, readFileSync((await download.path())!, 'utf8'));
    await fill('Metadata URI', uri); if (await button('Kết nối MetaMask').count()) await button('Kết nối MetaMask').click();
    await page.getByText(`Tài khoản của ví: ${creator}`).waitFor({state: 'attached'});
    // Connecting makes the page read the wallet a second time; it shows "Đang đọc…" meanwhile and refuses to send if that read lands during a submit.
    await page.getByText('Chain ID của ví: 11155111').waitFor({state: 'attached'});
    if (name.endsWith('-a')) measured.push(...await measure(site, 'create-confirm'));
    const receipt = await send(button('Tạo dự án'));
    await page.getByText('Đã xác minh dự án:').waitFor({timeout: 20_000});
    const id = (await page.locator('a[href^="/sepolia/projects/0x"]').last().getAttribute('href'))!.split('/').pop() as Hex;
    const [event] = parseEventLogs({abi: abi('ProjectRegistry'), logs: receipt.logs}) as any[];
    const escrow = event.args.escrow as Address; check(event.args.projectId === id, 'The page shows another project ID');
    check((await read(escrow, 'MilestoneEscrow', 'reviewer')) === f.coordinator && (await read(escrow, 'MilestoneEscrow', 'enrollmentRegistry')) === f.registry, 'The new project is not wired to the v2 stack');
    await mode(null); say(`create ${name} (beginner form, default terms)`, {id, escrow, tx: receipt.transactionHash});
    return {id, escrow};
  }
  async function enroll(id: Hex) {
    await project(id, creator);
    if (await balance(creator) < 20n * M) say('faucet creator', {tx: (await send(button('Nhận 1.000 mUSDC thử'), wallet)).transactionHash});
    const card = page.locator('section[aria-label="Đăng ký hệ thống reviewer"]');
    await send(card.getByRole('button', {name: '1. Cấp quyền ngân sách reviewer', exact: true}), /Cấp quyền ngân sách reviewer|Tiếp tục đến ví/);
    const receipt = await send(card.getByRole('button', {name: '2. Đăng ký hệ thống reviewer', exact: true}), /Đăng ký hệ thống reviewer|Tiếp tục đến ví/);
    check((await read(f.coordinator, 'ReviewCoordinator', 'getProject', [id])).exists, 'Not enrolled'); say('enroll', {id, tx: receipt.transactionHash});
  }
  async function contribute(id: Hex, escrow: Address, amount: bigint) {
    await project(id, contributor);
    if (await balance(contributor) < amount * M) await send(button('Nhận 1.000 mUSDC thử'), wallet);
    await page.getByLabel('Số mUSDC', {exact: true}).fill(String(amount));
    await send(button('1. Cấp quyền token'), wallet); await page.getByLabel('Số mUSDC', {exact: true}).fill(String(amount));
    const receipt = await send(button('2. Đóng góp'), wallet), held = await balance(escrow);
    check(held === amount * M, `Escrow holds ${held}`); say('contribute', {id, held, tx: receipt.transactionHash});
  }

  const run = Date.now().toString(36);
  try {
    // Both projects are created first, because the form compares deadlines with this machine's clock.
    const a = await create(`fork-${run}-a`, 100), b = await create(`fork-${run}-b`, 50);
    await project(a.id, contributor);
    await page.getByLabel('Số mUSDC', {exact: true}).fill('100');
    check(await button(/^(1\. Cấp quyền token|2\. Đóng góp)$/).isDisabled(), 'Contribution was open before enrollment');
    say('contribution is blocked before enrollment'); measured.push(...await measure(site, 'project-not-enrolled'));
    for (const p of [a, b]) await enroll(p.id);
    await contribute(a.id, a.escrow, 100n); await contribute(b.id, b.escrow, 50n);
    await project(a.id, creator); measured.push(...await measure(site, 'project-funded'));
    let receipt = await send(button('Kích hoạt dự án'), wallet); check(await state(a.escrow) === 1, 'Not active'); say('activate', {tx: receipt.transactionHash});

    await site.use(reviewer); await page.goto(`${f.full}/sepolia/reviewer`); await button(/^Kết nối ví Reviewer/).first().click();
    await rpc('eth_sendTransaction', [{from: reviewer, to: f.token, data: '0xde5f72fd'}]).then(hash => chain.waitForTransactionReceipt({hash: hash as Hex})); // faucet(): the reviewer page has no faucet button
    await page.reload(); await page.waitForTimeout(500); if (await button(/^Kết nối ví Reviewer/).count()) await button(/^Kết nối ví Reviewer/).first().click();
    await page.locator('#stake-amount').fill('200'); await send(button('1. Cấp quyền mUSDC'), wallet);
    await button('2. Stake mUSDC').waitFor({timeout: 20_000}); receipt = await send(button('2. Stake mUSDC'), wallet);
    check(await read(f.staking, 'ReviewerStaking', 'availableStake', [reviewer]) === 200n * M, 'Stake'); say('stake', {tx: receipt.transactionHash});

    await project(a.id, creator); const evidence = `# Bằng chứng ${run}\nBản thử đã chạy trên fork.\n`; site.files.set(`${FILES}${run}.md`, evidence);
    await page.getByLabel('Nạp file bằng chứng gốc (UTF-8)').setInputFiles({name: 'evidence.md', mimeType: 'text/markdown', buffer: Buffer.from(evidence)});
    await page.getByLabel('Đường dẫn bằng chứng (URI)').fill(`${FILES}${run}.md`);
    receipt = await send(button('Nộp bằng chứng'), wallet); say('submit evidence', {tx: receipt.transactionHash});
    await project(a.id, creator); await page.locator('#proposal-reviewer').fill(reviewer);
    receipt = await send(page.locator('#review').getByRole('button', {name: 'Mời reviewer', exact: true}), 'Gửi lời mời đánh giá'); say('invite reviewer', {tx: receipt.transactionHash});

    await site.use(reviewer); await page.goto(`${f.full}/sepolia/reviewer`); if (await button(/^Kết nối ví Reviewer/).count()) await button(/^Kết nối ví Reviewer/).first().click();
    receipt = await send(page.getByRole('article', {name: 'Lời mời đánh giá'}).getByRole('button', {name: 'Nhận đánh giá', exact: true}), 'Nhận đánh giá và khóa bảo đảm'); say('accept review', {tx: receipt.transactionHash});
    const review = page.getByRole('article', {name: 'Đánh giá milestone'}); await review.getByRole('checkbox').check({timeout: 20_000});
    await review.getByRole('textbox').fill('Bằng chứng khớp tiêu chí.'); measured.push(...await measure(site, 'reviewer-decision'));
    receipt = await send(review.getByRole('button', {name: 'Duyệt milestone', exact: true}), 'Duyệt milestone'); say('approve milestone', {tx: receipt.transactionHash});

    await project(a.id, creator); receipt = await send(button('Chốt milestone'), wallet); check(await state(a.escrow) === 3, 'Not completed'); say('finalize', {tx: receipt.transactionHash});
    await project(a.id, creator); let before = await balance(creator);
    receipt = await send(button(/^Creator rút tiền/), wallet); check(await balance(creator) - before === 100n * M && await balance(a.escrow) === 0n, 'Withdrawal amount'); say('withdraw', {received: 100n * M, tx: receipt.transactionHash});
    await site.use(reviewer); await page.goto(`${f.full}/sepolia/reviewer`); if (await button(/^Kết nối ví Reviewer/).count()) await button(/^Kết nối ví Reviewer/).first().click();
    before = await balance(reviewer); receipt = await send(page.locator('section[aria-label="Phần thưởng reviewer"]').getByRole('button', {name: 'Nhận phần thưởng reviewer', exact: true}), 'Xác nhận: Nhận phần thưởng reviewer');
    check(await balance(reviewer) - before === 10n * M, 'Reward amount'); say('claim reward', {received: 10n * M, tx: receipt.transactionHash});
    // A wallet that has nothing to do with the project mints; the badge must still go to the creator.
    await project(a.id, visitor); receipt = await send(page.getByRole('region', {name: 'Credential hoàn tất dự án'}).getByRole('button', {name: 'Mint credential', exact: true}), 'Mint credential');
    const tokenId = await read(f.nft, 'CredentialNFT', 'tokenIdFor', [a.id]);
    const [issued] = parseEventLogs({abi: abi('CredentialNFT'), eventName: 'Transfer', logs: receipt.logs}) as any[];
    check(issued?.args.tokenId === tokenId && issued.args.to === creator && await read(f.nft, 'CredentialNFT', 'ownerOf', [issued.args.tokenId]) === creator, 'Credential owner'); say('mint', {tokenId, owner: creator, tx: receipt.transactionHash});
    await project(a.id, visitor); await page.getByText('Token · thông tin kỹ thuật').waitFor({timeout: 20_000}); measured.push(...await measure(site, 'project-completed'));

    const deadline = await read(b.escrow, 'MilestoneEscrow', 'activationDeadline') as bigint;
    await project(b.id, visitor); check(!await page.getByTestId('activation-overdue').count() && await button('Mở hoàn tiền gọi vốn').isDisabled(), 'Refund was open before the deadline');
    await rpc('evm_setNextBlockTimestamp', [Number(deadline) + 1]); await rpc('evm_mine', []);
    await project(b.id, visitor); await page.getByTestId('activation-overdue').waitFor({timeout: 20_000});
    check(await button('Kích hoạt dự án').isDisabled(), 'Activation stayed open after the deadline'); say('activation deadline passed', {deadline}); measured.push(...await measure(site, 'project-overdue'));
    receipt = await send(button('Mở hoàn tiền gọi vốn'), wallet); check(await state(b.escrow) === 2, 'Not refundable'); say('open refund (unrelated wallet)', {tx: receipt.transactionHash});
    await project(b.id, contributor); before = await balance(contributor); measured.push(...await measure(site, 'project-refundable'));
    receipt = await send(button('Nhận hoàn tiền'), wallet); check(await balance(contributor) - before === 50n * M && await balance(b.escrow) === 0n, 'Refund amount'); say('claim refund', {received: 50n * M, tx: receipt.transactionHash});
    writeFileSync(resolve(out, 'flow.json'), json({fork: f, projects: {completed: a, refunded: b}, files: [...site.files], steps, measured, external: [...new Set(site.external)]}));
    const failing = bad(measured); console.log(failing.length ? `LAYOUT/A11Y ${json(failing)}` : `Measured ${measured.length} views, no finding`); if (failing.length) process.exitCode = 1;
  } catch (error) {
    await page.screenshot({path: resolve(out, 'failure.png'), fullPage: true}); writeFileSync(resolve(out, 'failure.txt'), await page.locator('body').innerText());
    console.log(`Errors so far: ${json(site.errors)}`); throw error;
  } finally {await site.context.close();}
}

async function pages(browser: Browser) {
  const {projects, files} = readJson(resolve(out, 'flow.json')) as {projects: Record<string, {id: Hex}>; files: [string, string][]}, v1 = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
  const shared = ['/', '/sepolia', '/sepolia?registry=v1', '/sepolia/projects', '/sepolia/projects?registry=v1', `/sepolia/projects/${projects.completed.id}`, `/sepolia/projects/${projects.refunded.id}`, `/sepolia/projects/${v1}?registry=v1`,
    '/sepolia/create', '/sepolia/create?registry=v1', '/sepolia/dashboard', '/sepolia/dashboard?registry=v1', '/sepolia/reviewer', '/sepolia/reviewer?registry=v1'];
  const jobs = [...shared.map(path => ({site: 'full', path, advanced: false})), ...[...shared, '/credentials', '/credentials?registry=v1'].map(path => ({site: 'owner', path, advanced: false})),
    ...shared.filter(path => path !== '/' && !path.includes('registry=v1')).map(path => ({site: 'full', path, advanced: true}))], results: (Finding & {settled: boolean; wallet: number; external: string[]})[] = [];
  if (values.only) jobs.splice(0, jobs.length, ...jobs.filter(job => `${job.site}${job.advanced ? '-advanced' : ''} ${job.path}`.includes(values.only))); // a rerun of some pages
  await Promise.all(Array.from({length: 4}, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const visit = await open(browser, {advanced: job.advanced}), name = `${job.site}${job.advanced ? '-advanced' : ''}${job.path.replace(/0x([0-9a-f]{6})[0-9a-f]+/, '$1').replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}`;
      for (const [url, body] of files) visit.files.set(url, body);
      const pending = new Map<object, [string, number]>(); // what the page still waits for, named when it does not settle
      visit.page.on('request', request => {const body = request.postData(); pending.set(request, [`${new URL(request.url()).host} ${[...(body ?? '').matchAll(/"method":"(\w+)"/g)].map(x => x[1]).join(',')}`, Date.now()]);});
      for (const event of ['requestfinished', 'requestfailed'] as const) visit.page.on(event as 'requestfinished', request => pending.delete(request));
      await visit.page.goto(`${job.site === 'full' ? f.full : f.owner}${job.path}`); await visit.page.locator('h1').first().waitFor({timeout: 20_000});
      const ready = async () => {
        const since = Date.now(), idle = await visit.page.waitForLoadState('networkidle', {timeout: 20_000}).then(() => true, () => false);
        const loading = async () => (await visit.page.locator('main').innerText()).match(/.*Đang (tải|đồng bộ).*/)?.[0];
        let text = await loading(); // the network also falls quiet between two rounds of reads, so a loading text gets its full 20 s
        while (text && Date.now() - since < 20_000) {await visit.page.waitForTimeout(200); text = await loading();}
        if (!idle || text) console.log(`${name}: ${idle ? 'network idle' : `waiting for ${json([...pending.values()].map(([what, since]) => `${what} ${Date.now() - since} ms`))}`}; text: ${text ?? 'no loading text'}`);
        return idle && !text;
      };
      let settled = await ready();
      if (!settled) {console.log(`${name}: still loading after 20 s, opened once more`); await visit.page.reload(); settled = await ready();} // the fork waits for a public RPC now and then
      await visit.page.waitForTimeout(500);
      for (const one of await measure(visit, name)) results.push({...one, settled, wallet: visit.wallet.length, external: [...new Set(visit.external)]});
      await visit.context.close();
    }
  }));
  writeFileSync(resolve(out, 'pages.json'), json(results));
  const failing = results.filter(x => !x.settled || bad([x]).length || (x.wallet && x.page.startsWith('owner')));
  console.log(json(failing)); console.log(`${results.length} views, ${failing.length} with a finding; still loading after a second try: ${[...new Set(results.filter(x => !x.settled).map(x => x.page))].join(', ') || 'none'}; wallet requests: ${json(Object.fromEntries(results.filter(x => x.wallet).map(x => [x.page, x.wallet])))}`);
  if (failing.length) process.exitCode = 1;
}

if (!['flow', 'pages'].includes(values.part) || !existsSync(values.web)) throw new Error('Use --web <fork-web.json> --part flow|pages --out <dir>');
const browser = await chromium.launch();
try {await (values.part === 'flow' ? flow : pages)(browser);} finally {await browser.close();}
