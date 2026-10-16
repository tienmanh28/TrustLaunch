// Only concurrently issued, pinned reads share an HTTP request. The caller's
// dependency barriers, chain verification, retries and deadlines stay intact.
type RpcBody = {jsonrpc: string; id: number | string; method: string; params?: unknown[]};
type Job = {body: RpcBody; wireId: number; init: RequestInit; signal?: AbortSignal | null;
  resolve: (response: Response) => void; reject: (cause: unknown) => void;
  done: boolean; abort: () => void};
export const RPC_BATCH_POLICY = {waitMs: 8, maxSize: 8, maxBytes: 96 * 1024, fallbackConcurrency: 2};
const multicall = '0xca11bde05977b3631167028862be2a173976ca11';
const pinned = (value: unknown): value is string => typeof value === 'string' && /^0x[0-9a-f]+$/i.test(value);
function batchBlock(body: RpcBody): string | undefined {
  const args = body.params;
  if (!args) return;
  if (body.method === 'eth_getBlockByNumber' && args.length === 2 && pinned(args[0]) && args[1] === false) return args[0];
  if (body.method === 'eth_getCode' && args.length === 2 && pinned(args[1])) return args[1];
  // Direct eth_call simulations stay individual: exactly +1 simulation HTTP.
  if (body.method === 'eth_call' && args.length === 2 && pinned(args[1])) {
    const call = args[0] as {to?: string; data?: string} | undefined;
    if (call?.to?.toLowerCase() === multicall && call.data?.startsWith('0x82ad56cb')) return args[1];
  }
}
export function makeReadOnlyBatchFetch(fetcher: typeof fetch = fetch, policy = RPC_BATCH_POLICY): typeof fetch {
  const queues = new Map<string, {url: string; jobs: Job[]; timer: ReturnType<typeof setTimeout>}>();
  const unsupported = new Set<string>();
  let wireId = 0;
  const bytes = (jobs: Job[]) => new TextEncoder().encode(JSON.stringify(jobs.map(job => ({...job.body, id: job.wireId})))).length;
  function settle(job: Job, response?: Response, cause?: unknown) {
    if (job.done) return;
    job.done = true; job.signal?.removeEventListener('abort', job.abort);
    if (response) job.resolve(response); else job.reject(cause);
  }
  async function individual(url: string, jobs: Job[]) {
    let next = 0;
    await Promise.all(Array.from({length: Math.min(policy.fallbackConcurrency, jobs.length)}, async () => {
      while (next < jobs.length) {
        const job = jobs[next++]; if (job.done) continue;
        try {settle(job, await fetcher(url, {...job.init, body: JSON.stringify(job.body), signal: job.signal}));}
        catch (cause) {settle(job, undefined, cause);}
      }
    }));
  }
  async function dispatch(url: string, queued: Job[]) {
    const jobs = queued.filter(job => !job.done);
    if (!jobs.length) return;
    if (jobs.length === 1 || unsupported.has(url)) {await individual(url, jobs); return;}
    const controller = new AbortController();
    const maybeAbort = () => {if (jobs.every(job => job.done)) controller.abort();};
    for (const job of jobs) job.signal?.addEventListener('abort', maybeAbort);
    const request = jobs.map(job => ({...job.body, id: job.wireId}));
    try {
      const response = await fetcher(url, {...jobs[0].init, body: JSON.stringify(request), signal: controller.signal});
      if ([400, 413, 415].includes(response.status)) {
        unsupported.add(url); await individual(url, jobs); return;
      }
      if (!response.ok) {
        for (const job of jobs) settle(job, response.clone());
        return; // The existing RPC pool decides bounded 429/timeout/failover.
      }
      const reply: unknown = await response.json();
      if (!Array.isArray(reply)) {
        const error = reply as {jsonrpc?: unknown; id?: unknown; error?: {code?: unknown; message?: unknown}} | null;
        if (error?.jsonrpc === '2.0' && error.id === null && error.error?.code === -32600 && typeof error.error.message === 'string') {
          unsupported.add(url); await individual(url, jobs); return;
        }
        throw new Error('Malformed RPC batch response: expected an array');
      }
      const expected = new Set(jobs.map(job => job.wireId)), byId = new Map<number, Record<string, unknown>>();
      // Validate the entire envelope before releasing any successful member.
      // Reordered replies are expected and matched by ID, never array position.
      for (const value of reply) {
        if (!value || typeof value !== 'object') throw new Error('Malformed RPC batch member');
        const row = value as Record<string, unknown>, id = row.id;
        const hasResult = Object.hasOwn(row, 'result'), hasError = Object.hasOwn(row, 'error');
        if (row.jsonrpc !== '2.0' || typeof id !== 'number' || !expected.has(id) || byId.has(id) || hasResult === hasError)
          throw new Error('Malformed, duplicate or unexpected RPC batch ID/envelope');
        if (hasError) {
          const error = row.error as {code?: unknown; message?: unknown} | null;
          if (!error || typeof error.code !== 'number' || typeof error.message !== 'string') throw new Error('Malformed RPC batch error');
        }
        byId.set(id, row);
      }
      if (byId.size !== jobs.length) throw new Error('Missing RPC batch response IDs');
      for (const job of jobs) {
        const row = {...byId.get(job.wireId)!, id: job.body.id};
        settle(job, new Response(JSON.stringify(row), {status: 200, headers: {'Content-Type': 'application/json'}}));
      }
    } catch (cause) {for (const job of jobs) settle(job, undefined, cause);}
    finally {for (const job of jobs) job.signal?.removeEventListener('abort', maybeAbort);}
  }
  function flush(key: string) {
    const queue = queues.get(key); if (!queue) return;
    clearTimeout(queue.timer); queues.delete(key);
    void dispatch(queue.url, queue.jobs);
  }
  return (async (input, init) => {
    // This adapter is only installed on the public read pool, never a wallet.
    if (init?.method !== 'POST' || typeof init.body !== 'string') return fetcher(input, init);
    let body: RpcBody;
    try {body = JSON.parse(init.body);} catch {throw new Error('Malformed RPC request body');}
    if (!body || Array.isArray(body) || body.jsonrpc !== '2.0' || !['number', 'string'].includes(typeof body.id)
      || !/^(eth_(chainId|blockNumber|call|estimateGas|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice)|net_version|web3_clientVersion)$/.test(body.method))
      throw new Error('HTTP batch adapter accepts read-only RPC objects only');
    const block = batchBlock(body), url = String(input);
    if (!block || unsupported.has(url) || new TextEncoder().encode(init.body).length > policy.maxBytes) return fetcher(input, init);
    if (init.signal?.aborted) throw new DOMException('RPC read aborted', 'AbortError');
    const headers = [...new Headers(init.headers).entries()].sort();
    const key = JSON.stringify([url, block.toLowerCase(), headers, init.credentials, init.mode]);
    return new Promise<Response>((resolve, reject) => {
      const job: Job = {body, wireId: ++wireId, init, signal: init.signal, resolve, reject, done: false,
        abort: () => settle(job, undefined, new DOMException('RPC read aborted', 'AbortError'))};
      init.signal?.addEventListener('abort', job.abort);
      let queue = queues.get(key);
      if (queue && (queue.jobs.length >= policy.maxSize || bytes([...queue.jobs, job]) > policy.maxBytes)) {
        flush(key); queue = undefined;
      }
      if (!queue) {
        queue = {url, jobs: [], timer: setTimeout(() => flush(key), policy.waitMs)};
        queues.set(key, queue);
      }
      queue.jobs.push(job);
      if (queue.jobs.length === policy.maxSize) flush(key);
    });
  }) as typeof fetch;
}
