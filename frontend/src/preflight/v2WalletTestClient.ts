/** Browser side of the wallet test page. One trusted click -> at most one eth_sendTransaction. */
import {acceptsWallet, type Mode, type Provider} from './v2Deploy';
import type {describeResult, TestPlan} from './v2WalletTest';

const mode = document.body.dataset.mode as Mode, $ = (id: string) => document.getElementById(id)!, send = $('send') as HTMLButtonElement, connect = $('connect') as HTMLButtonElement;
let wallet: Provider | undefined, account = '', chainId = '', plan: TestPlan | undefined, busy = false, sent = false;
const text = (id: string, value: string) => {$(id).textContent = value;};
const list = (id: string, lines: string[]) => $(id).replaceChildren(...lines.map(l => {const li = document.createElement('li'); li.textContent = l; return li;}));
async function api<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)}), v = await r.json();
  if (!r.ok) throw Error(v.error ?? `HTTP ${r.status}`);
  return v as T;
}
const message = (cause: unknown) => cause instanceof Error ? cause.message : String((cause as {message?: unknown})?.message ?? cause);
window.addEventListener('eip6963:announceProvider', event => {
  const detail = (event as CustomEvent).detail; if (wallet || !acceptsWallet(mode, detail)) return;
  wallet = detail.provider; connect.disabled = false; text('wallet', `Đã thấy ví ${detail.info.rdns}. Bấm Kết nối ví.`);
  const on = (wallet as Provider & {on?: (name: string, f: () => void) => void}).on;
  on?.call(wallet, 'accountsChanged', () => void refresh()); on?.call(wallet, 'chainChanged', () => void refresh());
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
setTimeout(() => {if (!wallet) text('wallet', 'Không thấy MetaMask. Trang chỉ nhận MetaMask; ví khác bị bỏ qua.');}, 1500);
async function read() {
  const [accounts, chain] = await Promise.all([wallet!.request({method: 'eth_accounts'}), wallet!.request({method: 'eth_chainId'})]);
  account = Array.isArray(accounts) ? String(accounts[0] ?? '') : ''; chainId = String(chain);
}
function render() {
  if (plan) {text('gas', plan.gasLimit); text('minimum', `${plan.minimumEth} ETH`); text('cost', `${plan.expectedCostEth} ETH`); list('reasons', plan.reasons);}
  send.disabled = busy || sent || !plan?.ok;
}
async function refresh() {
  if (busy || sent) return;
  try {if (wallet) await read(); plan = await api<TestPlan>('/api/plan', {account, chainId}); if (account) text('account', `Ví đang chọn: ${account}`); text('error', '');}
  catch (cause) {plan = undefined; text('error', message(cause));}
  render();
}
async function follow(hash: string) {
  for (let i = 0; i < 150; i++) {
    try {const r = await api<ReturnType<typeof describeResult>>('/api/result', {hash}); list('result', r.lines); if (r.done) {text('verdict', r.passed ? 'ĐẠT: MetaMask và mạng nhận gas limit của bước 1.' : 'KHÔNG ĐẠT: xem các dòng dưới đây.'); $('verdict').dataset.passed = String(r.passed); return;}}
    catch (cause) {text('error', message(cause));}
    await new Promise(done => setTimeout(done, 4000));
  }
  text('verdict', 'Sau 10 phút vẫn chưa vào block. Ghi lại hash và báo lại; không gửi lần nữa.');
}
connect.addEventListener('click', event => {if (event.isTrusted && wallet) void wallet.request({method: 'eth_requestAccounts'}).then(refresh, cause => text('error', message(cause)));});
send.addEventListener('click', async event => {
  if (!event.isTrusted || busy || sent || !wallet || !plan?.ok) return;
  busy = true; render(); text('error', '');
  try {
    await read(); const fresh = await api<TestPlan>('/api/plan', {account, chainId}); plan = fresh;
    if (!fresh.ok || !fresh.tx) return;
    await read(); if (account.toLowerCase() !== fresh.tx.from.toLowerCase() || chainId.toLowerCase() !== fresh.tx.chainId.toLowerCase()) throw Error('Ví hoặc mạng vừa đổi. Chưa gửi gì.');
    text('verdict', 'Đang chờ bạn duyệt trong MetaMask. Mở phần chi tiết phí và xem gas limit trước khi duyệt.');
    const hash = await wallet.request({method: 'eth_sendTransaction', params: [fresh.tx]}); // the only wallet write
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Ví không trả về hash');
    sent = true; text('hash', hash); text('verdict', 'Đã gửi. Đang chờ vào block…'); void follow(hash);
  } catch (cause) {text('verdict', ''); text('error', `${message(cause)}${(cause as {code?: unknown})?.code !== undefined ? ` (mã ${(cause as {code: unknown}).code})` : ''}. Chụp màn hình lỗi này; đây cũng là kết quả của phép thử.`);}
  finally {busy = false; render();}
});
$('recheck').addEventListener('click', () => void refresh());
void refresh(); setInterval(() => void refresh(), 20_000);
