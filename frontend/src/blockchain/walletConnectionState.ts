import {messages} from '../i18n';

const t = () => messages('core').walletConnectionState;
// Shared for the lifetime of the tab, including route changes. Availability is
// independent of account authorization; a transport connection is not login.
export const WALLET_SESSION_EVENT = 'trustlaunch:wallet-session';
export const WALLET_REQUEST_EVENT = 'trustlaunch:wallet-request';
export let walletRequestPending = false;
let externalRequestPending = false;
export function markExternalWalletRequestPending() {externalRequestPending = true; setWalletRequestPending(true);}
// Explicit recovery after the user has handled the existing extension dialog.
export function acknowledgeExternalWalletRequest() {
  if (externalRequestPending) {externalRequestPending = false; setWalletRequestPending(false);}
}
export let locallyDisconnected = false;
// An explicit disconnect revokes any older connection request, including one
// whose extension dialog settles after the UI watchdog has expired.
export let walletSessionRevision = 0;
export function setWalletRequestPending(value: boolean) {
  walletRequestPending = value;
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WALLET_REQUEST_EVENT));
}
export function notifyWalletSession() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(WALLET_SESSION_EVENT));
}
export function disconnectWalletSession() {
  ++walletSessionRevision;
  locallyDisconnected = true;
  notifyWalletSession();
}
export function authorizeWalletSession() { locallyDisconnected = false; }
/** Takes the error itself or the `error` of a reconnect diagnostic, which names the case in `reason` and `timedOut`. */
const told = new Set<string>();
/** True for a sentence walletConnectionMessage gave, in either language: it already says what to do and needs no other advice. */
export const isWalletConnectionMessage = (text: string) => told.has(text);
export function walletConnectionMessage(error: unknown): string {
  const text = connectionText(error);
  told.add(text);
  return text;
}
function connectionText(error: unknown): string {
  let current = error;
  for (let depth = 0; depth < 8 && current && typeof current === 'object'; depth++) {
    const item = current as {code?: number | string; reason?: string; timedOut?: boolean; message?: string; cause?: unknown};
    if (item.code === -32002 || /already pending|already processing/i.test(item.message ?? '')) return t().alreadyPending;
    if (item.code === 4001) return t().declined;
    if (item.code === 4900 || item.code === 4901) return t().disconnected;
    if (item.code === 'wallet_missing' || item.reason === 'wallet_missing') return t().missing;
    if (item.code === 'wallet_timeout' || item.timedOut) return t().noResponse;
    current = item.cause;
  }
  return t().failed;
}
