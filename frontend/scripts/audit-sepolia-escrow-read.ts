import {getAddress, type Address} from 'viem';

// Read-only RPC audit. Instruments actual HTTP JSON-RPC requests; never signs or sends.
const rpcUrl = process.env.INDEX_RPC_URL || process.env.VITE_SEPOLIA_RPC_URL;
const token = process.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS;
const escrow = process.env.AUDIT_ESCROW_ADDRESS;
const account = process.env.AUDIT_ACCOUNT_ADDRESS;
if (!rpcUrl?.startsWith('https://') || !token || !escrow || !account) throw new Error('Set RPC/token/escrow/account audit inputs');
const originalFetch = globalThis.fetch;
const auditStarted = performance.now();
let phase = 'idle';
const calls: {phase: string; method: string; startedMs: number; durationMs: number; ok: boolean}[] = [];
globalThis.fetch = (async (input, init) => {
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
  const method = Array.isArray(body) ? body.map(item => item.method).join(',') : body?.method ?? 'other';
  const started = performance.now();
  try {
    const result = await originalFetch(input, init);
    calls.push({phase, method, startedMs: Math.round(started - auditStarted), durationMs: Math.round(performance.now() - started), ok: result.ok});
    return result;
  } catch (cause) {
    calls.push({phase, method, startedMs: Math.round(started - auditStarted), durationMs: Math.round(performance.now() - started), ok: false});
    throw cause;
  }
}) as typeof fetch;
// Load the transport after instrumentation: the RPC pool captures fetch at import time.
const {SepoliaGateway} = await import('../src/blockchain/gateway');
const gateway = new SepoliaGateway({chainId: 11155111, rpcUrl, mockUSDCAddress: getAddress(token),
  escrowAddress: getAddress(escrow), escrowDeploymentBlock: BigInt(process.env.AUDIT_DEPLOYMENT_BLOCK || '11793704')});
const result: Record<string, unknown> = {};
try {
  for (const name of ['initial-critical', 'manual-critical']) {
    phase = name;
    const started = performance.now();
    const snapshot = await gateway.read(getAddress(account) as Address);
    result[name] = {durationMs: Math.round(performance.now() - started), snapshotBlock: String(snapshot.blockNumber),
      calls: calls.filter(call => call.phase === name)};
    if (name === 'initial-critical') {
      phase = 'initial-history';
      const historyStarted = performance.now();
      const page = await gateway.readEvents(snapshot.blockNumber);
      result['initial-history'] = {durationMs: Math.round(performance.now() - historyStarted),
        events: page.events.length, calls: calls.filter(call => call.phase === phase)};
    }
  }
} finally {globalThis.fetch = originalFetch;}
console.log(JSON.stringify({checkedAt: new Date().toISOString(), result}, null, 2));
