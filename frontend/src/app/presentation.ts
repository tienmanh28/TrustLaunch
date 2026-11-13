export type PresentationMode = 'full-dapp' | 'owner-review' | 'blocked';
/**
 * `owner-review` is the internal policy id of the single published website
 * (Interactive Demo + Sepolia read-only). `full-dapp` is the local-only build.
 * Any other value, including the retired `portfolio-public`, is `blocked`.
 */
export function presentationMode(): PresentationMode {
  const value = import.meta.env.VITE_APP_PRESENTATION;
  return value === 'full-dapp' || value === 'owner-review' ? value : 'blocked';
}
// Unknown configuration is never allowed to expose the Full DApp.
export function isOwnerReview() {return presentationMode() === 'owner-review';}
/** Fail-closed walletless mode: true only when no valid presentation is configured. */
export function isPortfolioPublic() {return presentationMode() !== 'full-dapp' && !isOwnerReview();}
export function requireFullDapp() {
  if (presentationMode() !== 'full-dapp' && !isOwnerReview()) throw new Error('Presentation not configured: wallet access and transaction dispatch are disabled.');
}

/** Published review UI never grants transaction authority, even after wallet connection. */
export function requireTransactionAccess() {
  if (presentationMode() !== 'full-dapp') throw new Error('READ-ONLY: website này không ký hoặc gửi giao dịch. Dùng Demo để thực hành thao tác mô phỏng.');
}
