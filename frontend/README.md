# TrustLaunch Frontend

The frontend exposes two deliberately separate experiences:

- **Demo Mode:** the existing catalog and dashboards use mock state and `localStorage`, require no wallet, and must remain labeled as demonstrations.
- **Sepolia Mode (`/sepolia`):** uses viem, an injected EIP-1193 wallet, configured real contract addresses, transaction simulation, receipts, and direct RPC reads. Financial state is never restored from `localStorage`.

## Configuration

Copy `.env.example` to `.env.local` after a real Sepolia deployment:

```dotenv
VITE_SEPOLIA_RPC_URL="https://..."
VITE_SEPOLIA_MOCK_USDC_ADDRESS="0x..."
VITE_SEPOLIA_ESCROW_ADDRESS="0x..."
VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK="..."
# Phase 2 only, after a real ProjectRegistry deployment:
VITE_SEPOLIA_REGISTRY_ADDRESS="0x..."
VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK="..."
```

If the browser cannot reach the public RPC directly during local development, use Vite's same-origin bridge:

```dotenv
VITE_SEPOLIA_RPC_URL="/api/sepolia-rpc"
SEPOLIA_RPC_PROXY_TARGET="https://your-public-sepolia-rpc.example"
```

`SEPOLIA_RPC_PROXY_TARGET` has no `VITE_` prefix, so it remains in the Vite development server instead of being embedded in browser JavaScript. This bridge exists only under `bun run dev`; a deployed frontend must use a browser-accessible RPC URL or provide its own server-side proxy.

The page remains visibly unconfigured when addresses are missing or invalid. Never put a private key, mnemonic, or privileged API secret in a `VITE_` variable because Vite embeds those variables in browser assets.

The Phase 2 routes `/sepolia/projects`, `/sepolia/projects/:projectId`, and `/sepolia/create` are separate from Demo Mode. They remain unconfigured until a real Registry address is supplied. The create form currently downloads exact metadata JSON bytes for manual publishing to a retrievable HTTPS/IPFS URI and verifies the fetched bytes before asking the wallet to sign. Automatic upload/pinning and browser acceptance are still pending.

For an explicit local browser check, Vite dev accepts `VITE_ONCHAIN_CHAIN_ID=31337` with Anvil RPC and Registry addresses; production builds do not accept that override. Both gateways verify the RPC chain ID before reads or writes. See [the Anvil browser checklist](../docs/PHASE2_BROWSER_ANVIL_CHECK.vi.md) for reproducible commands and expected values. Local metadata may use `http://localhost` or `http://127.0.0.1`; Sepolia metadata still requires HTTPS/IPFS.

## Commands

```bash
bun install
bun run dev
bun run lint
bun run check:deployment-scripts
bun run test
bun run build
```

`bun run lint` currently performs TypeScript type checking. The Vitest suite covers wrong-network blocking, wallet rejection, reverted receipts, approve-before-contribute policy, and fresh on-chain reads after reload.

### Phase 2 indexed discovery (optional read model)

The registry project list uses the SQLite event projection when its API identity (`schemaVersion`, chain ID, Registry address) and project count agree with the Registry RPC. The project detail and escrow balances, roles, and state are still verified from contracts. If the API is unavailable or behind, the list falls back to Registry RPC. If RPC is unavailable but the API responds, the list is visibly marked **unverified** and contract detail cannot claim verification.

Run `bun run reindex:registry` with `INDEX_RPC_URL`, `INDEX_CHAIN_ID`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK`, and `INDEX_DB_PATH`. Use `bun run index:watch` with the same settings for sequential polling/catch-up; it checks cursor/log block hashes and stops on a reorg or conflicting event. Then run `bun run serve:indexer` with the same chain/Registry/database and optional `INDEX_API_PORT` (default `8787`). During Vite development, set server-only `INDEXER_API_TARGET=http://127.0.0.1:8787`; Vite forwards `/api/indexer/*` to this API. The API listens on localhost and has no wallet/private key. It serves discovery and activity only, never token balances or withdrawal rights. Sepolia indexing/API require a verified Registry manifest; a hosted production API is still pending. See [the indexer hardening report](../docs/PHASE2_INDEXER_HARDENING_2026-09-27.vi.md).

For an Anvil browser create flow, set `METADATA_DIR` when starting `serve:indexer`, and set `INDEXER_API_TARGET` for Vite. The **Lưu metadata local và kiểm tra hash** button uploads the exact JSON bytes to `/api/metadata`, checks the returned hash, then fetches the stored bytes again before filling the URI. The server stores immutable files named by their Keccak-256 hash and rejects malformed, oversized, or corrupted content. This localhost upload service runs only with `INDEX_CHAIN_ID=31337`; `serve:indexer` rejects `METADATA_DIR` on Sepolia. A Sepolia project uses pinned IPFS metadata with public readback. Hosting the read-only indexer API publicly requires an explicit deployment; do not expose the local upload endpoint.
