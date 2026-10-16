import type {IncomingMessage, RequestListener, ServerResponse} from 'node:http';

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  // Encoding can throw. Never commit a success status before encoding finishes.
  const payload = JSON.stringify(body);
  if (payload === undefined) throw new Error('Response is not JSON serializable');
  if (res.headersSent || res.writableEnded || res.destroyed) throw new Error('Response already started');
  res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'});
  res.end(payload);
}

type Handler = (req: IncomingMessage, res: ServerResponse) => void | Promise<void>;
export function withRequestBoundary(handler: Handler): RequestListener {
  return (req, res) => {
    let failed = false;
    const abort = () => {try {res.destroy();} catch {/* The connection is already unusable. */}};
    const fail = () => {
      if (failed) return;
      failed = true;
      // Do not log untrusted URLs, cursor bytes, filesystem paths or raw errors.
      try {console.error('Indexer request failed');} catch {/* Logging must not escape the boundary. */}
      try {
        if (res.headersSent || res.writableEnded || res.destroyed) return abort();
        sendJson(res, 500, {error: 'Internal server error'});
      } catch {abort();}
    };
    req.on('error', fail);
    res.on('error', fail);
    try {void Promise.resolve(handler(req, res)).catch(fail);}
    catch {fail();}
  };
}
