# Status register

**Last updated:** 2026-12-17 (independent review 2026-12-17: G2-H1 and follow-up rows below). Previous update 2026-11-13 (Phase 6 row and final publication release). This is the single place for the current label of every open, deferred, accepted or recently closed item. Older dated checkpoints in `docs/` keep their original wording as history. Where they disagree with this page, this page is current.

The short, reader-friendly summary is [PROJECT_STATUS.md](../PROJECT_STATUS.md).

The [2026-11-12 reconciliation](./STATUS_RECONCILIATION_2026-11-12.vi.md) records the evidence behind the corrections below. The [Phase 6 matrix](./PHASE6_ACCEPTANCE_MATRIX.vi.md) keeps its new MVP criteria **PROPOSED** until Owner acceptance. *(Historical, before PR #16:)* the five new labs and the creator credential badge were then implemented on the unmerged branch `feature/phase6-labs`; they were merged by PR #16 and published (Phase 6 row below); the [final acceptance package](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md) records the source revisions, fresh local/CI results and controlled release checks. No new public-chain transaction or hosted acceptance is claimed.

## Phases

| Phase | Current label |
|---|---|
| 1 — Milestone escrow | Done. [Acceptance 2026-09-27](./PHASE1_ACCEPTANCE_2026-09-27.vi.md) |
| 2 — Multi-project registry | Done. [Summary 2026-10-05](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) |
| 3 — Reviewer staking and reviews | **Revised scope DONE / PASS WITH DOCUMENTED DEVIATION** for the Owner-approved Option B. **Original scope PARTIAL; original G1/G7 BLOCKED**, outside portfolio scope but not converted to PASS. Revised acceptance remains bound to its approved artifact and exceptions. [Closure](./PHASE3_CLOSURE_2026-11-02.vi.md) |
| 4 — Challenges and reputation | **PARTIAL**. One live scenario is complete; five are Owner-deferred. Primary-overturn SubmitEvidence succeeded, but that scenario is incomplete. The four policy deviations below retain their original labels. |
| 5 — Token vesting and limited governance | **DONE for the Sepolia sandbox accepted by the Owner on 2026-11-09: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP** (step 13). Production token/treasury policy remains deferred. [Public evidence](./PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md) |
| 6 — Credentials, advanced UX, research lab | **UPDATE 2026-11-13 (supersedes the in-progress wording below, which is kept as history): TECHNICALLY DELIVERED AND PUBLISHED.** The five labs and the creator badge were merged by PR #16 (`909882489c55`), the existing features were published read-only/Demo by PR #17 (`60fb86669f72`), and the owner deep-link hotfix by PR #18 (`32723fef519099549e7e1230de139e25c90aadab`); production deployment `daf71f6c-df99-4a89-a6f6-2c79e55eb29c`. **Hosted acceptance of the publication scope: PASS** (deep links, publication browser 9/9, CredentialNFT read-only, Labs; evidence in [EVIDENCE_INDEX](../EVIDENCE_INDEX.md)). **The Phase 6 matrix MVP criteria remain PROPOSED: no separate Owner acceptance of that matrix is recorded here.** Statements below that call the labs/badge unmerged or unpublished are historical.<br>**Historical (2026-11-13 morning):** **IN PROGRESS — TECHNICAL ACCEPTANCE READY** for the seven scoped deliverables on `feature/phase6-labs` (local 37/37; CI 3/3 on `3c241eeb`). **HOSTED ACCEPTANCE PENDING / OWNER APPROVAL PENDING**. Published scope was CredentialNFT v1 and Hash Lab; the remaining labs and badge were prepared on the feature branch.<br>**1. CredentialNFT live on Sepolia** (non-transferable ERC-721 / ERC-5192) at [`0xF4AC81A27e1112130D11d332b80D065742deC9a5`](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5), deployed 2026-11-10 ([deploy tx](https://sepolia.etherscan.io/tx/0x297906ba55287eb4256f76b93cd5da36a33859591141679f13a1515bb6f767fa), block 12103401, finalized). First credential minted for project D2 to its creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` ([mint tx](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6), block 12103562, finalized). No admin, no revocation; it proves a completed on-chain lifecycle, not project quality.<br>**2. Hash Commitment Lab** at `/lab` in the Portfolio Public build (no wallet, no transactions, no RPC). It recomputes D2's real projectId and credential tokenId from public inputs and matches both exactly. It is built and tested, and **merged to `main`** (PR #8, merge commit `df53b298`, 2026-11-10). It is **on the public demo** since the 2026-11-11 deploy from `main`.<br>**Educational tools scope: 1 of 6 sub-topics on `main` and the public demo** (hashing / commitments). The other five — Merkle, Signature/EIP-712, EVM Transaction, PoW and PoS — are **implemented, LOCAL_VERIFIED and CI_VERIFIED on branch `feature/phase6-labs`** (GitHub CI run #126 on `928f0334`; later heads in the [final acceptance package](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md)), and **not merged / not published / OWNER_ACCEPTANCE_PENDING**. The CredentialNFT creator dashboard badge and ineligible state (spec §12 step 5) are on the same branch (`aa251f48`). See the [traceability matrix](./phase6-owner-review-2026-11-13/P6_ACCEPTANCE_TRACEABILITY.md). ERC-4337 / paymaster gas sponsorship is **out of scope by Owner decision** (decided, not deferred). |

CredentialNFT v1 contract/deploy/mint and Hash Lab engineering/merge are technical deliverables with retained evidence. Their delivery does not close all of Phase 6 or pre-accept the new matrix. CredentialNFT has an Anvil browser suite in local verification and CI (added in `4971d1b1`); its UI remains enabled only in development builds. A recorded Pages deployment is not a fresh hosted check. Local results are reported separately from GitHub CI results.

## Out of portfolio scope or deferred

| Item | Label |
|---|---|
| **Phase 3 G1** (RPC / data completeness) and **G7** (release, depends on G1) | Blocked. It needs a third-party-operated independent RPC source or paid infrastructure outside this project's scope, and code changes cannot resolve it. Everything else in G1 passed: fallback 5/5, Fixture B 15/15 finalized, and the indexer joined 28/28 logs. The missing piece is authenticated provenance from an operator independent of Infura for blocks 11910840–11934089. G7's technical checks §8.1–§8.6 passed; only §8.7 waits on G1. Owner decision 2026-11-09: labelled out of portfolio scope. |
| **P4-FULL-LIVE** (5 remaining live scenarios) | Deferred by Owner decision (2026-11-09). Done: Objective-timeout reached FINAL PASS. Incomplete: Unchallenged (last checkpoint awaited Finalize), Primary-overturn (**SubmitEvidence succeeded** in [tx `0x4b9e3169…b5816e`](https://sepolia.etherscan.io/tx/0x4b9e3169ed58e63b2b2913996159cc8a42fb20589a8c77accd677ac0d6b5816e), block 12048442; scenario/recovery incomplete), Primary-uphold, Backup and Fallback-reject. These are retained checkpoint outcomes, not a fresh chain scan. See the [reconciliation](./STATUS_RECONCILIATION_2026-11-12.vi.md) for source paths and limits. Raw operational records stay outside the published repository. |
| **P4-ADVANCED-RECOVERY** | Stopped at seal 94 (33 finalized transactions). Deferred together with P4-FULL-LIVE. |
| **PROD-REPUTATION-001** | A MetaMask unsafe-site warning was reported for `trustlaunch.pages.dev`. This is about the domain's reputation with wallet security providers. Checked on 2026-11-09: the domain is **not** on MetaMask's public phishing list ([eth-phishing-detect](https://github.com/MetaMask/eth-phishing-detect), 118,447 blocked entries; no match in the blocklist, fuzzy list or allowlist). Any remaining warning depends on third-party heuristics outside project control. The site still does not invite wallet connections. |
| **FINAL-PUBLICATION-2026-11-13 — deployment controls** | Cloudflare Pages `trustlaunch`: production branch `main`, `production_deployments_enabled: false` (verified via API 2026-11-13). Merging to `main` does not publish; production changes only by manual `wrangler pages deploy`. Current production: `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` from `32723fef`. |
| **UNIFIED-WEBSITE-2026-11-13** | UI consolidation only: `/` and `/owner/` are one website using the read-only `owner-review` policy; Portfolio Public build retired; legacy `/owner/*` links canonicalised to root. No contract, deployment or Phase 1–6 acceptance label changed. See [UNIFIED_WEBSITE.vi.md](./UNIFIED_WEBSITE.vi.md); release identity in [RELEASE_NOTES.md](../RELEASE_NOTES.md). |
| **PR18-MERGE-SUBJECT** | PR #18's merge commit subject lacks `[CF-Pages-Skip]` (deviation from release rules). No automatic production build resulted because automatic production deployment is off; a Preview build of that commit was not inspected. |
| **POS-TEST-RACE-2026-11-13** | `pos-lab.browser.ts` Pause test pressed a still-disabled Pause button (product enables it after the Worker acknowledges start). Test-synchronisation defect, not a product defect; fixed by waiting for `toBeEnabled()`. Local 16/16, production 16/16. |
| **REVIEW-2026-12-17 / G2-H1** (HIGH) | **OPEN on-chain, MITIGATED in UI.** A fully funded Phase 3 escrow that is not enrolled with the Coordinator can neither activate nor refund; with non-48 h terms it can never enrol, so funds lock permanently. Contracts not changed (frozen bytecode). UI blocks Contribute and unsafe create terms, fail-closed (`contributionGuard.ts`); direct contract calls remain exposed. Known-issue tests in `contracts/test/KnownIssues.t.sol`. On-chain check at block 12354963 (two RPCs, 0 mismatches): 6 escrows, none stuck or at risk. Fix deferred to the v2 redeploy together with M1. [KNOWN_LIMITATIONS §9](./KNOWN_LIMITATIONS.md#9-funded-but-unenrolled-phase-3-escrow-locks-funds-g2-h1) |
| **REVIEW-2026-12-17 / G2-M1** (MEDIUM, already known) | Unchanged: fixed on `v2/m1-deadline-regression`, NOT deployed; UI guard on `main`. Now pinned on `main` by a known-issue test. Ships in the same v2 redeploy as G2-H1. |
| **REVIEW-2026-12-17 / LOW and INFO** | G2-L1 (no minimum gap between funding deadline and first milestone) deferred to v2. G3-L1 (English action labels on the escrow page) OPEN. G4-L1/G4-L2 (unused `ProtocolVisual.tsx` and dependencies) removed in the review follow-up PR. G3-I1, G3-I2, G4-I1, G4-I2, G2-I1..I4 recorded as INFO, no action. Docs drift D1–D7 corrected in the review follow-up PR (D6: PR #15 merge `d09e0d12` lacked `[CF-Pages-Skip]`, recorded in KNOWN_LIMITATIONS §7). |
| **P5-01 / P509-04** (production token, treasury and governance policy) | Deferred. These are mainnet/production economic and treasury decisions, out of scope for a portfolio sandbox deployment. |
| **Final learning PDF** | Partial and not required (Owner decision 2026-11-09). |

## Phase 4 policy deviations — retained

The retained 33-entry ledger contains 29 `FINALIZED_SUCCESS` entries and four `FINALIZED_SUCCESS_POLICY_MISMATCH_STOP` entries. Finalized execution success does not establish strict policy conformity. These labels are preserved; this preparation establishes no new Owner disposition and grants no recovery authority.

| Entry | Transaction | Retained disposition / acceptance label |
|---|---|---|
| Transfer, nonce 72 | [`0xbf4f1ff9…60c7a`](https://sepolia.etherscan.io/tx/0xbf4f1ff9c86927c663632be7a66b7a37ff3107e79dff03db6851fc812ed60c7a) | `policyConformant=false`; `BLOCKED_OWNER_DISPOSITION_AND_DIRECT_WALLET_PATH_REQUIRED` |
| Transfer, nonce 73 | [`0x6cb61db9…83067`](https://sepolia.etherscan.io/tx/0x6cb61db9fb7a00facc6f01f73c263ecd57ad16c4215c00ab76ad22f35c283067) | `policyConformant=false`; `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| Stake, nonce 13 | [`0x646cd906…bb87`](https://sepolia.etherscan.io/tx/0x646cd906624ad85cb6cd6118503a19ec921717da2662f5f2b98abc8ade48bb87) | `policyConformant=false`; `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| FundBudget, nonce 76 | [`0xd601e73f…9df03`](https://sepolia.etherscan.io/tx/0xd601e73fec4ed3cc7fd6aef7178e059b2c84f4ab4aaaefe28354d4ce6989df03) | `policyConformant=false`; `FUNDBUDGET40_LEARNING_FINAL_PASS_STRICT_DEVIATION` |

## Accepted residuals

| Item | Label |
|---|---|
| **P509-03** | Accepted LOW residual. Two tabs can both preview a transaction before the first submit. Low impact; not fixed, by design choice. |
| **P5-10B step 13 skip** | Accepted by the Owner. The 20-block (~4 minute) voting window was too short for manual two-wallet signing plus reconciliation. A future governance demo should use 100+ blocks or pre-staged signing. The skip mechanism is commit `387b5ff0`. |
| **M1 deadline spacing** | The UI now blocks milestone deadlines that are too close together (commit `df37edd4`, merged 2026-11-09). The contract-side fix exists on branch `v2/m1-deadline-regression` but is not deployed; deploying it would mean new contracts with new bytecode. Already-deployed escrows keep the limitation. Owner decision: UI guard only, no redeploy. |
| **Reviewer trust model** | By design: the creator picks the reviewer, and reviewers are slashed only for inactivity, never for a wrong decision. |

## Open engineering items (small, not yet done)

| Item | Label |
|---|---|
| **FSA-M03** | Open. The Phase 1–3 transaction gateways do not track replaced transactions (no `onReplaced`); the newer vesting gateway does. Small, well-scoped fix. |
| **ENG-CI-WARNINGS** | Deferred. CI passes but warns that pinned `actions/checkout` and `actions/setup-node` target Node 20. It also shows `punycode` / `url.parse()` deprecation warnings, likely from dependencies. |

## Audit findings closed on 2026-11-09

These come from the [full system audit of 2026-10-06](./FULL_SYSTEM_AUDIT_2026-10-06.vi.md). That audit's overall "BLOCKED" headline is a dated snapshot; a full re-audit has not been run since. Its findings are tracked one by one here.

| Finding | Closed because | Evidence |
|---|---|---|
| FSA-H01 (enrollment before activation) | Fixed in source and deployed in the `phase3-post-high1` redeployment, recorded as "R3 verified". | Commit `a5e7f7c0`; [deployment](../frontend/src/blockchain/phase3Deployment.json); [master context §R3/R4](./TRUSTLAUNCH_MASTER_CONTEXT.vi.md) |
| FSA-H02 (production reviewer page not configured) | Superseded. Portfolio Public v1.0 deliberately ships without wallet routes. The reviewer page is part of the separate Full DApp build. | `frontend/src/app/fullRoutes.tsx:59`; the build check prints "no Full DApp route chunks" |
| FSA-M01 (production build behind local) | Superseded. Production was release v1.0.0 (tag `4f451b64`, published 2026-11-04) and since 2026-11-11 is deployed from `main`; the Portfolio Public build still has no create form. | GitHub release v1.0.0 |
| FSA-M02 (amounts with more than 6 decimals rounded silently) | Fixed. Input is rejected before conversion. | [`tokenAmount.ts:7`](../frontend/src/blockchain/tokenAmount.ts#L7), `tokenAmount.test.ts` |
| FSA-L01 (formatter check failing) | Fixed. `forge fmt --check` passes in CI. | `.github/workflows/ci.yml:96`; CI run 42649686126 |
| FSA-L02 (dialogs without focus containment) | Re-checked: pass. The shared `Modal` keeps Tab/Shift+Tab inside the dialog and makes the background inert for portal dialogs. All 7 dialogs use it. | [`Modal.tsx:37-44`](../frontend/src/components/ui/Modal.tsx#L37); `ReviewCards.test.tsx:53`, `ReviewLifecycle.test.tsx:269` pass |
| FSA-L03 (horizontal overflow on `/explore` at 360/768 px) | Re-checked: pass. Measured in Chromium on both the Portfolio Public and Full DApp builds, light and dark themes, at 360, 768 and 1440 px: page width equals viewport width on `/explore` and `/`. | Manual Playwright measurement, 2026-11-09 |

Naming note: "HIGH-2" in older files can mean FSA-H02 (above) or the separate frontend-review item FR-02/HIGH-2, which was already closed in [PHASE3_FRONTEND_FINAL_REVIEW.vi.md](./PHASE3_FRONTEND_FINAL_REVIEW.vi.md).
