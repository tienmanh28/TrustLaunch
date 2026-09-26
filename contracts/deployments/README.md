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

Phase 2 Registry deployment is a **separate** transaction using the already deployed MockUSDC token. `script/DeployProjectRegistry.s.sol` checks the expected chain ID (Sepolia by default) and nonempty token code before broadcasting. Set `FUNDING_TOKEN_ADDRESS` to the token address from the verified Phase 1 manifest. Do not run a broadcast until metadata hosting, RPC, deployer, gas and public acceptance plan are reviewed. A verified Registry manifest/exporter is still required before the public deployment can be accepted; this script alone is not proof of deployment.
