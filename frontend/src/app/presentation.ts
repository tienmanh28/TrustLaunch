export type PresentationMode = 'portfolio-public' | 'full-dapp' | 'owner-review' | 'blocked';
export function presentationMode(): PresentationMode {
  const value = import.meta.env.VITE_APP_PRESENTATION;
  return value === 'portfolio-public' || value === 'full-dapp' || value === 'owner-review' ? value : 'blocked';
}
// Unknown configuration is never allowed to expose the Full DApp.
export function isOwnerReview() {return presentationMode() === 'owner-review';}
export function isPortfolioPublic() {return presentationMode() !== 'full-dapp' && !isOwnerReview();}
export function requireFullDapp() {
  if (presentationMode() !== 'full-dapp' && !isOwnerReview()) throw new Error('Portfolio Public: wallet access and transaction dispatch are disabled.');
}

/** Published review UI never grants transaction authority, even after wallet connection. */
export function requireTransactionAccess() {
  if (presentationMode() !== 'full-dapp') throw new Error('READ-ONLY: website này không ký hoặc gửi giao dịch. Dùng Demo để thực hành thao tác mô phỏng.');
}
