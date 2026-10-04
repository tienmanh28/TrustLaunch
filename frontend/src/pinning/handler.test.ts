import {describe, it, expect, vi, afterEach} from 'vitest';
import {createPinningHandler} from './handler';
import {prepareProjectMetadata} from '../blockchain/registry';
const prepared = prepareProjectMetadata({version: 1, title: 'Public', description: 'Test', milestones: [{criteria: 'Ship'}]});
const cid = `b${'a'.repeat(58)}`;
const env = {PINATA_JWT: 'server-only-test-secret', UPLOAD_ACCESS_TOKEN: 'x'.repeat(32), UPLOAD_ALLOWED_ORIGIN: 'https://trustlaunch.example'};
const request = (body = new TextDecoder().decode(prepared.bytes), headers: Record<string, string> = {}) => new Request('https://pins.example/v1/pins', {method: 'POST', headers: {origin: env.UPLOAD_ALLOWED_ORIGIN, authorization: `Bearer ${env.UPLOAD_ACCESS_TOKEN}`, 'content-type': 'application/json', ...headers}, body});
const success = () => Response.json({data: {cid, id: 'file-id', size: prepared.bytes.length, number_of_files: 1}});
describe('server-only Pinata upload boundary', () => {
  it('sends exact bytes as public file and caches identical requests without leaking JWT', async () => {
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      expect(_url).toBe('https://uploads.pinata.cloud/v3/files');
      expect(init.headers).toEqual({authorization: `Bearer ${env.PINATA_JWT}`});
      const form = init.body as FormData;
      expect(form.get('network')).toBe('public');
      expect(new Uint8Array(await (form.get('file') as Blob).arrayBuffer())).toEqual(prepared.bytes);
      return success();
    });
    const handler = createPinningHandler(env, fetcher as typeof fetch);
    const responses = await Promise.all([handler(request()), handler(request())]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    for (const response of responses) {
      expect(response.status).toBe(201); const text = await response.text();
      expect(text).toContain(`ipfs://${cid}`); expect(text).not.toContain(env.PINATA_JWT);
      expect(response.headers.get('access-control-allow-origin')).toBe(env.UPLOAD_ALLOWED_ORIGIN);
    }
  });
  it('blocks unauthorized origins, missing access, invalid/oversized input before contacting provider', async () => {
    const fetcher = vi.fn(); const handler = createPinningHandler(env, fetcher);
    expect((await handler(request(undefined, {origin: 'https://evil.example'}))).status).toBe(403);
    expect((await handler(request(undefined, {authorization: ''}))).status).toBe(401);
    expect((await handler(request('{}'))).status).toBe(400);
    expect((await handler(request('x'.repeat(65537)))).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
    const preflight = await handler(new Request('https://pins.example/v1/pins', {method: 'OPTIONS', headers: {origin: env.UPLOAD_ALLOWED_ORIGIN}}));
    expect(preflight.status).toBe(204);
  });
  it('never retries provider errors or returns provider secret/error payload', async () => {
    const fetcher = vi.fn(async () => new Response(env.PINATA_JWT, {status: 401}));
    const response = await createPinningHandler(env, fetcher)(request());
    expect(response.status).toBe(502); expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await response.text()).not.toContain(env.PINATA_JWT);
  });
  it('rejects malformed CID, directory and size mismatch', async () => {
    for (const data of [{cid:'bad', id:'id', size: prepared.bytes.length, number_of_files:1},
      {cid, id:'id', size:prepared.bytes.length, number_of_files:2}, {cid, id:'id', size:0, number_of_files:1}]) {
      const handler = createPinningHandler(env, vi.fn(async () => Response.json({data})));
      expect((await handler(request())).status).toBe(502);
    }
  });
  it('limits upload attempts', async () => {
    const handler = createPinningHandler(env, vi.fn(async () => success()));
    for (let i=0; i<10; i++) expect((await handler(request())).status).toBe(201);
    expect((await handler(request())).status).toBe(429);
  });
});

