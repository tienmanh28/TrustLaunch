/** IPFS identity and transport configuration. No credentials or upload configuration.
 * Checked on 2026-12-24 from a browser with the three pinned v2 files (bytes and CORS): filebase and orbitor answered in about 1 s, pinata in 4 to 7 s.
 * ipfs.io, dweb.link, w3s.link (HTTP 429, no CORS header) and 4everland.io (timeout) no longer serve plain downloads, so they are never fetched. */
export const PUBLIC_IPFS_GATEWAYS = ['https://ipfs.filebase.io/ipfs/', 'https://ipfs.orbitor.dev/ipfs/', 'https://gateway.pinata.cloud/ipfs/'];
/** Links people may still paste from the retired gateways: the CID is read from them, the bytes come from the list above. */
const LINK_ONLY_HOSTS = ['ipfs.io', 'dweb.link', 'w3s.link', 'ipfs.4everland.io'];
function gateway(value: string): string {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/ipfs/'
    || !/^[a-z0-9.-]+$/i.test(u.hostname) || !u.hostname.includes('.') || /^(?:\d+\.){3}\d+$/.test(u.hostname)
    || /(?:^|\.)(?:localhost|local|internal)$/.test(u.hostname)) throw new Error('IPFS gateway requires a public HTTPS /ipfs/ URL.');
  return u.href;
}
export function ipfsGateways(): string[] {
  return [...new Set([import.meta.env.VITE_IPFS_PRIMARY_GATEWAY || PUBLIC_IPFS_GATEWAYS[0], import.meta.env.VITE_IPFS_SECONDARY_GATEWAY || PUBLIC_IPFS_GATEWAYS[1], import.meta.env.VITE_IPFS_FALLBACK_GATEWAY || PUBLIC_IPFS_GATEWAYS[2]].map(gateway))];
}
export function ipfsTimeout(): number {
  const configured = Number(import.meta.env.VITE_IPFS_TIMEOUT_MS || 8000);
  return Number.isFinite(configured) ? Math.min(30000, Math.max(1000, configured)) : 8000;
}
/** Decode the supported CIDv0/base58 and CIDv1/base32 encodings and multihash framing. */
export function validCid(cid: string): boolean {
  if (cid.length > 120) return false;
  if (/^Qm[1-9A-HJ-NP-Za-km-z]{44}$/.test(cid)) {
    let n = 0n; for (const c of cid) n = n * 58n + BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c));
    const bytes: number[] = []; while (n) {bytes.unshift(Number(n & 255n)); n >>= 8n;}
    return bytes.length === 34 && bytes[0] === 18 && bytes[1] === 32;
  }
  if (!/^b[a-z2-7]+$/.test(cid)) return false;
  const bytes: number[] = []; let buffer = 0, bits = 0;
  for (const c of cid.slice(1)) {buffer = (buffer << 5) | 'abcdefghijklmnopqrstuvwxyz234567'.indexOf(c); bits += 5; if (bits >= 8) {bits -= 8; bytes.push((buffer >> bits) & 255);}}
  if (bits >= 5 || Math.ceil(bytes.length * 8 / 5) !== cid.length - 1 || (buffer & ((1 << bits) - 1)) !== 0) return false;
  let at = 0;
  const varint = () => {let n = 0, factor = 1; for (let i = 0; i < 5 && at < bytes.length; i++) {const b = bytes[at++]; n += (b & 127) * factor; if (!(b & 128)) return n; factor *= 128;} return -1;};
  return varint() === 1 && varint() > 0 && varint() >= 0 && (() => {const size = varint(); return size > 0 && size === bytes.length - at;})();
}
export interface IpfsAddress {cid: string; path: string; canonicalUri: string; gateways: string[]}
export function resolveIpfs(uri: string): IpfsAddress | undefined {
  let address: string;
  if (uri.startsWith('ipfs://')) address = uri.slice(7);
  else {
    let u: URL; try {u = new URL(uri);} catch {return;}
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return;
    const bases = [...ipfsGateways().map(x => new URL(x).hostname), ...LINK_ONLY_HOSTS];
    if (bases.includes(u.hostname) && u.pathname.startsWith('/ipfs/')) address = uri.slice(uri.indexOf('/ipfs/') + 6);
    else {const match = u.hostname.match(/^([a-z2-7]+)\.ipfs\.(.+)$/); if (!match || !bases.includes(match[2])) return; address = match[1] + (uri.match(/^https:\/\/[^/]+(\/[^?#]*)?$/)?.[1] ?? '');}
  }
  const slash = address.indexOf('/'), cid = slash < 0 ? address : address.slice(0, slash), path = slash < 0 ? '' : address.slice(slash);
  if (!validCid(cid) || path.length > 2048 || /[?#\\\s\u0000-\u001f]/.test(path)) return;
  try {for (const segment of path.split('/')) {const decoded = decodeURIComponent(segment); if (decoded === '.' || decoded === '..' || /[\\/\u0000-\u001f\u007f]/.test(decoded)) return;}} catch {return;}
  return {cid, path, canonicalUri: `ipfs://${cid}${path}`, gateways: ipfsGateways().map(base => `${base}${cid}${path}`)};
}
// Bounded session transport hints only. Preview bytes are always freshly fetched on retry.
const selected = new Map<string,string>();
export function rememberIpfsGateway(address: IpfsAddress, url: string) {
  if (!address.gateways.includes(url)) return;
  selected.delete(address.canonicalUri); selected.set(address.canonicalUri, url);
  if (selected.size > 64) selected.delete(selected.keys().next().value!);
}
export function ipfsRawUrl(uri: string): string | undefined {
  const address = resolveIpfs(uri); return address && (selected.get(address.canonicalUri) || address.gateways[0]);
}
export function clearIpfsTransportHints() {selected.clear();}

export function selectedIpfsRawUrl(uri: string): string | undefined {const address = resolveIpfs(uri); return address && selected.get(address.canonicalUri);}

export function isIpfsGatewayUrl(uri: string): boolean {
  try {const u = new URL(uri); const hosts = [...ipfsGateways().map(base => new URL(base).hostname), ...LINK_ONLY_HOSTS];
    return hosts.includes(u.hostname) && u.pathname.startsWith('/ipfs/') || hosts.some(host => u.hostname.endsWith('.ipfs.' + host));
  } catch {return false;}
}
