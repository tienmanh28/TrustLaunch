# TrustLaunch Frontend

The production artifact is the **unified website** (2026-11-13). `bun run build` explicitly selects the checked-in `owner` target (policy id `owner-review`) and writes `dist` at base `/`; `bun run preview` serves it. It contains the beginner simulation (`/bat-dau`), Sepolia read-only views, CredentialNFT verification, vesting/governance previews, research labs, `/about` and `/docs`, in one shared shell. Wallet discovery happens only after an explicit Connect click and only identity reads are allowed; transaction dispatch is refused. Legacy `/owner/*` links load the same app and are canonicalised to the root path. Missing, unknown or retired presentation configuration (including `portfolio-public`) fails closed. See [docs/UNIFIED_WEBSITE.vi.md](../docs/UNIFIED_WEBSITE.vi.md) and [the recruiter guide](../DEMO_GUIDE.md).

The existing **Full DApp** is preserved separately: `bun run dev` explicitly selects Full mode; `bun run build:full` / `bun run preview:full` use `dist-full` for local regression. Do not publish that directory. `wrangler.portfolio.json` selects only `./dist`; the build guard checks the public artifact and rejects Full page chunks. Cloudflare Pages builds `dist` with `bun run build:publication` and publishes it at [trustlaunch.pages.dev](https://trustlaunch.pages.dev) on every merge to `main`, except when the merge commit carries the Cloudflare skip tag.

In the preserved Full DApp, the frontend exposes two deliberately separate experiences:

- **Demo Mode:** the existing catalog and dashboards use mock state and `localStorage`, require no wallet, and must remain labeled as demonstrations.
- **Sepolia Mode (`/sepolia`):** uses viem, an injected EIP-1193 wallet, configured real contract addresses, transaction simulation, receipts, and direct RPC reads. Financial state is never restored from `localStorage`.

## Configuration

Production uses the verified Sepolia deployment manifests in `contracts/deployments/sepolia/` and fixed public, keyless endpoints: PublicNode primary, Tenderly secondary and dRPC third. It ignores local RPC/address/chain overrides, including `/api/sepolia-rpc`. No secrets or backend are required for the public build. See [the public architecture implementation report](../docs/PUBLIC_FOUNDATION_2026-10-03.vi.md).

Development still accepts `.env.local` contract identities and explicit Anvil configuration from `.env.example`. Sepolia reads always use the shared public pool; `VITE_SEPOLIA_RPC_URL` is used only for Anvil in development. Vite proxy definitions remain for local tooling and the local metadata service, with no production dependency. Never place private keys or privileged secrets in `VITE_` variables.

The routes `/sepolia/projects`, `/sepolia/projects/:projectId`, and `/sepolia/create` are separate from Demo Mode. Production Registry discovery reads live `projectCount` and `projectIdAt` at one block, on mount, manual refresh, and return from creation. The create form downloads exact metadata JSON for manual publishing to public HTTPS/IPFS and verifies its bytes before signing. No new transaction was sent during this architecture implementation.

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

### Historical snapshot and retained indexer

Public discovery is authoritative from live Registry RPC. Historical activity and fallback use `/historical/sepolia-v1.json`, a static artifact from real finalized Sepolia replay with build-pinned Keccak integrity. It loads independently of live RPC. Historical state is rendered in a separate display-only panel and is never supplied to action, permission, or account balance logic. Live failures disable transaction actions. Browser escrow logs load only on request in bounded ranges.

`bun run snapshot:generate` replays real chain events into an isolated in-memory Bun SQLite store, verifies Registry records and escrow state at the same finalized block, and writes the static asset plus its integrity pin. `bun run snapshot:verify` independently fetches the complete replay and exact-block state again. Both commands are strictly read-only. Updating history requires a new build; discovering new projects does not.

Run `bun run reindex:registry` with `INDEX_RPC_URL`, `INDEX_CHAIN_ID`, `INDEX_REGISTRY_ADDRESS`, `INDEX_DEPLOYMENT_BLOCK`, and `INDEX_DB_PATH`. Use `bun run index:watch` with the same settings for sequential polling/catch-up; it checks cursor/log block hashes and stops on a reorg or conflicting event. Then run `bun run serve:indexer` with the same chain/Registry/database and optional `INDEX_API_PORT` (default `8787`). During Vite development, set server-only `INDEXER_API_TARGET=http://127.0.0.1:8787`; Vite forwards `/api/indexer/*` to this API. The API listens on localhost and has no wallet/private key. It serves discovery and activity only, never token balances or withdrawal rights. Sepolia indexing/API require a verified Registry manifest. These retained tools are optional developer subsystems; the public frontend never calls this API. See [the indexer hardening report](../docs/PHASE2_INDEXER_HARDENING_2026-09-27.vi.md).

For an Anvil browser create flow, set `METADATA_DIR` when starting `serve:indexer`, and set `INDEXER_API_TARGET` for Vite. The **Lưu metadata local và kiểm tra hash** button uploads the exact JSON bytes to `/api/metadata`, checks the returned hash, then fetches the stored bytes again before filling the URI. The server stores immutable files named by their Keccak-256 hash and rejects malformed, oversized, or corrupted content. This localhost upload service runs only with `INDEX_CHAIN_ID=31337`; `serve:indexer` rejects `METADATA_DIR` on Sepolia. A Sepolia project uses pinned IPFS metadata with public readback. No public indexer service is required by the $0/month architecture. Keep the local upload endpoint local.
