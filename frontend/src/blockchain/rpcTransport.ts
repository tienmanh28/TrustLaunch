import {createTransport, http, type Transport} from 'viem';
import {ANVIL_CHAIN_ID} from './config';

export const SEPOLIA_RPC_ENDPOINTS = [
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://sepolia.gateway.tenderly.co',
] as const;
export const RPC_POLICY = {timeoutMs: 4_000, deadlineMs: 20_000, attemptsPerProvider: 2, cooldownMs: 30_000};
type RpcRequest = {method: string; params?: unknown};
class RpcResponseError extends Error {
  constructor(message: string, readonly code: number, readonly data?: unknown,
    readonly endpoint?: string, readonly request?: RpcRequest) {
    super(`${message}${endpoint && request ? `; endpoint=${endpoint}; request=${JSON.stringify(request)}` : ''}`);
  }
}
class RetryableRpcError extends Error {}
export function retryableRpcError(error: unknown): boolean {
  if (error instanceof RpcResponseError) {
    if (/revert|execution|invalid|insufficient funds/i.test(error.message)) return false;
    // A provider may advertise a head before every backend can serve its block/state.
    // Retry the identical pinned resource, never substitute latest or stale data.
    if (error.code === -32001 && error.request &&
      ['eth_call', 'eth_getCode', 'eth_getBlockByNumber', 'eth_getBlockByHash'].includes(error.request.method)) return true;
    return [-32005, -32016, -32603].includes(error.code) && /limit|rate|busy|timeout|temporar|unavailable/i.test(error.message);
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
      const response = await fetcher(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, credentials: 'omit',
        body: JSON.stringify({jsonrpc: '2.0', id: ++requestId, ...request}), signal: controller.signal});
      if (!response.ok) {
        if ([408, 429, 500, 502, 503, 504].includes(response.status)) throw new RetryableRpcError(`RPC HTTP ${response.status}`);
        throw new Error(`RPC HTTP ${response.status}`);
      }
      const body = await response.json();
      if (body.error) throw new RpcResponseError(body.error.message, body.error.code, body.error.data, url, request);
      if (body.jsonrpc !== '2.0' || !Object.hasOwn(body, 'result')) throw new RetryableRpcError('Malformed RPC response');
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
          if (error instanceof RpcResponseError && request.method === 'eth_getLogs' && /pruned.*history|history.*pruned/i.test(error.message)) {
            // This backend explicitly lacks the resource. Try the existing next
            // provider once, without repeating or cooling unrelated live reads.
            lastError = error;
            break;
          }
          if (!retryableRpcError(error)) throw error;
          lastError = error;
          provider.failures++;
          provider.verifiedUntil = 0;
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
const pool = makeRpcPool(SEPOLIA_RPC_ENDPOINTS, 11155111);
export const rpcProviderHealth = pool.health;
export function productionRpcTransport(config: {chainId: number; rpcUrl?: string}): Transport {
  if (config.chainId === ANVIL_CHAIN_ID && (import.meta.env?.DEV ?? true)) return http(config.rpcUrl, {timeout: 4_000, retryCount: 0});
  return () => createTransport({key: 'sepolia-public-pool', name: 'PublicNode / Tenderly Sepolia', type: 'custom',
    retryCount: 0, request: async request => await pool.request(request) as never});
}
