# Deployment Artifacts

`sepolia/` is created only after a real Sepolia broadcast. It contains a manifest and the exact contract ABIs consumed by the frontend. Do not add placeholder addresses or transaction hashes.

The manifest's `schemaVersion` versions its JSON shape. Its `abiVersion` identifies the exported Phase 1 contract interfaces; changing an interface requires a deliberate version increment and a fresh compatibility review. Adding `abiVersion` to the existing Sepolia manifest does not change the deployed contracts or their addresses.

Local Anvil output is generated under `anvil/` and ignored because its addresses, deadlines, blocks, and transactions belong to an ephemeral chain.

Generate artifacts from a successful Foundry broadcast:

```bash
bun script/export-deployment.ts --network anvil --chain-id 31337
bun script/export-deployment.ts --network sepolia --chain-id 11155111
```

The exporter reads `broadcast/DeployTrustLaunch.s.sol/<chain-id>/run-latest.json`, copies only the ABI arrays from Foundry build artifacts, and records the current Git commit. It never reads environment variables or private keys.

Phase 2 Registry deployment is a **separate** transaction using the already deployed MockUSDC token. `script/DeployProjectRegistry.s.sol` checks the expected chain ID (Sepolia by default), nonempty token code, and that the signer derived from the private key equals `EXPECTED_DEPLOYER_ADDRESS` before broadcasting. Set `FUNDING_TOKEN_ADDRESS` and the expected deployer to the public values verified from Phase 1 receipts/manifest. Do not run a broadcast until metadata pinning, RPC, deployer, gas and public acceptance plan are reviewed. This script alone is not proof of deployment.

After a successful Registry broadcast, export and verify its own manifest without modifying the Phase 1 manifest:

```bash
cd ../frontend
bun scripts/export-registry-deployment.ts --network sepolia --chain-id 11155111 --rpc-url "$SEPOLIA_RPC_URL"
```

The exporter reads the one-transaction Foundry broadcast and Phase 1 MockUSDC address, checks the live chain/receipt/contract/token, compares runtime bytecode against the compiled artifact while validating immutable token slots, checks frontend ABI selectors and output/event layout, and writes `contracts/deployments/sepolia/registry-manifest.json` plus `abi/ProjectRegistry.json`. It refuses to overwrite a manifest for a different deployment and rejects uncommitted contract/script source on Sepolia. For local Anvil verification, pass `--network anvil --chain-id 31337 --rpc-url ... --funding-token ...`; output under `deployments/anvil/` is ignored. Export is read-only on chain. A manifest does not prove metadata availability, hosted indexer, or browser create acceptance.

## v2, one directory per chain id

| File | Meaning |
|---|---|
| `chains.json` | Input. RPC pair, funding token, wallets with their reviewed nonces, fee limits. |
| `v2-bytecode.json` | Input. Reviewed initcode hashes. `bun run check:v2-bytecode` compares them with the local build. |
| `sepolia/bytecode/CredentialNFT.creation.hex` | Record. v1 creation code from tag `v1-sepolia-final`, used by the v1 initcode guard test. |
| `demo-v2/project.json` | Input. Parameters of the demo project. |
| `demo-v2/pin/` | Input. Exactly the three files to pin on IPFS: metadata, evidence, rationale. Their bytes are used as they are; hashes and CIDs go on chain, so any edit changes the plan. `python3 scripts/verify_demo_pins.py` prints the expected CIDs. |
| `verify-v1.json` | Input. The seven v1 contracts for source verification. |
| `<chainId>/v2.json`, `<chainId>/abi/` | Output. Written by the signing queue from confirmed receipts, only after the deployment check succeeds on both RPCs. Absent until a real deployment. |
| `<chainId>/v2-demo.json` | Output. Ids and transactions of the demo project. |
| `index.json` | Which manifest is current for each chain. |

`sepolia/` stays the v1 record and is never rewritten. `bun run check:sepolia-bytecode` compares Phase 1, v1 and v2 with the chain, each from its own source. Commands and rules are in `docs/V2_SPEC.vi.md` §5.5 and §5.6.
