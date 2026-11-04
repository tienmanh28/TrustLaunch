export type PresentationMode = 'portfolio-public' | 'full-dapp' | 'blocked';
export function presentationMode(): PresentationMode {
  const value = import.meta.env.VITE_APP_PRESENTATION;
  return value === 'portfolio-public' || value === 'full-dapp' ? value : 'blocked';
}
// Unknown configuration is never allowed to expose the Full DApp.
export function isPortfolioPublic() {return presentationMode() !== 'full-dapp';}
export function requireFullDapp() {
  if (presentationMode() !== 'full-dapp') throw new Error('Portfolio Public: wallet access and transaction dispatch are disabled.');
}
