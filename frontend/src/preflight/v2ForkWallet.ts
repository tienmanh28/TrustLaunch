/** Rehearsal wallet, served only in fork mode. It holds no key: the local server asks its own Anvil fork to impersonate the account.
 * window.v2ForkFaults lets the rehearsal simulate wallet problems; window.v2ForkTold, if set, gets every transaction request exactly as the page gave it. */
import {FORK_WALLET} from './v2Deploy';

type Faults = {account?: string; chainId?: string; reject?: boolean; neverSend?: boolean; dropHash?: boolean; failAfterSend?: boolean; data?: string};
const faults = (): Faults => (window as unknown as {v2ForkFaults?: Faults}).v2ForkFaults ?? {};
const select = document.getElementById('fork-account') as HTMLSelectElement;
const listeners: Record<string, (() => void)[]> = {};
select.addEventListener('change', () => listeners.accountsChanged?.forEach(f => f()));
async function server(method: string, params: unknown[]) {
  const r = await fetch('/api/fork-wallet', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({method, params})}), v = await r.json();
  if (!r.ok) throw Object.assign(Error(v.error), {code: -32603});
  return v.result as unknown;
}
const provider = {
  on: (name: string, f: () => void) => {(listeners[name] ??= []).push(f);},
  request: async ({method, params = []}: {method: string; params?: unknown[]}) => {
    const f = faults();
    if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [f.account ?? select.value];
    if (method === 'eth_chainId') return f.chainId ?? document.body.dataset.chain;
    if (method !== 'eth_sendTransaction') throw Object.assign(Error(`Ví diễn tập không hỗ trợ ${method}`), {code: 4200});
    await (window as unknown as {v2ForkTold?: (params: string) => Promise<void>}).v2ForkTold?.(JSON.stringify(params));
    if (f.reject) throw Object.assign(Error('User rejected the request.'), {code: 4001});
    if (f.neverSend) return new Promise(() => undefined);
    const hash = await server(method, f.data ? [{...params[0] as object, data: f.data}] : params);
    if (f.dropHash) return new Promise(() => undefined);
    if (f.failAfterSend) throw Object.assign(Error('Wallet connection lost'), {code: -32000});
    return hash;
  },
};
const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: Object.freeze({info: {rdns: FORK_WALLET, name: 'Ví diễn tập', uuid: 'fork', icon: ''}, provider})}));
window.addEventListener('eip6963:requestProvider', announce); announce();
