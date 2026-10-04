import {afterEach, describe, expect, it, vi} from 'vitest';
import worker from './worker';
import {prepareProjectMetadata} from '../blockchain/registry';

const prepared = prepareProjectMetadata({version: 1, title: 'Worker', description: 'Test', milestones: [{criteria: 'Ship'}]});
const cid = `b${'a'.repeat(58)}`;
let sequence = 0;
const config = () => ({PINATA_JWT: `test-only-jwt-${++sequence}`, UPLOAD_ACCESS_TOKEN: 'x'.repeat(32),
  UPLOAD_ALLOWED_ORIGIN: 'https://trustlaunch.example'});
const request = (env: ReturnType<typeof config>, path = '/v1/pins', method = 'POST', body = new TextDecoder().decode(prepared.bytes)) =>
  new Request(`https://pins.example${path}`, {method, headers: {origin: env.UPLOAD_ALLOWED_ORIGIN,
    authorization: `Bearer ${env.UPLOAD_ACCESS_TOKEN}`, 'content-type': 'application/json'},
  ...(method === 'POST' ? {body} : {})});
afterEach(() => vi.unstubAllGlobals());

describe('Cloudflare pinning adapter', () => {
  it('passes exact bytes to Pinata and retains concurrent dedup across equivalent binding objects', async () => {
    const env = config();
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      expect(_url).toBe('https://uploads.pinata.cloud/v3/files');
      expect(init.headers).toEqual({authorization: `Bearer ${env.PINATA_JWT}`});
      const form = init.body as FormData;
      expect(form.get('network')).toBe('public');
      expect(new Uint8Array(await (form.get('file') as Blob).arrayBuffer())).toEqual(prepared.bytes);
      return Response.json({data: {cid, id: 'worker-file', size: prepared.bytes.length, number_of_files: 1}});
    });
    vi.stubGlobal('fetch', fetcher);
    const responses = await Promise.all([worker.fetch(request(env), env), worker.fetch(request(env), {...env})]);
    for (const response of responses) {
      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({uri: `ipfs://${cid}`, hash: prepared.hash, size: prepared.bytes.length, fileId: 'worker-file'});
    }
    expect(fetcher).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 8; i++) expect((await worker.fetch(request(env), {...env})).status).toBe(201);
    expect((await worker.fetch(request(env), env)).status).toBe(429);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('delegates routing, CORS, auth and body bounds without provider requests', async () => {
    const env = config(); const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    expect((await worker.fetch(request(env, '/elsewhere'), env)).status).toBe(404);
    expect((await worker.fetch(request(env, '/v1/pins', 'GET'), env)).status).toBe(405);
    const preflight = await worker.fetch(request(env, '/v1/pins', 'OPTIONS'), env);
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(env.UPLOAD_ALLOWED_ORIGIN);
    expect((await worker.fetch(request({...env, UPLOAD_ACCESS_TOKEN: 'wrong'}), env)).status).toBe(401);
    expect((await worker.fetch(request({...env, UPLOAD_ALLOWED_ORIGIN: 'https://evil.example'}), env)).status).toBe(403);
    expect((await worker.fetch(request(env, '/v1/pins', 'POST', 'x'.repeat(65537)), env)).status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('fails closed on invalid bindings and recovers after secret rotation', async () => {
    const env = config(); vi.stubGlobal('fetch', vi.fn());
    expect((await worker.fetch(request(env), env)).status).toBe(502);
    const invalid = await worker.fetch(request(env), {...env, PINATA_JWT: ''});
    expect(invalid.status).toBe(500);
    expect(invalid.headers.get('cache-control')).toBe('no-store');
    expect(await invalid.text()).toBe('{"error":"Pinning service error"}');
    const rotated = {...env, PINATA_JWT: 'rotated-test-only-jwt'};
    const fetcher = vi.fn(async () => Response.json({data: {cid, id: 'rotated', size: prepared.bytes.length, number_of_files: 1}}));
    vi.stubGlobal('fetch', fetcher);
    expect((await worker.fetch(request(rotated), rotated)).status).toBe(201);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
