# R3 — migration preparation only

No frontend, environment, manifest, hosted indexer or production deployment was changed by R3.

| Setting | Next local target |
|---|---|
| `VITE_SEPOLIA_REGISTRY_ADDRESS` | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` |
| `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK` | `11852376` |
| `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS` | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS` | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK` | `11852524` |
| `VITE_SEPOLIA_MOCK_USDC_ADDRESS` | unchanged `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |

Local settings live in ignored `frontend/.env.local`, template `frontend/.env.example`, type declarations `frontend/src/vite-env.d.ts`; address resolution is `frontend/src/blockchain/config.ts`. Keep Phase 1 escrow address/start block historical; D2 must be discovered by its new Registry project identity rather than replacing Phase 1 globals.

Production Registry/token/start block come from `contracts/deployments/sepolia/registry-manifest.json` via `config.ts`, because Registry VITE overrides are DEV-only. Coordinator/Staking/start block currently use the same VITE keys in all modes. Merely changing production Registry env values will not migrate Registry reads. Prepare a distinct remediated manifest/address map and explicit current-versus-historical configuration in a later task; preserve old manifest and old Registry history. `frontend/scripts/export-registry-deployment.ts` must be reviewed before generating a new manifest; do not overwrite old history. ABI getters/guard should be exported from the verified checkpoint in that later task.

Environment-driven readers: `audit-sepolia-project-read.ts`, `verify-finalize1-browser-snapshots-sepolia.ts`, `audit-sepolia-escrow-read.ts`. Historical hardcoded A/B/C scripts (`verify-project-a-sepolia.ts`, `verify-project-b-sepolia.ts`, B withdraw scripts, `preflight-phase2-financial-sepolia.ts`, `finalize-project-c-preflight.ts`) retain old addresses and scope. R2A/R2B deploy-once scripts are deployment evidence tools, not migration commands; do not rerun them. Existing config tests should later distinguish historical and remediated contexts.

Indexer local keys: `INDEX_CHAIN_ID=11155111`, `INDEX_REGISTRY_ADDRESS=NEW Registry`, `INDEX_DEPLOYMENT_BLOCK=11852376`, separate `INDEX_DB_PATH`; keep RPC unchanged. Scripts: `frontend/scripts/reindex-registry.ts`, `serve-indexer.ts`. `frontend/src/indexer/store.ts` binds SQLite identity to `schemaVersion:chainId:registry` and rejects reuse with another Registry; projects table alone keys `project_id`, so use a new database or implement composite namespaces before combining data.

Hosted PoC `frontend/poc/cloudflare-indexer/worker.ts` imports old Registry manifest and start block at build time; `wrangler.toml` has RPC and D1 binding, no runtime Registry selector. `schema.sql`, worker identity and deployment manifest require a separately reviewed migration; use separate D1 DB/worker or composite identity and scoped endpoints. Do not silently clear/reset old cursor or mix same creator+slug project IDs between factories. Namespace UI/read/indexer identities by `(chainId, Registry, projectId)`; label old D historical/superseded, keep A/B/C readable. Start NEW Coordinator events at 11852524, NEW Staking events at its creation block 11852524; current Registry indexer does not implement full Coordinator/Staking indexing, so these starts are planning inputs, not already configured readers.

Continuity docs updated only with R3 status: secure redeployment plan, master context, full audit, learning PDF status. Historical R2 preparation sections remain historical and are superseded by the latest R3 section.

Next safe action if R3 passes: prepare LOCAL frontend configuration and dual Registry read-only verification against the new stack; verify getters, empty project list, historical A/B/C/D, and canonical reviewer/Registry binding checks before considering D2 creation. No signatures, transactions, production or hosted indexer changes in that step.
