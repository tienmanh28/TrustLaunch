import {isOwnerReview} from './presentation';

// Consent is document-scoped. A URL, saved wallet session or localStorage value
// cannot initiate wallet discovery in the published review experience.
let consent = false;
export function authorizeOwnerWalletReads() {if (isOwnerReview()) consent = true;}
/** Public chain reads ask this first, so a visitor without a wallet still sees data and no wallet is contacted. */
export function hasOwnerWalletReadConsent() {return !isOwnerReview() || consent;}
export function requireOwnerWalletReadConsent() {
  if (isOwnerReview() && !consent) throw new Error('Chưa có tài khoản được cấp quyền. Bấm Kết nối ví để xem dữ liệu; không ký hoặc gửi giao dịch.');
}
export function requireOwnerWalletMethod(method: string) {
  if (!isOwnerReview()) return;
  requireOwnerWalletReadConsent();
  if (!['eth_chainId', 'eth_accounts', 'eth_requestAccounts'].includes(method)) throw new Error('READ-ONLY: yêu cầu ký/gửi hoặc quyền ví khác bị khóa trong chế độ trải nghiệm.');
}
