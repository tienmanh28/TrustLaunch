import {getAddress} from 'viem';

// Read-only timing of the Registry path that mounts SepoliaEscrowPage.
const rpcUrl = process.env.INDEX_RPC_URL;
const registry = process.env.VITE_SEPOLIA_REGISTRY_ADDRESS;
const token = process.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS;
const projectId = process.env.AUDIT_PROJECT_ID as `0x${string}` | undefined;
if (!rpcUrl?.startsWith('https://') || !registry || !token || !projectId) throw new Error('Audit inputs missing');
const original = globalThis.fetch;
let phase = 'registry';
const calls: {phase: string; method: string; durationMs: number}[] = [];
globalThis.fetch = (async (input, init) => {
  let method = 'other';
  try { const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined; method = body?.method || method; } catch {}
  const t = performance.now();
  try { return await original(input, init); }
  finally { calls.push({phase, method, durationMs: Math.round(performance.now() - t)}); }
}) as typeof fetch;
// Load the transport after instrumentation: the RPC pool captures fetch at import time.
const {RegistryGateway} = await import('../src/blockchain/registryGateway');
const gateway = new RegistryGateway({chainId: 11155111, rpcUrl, registryAddress: getAddress(registry),
  registryDeploymentBlock: BigInt(process.env.VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK || '11793704'),
  mockUSDCAddress: getAddress(token)});
const t = performance.now();
const project = await gateway.readProject(projectId);
const registryMs = Math.round(performance.now() - t);
phase = 'metadata';
const m = performance.now();
try { await gateway.readVerifiedMetadata(project); } catch (cause) { console.error('metadata read failed', cause); }
const metadataMs = Math.round(performance.now() - m);
globalThis.fetch = original;
console.log(JSON.stringify({checkedAt: new Date().toISOString(), registry: {durationMs: registryMs, calls: calls.filter(c => c.phase === 'registry')},
  metadata: {durationMs: metadataMs, calls: calls.filter(c => c.phase === 'metadata')}}, null, 2));
