# Phase 2 Registry Design

**Status:** Phase 1 PASS. Phase 2 Registry, frontend integration, local metadata, replay/indexer API and two-project Anvil flows are implemented and verified locally; one browser Anvil create/direct-link/Reload/fallback checkpoint also passed. Pinned IPFS metadata, Registry deployment on Sepolia, public/hosted indexing and public end-to-end acceptance remain open. See `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md` for current evidence by criterion.

## Purpose and trust boundary

`ProjectRegistry` is the canonical directory for Phase 2 projects. It deploys one independent `MilestoneEscrow` per project using a single funding token fixed when the registry is deployed. The registry never receives contributor tokens or decides milestone outcomes. Each escrow retains Phase 1 custody and settlement rules.

There is no registry administrator, arbitrary address-registration function, upgrade path, or ability to change a project's financial terms after creation. A failed escrow constructor reverts the whole creation transaction, leaving no project record.

## Project identity

The creator provides a slug of 3–64 ASCII characters: lowercase `a–z`, digits, and single interior hyphens. The registry validates this form and computes:

```text
slugHash  = keccak256(UTF-8 bytes of validated slug)
projectId = keccak256(abi.encode(creator address, slugHash))
```

A creator cannot reuse a slug. Different creators may use the same slug and receive different IDs. Routes should use the project ID; the slug is a readable label, not a globally unique identifier. The registry exposes count, indexed IDs, project records, and escrow-to-project lookup. `ProjectCreated` provides the canonical discovery event.

## Metadata commitment

Creation stores a nonzero `metadataHash` and a nonempty URI of at most 256 bytes. Version 1 metadata is immutable. The hash should be `keccak256` of the exact uploaded UTF-8 file bytes; clients must verify fetched bytes against it. A URI can become unavailable or serve changed content, so the hash detects changes but does not guarantee availability or truthfulness. The metadata document should include display fields and the full text whose hashes match the escrow's immutable milestone `criteriaHash` values.

An incorrect metadata document requires creating a new project with a new slug. This keeps funded commitments stable and avoids a metadata update authority in the first multi-project version. A later versioning feature needs its own rule for updates before funding and an event history before it is introduced.

## Discovery and indexing plan

1. Read `ProjectCreated` events from the registry deployment block, keyed by `(chainId, transactionHash, logIndex)` for replay and deduplication.
2. Verify each event against `getProject(projectId)` and `projectIdByEscrow(escrow)`. Store a rebuildable project projection; keep registry and escrow addresses as canonical identifiers.
3. Index each escrow's financial and milestone events independently. Use a schema version, persisted block cursor, a re-index-from-deployment command and optional continuous polling. Verify cursor and fetched log block hashes; on reorg, stop and rebuild into a new database. Automatic rewind has **not** been implemented.
4. Resolve `/sepolia/projects/:projectId` from the registry after a direct load or refresh. Use indexed metadata for discovery, then RPC reads at one block for custody-critical balances and current milestone state.

The Demo Mode catalog is separate from `/sepolia/*`. The current frontend discovers project IDs from Registry RPC; it may use the event-derived indexer only after comparing indexed IDs and immutable records to Registry. Financial state always comes from escrow RPC. The indexer/API is a rebuildable read model, not a custody ledger.

## Remaining acceptance gates

- Deploy and verify the registry using the deployed supported token; version its address, ABI, block number, and source commit.
- Pin the two fixed-byte metadata files on IPFS; verify public bytes, hash and pin status before create.
- Configure frontend and hosted/continuous indexer from the verified Sepolia manifest; do not claim the local API as public hosting.
- Demonstrate two independent Sepolia projects, reload-safe discovery, replay/catch-up and create → fund → submit → settle end to end on testnet.
