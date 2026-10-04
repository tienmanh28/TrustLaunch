import {getAddress} from 'viem';
import manifest from '../../contracts/deployments/sepolia/registry-manifest.json';
const account = getAddress(process.env.AUDIT_ACCOUNT || '');
const rpcUrl = process.env.INDEX_RPC_URL;
if (!rpcUrl?.startsWith('https://')) throw new Error('Set HTTPS INDEX_RPC_URL and AUDIT_ACCOUNT (public address).');
const original = globalThis.fetch;
const methods: string[] = [];
globalThis.fetch = (async (input, init) => {
  const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
  for (const request of Array.isArray(body) ? body : [body]) {
    if (!request?.method || !/^eth_(chainId|blockNumber|call|getBalance|getCode|getBlockByNumber)$/.test(request.method))
      throw new Error(`Non-read RPC blocked: ${request?.method}`);
    methods.push(request.method);
  }
  return original(input, init);
}) as typeof fetch;
const {RegistryGateway} = await import('../src/blockchain/registryGateway');
const {readPortfolio} = await import('../src/blockchain/portfolio');
const started = performance.now();
try {
  const result = await readPortfolio(new RegistryGateway({chainId:11155111, rpcUrl,
    registryAddress:getAddress(manifest.registry.address), registryDeploymentBlock:BigInt(manifest.registry.blockNumber),
    mockUSDCAddress:getAddress(manifest.fundingToken)}), account);
  console.log(JSON.stringify({checkedAt:new Date().toISOString(), status:'PASS', durationMs:Math.round(performance.now()-started),
    transactionRequests:0, methods, ...result}, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2));
} finally { globalThis.fetch = original; }
