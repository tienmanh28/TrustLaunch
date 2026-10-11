/** Browser presentation only; stored metadata/evidence URIs remain canonical. */
export const IPFS_GATEWAY = 'https://lime-active-goose-564.mypinata.cloud';
export function resourceLink(uri: string): string | undefined {
  if (/^ipfs:\/\/(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,})(\/[^?#\s]*)?$/.test(uri)) {
    const path = uri.slice(7);
    if (path.split('/').some(segment => segment === '.' || segment === '..')) return undefined;
    return `${IPFS_GATEWAY}/ipfs/${path}`;
  }
  try {
    const url = new URL(uri);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Invalid resources have no Open action. */ }
}