const unverified = {error: 'Pinning outcome not verified. Inspect Pinata before uploading again; no automatic retry.'};
describe('safe stage diagnostics', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  const secret = `${env.PINATA_JWT} ${env.UPLOAD_ACCESS_TOKEN} Authorization raw-body`;
  it.each([
    ['fetch_failed', async () => { throw new Error(secret); }, {}],
    ['upstream_non_2xx', async () => new Response(secret, {status: 401}), {upstreamStatus: 401}],
    ['response_read_or_json_failed', async () => new Response(secret), {upstreamStatus: 200}],
    ['response_read_or_json_failed', async () => {
      const response = success(); vi.spyOn(response, 'json').mockRejectedValue(new Error(secret)); return response;
    }, {upstreamStatus: 200}],
  ])('logs only safe fields for %s', async (stage, fetcher, details) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const mock = vi.fn(fetcher);
    const response = await createPinningHandler(env, mock)(request());
    expect(response.status).toBe(502); expect(await response.json()).toEqual(unverified);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(log.mock.calls).toEqual([['pinning_diagnostic', {stage, ...details}]]);
  });
  it.each([
    ['missing data', {}, {hasData: false, validCid: false, hasId: false, sizeMatches: false, fileCountMatches: false}],
    ['null payload', null, {hasData: false, validCid: false, hasId: false, sizeMatches: false, fileCountMatches: false}],
    ['invalid CID', {cid: secret}, {validCid: false}],
    ['missing id', {id: undefined}, {hasId: false}],
    ['size mismatch', {size: 0}, {sizeMatches: false}],
    ['file count mismatch', {number_of_files: 2}, {fileCountMatches: false}],
  ])('reports schema booleans for %s', async (label, overrides, failed) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const payload = label === 'missing data' ? {} : label === 'null payload' ? null :
      {data: {cid, id: 'file-id', size: prepared.bytes.length, number_of_files: 1, ...overrides}};
    const response = await createPinningHandler(env, vi.fn(async () => Response.json(payload)))(request());
    expect(response.status).toBe(502); expect(await response.json()).toEqual(unverified);
    expect(log.mock.calls).toEqual([['pinning_diagnostic', {stage: 'schema_invalid', upstreamStatus: 200,
      hasData: true, validCid: true, hasId: true, sizeMatches: true, fileCountMatches: true, ...failed}]]);
  });
  it('reports prepare failure before fetch', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {}); const req = request();
    vi.spyOn(FormData.prototype, 'append').mockImplementation(() => { throw new Error(secret); });
    const fetcher = vi.fn(); const response = await createPinningHandler(env, fetcher)(req);
    expect(response.status).toBe(502); expect(await response.json()).toEqual(unverified);
    expect(fetcher).not.toHaveBeenCalled();
    expect(log.mock.calls).toEqual([['pinning_diagnostic', {stage: 'prepare_failed'}]]);
  });
  it('reports reply failure with the existing 502 fallback', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const req = request(); const upstream = success(); const NativeResponse = Response;
    vi.stubGlobal('Response', class extends NativeResponse {
      constructor(body?: BodyInit | null, init?: ResponseInit) {
        if (init?.status === 201) throw new Error(secret);
        super(body, init);
      }
    });
    const response = await createPinningHandler(env, vi.fn(async () => upstream))(req);
    expect(response.status).toBe(502); expect(await response.json()).toEqual(unverified);
    expect(log.mock.calls).toEqual([['pinning_diagnostic', {stage: 'reply_failed'}]]);
  });
  it('preserves success payload with no diagnostics', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await createPinningHandler(env, vi.fn(async () => success()))(request());
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({uri: `ipfs://${cid}`, hash: prepared.hash, size: prepared.bytes.length, fileId: 'file-id'});
    expect(log).not.toHaveBeenCalled();
  });
  it('logging failure does not change API behavior', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => { throw new Error(secret); });
    const response = await createPinningHandler(env, vi.fn(async () => { throw new Error(secret); }))(request());
    expect(response.status).toBe(502); expect(await response.json()).toEqual(unverified);
  });
});
