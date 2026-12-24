import {decodeFunctionData, encodeFunctionResult, parseAbi} from 'viem';
import type {BrowserContext, Route} from '@playwright/test';
import deployment from '../src/blockchain/phase3Deployment.json' with {type: 'json'};

// Test-only JSON-RPC transport. No source interception, live RPC, signing or writes.
const registry = parseAbi([
  'function fundingToken() view returns (address)',
  'function projectCount() view returns (uint256)',
  'function projectIdAt(uint256) view returns (bytes32)',
]);
const multicall = parseAbi(['function aggregate3((address target,bool allowFailure,bytes callData)[] calls) payable returns ((bool success,bytes returnData)[] results)']);
export const fixtureId = (index: number) => `0x${index.toString(16).padStart(64, '0')}` as `0x${string}`;
export async function directoryFixture(context: BrowserContext, total: number) {
  const methods: string[] = [];
  function call(data: `0x${string}`): `0x${string}` {
    try {
      const decoded = decodeFunctionData({abi: registry, data});
      const result = decoded.functionName === 'fundingToken' ? deployment.fundingToken
        : decoded.functionName === 'projectCount' ? BigInt(total)
        : fixtureId(Number(decoded.args![0]) + 1);
      return encodeFunctionResult({abi: registry, functionName: decoded.functionName, result} as never);
    } catch {
      const decoded = decodeFunctionData({abi: multicall, data});
      return encodeFunctionResult({abi: multicall, functionName: 'aggregate3', result: decoded.args[0].map(entry => {
        try {return {success: true, returnData: call(entry.callData)};}
        catch {return {success: false, returnData: '0x' as const};}
      })});
    }
  }
  await context.route('**/*', async route => {
    const request = route.request();
    if (new URL(request.url()).origin === 'http://127.0.0.1:4312') return route.continue();
    if (request.method() !== 'POST') return route.abort();
    const payload = request.postDataJSON();
    const reply = (item: {id: number; method: string; params?: unknown[]}) => {
      methods.push(item.method);
      if (/send|sign|requestAccounts|switchEthereumChain/i.test(item.method)) throw new Error('Forbidden provider action: ' + item.method);
      let result: string;
      try {
        if (item.method === 'eth_chainId') result = '0xaa36a7';
        else if (item.method === 'eth_blockNumber') result = '0xc00000';
        else if (item.method === 'eth_getCode') result = '0x60016000';
        else if (item.method === 'eth_call') result = call((item.params![0] as {data: `0x${string}`}).data);
        else throw new Error('Unimplemented read fixture');
        return {jsonrpc: '2.0', id: item.id, result};
      } catch {return {jsonrpc: '2.0', id: item.id, error: {code: -32000, message: 'Read fixture intentionally omits project detail and metadata'}};}
    };
    await route.fulfill({json: Array.isArray(payload) ? payload.map(reply) : reply(payload)});
  });
  return methods;
}

export async function guidedDisplayHints(context: BrowserContext) {
  const {readFileSync} = await import('node:fs');
  const historical = JSON.parse(readFileSync('public/historical/sepolia-v1.json', 'utf8'));
  const phase1 = JSON.parse(readFileSync('../contracts/deployments/sepolia/manifest.json', 'utf8'));
  const seed: Record<string, string> = {};
  const state = historical.projects[0].state;
  const standalone = {...state, fundingToken: phase1.contracts.mockUSDC.address};
  seed[`trustlaunch:v1:snapshot:11155111:${standalone.fundingToken.toLowerCase()}:${phase1.contracts.milestoneEscrow.address.toLowerCase()}:${phase1.contracts.milestoneEscrow.blockNumber}`] = JSON.stringify(standalone);
  const routes = ['/sepolia?registry=v1']; // the seeded hints are v1 records, whatever the default release is
  for (const index of [1, 2]) {
    const id = fixtureId(index), record = {...historical.projects[0].record, projectId: id};
    seed[`trustlaunch:v1:project:11155111:${deployment.registry.address.toLowerCase()}:${id}`] = JSON.stringify(record);
    seed[`trustlaunch:v1:snapshot:11155111:${deployment.fundingToken.toLowerCase()}:${record.escrow.toLowerCase()}:${deployment.registry.blockNumber}`] = JSON.stringify({...state, fundingToken: deployment.fundingToken});
    routes.push(`/sepolia/projects/${id}?registry=v1`);
  }
  // Deliberately unverified display hints: live reads are blocked, wallet absent.
  await context.addInitScript(seed => {for (const [key, value] of Object.entries(seed)) sessionStorage.setItem(key, value);}, seed);
  return routes;
}

// Deterministic unavailable upstream with valid CORS. WebKit reports inspector-aborted
// cross-origin fetches as page errors; model HTTP failure without masking JS errors.
export async function offlineRoute(route: Route) {
  const request = route.request();
  if (new URL(request.url()).origin === 'http://127.0.0.1:4312') return route.continue();
  const headers = {'Access-Control-Allow-Origin': 'http://127.0.0.1:4312', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store'};
  if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
  if (request.method() === 'POST') {
    const payload = request.postDataJSON();
    const reply = (item: {id: number; method: string}) => {
      if (/send|sign|requestAccounts|switchEthereumChain/i.test(item.method)) throw new Error('Forbidden provider action: ' + item.method);
      return {jsonrpc: '2.0', id: item.id, error: {code: -32000, message: 'Synthetic unavailable RPC'}};
    };
    return route.fulfill({status: 200, headers, contentType: 'application/json', body: JSON.stringify(Array.isArray(payload) ? payload.map(reply) : reply(payload))});
  }
  return route.fulfill({status: 503, headers, contentType: 'text/plain', body: 'Synthetic unavailable resource'});
}
