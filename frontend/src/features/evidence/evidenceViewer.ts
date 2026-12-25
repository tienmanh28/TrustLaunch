import {keccak256} from 'viem';
import {resolveIpfs, ipfsTimeout, rememberIpfsGateway} from '../../utils/ipfs';
import {resourceLink} from '../../utils/resourceLink';
import {messages} from '../../i18n';

const t = () => messages('sepolia').evidenceViewer;

export interface EvidenceContext {
  title?: string; projectId?: string; projectTitle?: string; milestone?: string; chain?: string;
  block?: string; submittedAt?: string; reviewer?: string; status?: string;
  back?: string; source?: string; escrow?: string; origin?: string;
}
export const EVIDENCE_PREVIEW_LIMIT = 1_000_000;
export const EVIDENCE_TIMEOUT = ipfsTimeout();
export function evidenceViewerUrl(uri: string, hash: string, context: EvidenceContext = {}) {
  const query = new URLSearchParams({uri, hash});
  for (const [key, value] of Object.entries(context)) if (value) query.set(key, value);
  return `/sepolia/evidence?${query}`;
}
export function evidenceCid(uri: string) {return resolveIpfs(uri)?.cid ?? (uri.startsWith('ipfs://') ? uri.slice(7).split('/')[0] || undefined : undefined);}
export function evidenceBackPath(value: string | null) {
  return value && /^\/sepolia(?:\/projects\/0x[0-9a-fA-F]{64}(?:\?(?:from=(?:reviewer|portfolio|projects)(?:&registry=v[12])?|registry=(?:legacy|v[12])))?)?(?:#(?:review|current-task))?$/.test(value) ? value : '/sepolia/projects';
}
export interface GatewayAttempt {url: string; duration: number; status?: number; kind: string}
export interface EvidencePreview {text: string; mime: string; hash: string; bytes: number; gatewayUrl?: string; canonicalUri?: string; attempts?: GatewayAttempt[]}
export class EvidenceRetrievalError extends Error {
  /** `text` is read again when shown, so a visible error follows a language switch. */
  constructor(public text: () => string, public kind: string, public attempts: GatewayAttempt[] = [], public gatewayUrl?: string) {super(text());}
}
/** One bounded sequence; each candidate gets an independent timeout/controller. */
export async function loadEvidencePreview(uri: string, signal: AbortSignal): Promise<EvidencePreview> {
  const ipfs = resolveIpfs(uri), href = resourceLink(uri);
  if (!href) throw new EvidenceRetrievalError(() => t().invalidSource, 'invalid_uri');
  const candidates = ipfs?.gateways ?? [href], attempts: GatewayAttempt[] = [];
  for (const url of candidates) {
    if (signal.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    const controller = new AbortController(), started = Date.now(); let status: number | undefined, timedOut = false;
    let abortReject!: (reason: unknown) => void;
    const aborted = new Promise<never>((_resolve, reject) => {abortReject = reject;});
    const cancel = () => {controller.abort(signal.reason); abortReject(signal.reason ?? new DOMException('Aborted', 'AbortError'));};
    signal.addEventListener('abort', cancel, {once: true});
    const timer = setTimeout(() => {timedOut = true; controller.abort(); abortReject(new Error('Timeout'));}, EVIDENCE_TIMEOUT);
    try {
      const preview = await Promise.race([aborted, (async () => {
        const response = await fetch(url, {method: 'GET', signal: controller.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'});
        status = response.status;
        if (!response.ok) {await response.body?.cancel(); throw new EvidenceRetrievalError(() => `Gateway HTTP ${response.status}`, 'http');}
        if (ipfs && response.url) {const redirected = resolveIpfs(response.url); if (!redirected || redirected.cid !== ipfs.cid || (redirected.path !== ipfs.path && !(ipfs.path === '' && redirected.path === '/'))) {await response.body?.cancel(); throw new EvidenceRetrievalError(() => t().redirected, 'redirect');}}
        return readPreview(response);
      })()]);
      if (ipfs) rememberIpfsGateway(ipfs, url);
      attempts.push({url, duration: Date.now() - started, status, kind: 'success'});
      return {...preview, gatewayUrl: url, canonicalUri: ipfs?.canonicalUri, attempts};
    } catch (cause) {
      controller.abort();
      if (signal.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
      const kind = timedOut ? 'timeout' : cause instanceof EvidenceRetrievalError ? cause.kind : status ? 'body' : 'network';
      attempts.push({url, duration: Date.now() - started, status, kind});
      if (cause instanceof EvidenceRetrievalError && ['unsupported_type', 'too_large', 'invalid_content'].includes(kind)) {
        if (ipfs) rememberIpfsGateway(ipfs, url);
        throw new EvidenceRetrievalError(cause.text, kind, attempts, url);
      }
    } finally {clearTimeout(timer); signal.removeEventListener('abort', cancel);}
  }
  const last = attempts.at(-1)?.kind;
  const message = () => attempts.every(a => a.kind === 'timeout') ? t().allTimedOut
    : attempts.every(a => a.kind === 'network') ? t().network
    : last === 'timeout' ? t().unavailable
    : t().allFailed;
  throw new EvidenceRetrievalError(message, 'all_gateways_failed', attempts);
}
/** Read original bytes only. Unsupported/oversized content is terminal, never executable. */
async function readPreview(response: Response): Promise<EvidencePreview> {
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? '';
  if (!['text/plain', 'text/markdown', 'application/json'].includes(mime)) {
    await response.body?.cancel();
    throw new EvidenceRetrievalError(() => t().unsupported, 'unsupported_type');
  }
  if (Number(response.headers.get('content-length')) > EVIDENCE_PREVIEW_LIMIT) {
    await response.body?.cancel(); throw new EvidenceRetrievalError(() => t().tooLarge, 'too_large');
  }
  if (!response.body) throw new EvidenceRetrievalError(() => t().empty, 'invalid_content');
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.length;
      if (size > EVIDENCE_PREVIEW_LIMIT) {await reader.cancel(); throw new EvidenceRetrievalError(() => t().tooLarge, 'too_large');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  if (!size) throw new EvidenceRetrievalError(() => t().empty, 'invalid_content');
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.length;}
  let text: string;
  try {text = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);}
  catch {throw new EvidenceRetrievalError(() => t().notUtf8, 'invalid_content');}
  if (mime === 'application/json') {
    try {JSON.parse(text.replace(/^\uFEFF/, ''));} catch {throw new EvidenceRetrievalError(() => t().badJson, 'invalid_content');}
  }
  return {text, mime, hash: keccak256(bytes), bytes: size};
}
