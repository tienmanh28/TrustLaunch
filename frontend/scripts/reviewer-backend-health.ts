import pin from '../src/blockchain/reviewerHistoryPin.json';

// Loopback only; no RPC call, wallet operation or arbitrary URL is accepted.
async function check(): Promise<void> {
  const live = process.argv.slice(2).includes('--live');
  const mode = live ? 'live' : 'ready';
  try {
    if (process.argv.slice(2).some(arg => arg !== '--live')) throw new Error();
    const portInput = process.env.INDEX_API_PORT || '8787';
    const port = Number(portInput);
    if (!/^\d+$/.test(portInput) || !Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error();
    const route = live ? '/api/indexer/projects?limit=1'
      : `/api/indexer/reviewer-history?reviewer=${pin.identity.coordinator}&limit=1`;
    const response = await fetch(`http://127.0.0.1:${port}${route}`, {signal: AbortSignal.timeout(2000)});
    if (!response.ok) throw new Error();
    const body = await response.json();
    if (body.schemaVersion !== 1 || body.chainId !== pin.identity.chainId
      || body.registry !== pin.identity.registry.toLowerCase()) throw new Error();
    if (!live && (typeof body.indexedBlock !== 'string' || !/^\d+$/.test(body.indexedBlock)
      || body.indexedBlock.length > 16 || BigInt(body.indexedBlock) > BigInt(Number.MAX_SAFE_INTEGER)
      || typeof body.indexedBlockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(body.indexedBlockHash)
      || Object.entries(pin.identity).some(([key, value]) => body.identity?.[key] !== value))) throw new Error();
    console.log(JSON.stringify({ok: true, mode, indexedBlock: body.indexedBlock}));
  } catch {
    console.log(JSON.stringify({ok: false, mode, reason: 'Reviewer backend health check failed'}));
    process.exitCode = 1;
  }
}
void check();
