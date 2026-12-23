import {keccak256} from 'viem';
import {resolveIpfs, ipfsTimeout, rememberIpfsGateway} from '../../utils/ipfs';
import {resourceLink} from '../../utils/resourceLink';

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
  constructor(message: string, public kind: string, public attempts: GatewayAttempt[] = [], public gatewayUrl?: string) {super(message);}
}
/** One bounded sequence; each candidate gets an independent timeout/controller. */
export async function loadEvidencePreview(uri: string, signal: AbortSignal): Promise<EvidencePreview> {
  const ipfs = resolveIpfs(uri), href = resourceLink(uri);
  if (!href) throw new EvidenceRetrievalError('Nguồn bằng chứng không hợp lệ. CID hoặc đường dẫn IPFS không hợp lệ.', 'invalid_uri');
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
        if (!response.ok) {await response.body?.cancel(); throw new EvidenceRetrievalError(`Gateway HTTP ${response.status}`, 'http');}
        if (ipfs && response.url) {const redirected = resolveIpfs(response.url); if (!redirected || redirected.cid !== ipfs.cid || (redirected.path !== ipfs.path && !(ipfs.path === '' && redirected.path === '/'))) {await response.body?.cancel(); throw new EvidenceRetrievalError('Gateway chuyển hướng tới nguồn khác.', 'redirect');}}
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
      if (['unsupported_type', 'too_large', 'invalid_content'].includes(kind)) {
        if (ipfs) rememberIpfsGateway(ipfs, url);
        throw new EvidenceRetrievalError((cause as Error).message, kind, attempts, url);
      }
    } finally {clearTimeout(timer); signal.removeEventListener('abort', cancel);}
  }
  const last = attempts.at(-1)?.kind;
  const message = attempts.every(a => a.kind === 'timeout') ? 'Tải bằng chứng quá lâu: mọi gateway đều hết thời gian chờ.'
    : attempts.every(a => a.kind === 'network') ? 'Lỗi kết nối mạng: không thể kết nối tới các gateway IPFS.'
    : last === 'timeout' ? 'Không tải được bằng chứng: các gateway không khả dụng hoặc hết thời gian chờ.'
    : 'Không tải được bằng chứng: tất cả gateway đã thử đều thất bại. Xem chi tiết hoặc thử lại.';
  throw new EvidenceRetrievalError(message, 'all_gateways_failed', attempts);
}
/** Read original bytes only. Unsupported/oversized content is terminal, never executable. */
async function readPreview(response: Response): Promise<EvidencePreview> {
  const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? '';
  if (!['text/plain', 'text/markdown', 'application/json'].includes(mime)) {
    await response.body?.cancel();
    throw new EvidenceRetrievalError('Không hỗ trợ xem trực tiếp định dạng này; định dạng chưa được hỗ trợ trong trình xem. Hãy mở bản gốc.', 'unsupported_type');
  }
  if (Number(response.headers.get('content-length')) > EVIDENCE_PREVIEW_LIMIT) {
    await response.body?.cancel(); throw new EvidenceRetrievalError('Bằng chứng vượt giới hạn xem trước 1 MB. Hãy mở bản gốc.', 'too_large');
  }
  if (!response.body) throw new EvidenceRetrievalError('Nguồn chưa trả nội dung bằng chứng.', 'invalid_content');
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.length;
      if (size > EVIDENCE_PREVIEW_LIMIT) {await reader.cancel(); throw new EvidenceRetrievalError('Bằng chứng vượt giới hạn xem trước 1 MB. Hãy mở bản gốc.', 'too_large');}
      chunks.push(value);
    }
  } finally {reader.releaseLock();}
  if (!size) throw new EvidenceRetrievalError('Nguồn chưa trả nội dung bằng chứng.', 'invalid_content');
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.length;}
  let text: string;
  try {text = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);}
  catch {throw new EvidenceRetrievalError('Nội dung không phải văn bản UTF-8 hợp lệ. Hãy mở bản gốc.', 'invalid_content');}
  if (mime === 'application/json') {
    try {JSON.parse(text.replace(/^\uFEFF/, ''));} catch {throw new EvidenceRetrievalError('Dữ liệu JSON không hợp lệ. Hãy mở bản gốc.', 'invalid_content');}
  }
  return {text, mime, hash: keccak256(bytes), bytes: size};
}
