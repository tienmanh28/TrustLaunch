import {ipfsRawUrl, isIpfsGatewayUrl} from './ipfs';
export function resourceLink(uri: string): string | undefined {
  const ipfs = ipfsRawUrl(uri); if (ipfs) return ipfs;
  if (uri.startsWith('ipfs://') || isIpfsGatewayUrl(uri)) return undefined;
  try {const u = new URL(uri); if (u.protocol === 'https:' && !u.username && !u.password) return u.href;} catch { /* Unsafe URI remains text only. */ }
}
