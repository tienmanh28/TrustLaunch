# TrustLaunch — two-project detail visual parity

Overall: PASS. Authoritative worktree `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery`, branch `recovery/ui-rc-20261010`, baseline `2f84c8e`. One local commit includes the pending readability presentation used as Project A's reference plus the targeted parity changes. No push or deployment.

## Exact project identification

| | Project A | Project B |
|---|---|---|
| Title | Project D2 — Remediated Phase 3 Acceptance | TrustLaunch D2-M isolated timeout acceptance |
| Route | `/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` | `/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840` |
| Component | `SepoliaProjectPage` | `SepoliaProjectPage` |
| Presentation | `DescriptionContent`, `AcceptanceCriteria`, technical disclosure | Same components |
| Recorded metadata | `ipfs://bafkreihhjpgbufn7xofx65betaeqpq5beypdtzky67ksvxgq67s2tkukce` | `ipfs://bafkreifee53w2moatevyx5bdvlv2e2giicukxetkonrvkbruqkmm4uxima` |
| Escrow | `0xbAbc80760486Bd170580Cedb21E36883d338ee43` | `0xebc61474A89301946C830dC016c228a406515bD9` |

Both use their own `RegistryGateway.readVerifiedMetadata` output, after existing Registry/escrow readiness checks. Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` contains exactly these two projects at read-only source block **11884014**. Saved original metadata bytes independently hash to their recorded Keccak metadata hashes: A `0x1487c20b0500204159c785bff3a29b3d64752c821f47f2208b3039b01672d1ad`, B `0xfdf15277e366fc7ba5ee1f14f102876fdff94bead862dc465080da65f4a823cd`.

## Proven reason B missed grouping

B did not use a different route, data source or legacy component. The shared display renderer recognized `Registry`, `ReviewCoordinator`, `ReviewerStaking`, etc., but did not recognize B's `Creator`, `Coordinator` and `Reviewer` labels. Extraction deliberately required a whole standalone labeled-field sentence; the unrecognized labels left non-field text, so B's complete address sentence stayed in prose. Its notice patterns also missed `No research delivery or reviewer decision is intended.` and `Completed D2 remains historical evidence.` Its labeled factual summary was one long sentence.

The fix extends the shared supported display labels and informational notice patterns. No project IDs/titles are used to select a production presentation branch. Mixed prose remains contextual rather than indiscriminately extracting a destination or implying a live status.

## Targeted presentation changes

B's existing factual acceptance summary becomes descriptive bullets, retaining every number, unit, deadline and statement. These are not invented protocol steps. Its own Creator/Coordinator/Registry/Reviewer references become shared labeled blue address cards; no Project A values are copied into B. Its research/decision and historical notices get the same important-notice treatment. Its original milestone goal remains intact, with its explicit mock-token acceptance-fixture statement separated into the shared notice style.

Both reuse `TechnicalValue`: truncated display, exact full value in a native disclosure, and the existing `CopyButton` behavior extracted unchanged from RegistryProjectCard. Existing registry-card exports and behavior remain compatible. No new explorer URLs are invented; each project's existing escrow explorer destination is preserved and physically clicked.

A's design, summary, addresses, notice wording and milestone content remain the reference. Its only additional visual changes are the necessary shared technical-value controls and separation of its existing goal disclaimer into the shared notice treatment. Page spacing, heading sizes, card radii/borders, notice style, goal cards and project technical disclosures are shared. Source text remains inert React text. Original evidence preview/transport/submission behavior is untouched.

## Side-by-side acceptance

Both actual live pages were opened simultaneously in two browser pages at **375, 768 and 1440**. Final acceptance uses real live RPC and hash-verified remote metadata: no synthetic project/metadata responses. A read-only guard refuses signing/sending methods; it observed no writes. All seven address copy buttons per viewport were physically clicked and their clipboard contents checked against each project's exact values. Each full-value disclosure and main technical disclosure was opened/closed. Full project ID, creator, escrow, metadata URI and metadata hash remained available. Each original escrow explorer anchor was physically clicked into a new tab and its unchanged destination verified.

Every summary statement, important notice, address, and milestone criterion was checked against each project's own saved canonical source. Default address values are compact; full values remain accessible and wrap. No horizontal overflow or viewer page runtime errors. CSS measurements for address card, notice, disclosure, goal card and section heading were identical between the projects at each width. Visual inspection of both pages at all three widths confirmed equivalent quality; differences are due to each project's text/fields/state. Cropped content-only final screenshots temporarily hide the unrelated fixed navigation header and wait for clipboard feedback to clear; actual browser assertions use the normal application UI.

[Side-by-side comparisons](project-detail-visual-parity-2026-10-10/side-by-side.html), [browser results](project-detail-visual-parity-2026-10-10/browser-acceptance.json), source records, unmodified metadata and reproducible scripts are saved in the same directory.

## Validation and final quality gate

| Check | Result |
|---|---|
| Project A preserved / B migrated | PASS / PASS |
| Summary / address-row / notice parity | PASS / PASS / PASS |
| Goals / technical disclosure / visual consistency | PASS / PASS / PASS |
| Content loss | NONE |
| A 375 / B 375 | PASS / PASS |
| A 768 / B 768 | PASS / PASS |
| A 1440 / B 1440 | PASS / PASS |
| Copy / full-value disclosure / existing external actions | PASS / PASS / PASS |
| Focused project-detail tests | 25 PASS |
| Full frontend tests | 669 PASS across 68 files |
| TypeScript / lint (`tsc --noEmit`) | PASS / PASS |
| Production build / `git diff --check` | PASS / PASS |

B now belongs to the same UI system as A. Addresses are no longer buried in prose. Notices and goals use consistent presentation. All expert information remains accessible. Business logic, lifecycle, calculations, RPC behavior, wallet/session, reviewer logic, routes, project data, contracts, indexer, evidence semantics, D2-M state and deployment configuration are unchanged. Transactions 0; wallet signatures 0; pushes 0; deployments 0.

Commit: this report is included in the single local `fix(ui): align project detail presentation across both projects` commit; see git log for its SHA.
