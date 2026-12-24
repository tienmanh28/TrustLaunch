/** The RPC that a rehearsal fork reads. Anvil asks it at least once for every block it mines, and a public RPC sometimes does not answer:
 * the fork then freezes, or fails the transaction being sent. This local reader asks the chain's next public RPC instead. It only reads. */
import {createServer, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';

/** Fails after `ms` even if the request does not react to being aborted. */
async function within<T>(ms: number, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const stop = new AbortController(); let timer: ReturnType<typeof setTimeout>;
  try {return await Promise.race([work(stop.signal), new Promise<never>((_, fail) => {timer = setTimeout(() => {fail(Error(`no answer in ${ms} ms`)); stop.abort();}, ms);})]);} finally {clearTimeout(timer!);}
}

export async function forkSource(rpcs: string[], timeout = 3_000): Promise<{url: string; server: Server}> {
  const server = createServer(async (req, res) => {
    let body = ''; for await (const part of req) body += part;
    const calls = [JSON.parse(body)].flat() as {id: unknown; method: string}[], fail = (message: string) => res.end(JSON.stringify({jsonrpc: '2.0', id: calls[0]?.id ?? null, error: {code: -32000, message}}));
    res.setHeader('content-type', 'application/json'); res.setHeader('connection', 'close'); // a kept connection can be gone by the time Anvil reuses it
    const came = Date.now(); res.on('close', () => {if (!res.writableFinished || Date.now() - came > 10_000) console.log(`fork read ${calls[0]?.method}: ${res.writableFinished ? 'answered' : 'dropped by Anvil'} after ${Date.now() - came} ms`);});
    if (calls.some(x => /send|sign/i.test(x.method))) return fail('a rehearsal never sends to a public RPC');
    let refused: string | undefined;
    for (let n = 0; n < Math.max(6, rpcs.length); n++) {
      const rpc = rpcs[n % rpcs.length];
      try {
        const text = await within(timeout, async signal => {
          const reply = await fetch(rpc, {method: 'POST', headers: {'content-type': 'application/json'}, body, signal}); if (!reply.ok) throw Error(`HTTP ${reply.status}`);
          return reply.text();
        });
        const errors = [JSON.parse(text)].flat().filter(x => x.error);
        if (errors.every(x => x.error.code === -32601)) return res.end(text); // an answer, or "no such method", which Anvil probes for
        refused = text; throw Error(errors[0].error.message);
      } catch (error: any) {console.log(`public RPC ${new URL(rpc).host} ${calls[0]?.method}: ${error.message}; trying again`.slice(0, 300));}
    }
    if (refused) res.end(refused); else fail('no public RPC answered');
  });
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  return {url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server};
}
