# TrustLaunch Documentation

This directory contains design documents and dated engineering/acceptance evidence, not executable application modules.

## Start here

- [Project status](../PROJECT_STATUS.md) and [status register](./STATUS_REGISTER.md): current label of every phase and open item.
- [Status reconciliation — 2026-11-12](./STATUS_RECONCILIATION_2026-11-12.vi.md): corrected Phase 4 submission status, preserved policy deviations, Phase 5 closure and historical-link/checkpoint map.
- [Phase 6 acceptance matrix](./PHASE6_ACCEPTANCE_MATRIX.vi.md): delivered technical scope and **PROPOSED** MVP criteria for five labs. The labs and CredentialNFT dashboard badge are implemented and locally verified on an unmerged branch; CI passed 3/3 on `3c241eeb`, including the new badge browser suite; the final package links Draft PR #16 and the current head checks. Not merged or published.
- [Phase 6 final acceptance package, 2026-11-13](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md), with the baseline audit, evidence preservation, verification, traceability and release-safety reports in the same folder.
- [Project overview](../README.md): scope, architecture, status and local development.
- [Phase 3 closure — 2026-11-02](./PHASE3_CLOSURE_2026-11-02.vi.md): current original/revised acceptance, validation commands and external blockers.
- [Portfolio Release v1.0 scope](./PORTFOLIO_RELEASE_V1_0_READINESS.vi.md) and [pinned evidence index](./PHASE3_EVIDENCE_INDEX.json): exact approved artifact, disclosed deviations and integrity verification.
- [Architecture decisions](./ARCHITECTURE_DECISIONS.vi.md) and [security model](./SECURITY_MODEL.vi.md): engineering rationale and trust boundaries.
- [Historical Phase 3 checkpoint — 2026-10-11](./PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md): dated preparation evidence; use the current closure for later outcomes.
- [Attempt #2 acceptance verification](./PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_2026-10-11.md): receipt and collateral/deadline evidence.
- [Portfolio audit and claim sources](./portfolio/PORTFOLIO_AUDIT_2026-10-11.md): local presentation review, not a published profile update.

The 2026-11-05 closure's `PROJECT_STATUS.json` target is absent from this baseline. Use [PROJECT_STATUS.md](../PROJECT_STATUS.md) and the [status register](./STATUS_REGISTER.md); the dated closure and its original link are preserved. Likewise, the older CredentialNFT spec's "not deployed" header is a pre-deployment snapshot; current deploy/mint evidence is linked from the reconciliation and status register.

## Design and historical documentation

The documents below retain their original dated scope. A planned feature or older checkpoint is not an evergreen statement of current release status.

- [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md): product scope, actors, user stories, commercial boundaries, and approved Phase 1 decisions.
- [`NEXT_DELIVERY_FLOW.vi.md`](./NEXT_DELIVERY_FLOW.vi.md): Vietnamese implementation flow from the tested escrow to the multi-project Phase 2 application and final learning deliverable.
- [`PHASE2_BROWSER_ANVIL_CHECK.vi.md`](./PHASE2_BROWSER_ANVIL_CHECK.vi.md): Vietnamese steps for checking Phase 2 Registry, project routes, escrow isolation, and local creation in a browser against Anvil.
- [`PHASE2_BROWSER_ANVIL_REPORT_2026-09-26.vi.md`](./PHASE2_BROWSER_ANVIL_REPORT_2026-09-26.vi.md): observed browser evidence and remaining checks for the local Phase 2 flow.
- [`PROTOCOL_DESIGN.md`](./PROTOCOL_DESIGN.md): component boundaries, state machines, accounting invariants, events, and trust model.
- [`ROADMAP.md`](./ROADMAP.md): implementation sequence and acceptance criteria.
- [`SEPOLIA_SMOKE_TEST.md`](./SEPOLIA_SMOKE_TEST.md): live browser acceptance checklist for Phase 1.
- [`PHASE2_REGISTRY_DESIGN.md`](./PHASE2_REGISTRY_DESIGN.md): local registry decisions and remaining multi-project work.
- [`SECURITY_MODEL.vi.md`](./SECURITY_MODEL.vi.md): current attack surfaces, controls, evidence, gaps, and security gates in Vietnamese.
- [`LEARNING_GUIDE_BRIEF.vi.md`](./LEARNING_GUIDE_BRIEF.vi.md): requirements for a beginner-friendly, concept-first Vietnamese PDF to deliver when the overall project is complete.
- [`FINAL_LEARNING_DELIVERABLE_SPEC.vi.md`](./FINAL_LEARNING_DELIVERABLE_SPEC.vi.md): complete Markdown/PDF learning deliverable specification and final release gate; the PDF is not produced yet.
- [`DEVELOPMENT_JOURNAL.vi.md`](./DEVELOPMENT_JOURNAL.vi.md): accumulating milestones, failures, evidence, security lessons, and the Phase 2 wallet/chain case study.
- [`ARCHITECTURE_DECISIONS.vi.md`](./ARCHITECTURE_DECISIONS.vi.md): architecture decision records with alternatives, trade-offs, evidence, and revisit conditions.
- [`PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`](./PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md): one browser-signed Anvil create receipt, Registry/escrow/metadata verification, and remaining Reload/indexer gates.
- [`PHASE2_SEPOLIA_REGISTRY_DEPLOY_CHECKPOINT.vi.md`](./PHASE2_SEPOLIA_REGISTRY_DEPLOY_CHECKPOINT.vi.md): guarded one-transaction Sepolia Registry deployment checkpoint; no broadcast yet.
- [`PHASE2_PUBLIC_METADATA_DESIGN.vi.md`](./PHASE2_PUBLIC_METADATA_DESIGN.vi.md): public metadata integrity and availability design for Phase 2 Sepolia projects.
- [`PHASE2_REGISTRY_DEPLOY_LOCAL_2026-09-27.vi.md`](./PHASE2_REGISTRY_DEPLOY_LOCAL_2026-09-27.vi.md): local Registry script dry-run/broadcast, manifest exporter, failure tests and remaining Sepolia gate.
- [`PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`](./PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md): public RPC deployer/token/balance/gas preflight, two exact-byte IPFS files, and remaining pin/deploy gates.
- [`PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md`](./PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md): criterion-by-criterion Phase 2 evidence and pending public gates.
- [`PHASE2_PUBLIC_E2E_PROCEDURE.vi.md`](./PHASE2_PUBLIC_E2E_PROCEDURE.vi.md): staged Sepolia metadata/deploy/config/two-project/indexer procedure, not yet executed.
- [`PHASE2_INDEXER_HARDENING_2026-09-27.vi.md`](./PHASE2_INDEXER_HARDENING_2026-09-27.vi.md): conflict/reorg/poll hardening and fresh Anvil full-flow/replay evidence while public IPFS is pending.

The repository-level status, setup commands, and component map remain in [`../README.md`](../README.md).
