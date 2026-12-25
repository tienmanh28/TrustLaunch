import {isOwnerReview} from './presentation';
import {messages} from '../i18n';

const t = () => messages('core').ownerWalletPolicy;

// Consent is document-scoped. A URL, saved wallet session or localStorage value
// cannot initiate wallet discovery in the published review experience.
let consent = false;
export function authorizeOwnerWalletReads() {if (isOwnerReview()) consent = true;}
/** Public chain reads ask this first, so a visitor without a wallet still sees data and no wallet is contacted. */
export function hasOwnerWalletReadConsent() {return !isOwnerReview() || consent;}
export function requireOwnerWalletReadConsent() {
  if (isOwnerReview() && !consent) throw new Error(t().noConsent);
}
export function requireOwnerWalletMethod(method: string) {
  if (!isOwnerReview()) return;
  requireOwnerWalletReadConsent();
  if (!['eth_chainId', 'eth_accounts', 'eth_requestAccounts'].includes(method)) throw new Error(t().methodBlocked);
}
