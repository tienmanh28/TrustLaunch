/** Are the demo files public? Download each one by CID from public IPFS gateways and compare every byte with the committed file. */
import type {PublicFile} from '../src/preflight/v2Queue';

/** Checked on 2026-12-23 with a file pinned for v1. ipfs.io, dweb.link, w3s.link and nftstorage.link answer HTTP 429 to every plain download
 * ("switching to a service worker gateway only"), so they cannot serve this check. */
export const PUBLIC_GATEWAYS = ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/', 'https://ipfs.orbitor.dev/ipfs/'];
const MAX_BYTES = 65_536;
type File = {name: string; bytes: Uint8Array; cid: string};
type Answer = {gateway: string; result: 'SAME' | 'DIFFERENT' | 'NONE'; detail: string};

async function body(r: Response): Promise<Uint8Array> {
  const chunks: Uint8Array[] = []; let size = 0;
  for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {size += chunk.length; if (size > MAX_BYTES) throw Error('nội dung quá lớn'); chunks.push(chunk);}
  return Buffer.concat(chunks);
}
async function ask(base: string, file: File, timeoutMs: number): Promise<Answer> {
  const gateway = new URL(base).host;
  try {
    const r = await fetch(`${base}${file.cid}`, {signal: AbortSignal.timeout(timeoutMs), headers: {Accept: '*/*'}, credentials: 'omit', cache: 'no-store'});
    if (!r.ok) {await r.body?.cancel(); return {gateway, result: 'NONE', detail: `HTTP ${r.status}`};}
    // An error or interstitial page is not an answer about the file; none of the files is HTML.
    if (/^text\/html/i.test(r.headers.get('content-type') ?? '')) {await r.body?.cancel(); return {gateway, result: 'NONE', detail: 'trả trang HTML'};}
    const bytes = await body(r);
    return Buffer.from(file.bytes).equals(bytes) ? {gateway, result: 'SAME', detail: `đúng ${bytes.length} byte`} : {gateway, result: 'DIFFERENT', detail: `${bytes.length} byte, cần ${file.bytes.length}`};
  } catch (cause) {return {gateway, result: 'NONE', detail: cause instanceof Error && cause.name === 'TimeoutError' ? `không trả lời sau ${timeoutMs / 1000} giây` : cause instanceof Error ? cause.message : String(cause)};}
}

/** Passes when at least one gateway returns exactly the committed bytes and none returns other content under that CID.
 * A success counts for one minute, so the check at the signature does not wait for the gateways again; a failure is never remembered. */
export function publishedCheck(files: File[], gateways: string[] = PUBLIC_GATEWAYS, {timeoutMs = 20_000, now = Date.now}: {timeoutMs?: number; now?: () => number} = {}) {
  const good = new Map<string, {at: number; detail: string}>();
  return async (name: PublicFile): Promise<string> => {
    const file = files.find(f => f.name === name), known = good.get(name);
    if (!file) throw Error(`Không có ${name} trong thư mục pin`);
    if (known && now() - known.at < 60_000) return known.detail;
    good.delete(name);
    const answers = await Promise.all(gateways.map(g => ask(g, file, timeoutMs))), say = (result: Answer['result']) => answers.filter(a => a.result === result).map(a => `${a.gateway}: ${a.detail}`).join('; ');
    if (answers.some(a => a.result === 'DIFFERENT')) throw Error(`Nội dung tải về của ${name} khác file đã duyệt (${file.cid}): ${say('DIFFERENT')}`);
    const same = answers.filter(a => a.result === 'SAME');
    if (!same.length) throw Error(`Không tải được ${name} (${file.cid}) từ gateway công khai nào: ${say('NONE')}. Pin file rồi bấm Kiểm lại.`);
    const detail = `${name} ${file.cid}: ${same.length}/${gateways.length} gateway trả đúng từng byte (${same.map(a => a.gateway).join(', ')})`;
    good.set(name, {at: now(), detail}); return detail;
  };
}
