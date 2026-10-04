import {keccak256} from 'viem';
import {verifyProjectMetadata} from '../blockchain/registry';
export const MAX_PIN_BYTES = 65536;
export const validFileCid = (cid: unknown): cid is string => typeof cid === 'string' && /^(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(cid);
export interface PinningEnvironment {PINATA_JWT: string; UPLOAD_ACCESS_TOKEN: string; UPLOAD_ALLOWED_ORIGIN: string}

type FailureStage = 'prepare_failed' | 'fetch_failed' | 'upstream_non_2xx'
  | 'response_read_or_json_failed' | 'schema_invalid' | 'reply_failed';
// Only explicitly constructed diagnostic fields reach the logger. Never pass caught errors.
const diagnose = (stage: FailureStage, details: {upstreamStatus?: number; hasData?: boolean;
  validCid?: boolean; hasId?: boolean; sizeMatches?: boolean; fileCountMatches?: boolean} = {}) => {
  try { console.error('pinning_diagnostic', {stage, ...details}); } catch { /* Logging must not affect responses. */ }
};

// Independent off-chain service: no wallet, RPC, indexer, or static site dependency.
export function createPinningHandler(env: PinningEnvironment, fetcher: typeof fetch = fetch) {
  if (!env.PINATA_JWT || env.UPLOAD_ACCESS_TOKEN?.length < 32 || !env.UPLOAD_ACCESS_TOKEN
    || !env.UPLOAD_ALLOWED_ORIGIN || new URL(env.UPLOAD_ALLOWED_ORIGIN).origin !== env.UPLOAD_ALLOWED_ORIGIN)
    throw new Error('Configure server PINATA_JWT, UPLOAD_ACCESS_TOKEN (32+ chars), and exact UPLOAD_ALLOWED_ORIGIN.');
  const uploads = new Map<string, Promise<{uri: string; hash: string; size: number; fileId: string}>>();
  let windowStart = Date.now(); let attempts = 0;
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get('origin');
    const allowed = origin === env.UPLOAD_ALLOWED_ORIGIN;
    const headers: Record<string, string> = {'content-type': 'application/json', 'cache-control': 'no-store', 'vary': 'Origin'};
    if (allowed) Object.assign(headers, {'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'Authorization, Content-Type'});
    const reply = (status: number, body: unknown) => {
      try { return new Response(JSON.stringify(body), {status, headers}); }
      catch (error) { diagnose('reply_failed'); throw error; }
    };
    if (new URL(request.url).pathname !== '/v1/pins') return reply(404, {error: 'Not found'});
    if (!allowed) return reply(403, {error: 'Origin not allowed'});
    if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers});
    if (request.method !== 'POST') return reply(405, {error: 'POST required'});
    if (request.headers.get('authorization') !== `Bearer ${env.UPLOAD_ACCESS_TOKEN}`) return reply(401, {error: 'Upload access denied'});
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415, {error: 'JSON required'});
    if (Date.now() - windowStart >= 60000) { windowStart = Date.now(); attempts = 0; }
    if (++attempts > 10) return reply(429, {error: 'Upload limit reached; retry after one minute'});
    if (Number(request.headers.get('content-length')) > MAX_PIN_BYTES) return reply(413, {error: 'Metadata too large'});
    let bytes: Uint8Array;
    try {
      const reader = request.body?.getReader();
      if (!reader) return reply(400, {error: 'Empty metadata'});
      const chunks: Uint8Array[] = []; let size = 0;
      try {
        while (true) {
          const next = await reader.read(); if (next.done) break;
          size += next.value.length;
          if (size > MAX_PIN_BYTES) { await reader.cancel(); return reply(413, {error: 'Metadata too large'}); }
          chunks.push(next.value);
        }
      } finally { reader.releaseLock(); }
      if (!size) return reply(400, {error: 'Empty metadata'});
      bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      verifyProjectMetadata(bytes, keccak256(bytes));
    } catch { return reply(400, {error: 'Invalid metadata'}); }
    const hash = keccak256(bytes);
    let upload = uploads.get(hash);
    if (!upload) {
      // Never retry an upload automatically: a timeout can hide a successful pin.
      upload = (async () => {
        let form: FormData;
        let signal: AbortSignal;
        try {
          form = new FormData();
          form.append('network', 'public');
          form.append('file', new Blob([new Uint8Array(bytes)], {type: 'application/json'}), `${hash}.json`);
          form.append('name', `trustlaunch-${hash}`);
          signal = AbortSignal.timeout(20000);
        } catch (error) { diagnose('prepare_failed'); throw error; }
        let response: Response;
        try {
          response = await fetcher('https://uploads.pinata.cloud/v3/files', {method: 'POST',
            headers: {authorization: `Bearer ${env.PINATA_JWT}`}, body: form, signal});
        } catch (error) { diagnose('fetch_failed'); throw error; }
        if (!response.ok) {
          diagnose('upstream_non_2xx', {upstreamStatus: response.status});
          throw new Error('Pinata upload failed');
        }
        let payload: {data?: {cid?: string; id?: string; size?: number; number_of_files?: number}} | null;
        try { payload = await response.json(); }
        catch (error) { diagnose('response_read_or_json_failed', {upstreamStatus: response.status}); throw error; }
        const data = payload?.data;
        const checks = {hasData: !!data, validCid: validFileCid(data?.cid), hasId: !!data?.id,
          sizeMatches: data?.size === bytes.length, fileCountMatches: data?.number_of_files === 1};
        if (!data || !checks.validCid || !data.id || !checks.sizeMatches || !checks.fileCountMatches) {
          diagnose('schema_invalid', {upstreamStatus: response.status, ...checks});
          throw new Error('Invalid Pinata upload response');
        }
        return {uri: `ipfs://${data.cid}`, hash, size: bytes.length, fileId: data.id};
      })();
      if (uploads.size >= 128) uploads.delete(uploads.keys().next().value!);
      uploads.set(hash, upload);
      void upload.catch(() => { if (uploads.get(hash) === upload) uploads.delete(hash); });
    }
    try { return reply(201, await upload); }
    catch { return reply(502, {error: 'Pinning outcome not verified. Inspect Pinata before uploading again; no automatic retry.'}); }
  };
}
