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
```

The page remains visibly unconfigured when addresses are missing or invalid. Never put a private key, mnemonic, or privileged API secret in a `VITE_` variable because Vite embeds those variables in browser assets.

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
