/** Browser side of the v2 signing queue. One trusted click -> at most one eth_sendTransaction. It never retries a transaction;
 * it only retries telling the server about a hash the wallet already returned. */
import {keccak256} from 'viem';
import {acceptsWallet, type Mode, type Provider, type WalletTransaction} from './v2Deploy';
import type {CheckResult, V2Queue} from './v2Queue';

type View = ReturnType<V2Queue['view']> & {serverNote?: string; boot?: string};
const mode = document.body.dataset.mode as Mode, boot = document.body.dataset.boot!;
const $ = (id: string) => document.getElementById(id)!;
const button = $('sign') as HTMLButtonElement;
let down = false, wallet: Provider | undefined, account = '', chainId = '', busy = false, view: View | undefined, checked: CheckResult | undefined, ticket = 0, running = 0;
const text = (id: string, value: string) => {$(id).textContent = value;};
const cell = (row: HTMLElement, value: string) => {const td = document.createElement('td'); td.textContent = value; row.append(td); return td;};

/** How long to wait for the local server. Without a limit, one request that never ends would stop the page for good.
 * Arming may need several RPC rounds; if it does take longer, the step stays locked on the server and nothing reaches the wallet. */
const WAIT: Record<string, number> = {'/api/state': 10_000, '/api/check': 60_000, '/api/arm': 120_000};
async function api<T>(path: string, body: unknown = {}): Promise<T> {
  const r = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body), signal: AbortSignal.timeout(WAIT[path] ?? 30_000)});
  const value = await r.json();
  if (!r.ok) throw Error(value.error ?? `HTTP ${r.status}`);
  return value as T;
}

