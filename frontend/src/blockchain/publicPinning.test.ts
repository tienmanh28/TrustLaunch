import {describe, expect, it, vi} from 'vitest';
import {prepareProjectMetadata} from './registry';
import {configuredPinningUrl, uploadPublicMetadata, verifyPublicPin, type PublicPin} from './publicPinning';
const prepared = prepareProjectMetadata({version:1, title:'Public', description:'Test', milestones:[{criteria:'Ship'}]});
const pin: PublicPin = {uri: `ipfs://b${'a'.repeat(58)}`, hash:prepared.hash, size:prepared.bytes.length, fileId:'id'};
describe('public metadata upload/readback', () => {
  it('preserves canonical bytes and accepts only matching upload response', async () => {
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      expect(new Uint8Array(await (init.body as Blob).arrayBuffer())).toEqual(prepared.bytes);
      expect(init.credentials).toBe('omit'); return Response.json(pin);
    });
    expect(await uploadPublicMetadata('https://pins.example/v1/pins', 'access', prepared.bytes, fetcher as typeof fetch)).toEqual(pin);
    await expect(uploadPublicMetadata('https://pins.example/v1/pins', 'access', prepared.bytes, vi.fn(async () => Response.json({...pin, hash: `0x${'0'.repeat(64)}`})))).rejects.toThrow('không khớp');
  });
  it('falls back on unavailable gateway and verifies bytes without cookies/auth', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Response(new Uint8Array(prepared.bytes)));
    await verifyPublicPin(pin, fetcher); expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0][1]).toEqual(expect.objectContaining({credentials:'omit'}));
    expect(fetcher.mock.calls[0][1].headers).toBeUndefined();
  });
  it('fails closed on corrupt bytes and never silently tries another gateway', async () => {
    const fetcher = vi.fn(async () => new Response(new Uint8Array([...prepared.bytes, 32])));
    await expect(verifyPublicPin(pin, fetcher)).rejects.toThrow('hash'); expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('bounds streaming readback and keeps failure distinct from upload retry', async () => {
    const large = vi.fn(async () => new Response('x'.repeat(65537)));
    await expect(verifyPublicPin(pin, large)).rejects.toThrow('too large'); expect(large).toHaveBeenCalledTimes(1);
    await expect(verifyPublicPin(pin, vi.fn(async () => new Response('', {status:503})))).rejects.toThrow('CID đã giữ');
  });
});

it('enables only a configured safe HTTPS upload endpoint in production', () => {
  vi.stubEnv('DEV', false);
  try {
    vi.stubEnv('VITE_PUBLIC_PINNING_URL', ''); expect(configuredPinningUrl()).toBeUndefined();
    vi.stubEnv('VITE_PUBLIC_PINNING_URL', 'https://pins.example/v1/pins'); expect(configuredPinningUrl()).toBe('https://pins.example/v1/pins');
    for (const endpoint of ['http://localhost/v1/pins', 'https://user:secret@pins.example/v1/pins', 'https://pins.example/v1/pins?token=secret', 'https://pins.example/api']) {
      vi.stubEnv('VITE_PUBLIC_PINNING_URL', endpoint); expect(() => configuredPinningUrl()).toThrow();
    }
  } finally { vi.unstubAllEnvs(); }
});
