import {createPinningHandler, type PinningEnvironment} from './handler';

// One handler per isolate/configuration: preserve the shared handler's bounded
// dedup cache and rate window across requests, including concurrent uploads.
let current: {env: PinningEnvironment; handler: ReturnType<typeof createPinningHandler>} | undefined;

export default {
  async fetch(request: Request, env: PinningEnvironment): Promise<Response> {
    try {
      if (!current || current.env.PINATA_JWT !== env.PINATA_JWT
        || current.env.UPLOAD_ACCESS_TOKEN !== env.UPLOAD_ACCESS_TOKEN
        || current.env.UPLOAD_ALLOWED_ORIGIN !== env.UPLOAD_ALLOWED_ORIGIN) {
        const snapshot = {PINATA_JWT: env.PINATA_JWT, UPLOAD_ACCESS_TOKEN: env.UPLOAD_ACCESS_TOKEN,
          UPLOAD_ALLOWED_ORIGIN: env.UPLOAD_ALLOWED_ORIGIN};
        const handler = createPinningHandler(snapshot);
        current = {env: snapshot, handler};
      }
      return await current.handler(request);
    } catch {
      return Response.json({error: 'Pinning service error'}, {status: 500,
        headers: {'cache-control': 'no-store', vary: 'Origin'}});
    }
  },
};
