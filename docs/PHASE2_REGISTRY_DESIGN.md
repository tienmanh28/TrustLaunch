# Phase 2 Registry Design

**Current status 2026-10-05: PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED.** [Final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md).

**Historical status (reconciled 2026-10-04):** Registry/escrow implementation, Sepolia A/B flow, local replay/indexer and public static read foundation are implemented and evidenced. The current source of truth is the [Phase 2 acceptance architecture reconciliation](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md). Earlier text treated public/hosted continuous indexing as open; that acceptance requirement is superseded. Only real-wallet/public-origin Project C acceptance remains before Phase 2 closure.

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

## Reconciled public read architecture and historical final gate

Live Sepolia Registry/escrow RPC is authoritative for current discovery, identity, lifecycle/state, balances, financial state and permissions. The checked-in independently replay-verified snapshot supplies indexed history only through its documented finalized cutoff. Events after that cutoff can be partial until regeneration and re-verification, while a fresh project remains immediately discoverable through live Registry RPC.

The Bun/SQLite indexer is implemented/tested local replay, persistence, projection-verification and snapshot-generation tooling. Optional continuous polling remains a supported local/tooling mode. No hosted continuously updating production indexer exists or is claimed for Phase 2, and deploying one is not an acceptance gate; it is future production-hardening/scaling infrastructure.

The four bullets formerly in this section are retained by repository history as the design's earlier gate list. Registry deployment, A/B metadata and financial E2E were subsequently evidenced. The hosted-indexer bullet is explicitly **superseded/reconciled** by the approved architecture, not silently erased.

The final composite gate was **REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE**, closed on 2026-10-05: real-wallet create on the production origin; receipt and Registry event; fresh live Registry discovery; detail/direct-link/F5 readback; metadata CID/hash; selected account/chain; and receipt handling. Ambiguous-receipt handling is checked only if that condition naturally occurs. Project C does not require recreating A/B, replaying B's lifecycle, regenerating the snapshot merely to list C, deploying a hosted indexer or extra Pinata uploads outside the actual create flow.
