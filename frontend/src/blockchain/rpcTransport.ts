import {createTransport, http, type Transport} from 'viem';
import {ANVIL_CHAIN_ID} from './config';
import {makeReadOnlyBatchFetch} from './rpcBatch';

export const SEPOLIA_RPC_ENDPOINTS = [
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://sepolia.gateway.tenderly.co',
  // Third, keyless. Measured 2026-12-17 from the public origin: CORS ok, chainId 11155111,
  // ~100 ms median. Free plan: eth_getLogs <= 100 blocks and HTTP 400 for batches over 3,
  // which rpcBatch already answers by sending those reads one by one.
  'https://sepolia.drpc.org',
] as const;
export const RPC_POLICY = {timeoutMs: 4_000, deadlineMs: 20_000, attemptsPerProvider: 2, cooldownMs: 30_000};
type RpcRequest = {method: string; params?: unknown};
class RpcResponseError extends Error {
  constructor(readonly rpcMessage: string, readonly code: number, readonly data?: unknown,
    readonly endpoint?: string, readonly request?: RpcRequest) {
    super(`${rpcMessage}${endpoint && request ? `; endpoint=${endpoint}; request=${JSON.stringify(request)}` : ''}`);
  }
}
class RetryableRpcError extends Error {}
class RateLimitedRpcError extends RetryableRpcError {}
function rateLimitedRpcError(error: unknown): boolean {
  return error instanceof RateLimitedRpcError || error instanceof RpcResponseError && error.code === -32005
    && /\brate[\s_-]*limit|\btoo many requests|\bquota.*(?:exceed|exhaust)/i.test(error.rpcMessage);
}
export function retryableRpcError(error: unknown): boolean {
  if (error instanceof RpcResponseError) {
    if (/revert|execution|invalid|insufficient funds/i.test(error.rpcMessage)) return false;
    // A provider may advertise a head before every backend can serve its block/state.
    // Retry the identical pinned resource, never substitute latest or stale data.
    if (error.code === -32001 && error.request &&
      ['eth_call', 'eth_getCode', 'eth_getBlockByNumber', 'eth_getBlockByHash'].includes(error.request.method)) return true;
    return [-32005, -32016, -32603].includes(error.code) && /limit|rate|busy|timeout|temporar|unavailable/i.test(error.rpcMessage);
  }
  return error instanceof RetryableRpcError || error instanceof TypeError
    || error instanceof DOMException && ['AbortError', 'TimeoutError'].includes(error.name);
}

