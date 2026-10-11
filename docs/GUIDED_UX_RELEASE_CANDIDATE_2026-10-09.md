# TrustLaunch — Guided UX release candidate, 2026-10-09

Decision: **READY** for a separately authorized release. This task performs local isolation and validation only.

## 1. Production base identity

Exact parent: `37342be09740e819be7f5ffd1d6ce5a82e370533`, supplied accepted production financial-history RC. Supplied deployment ID: `090ba00a-3655-4c71-9a67-2e622603f337`; production URL: https://trustlaunch.pages.dev. No deployment or live production probing was performed.

## 2. Original worktree state

Development worktree: `/home/tienm/blockchain/TrustLaunch`, branch `main`, HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`. It contains valuable pre-existing modified and untracked work. Original staging was empty. Before isolation, status, staged/unstaged/untracked lists, index entries, and hashes of 2,731 files were recorded. [Status](evidence/guided-ux-rc/original-status-before.txt), [unstaged](evidence/guided-ux-rc/original-unstaged-before.txt), [untracked](evidence/guided-ux-rc/original-untracked-before.txt). Full preservation snapshot is retained at `/tmp/trustlaunch-guided-ux-isolation/original-before.json`.

## 3. Isolated worktree state

RC: `/tmp/trustlaunch-guided-ux-rc`, branch `ux/guided-beginner-rc-20261009`. Initial checkout was created directly from the exact production commit with no transferred changes. [Creation identity](evidence/guided-ux-rc/initial-worktree.txt). Only classified UX changes and directly required tests/support were transferred. No development branch reset, cleaning, or overwriting occurred.

## 4. Exact Guided UX scope and file/hunk classification

Classes: A Guided UX core; B Creator UX; C Contributor UX; D Reviewer UX; E responsive fix; F activity-filter fix; G tests; H required shared dependency; I unrelated/excluded; J uncertain/not included.

There are **36 frontend files: 24 implementation files, 10 test files, and 2 fixture support files**. The frontend diff has **689 additions and 118 deletions**. Source files already mixed with earlier work were adapted against production rather than copied unchanged. [Machine-readable scope and hashes](evidence/guided-ux-rc/scope.json).

| File | Class | Lines | Exact purpose |
|---|---|---|---|
| `frontend/guided-qa.html` | H | +1/−0 | Local fixture entry; not in production build inputs |
| `frontend/scripts/guided-qa.tsx` | H | +33/−0 | Deterministic local role fixtures without gateways or wallet calls |
| `frontend/src/components/layout/AppLayout.tsx` | H | +4/−2 | Provide shared mode context and toggle without replacing production layout |
| `frontend/src/components/layout/Header.tsx` | E | +3/−3 | Use compact navigation at tablet widths to prevent overflow |
| `frontend/src/features/guided/ContributorGuide.test.tsx` | G | +18/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/guided/ContributorGuide.tsx` | C | +31/−0 | Explain permission/payment and snapshot-scoped proportional refunds |
| `frontend/src/features/guided/DeadlineDisplay.tsx` | H | +7/−0 | Present chain-snapshot deadline context for lifecycle guidance |
| `frontend/src/features/guided/Guidance.test.tsx` | G | +34/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/guided/Guidance.tsx` | A | +61/−0 | Shared progress, explanations, glossary and data-state presentation |
| `frontend/src/features/guided/GuidedMode.test.tsx` | G | +42/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/guided/GuidedMode.tsx` | A | +34/−0 | Persist optional advanced mode and onboarding preferences |
| `frontend/src/features/guided/GuidedProject.tsx` | B | +19/−0 | Present state-derived lifecycle and next-step guidance |
| `frontend/src/features/guided/TransactionPreview.tsx` | A | +19/−0 | Explain escrow money/signature effects and actual methods |
| `frontend/src/features/guided/model.test.ts` | G | +21/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/guided/model.ts` | H | +41/−0 | Derive presentation-only roles/journeys from existing authoritative models |
| `frontend/src/features/guided/reviewerGuidance.ts` | A | +22/−0 | Map reviewer actions to money, risk and next-state explanations |
| `frontend/src/features/reviewer/FinancialClaimCards.tsx` | D | +8/−8 | Separate reward, compensation and project-budget explanations |
| `frontend/src/features/reviewer/ReviewCards.tsx` | D | +6/−6 | Explain invitation acceptance, collateral and proposal previews |
| `frontend/src/features/reviewer/ReviewConfirmation.tsx` | A | +18/−5 | Add four action answers and optional Web3 details; retain focus trap |
| `frontend/src/features/reviewer/ReviewDecisionCard.tsx` | D | +22/−15 | Guide evidence inspection, rationale and decision consequences |
| `frontend/src/features/reviewer/ReviewEnrollmentCard.tsx` | D | +1/−1 | Pass existing enrollment action into its explanation |
| `frontend/src/features/reviewer/ReviewLifecycle.test.tsx` | G | +7/−7 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/reviewer/ReviewTimeoutCard.test.tsx` | G | +1/−1 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/reviewer/ReviewTimeoutCard.tsx` | D | +4/−4 | Explain timeout/slash and retain strict deadline guards |
| `frontend/src/features/reviewer/ReviewerInvitations.tsx` | D | +3/−2 | Use mode preference and explain truly empty discovery results |
| `frontend/src/features/reviewer/ReviewerStakingCards.precision.test.tsx` | G | +25/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/features/reviewer/ReviewerStakingCards.tsx` | D | +25/−12 | Add staking/withdrawal previews and collateral glossary |
| `frontend/src/guided-ux.css` | E | +37/−0 | Scoped guidance styling, wrapping and mobile connector fix |
| `frontend/src/main.tsx` | H | +1/−0 | Load only scoped guided and responsive CSS |
| `frontend/src/pages/ActivityPage/ActivityPage.tsx` | F | +3/−0 | Associate three visible labels with existing filters |
| `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.test.tsx` | G | +20/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx` | B | +61/−29 | Guide five stages, identifiers, allocations and creation preview |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.lifecycle.test.tsx` | G | +2/−0 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx` | C | +30/−6 | Add contributor/lifecycle/evidence guidance and action previews around production execution |
| `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.test.tsx` | G | +2/−2 | Preserve production assertions and verify guided labels/previews |
| `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx` | D | +23/−15 | Explain reviewer journey, financial distinctions and data states |

## 5. Dependency analysis

GuidedMode, model, and DeadlineDisplay are small, presentation-only dependencies of the accepted Guided UX components. Their associated tests are included. Global mode integration adds a provider/toggle to the existing production layout; it does not replace the header, router, wallet providers, or page loading architecture. Scoped `guided-ux.css` replaces the development dependency on the full visual-fidelity stylesheet. Wizard budget display uses the production formula, without importing the development review-policy module. Existing evidence-link and clipboard implementations are retained.

Package manifest and lockfile are unchanged. Installed dependency entries are linked to the existing production-base dependency installation; they are ignored local tooling, not release content. Local Vite `.env.local` contains only public addresses/blocks taken from the unchanged production manifest and is ignored. It contains no signing material. Fixture font imports absent from the production dependency manifest were removed. The local fixture entry is not a production build input.

## 6. Excluded unrelated work

I/excluded: the full visual-fidelity/sidebar/home/dashboard redesign, business-intelligence surfaces, development enrollment verification and escrow parent/readback API changes, extra reward-policy preflight checks, clipboard/resource helpers, and development-only indexer implementation/tests. Production canonical financial history, reviewer history, discovery continuation, RPC fallback, routing and wallet/session implementations remain the exact production versions. No J/uncertain implementation was automatically included. Unrelated implementation included: **0**.

## 7. Protocol-safety review

Contracts, blockchain modules, indexer modules, wallet/account hooks, project/reviewer financial-history panels, project routes, dependency manifests, and lockfile have no diff from production. [Preservation proof](evidence/guided-ux-rc/protocol-preservation.json). Contract targets, calldata, token units, chain ID, simulations, wallet validation, role authorization, strict timeout comparison, and slash/reward economics retain their existing implementation.

Preview confirmation is an additional presentation step before the existing transaction path. Escrow confirmation also rejects an edited contribution amount rather than signing an obsolete preview. Display-only refund quotes use snapshot-pinned reads and do not authorize writes. Reviewer confirmation retains the original focus trap, extended to include disclosure summaries.

D2-M safety: **PASS by no interaction**. No RPC read/write against the live fixture, timeout handling, signature request, or transaction was performed. The supplied active attempt/deadline remains reference context; it was not revalidated against chain in this task.

## 8. Tests

- Focused Guided UX/role suites: **215 PASS**, 15 files; [log](evidence/guided-ux-rc/focused.txt).
- Full applicable frontend: **568 PASS**, 55 files; [log](evidence/guided-ux-rc/frontend.txt).
- Applicable production-base indexer suite: **6 PASS**, 2 files; [log](evidence/guided-ux-rc/indexer.txt).
- TypeScript: PASS; lint: PASS (TypeScript command); build: PASS. [Build](evidence/guided-ux-rc/build.txt).

The development worktree's 677 frontend / 25 indexer result is not the isolated candidate count. Production has no development reviewerStore test chain; importing that chain merely to reproduce the development count would violate isolation. All applicable production frontend and indexer tests ran. No production regression test was removed.

Existing regression tests were adapted only for translated financial labels and the required preview continuation. Money amounts, scope/attribution, authorization, readback, unknown-confirmation protection, discovery/account switching, receipt checks, and history assertions remain. The focused suite and final full suite pass after those adaptations.

## 9. Browser acceptance

**24 PASS** across home, explore, activity, creation, contributor fixture, reviewer decision fixture, active Creator fixture, and invitation fixture at 375/768/1440 px. No JavaScript errors. Expanded contributor/invitation previews show all four action answers and optional Web3 details; Escape dismisses them. Creation mode switching preserves stage. Activity labels are associated with their controls. [Results](evidence/guided-ux-rc/browser-after.json), [harness](evidence/guided-ux-rc/browser-acceptance.cjs).

The browser harness blocks every external request and every POST request, and provides no wallet provider. Role fixtures do not instantiate gateways or transaction runners. Local functional review verifies orientation, current state, next action, money movement, signing, next-state effect, and inspectable Web3 details. This is not a real novice usability study or live transaction acceptance.

## 10. Responsive acceptance

Zero horizontal overflow across all 24 layouts and expanded previews. Creation connector rows wrap correctly on mobile. Hashes/raw parameters wrap; modal bodies scroll while controls remain usable. Browser QA found two production-layout adaptation issues: wallet-status panel overlapping the new mode toggle, and desktop navigation overflowing at tablet width. The toggle now clears the status panel; demo navigation uses the existing compact drawer below 1024 px. Neither fix alters wallet behavior.

Representative screenshots: [mobile creation](evidence/guided-ux-rc/after-creator-375.png), [tablet review](evidence/guided-ux-rc/after-create-preview-768.png), [mobile invitation preview](evidence/guided-ux-rc/after-invitation-preview-375.png), [desktop contributor preview](evidence/guided-ux-rc/after-contributor-preview-1440.png).

## 11. Release diff

The table above enumerates every frontend implementation/test/support file and its exact purpose. Validation/report artifacts are documentation support. Including these artifacts, the complete commit diff is 88 files, 3,834 additions and 118 deletions (plus screenshot binaries). No package/config/lockfile changes. No contract changes. Indexer protocol behavior changed: NO. Unrelated implementation: 0. Scoped whitespace/diff checks pass.

## 12. RC commit

One local commit is created only after all gates pass: `feat: add guided beginner UX across TrustLaunch`. The commit containing this report is the RC identity; resolve its exact hash with `git -C /tmp/trustlaunch-guided-ux-rc rev-parse HEAD`. To avoid a self-referential commit hash inside its own committed report, the exact post-commit identity is recorded separately at `/tmp/trustlaunch-guided-ux-isolation/rc-identity.json` and printed in the final structured summary. No remote push or deployment is performed.

## 13. Original-worktree integrity

**PASS**: original HEAD, staging/index, modified files, untracked files, and git status match the before-isolation snapshot. All 2,731 recorded file hashes match; no file is missing. [Integrity proof](evidence/guided-ux-rc/original-integrity.json). Original and prior RC worktrees are preserved. A post-commit integrity verification is recorded with the final RC identity outside the candidate.

## 14. Limitations

Production was not deployed or exercised with a wallet. Browser acceptance uses the retained production presentation plus deterministic role fixtures and blocked network calls. No formal screen-reader/WCAG certification or first-time-user study was performed. Local metadata pinning still follows the production configuration. Isolated test counts differ from the development tree by design. Existing technical panels remain available in the production escrow page alongside the added guidance; the broader development visual redesign is excluded. The RC must not be deployed automatically while the live D2-M sequence is active.

## 15. READY decision

Guided UX isolation, Creator/Contributor/Reviewer flows, transaction and money-impact explanations, optional Web3 details, responsive behavior, activity labels, production regression, all applicable tests, TypeScript/lint/build, and original preservation pass. D2-M mutated: NO. Live transactions: 0. Wallet signatures: 0. Contract changes: 0. Deployments: 0. Pushes: 0.

Keep this exact local RC ready for a separately authorized production deployment. Stop after the report.
