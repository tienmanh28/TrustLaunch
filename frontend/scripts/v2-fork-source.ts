/** The RPC that a rehearsal fork reads. Anvil asks it at least once for every block it mines, and a public RPC sometimes does not answer:
 * the fork then freezes, or fails the transaction being sent. This local reader asks the chain's next public RPC instead. It only reads. */
import {createServer, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';

export async function forkSource(rpcs: string[], timeout = 3_000): Promise<{url: string; server: Server}> {
  const server = createServer(async (req, res) => {
    let body = ''; for await (const part of req) body += part;
    const calls = [JSON.parse(body)].flat() as {id: unknown; method: string}[], fail = (message: string) => res.end(JSON.stringify({jsonrpc: '2.0', id: calls[0]?.id ?? null, error: {code: -32000, message}}));
    res.setHeader('content-type', 'application/json');
    if (calls.some(x => /send|sign/i.test(x.method))) return fail('a rehearsal never sends to a public RPC');
    let refused: string | undefined;
    for (let n = 0; n < Math.max(6, rpcs.length); n++) {
      const rpc = rpcs[n % rpcs.length];
      try {
        const reply = await fetch(rpc, {method: 'POST', headers: {'content-type': 'application/json'}, body, signal: AbortSignal.timeout(timeout)}), text = await reply.text();
        if (!reply.ok) throw Error(`HTTP ${reply.status}`);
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
