# Portfolio v1.0 — unreleased candidate

Task 03 presentation-boundary candidate, following the 2026-11-04 documentation preparation. No tag, deployment or publication has been created by this preparation.

## Scope and source

Portfolio Public is an explicit build/router/presentation boundary around approved Demo and legacy read-only information. Wallet controls, transaction navigation and excluded direct routes are blocked. Full DApp financial implementations and existing tests are retained; contracts and financial permissions are unchanged.

| Item | Identity |
|---|---|
| Base / verified remote main | `bf411598b12934fd6295c7bca38bd9e87e878f9f` |
| Previous release HEAD | `4b3025aeeefc2ccb922592df5e572333af987a74` |
| Base parents | `7181e0cb8d57c9ad209c196461141dc8835a6900`, then `4b3025aeeefc2ccb922592df5e572333af987a74` |
| Identical base/previous-release tree | `9d23d58e4588a67ecc1d36118a06245b2c1f36eb` |
| Preparation branch | `release/portfolio-v1` |

The older local main checkout was not reset/updated. This branch starts from the fetched, ancestry-verified merge commit. Candidate documentation is uncommitted; base CI does not certify uncommitted changes.

## Available evidence

Funding, milestones, review, payouts and refunds have tests and dated acceptance scopes. The no-wallet routes are `/`, `/explore` and `/demo/journey`; Project B with `?registry=legacy` is the dedicated display-only chain view. [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md) distinguishes CI, candidate checks and historical receipts.

Task 03 final validation PASS: **1,541 frontend unit tests** (including **44** presentation tests), **5 public browser tests**, **32 + 5 Full DApp browser tests**, **172 Foundry tests**, **198 indexer tests**, **45 backend fixture cases**, **9 evidence-tool tests**, typechecks and artifact/security-boundary checks. Three invalid build configurations were rejected as expected. Reports completed before the interruption were recovered and reused for the unchanged source.

At **2026-11-05 00:11:37 ICT**, the public preview and two RPCs agreed on Project B state at block **12063819**, with no wallet controls/transaction navigation/writes in the observed public shell. [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md) gives scope and limits. These results do not establish hosted or real-wallet acceptance of this uncommitted revision.

## Unresolved limits

1. **Original Phase 3 PARTIAL; G1/G7 BLOCKED.** Independent acquisition provenance is not supplied by UI tests or receipt parity. Revised-scope acceptance applies only to the exact archived V2 artifact and disclosed deviations.
2. **Phase 4 PARTIAL.** The old recovery session is stopped. Seal 94, 33 finalized campaign transactions and A/B/C-r2 evidence remain preserved; they do not establish completed recovery.
3. **PROD-REPUTATION-001 OPEN.** MetaMask domain-warning resolution is unverified. Do not bypass protections or invite external wallet connections before resolution.
4. **Explicit public boundary.** Default `build` produces Portfolio Public in `dist`; excluded routes do not mount, wallet discovery/dispatch is rejected and public navigation has no transaction CTA. Full DApp uses `build:full` / `dist-full` for separate local regression and must not be published. This is presentation isolation, not a change to contract permissions or a claim that the Full DApp has new live acceptance.
5. **Availability/freshness.** RPC can fail. Pinned snapshots have historical cutoffs; IPFS availability and evidence quality are separate from integrity.
6. **Release acceptance pending.** No candidate deployment or hosted real-wallet acceptance. Repository remains private; source-sharing permissions are unchanged.

No full Phase 3/4 PASS, external audit, mainnet readiness or guaranteed investment/refund outcome is claimed.

## Review boundary

Stop before commit/push for Owner review. Merge, tag, deployment, visibility changes, recovery, signing and broadcasting remain outside this task.

## Presentation configuration

The checked-in target policy and `wrangler.portfolio.json` explicitly select the public artifact. Builds without a known target, malformed mode/output pairs or conflicting `VITE_APP_PRESENTATION` overrides fail closed. Runtime missing/invalid presentation configuration renders a stop screen. Full-mode selection is not accepted from route/query/localStorage or wallet authorization.
