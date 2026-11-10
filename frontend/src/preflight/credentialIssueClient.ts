/** Browser side of the local D2 demo-mint page. One trusted click -> at most one eth_sendTransaction. */
import {CHAIN_HEX, isMetaMaskAnnouncement} from './credentialDeploy';
import {CREDENTIAL_NFT, SIGNER, type IssueTransaction} from './credentialIssue';

type Provider = {request: (a: {method: string; params?: unknown[]}) => Promise<unknown>};
const $ = (id: string) => document.getElementById(id)!;
const show = (id: string, text: string) => {$(id).textContent = text;};
let metamask: Provider | undefined, sent = false;

// MetaMask only: its EIP-6963 announcement (rdns io.metamask). window.ethereum and any other wallet are ignored.
window.addEventListener('eip6963:announceProvider', event => {
  const detail = (event as CustomEvent).detail;
  if (!isMetaMaskAnnouncement(detail) || metamask) return;
  metamask = detail.provider;
  show('wallet', 'MetaMask detected (EIP-6963, io.metamask).');
  ($('sign') as HTMLButtonElement).disabled = sent;
});
window.dispatchEvent(new Event('eip6963:requestProvider'));
setTimeout(() => {if (!metamask) show('wallet', 'MetaMask not found on this page. Open it in the browser where MetaMask is installed. Other wallets are not accepted.');}, 1500);

async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const json = await r.json();
  if (!r.ok) throw Error(json.error ?? `HTTP ${r.status}`);
  return json as T;
}

async function sign(event: MouseEvent) {
  if (!event.isTrusted || !metamask || sent) return;
  sent = true; ($('sign') as HTMLButtonElement).disabled = true; show('error', '');
  try {
    await metamask.request({method: 'eth_requestAccounts'});
    const [accounts, chain] = await Promise.all([metamask.request({method: 'eth_accounts'}), metamask.request({method: 'eth_chainId'})]);
    if (chain !== CHAIN_HEX) throw Error(`MetaMask is on chain ${String(chain)}, not Sepolia (${CHAIN_HEX}). Switch network in MetaMask, then reload. Nothing was sent.`);
    const account = Array.isArray(accounts) ? String(accounts[0] ?? '') : '';
    if (account.toLowerCase() !== SIGNER.toLowerCase()) throw Error(`MetaMask account ${account || '(none)'} is not the agreed signer ${SIGNER}. Nothing was sent.`);
    const {tx} = await api<{tx: IssueTransaction}>('/api/issue/tx'); // server re-checks eligibility and the nonce on both RPCs
    if (tx.from.toLowerCase() !== account.toLowerCase() || tx.chainId !== CHAIN_HEX || tx.to.toLowerCase() !== CREDENTIAL_NFT.toLowerCase() || tx.value !== '0x0')
      throw Error('Server transaction does not match this session; STOP');
    show('status', 'Waiting for your approval in MetaMask…');
    const hash = await metamask.request({method: 'eth_sendTransaction', params: [tx]}); // the only wallet write
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('MetaMask returned no transaction hash. Do not retry; check MetaMask activity.');
    show('hash', hash);
    await api('/api/issue/hash', {hash});
    poll();
  } catch (cause) {
    show('error', cause instanceof Error ? cause.message : String(cause));
    show('status', 'Stopped. Nothing is retried automatically.');
  }
}

async function poll() {
  try {
    const s = await api<{status: string; detail?: string}>('/api/issue/status');
    show('status', `${s.status}${s.detail ? ` — ${s.detail}` : ''}`);
    if (!['MINTED_VERIFIED', 'STOPPED', 'REVERTED'].includes(s.status)) setTimeout(poll, 3000);
  } catch (cause) {show('error', String(cause));}
}

$('sign').addEventListener('click', event => void sign(event));
void api<{summary: Record<string, string>}>('/api/issue/tx').then(({summary}) => {
  $('summary').textContent = Object.entries(summary).map(([k, v]) => `${k}: ${v}`).join('\n');
}).catch(cause => show('error', `Server refused to prepare the transaction: ${String(cause)}`));
