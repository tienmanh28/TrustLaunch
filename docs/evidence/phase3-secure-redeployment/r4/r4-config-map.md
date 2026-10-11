# R4 local configuration map

Source HEAD: `a5e7f7c043323d7757306da52d6c8a6842125706`. Existing uncommitted R2/R3/Gate4/frontend work was preserved.

## Effective development stack

| Value | Before R4 | After R4 |
|---|---|---|
| Chain | 11155111 | 11155111 |
| Registry | 0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e | 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547 |
| Registry start | 11793704 | 11852376 |
| Coordinator | 0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF | 0x7526bDd1F33f98fb30FA60eaeA404A2023713555 |
| Staking | 0x6308117261a2c2fe9229d5203a186a8dd1f70926 | 0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318 |
| Coordinator/Staking start | 11850586 / prior deployment | 11852524 |
| Token | 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609 | 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609 |

`frontend/.env.local` (ignored; secrets not copied) overrides `.env` for Vite development. Local Sepolia config now fails closed for a stale Registry/block/token or mixed Phase 3 binding. Anvil remains explicit development-only. The public RPC pool in `rpcTransport.ts` uses PublicNode/Tenderly; configured Sepolia RPC override is not used by that pool. `VITE_SEPOLIA_ESCROW_ADDRESS` still refers to the separate Phase 1 historical escrow 0x7c9dd360fc255daf4b1415839a57aafb4a36c6e7 (block 11769038), not D/D2.

Legacy config comes from the unchanged verified Phase 2 Registry manifest. Local discovery and portfolio show a separate LEGACY REGISTRY section; historical detail uses `?registry=legacy` and renders display-only data. A/B/C/D were live-read. No immutable project migration is claimed. Legacy portfolio balances are not aggregated into active portfolio totals; project discovery and individual historical reads remain available.

## Source changes

- `config.ts`: remediated address constants, local fail-closed stack checks, historical Registry config/readOnly marker, robust identity helper. A remediated coordinator/staking override cannot be paired with the historical production Registry.
- `registryGateway.ts`: reject legacy create before provider access.
- `LegacyRegistryView.tsx`, project/discovery/portfolio pages: isolated legacy read tree and explicit source links.
- `abi.ts` and `coordinatorAbi.ts`: HIGH-1 getter/error and enrollment acknowledgement ABI from current compiled source.
- `SepoliaEscrowPage.tsx`: fresh block-scoped acknowledgement required before enabling remediated Activate; authoritative contract guard still applies.
- Tests cover stale/mixed addresses, identity collision, historical create rejection, wallets, enrollment unavailable/false/true, and indexer DB isolation.
- Read-only collector, illustrative calldata preview and disconnected desktop/mobile smoke scripts are retained for reproducibility.

## Local indexer preparation

`frontend/scripts/r4-indexer.local.json` carries all addresses and deployment blocks. To index the new Registry locally, set `INDEX_LOCAL_R4=1`, `INDEX_CHAIN_ID=11155111`, `INDEX_REGISTRY_ADDRESS=0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`, `INDEX_DEPLOYMENT_BLOCK=11852376`, a public `INDEX_RPC_URL`, and `INDEX_DB_PATH=./r4-remediated-index.sqlite`. Historical replay uses the existing manifest, omit `INDEX_LOCAL_R4`, use old Registry/block and `./r4-legacy-index.sqlite`. Never reuse databases across registries. Coordinator/Staking start at 11852524; their event projection is not implemented by the existing Registry/escrow indexer. No hosted indexer deployment or full live replay was performed.

## Production migration remains OPEN (HIGH-2)

Production `readRegistryConfig` uses the tracked historical Registry manifest and ignores development Registry environment overrides. Thus setting only VITE addresses is insufficient. A future authorized production change must add/select a verified remediated manifest (Registry 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547, block 11852376, token 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609), configure Coordinator 0x7526bDd1F33f98fb30FA60eaeA404A2023713555, Staking 0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318 and block 11852524, enable/validate historical read-only discovery in production, update isolated indexer routing/snapshots as applicable, verify ABI/build/runtime and rerun production desktop/mobile acceptance. The local production build fails closed on mixed remediated/historical Phase 3 bindings. The historical production Registry default remains stale and is explicitly classified in the address audit. No public assets, remote environment, secrets, Cloudflare deployment or pushes were performed.

## Boundaries

HIGH-1: source fixed, deployed, R3 verified; end-to-end acceptance still pending. Old D stays historical/superseded. Future D2 is canonical remediated acceptance only after separately authorized creation and acceptance. D2 illustrative calldata uses one milestone, 20 mUSDC reviewer budget, NEW Registry and NEW Coordinator; placeholder metadata is not a publishable project. Full-system audit remains BLOCKED; production HIGH-2 remains OPEN.
