import {clientError} from './clientError';
import {keccak256, type Hex} from 'viem';
import {verifyProjectMetadata} from './registry';
import {PUBLIC_IPFS_GATEWAYS} from '../utils/ipfs';
import {messages} from '../i18n';

const t = () => messages('core').publicPinning;
export interface PublicPin {uri: string; hash: Hex; size: number; fileId: string}
export function configuredPinningUrl(): string | undefined {
  const value = import.meta.env.VITE_PUBLIC_PINNING_URL?.trim();
  if (!value) return undefined;
  const url = new URL(value);
  const local = import.meta.env.DEV && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/v1/pins' || (url.protocol !== 'https:' && !local))
    throw new Error('Pinning URL requires HTTPS /v1/pins.');
  return url.href;
}
export async function uploadPublicMetadata(endpoint: string, accessToken: string, bytes: Uint8Array, fetcher: typeof fetch = fetch): Promise<PublicPin> {
  if (!accessToken.trim()) throw clientError('upload_failed', t().needToken);
  if (bytes.length > 65536) throw clientError('metadata_too_large', t().tooLarge);
  const hash = keccak256(bytes); verifyProjectMetadata(bytes, hash);
  const response = await fetcher(endpoint, {method: 'POST', credentials: 'omit',
    headers: {'content-type': 'application/json', authorization: `Bearer ${accessToken.trim()}`},
    body: new Blob([new Uint8Array(bytes)], {type: 'application/json'}), signal: AbortSignal.timeout(25000)});
  if (!response.ok) throw clientError('upload_failed', t().uploadFailed(response.status));
  const pin = await response.json() as PublicPin;
  if (pin.hash?.toLowerCase() !== hash.toLowerCase() || pin.size !== bytes.length || !pin.fileId
    || !/^ipfs:\/\/(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(pin.uri)) throw clientError('metadata_mismatch', t().responseMismatch);
  return pin;
}
export async function verifyPublicPin(pin: PublicPin, fetcher: typeof fetch = fetch): Promise<void> {
  const cid = pin.uri.slice(7);
  for (const host of PUBLIC_IPFS_GATEWAYS) {
    let bytes: Uint8Array;
    try {
      const response = await fetcher(`${host}${cid}`, {credentials: 'omit', signal: AbortSignal.timeout(8000)});
      if (!response.ok) continue;
      if (Number(response.headers.get('content-length')) > 65536) throw new Error('Metadata too large');
      const reader = response.body?.getReader(); if (!reader) continue;
      const chunks: Uint8Array[] = []; let size = 0;
      try {
        while (true) { const next = await reader.read(); if (next.done) break;
          size += next.value.length; if (size > 65536) { await reader.cancel(); throw new Error('Metadata too large'); } chunks.push(next.value); }
      } finally { reader.releaseLock(); }
      bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    } catch (cause) { if (cause instanceof Error && cause.message === 'Metadata too large') throw cause; continue; }
    // Integrity errors do not fall through to another gateway.
    verifyProjectMetadata(bytes, pin.hash);
    if (bytes.length !== pin.size) throw new Error('Readback size mismatch');
    return;
  }
  throw clientError('metadata_unread', t().notReadBack);
}