// Shared across Registry and escrow clients. Only in-flight calls are cached:
// every later latest/blockNumber read reaches chain again.
export function makeRpcPool(endpoints: readonly string[], chainId: number, fetcher: typeof fetch = fetch,
  policy = RPC_POLICY) {
  const providers = endpoints.map(url => ({url, cooldownUntil: 0, failures: 0, verifiedUntil: 0,
    verification: undefined as Promise<void> | undefined}));
  const pending = new Map<string, Promise<unknown>>();
  let active = -1;
  let requestId = 0;
  async function post(url: string, request: RpcRequest, remaining: number): Promise<unknown> {
    if (remaining <= 0) throw new RetryableRpcError('Total RPC deadline exceeded');
    const controller = new AbortController();
    let timer!: ReturnType<typeof setTimeout>;
    const operation = (async () => {
      const id = ++requestId;
      const response = await fetcher(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'omit',
        body: JSON.stringify({jsonrpc: '2.0', id, ...request}), signal: controller.signal});
      if (!response.ok) {
        if (response.status === 429) throw new RateLimitedRpcError('RPC HTTP 429');
        if ([408, 429, 500, 502, 503, 504].includes(response.status)) throw new RetryableRpcError(`RPC HTTP ${response.status}`);
        throw new Error(`RPC HTTP ${response.status}`);
      }
      const body = await response.json();
      // Single responses (including chain verification and direct simulation)
      // need the same correlation/envelope guarantees as batched members.
      if (!body || typeof body !== 'object' || Array.isArray(body)
        || body.jsonrpc !== '2.0' || body.id !== id
        || Object.hasOwn(body, 'result') === Object.hasOwn(body, 'error')) {
        throw new RetryableRpcError('Malformed RPC response');
      }
      if (Object.hasOwn(body, 'error')) {
        const error = body.error;
        if (!error || typeof error !== 'object' || Array.isArray(error)
          || !Number.isSafeInteger(error.code) || typeof error.message !== 'string') {
          throw new RetryableRpcError('Malformed RPC response');
        }
        throw new RpcResponseError(error.message, error.code, error.data, url, request);
      }
      return body.result;
    })();
    try {
      return await Promise.race([operation, new Promise<never>((_, reject) => {
        timer = setTimeout(() => {controller.abort(); reject(new RetryableRpcError('RPC request timeout'));},
          Math.min(policy.timeoutMs, remaining));
      })]);
    } finally { clearTimeout(timer); }
  }
  async function execute(request: RpcRequest): Promise<unknown> {
    if (!/^(eth_(chainId|blockNumber|call|estimateGas|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice)|net_version|web3_clientVersion)$/.test(request.method)) {
      throw new Error('Public RPC transport accepts read-only methods only');
    }
    const deadline = Date.now() + policy.deadlineMs;
    let lastError: unknown = new Error('Live Sepolia unavailable: providers cooling down');
    for (let index = 0; index < providers.length; index++) {
      const provider = providers[index];
      if (provider.cooldownUntil > Date.now()) continue;
      for (let attempt = 0; attempt < policy.attemptsPerProvider; attempt++) {
        if (Date.now() >= deadline) throw new Error('Live Sepolia unavailable: total RPC deadline exceeded');
        try {
          if (active !== index || provider.verifiedUntil <= Date.now()) {
            provider.verification ??= (async () => {
              const actual = await post(provider.url, {method: 'eth_chainId'}, deadline - Date.now());
              if (actual !== `0x${chainId.toString(16)}`) throw new RetryableRpcError('RPC chain ID mismatch');
              provider.verifiedUntil = Date.now() + 60_000;
            })().finally(() => { provider.verification = undefined; });
            await provider.verification;
          }
          active = index;
          const result = request.method === 'eth_chainId' ? `0x${chainId.toString(16)}`
            : await post(provider.url, request, deadline - Date.now());
          provider.failures = 0;
          return result;
        } catch (error) {
          if (error instanceof RpcResponseError && request.method === 'eth_getLogs' && /pruned.*history|history.*pruned/i.test(error.rpcMessage)) {
            // This backend explicitly lacks the resource. Try the existing next
            // provider once, without repeating or cooling unrelated live reads.
            lastError = error;
            break;
          }
          if (!retryableRpcError(error)) throw error;
          lastError = error;
          provider.failures++;
          provider.verifiedUntil = 0;
          if (rateLimitedRpcError(error)) {
            provider.cooldownUntil = Date.now() + policy.cooldownMs;
            break; // A rate-limited provider needs its existing cooldown, not an immediate repeat.
          }
          if (attempt + 1 === policy.attemptsPerProvider) provider.cooldownUntil = Date.now() + policy.cooldownMs;
        }
      }
    }
    throw lastError;
  }
  return {
    health: () => providers.map(({url, cooldownUntil, failures}) => ({url, cooldownUntil, failures})),
    request(request: RpcRequest): Promise<unknown> {
      const key = JSON.stringify(request);
      const existing = pending.get(key);
      if (existing) return existing;
      let timer!: ReturnType<typeof setTimeout>;
      const promise = Promise.race([execute(request), new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Live Sepolia unavailable: total RPC deadline exceeded')), policy.deadlineMs);
      })]).finally(() => { clearTimeout(timer); pending.delete(key); });
      pending.set(key, promise);
      return promise;
    },
  };
}
// Background history failures must not cool providers for verified live reads.
// Both lanes retain chain verification, identical pinned requests, deduplication,
// bounded retries and deadlines. Provider quotas can still affect both lanes.
export function makeRpcLanes(endpoints: readonly string[], chainId: number, fetcher: typeof fetch = fetch, policy = RPC_POLICY) {
  const live = makeRpcPool(endpoints, chainId, makeReadOnlyBatchFetch(fetcher), policy);
  const history = makeRpcPool(endpoints, chainId, fetcher, policy);
  return {live, history, request: (request: RpcRequest) =>
    (request.method === 'eth_getLogs' ? history : live).request(request)};
}
const lanes = makeRpcLanes(SEPOLIA_RPC_ENDPOINTS, 11155111);
const pool = lanes.live;
export const rpcProviderHealth = pool.health;
export function productionRpcTransport(config: {chainId: number; rpcUrl?: string}): Transport {
  if (config.chainId === ANVIL_CHAIN_ID && (import.meta.env?.DEV ?? true)) return http(config.rpcUrl, {timeout: 4_000, retryCount: 0});
  return () => createTransport({key: 'sepolia-public-pool', name: 'PublicNode / Tenderly / dRPC Sepolia', type: 'custom',
    retryCount: 0, request: async request => await lanes.request(request) as never});
}
