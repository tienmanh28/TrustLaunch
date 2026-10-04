import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {createPinningHandler} from '../src/pinning/handler';
const handler = createPinningHandler({PINATA_JWT: process.env.PINATA_JWT!,
  UPLOAD_ACCESS_TOKEN: process.env.UPLOAD_ACCESS_TOKEN!, UPLOAD_ALLOWED_ORIGIN: process.env.UPLOAD_ALLOWED_ORIGIN!});
const port = Number(process.env.PINNING_PORT || 8788);
if (!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PINNING_PORT');
const server = createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) if (value) headers.set(key, Array.isArray(value) ? value.join(',') : value);
    const request = new Request(`http://localhost:${port}${req.url}`, {method: req.method, headers,
      ...(req.method !== 'GET' && req.method !== 'HEAD' ? {body: Readable.toWeb(req) as ReadableStream<Uint8Array>, duplex: 'half'} : {})} as RequestInit);
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch { res.writeHead(500, {'content-type': 'application/json'}); res.end('{"error":"Pinning service error"}'); }
});
server.requestTimeout = 30000;
server.listen(port, '127.0.0.1', () => console.log(`Pinning backend listening on 127.0.0.1:${port}; use an HTTPS reverse proxy for public access.`));