window.addEventListener('eip6963:announceProvider', event => {
  const detail = (event as CustomEvent).detail;
  if (wallet || !acceptsWallet(mode, detail)) return;
  wallet = detail.provider;
  text('wallet', `Đã thấy ví ${detail.info.rdns}.`); ($('connect') as HTMLButtonElement).disabled = false;
  const on = (wallet as Provider & {on?: (name: string, f: () => void) => void}).on;
  on?.call(wallet, 'accountsChanged', () => void readWallet().then(() => recheck())); on?.call(wallet, 'chainChanged', () => void readWallet().then(() => recheck()));
  void readWallet().then(() => recheck());
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
setTimeout(() => {if (!wallet) text('wallet', mode === 'LIVE' ? 'Không thấy MetaMask. Mở trang này trong trình duyệt có cài MetaMask; ví khác không được nhận.' : 'Không thấy ví diễn tập.');}, 1500);

async function readWallet() {
  if (!wallet) return;
  const [accounts, chain] = await Promise.all([wallet.request({method: 'eth_accounts'}), wallet.request({method: 'eth_chainId'})]);
  account = Array.isArray(accounts) ? String(accounts[0] ?? '') : ''; chainId = String(chain);
  text('account', account ? `Ví đang chọn: ${account} · chain ${Number(chainId)}` : 'Ví chưa kết nối với trang.');
}

// A returned hash is the only evidence of a sent transaction: keep it in localStorage until the server has it on disk.
const KEY = 'v2-deploy-unsent';
type Pending = {session: string; step: string; armId: string; hash: string};
const pending = (): Pending[] => JSON.parse(localStorage.getItem(KEY) ?? '[]') as Pending[];
let flushing = false;
async function flush() {
  if (flushing) return; flushing = true;
  try {
    for (const p of pending()) {
      if (view && p.session !== view.id) {localStorage.setItem(KEY, JSON.stringify(pending().filter(x => x.hash !== p.hash))); continue;}
      try {await api('/api/sent', p); localStorage.setItem(KEY, JSON.stringify(pending().filter(x => x.hash !== p.hash)));}
      catch (cause) {text('error', `Đã có hash ${p.hash} nhưng server chưa ghi được: ${cause instanceof Error ? cause.message : cause}. Trang sẽ báo lại, KHÔNG ký lại.`); return;}
    }
  } finally {flushing = false;}
}

/** The server was started again after this page was loaded: the page may be older than the code that now runs. */
const stale = () => !!view && view.boot !== boot;

function render() {
  if (!view) return;
  text('stale', stale() ? `Server đã chạy lại. Nút ký ở tab này bị khoá.${busy ? ' Còn cửa sổ MetaMask thì duyệt hoặc Reject trong đó trước; không còn cửa sổ nào thì bấm "Tải lại trang".' : ' Bấm "Tải lại trang" để ký tiếp.'}` : '');
  // Also while the wallet is asked: its window may be gone for good. A reload loses nothing; a transaction that was sent is found by nonce.
  ($('reload') as HTMLButtonElement).hidden = !stale();
  const v = view, now = v.steps[v.current];
  const table = $('steps'); table.replaceChildren();
  for (const s of v.steps) {
    const row = document.createElement('tr'); row.dataset.status = s.status; if (s.n - 1 === v.current) row.className = 'now';
    cell(row, String(s.n)); cell(row, s.title); cell(row, s.role); cell(row, s.call); cell(row, s.external ? 'xong (người khác đã gọi)' : {PENDING: 'chưa ký', ARMED: 'đã đưa cho ví', SENT: 'đã gửi', CONFIRMED: 'xong', REVERTED: 'REVERT'}[s.status]);
    const td = cell(row, ''); if (s.hash) {const a = document.createElement('a'); a.href = `${v.explorer}/tx/${s.hash}`; a.textContent = `${s.hash.slice(0, 10)}…`; a.target = '_blank'; a.rel = 'noreferrer'; if (v.mode === 'LIVE') td.append(a); else td.textContent = `${s.hash.slice(0, 10)}…`;}
    table.append(row);
  }
  const deployed = v.steps.find(s => s.id === 'deploy-nft')!.status === 'CONFIRMED';
  text('verification', deployed ? `Kiểm sau deploy: ${v.verification.status === 'OK' ? 'khớp' : v.verification.status === 'FAILED' ? 'KHÔNG KHỚP' : 'đang chờ'}. ${v.verification.detail ?? ''}` : '');
  text('halted', v.halted ? `ĐÃ DỪNG: ${v.halted}` : '');
  text('review', v.review ? `CẦN KIỂM: ${v.review.reason}. Chưa gửi thêm gì. Chạy lại server với --recheck (checklist, mục D5).` : '');
  text('rpcs', `RPC đang dùng: ${v.rpcs.join(' + ')}${v.standby.length ? `; dự phòng: ${v.standby.join(', ')}` : '; không có dự phòng'}`);
  text('status', now ? `Bước ${now.n}/${v.steps.length}: ${now.note ?? now.status}` : 'Mọi bước đã xong.');
  $('status').dataset.step = String(now?.n ?? 0); $('status').dataset.state = now?.status ?? 'DONE';
  const details = $('details'); details.replaceChildren();
  const c = checked && now && checked.step === now.id ? checked : undefined;
  if (now) {
    const add = (name: string, value: string) => {const row = document.createElement('tr'), th = document.createElement('th'); th.textContent = name; row.append(th); cell(row, value); details.append(row);};
    add('Bước', `${now.n}. ${now.title}`); add('Ví phải ký', `${now.role} ${now.signer}`); add('Gọi hàm', now.call);
    if (c?.tx) add('Gửi tới', c.tx.to ?? '(tạo contract mới)');
    if (c?.tx) {add('Nonce', String(Number(c.tx.nonce))); add('Dữ liệu', `${(c.tx.data.length - 2) / 2} byte, keccak256 ${keccak256(c.tx.data)}`);}
    for (const [name, value] of c?.args ?? []) add(`  ${name}`, value);
    if (c?.gasLimit) {add('Gas limit', `${c.gasLimit} (ước lượng ${c.gasEstimate} × ${c.gasFactor})`); add('Phí tối đa', c.maxCostEth ? `${c.maxCostEth} ETH` : '');}
  }
  const list = $('checks'); list.replaceChildren();
  for (const k of c?.checks ?? []) {const li = document.createElement('li'); li.dataset.ok = String(k.ok); li.textContent = `${k.ok ? '✓' : '✗ KHOÁ'} ${k.name}: ${k.detail}`; list.append(li);}
  button.textContent = now ? `Ký bước ${now.n} bằng ví ${now.role}` : 'Đã xong';
  button.disabled = busy || down || stale() || !wallet || !c?.ok || now?.status !== 'PENDING' || pending().length > 0;
}

let refreshing: Promise<void> | undefined;
/** One at a time: with a slow server the timer must not pile up requests. */
const refresh = () => refreshing ??= readState().finally(() => {refreshing = undefined;});
async function readState() {
  try {
    const before = view && `${view.current}:${view.steps[view.current]?.status}:${view.verification.status}`;
    view = await api<View>('/api/state'); const back = down; down = false; await flush();
    text('server', view.serverNote ?? '');
    if (back || before !== `${view.current}:${view.steps[view.current]?.status}:${view.verification.status}`) {checked = undefined; void recheck();}
  } catch (cause) {text('server', `Server chưa trả lời (${cause instanceof Error ? cause.message : cause}). Nếu dòng lệnh đã tắt thì chạy lại server; đừng đóng tab này.`); checked = undefined; down = true;}
  render();
}
/** A new wallet, chain or step (`changed`) makes a running check obsolete. The timer and the button do not: with a dead RPC a check is
 * slower than they are, and restarting it each time would lock the button without ever showing why. */
async function recheck(changed = true) {
  if (!changed && running) return;
  const mine = ++ticket;
  if (!view || down || busy || stale() || view.steps[view.current]?.status !== 'PENDING') {running = 0; return render();}
  running = mine; text('checking', 'Đang kiểm…');
  try {await readWallet(); const result = await api<CheckResult>('/api/check', {account, chainId}); if (mine === ticket) checked = result;}
  catch (cause) {if (mine === ticket) {checked = undefined; text('error', cause instanceof Error ? cause.message : String(cause));}}
  if (running === mine) running = 0;
  if (!running) text('checking', '');
  render();
}

async function sign(event: MouseEvent) {
  if (!event.isTrusted || busy || stale() || !wallet || !view || !checked?.ok || !checked.digest || pending().length) return;
  const step = view.steps[view.current]; busy = true; render(); text('error', '');
  let armId: string | undefined, asked = false;
  try {
    await readWallet();
    const reply = await api<{armed: false; check: CheckResult} | {armed: true; armId: string; tx: WalletTransaction; check: CheckResult}>('/api/arm', {step: step.id, account, chainId, digest: checked.digest, boot});
    checked = reply.check;
    if (!reply.armed) return;
    armId = reply.armId;
    const [accounts, chain] = await Promise.all([wallet.request({method: 'eth_accounts'}), wallet.request({method: 'eth_chainId'})]); // may have changed while the server was checking
    if (String((accounts as string[])[0]).toLowerCase() !== reply.tx.from.toLowerCase() || String(chain).toLowerCase() !== reply.tx.chainId.toLowerCase()) throw Error('Ví hoặc chain vừa đổi. Chưa gửi gì.');
    text('status', `Bước ${step.n}: đang chờ bạn duyệt trong ví…`);
    asked = true;
    const hash = await wallet.request({method: 'eth_sendTransaction', params: [reply.tx]}); // the only wallet write
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Ví không trả về hash');
    localStorage.setItem(KEY, JSON.stringify([...pending(), {session: view.id, step: step.id, armId, hash}]));
    await flush();
  } catch (cause) {
    const code = (cause as {code?: unknown})?.code, detail = cause instanceof Error ? cause.message : String((cause as {message?: unknown})?.message ?? cause);
    text('error', detail);
    if (armId) try {
      if (!asked || code === 4001) await api('/api/rejected', {step: step.id, armId, code: asked ? 4001 : 'not-requested'});
      else await api('/api/unknown', {step: step.id, armId, detail});
    } catch (failure) {text('error', `${detail}. Server chưa ghi được: ${failure instanceof Error ? failure.message : failure}`);}
  } finally {busy = false; checked = undefined; await refreshing; await refresh(); void recheck();}
}

$('connect').addEventListener('click', event => {if (event.isTrusted && wallet) void wallet.request({method: 'eth_requestAccounts'}).then(readWallet).then(() => recheck(), cause => text('error', String((cause as Error).message ?? cause)));});
$('reload').addEventListener('click', () => location.reload());
$('recheck').addEventListener('click', () => void recheck(false));
button.addEventListener('click', event => void sign(event));
void refresh().then(() => recheck());
setInterval(() => void refresh(), 2000);
setInterval(() => void recheck(false), 20_000);
