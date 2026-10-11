# TrustLaunch — Guided UX / Beginner Mode implementation

Overall: **PASS for local implementation and deterministic UX acceptance**. Production acceptance and a study with first-time users are outside this result. Date: 2026-10-09.

## 1. UX goals

Help users answer where they are, what is happening, what to do next, whether money moves, whether they must sign, what happens afterward, and where Web3 details can be inspected. Preserve contract rules, financial calculations, authoritative snapshots, session checks, simulations, and existing transaction execution guards.

## 2. User-role journeys and before/after review

| Role | Before: confusing | After: guided journey | Screenshots |
|---|---|---|---|
| Creator | Technical project identifiers, allocation arithmetic, and lifecycle actions needed interpretation. | Five-step creation, automatic identifier with optional override, allocation difference, final action explanation, and lifecycle progress. | [Before](evidence/guided-ux-beginner-mode/before-creator-375.png), [After](evidence/guided-ux-beginner-mode/after-creator-375.png), [Final review](evidence/guided-ux-beginner-mode/after-create-preview-768.png) |
| Contributor | Approval could be confused with payment; contribution and refundable state needed financial context. | Goal/funded/remaining, two-step permission/payment explanation, refund eligibility and proportional quote with explicit unavailable/retry states. | [After](evidence/guided-ux-beginner-mode/after-contributor-375.png), [Expanded preview](evidence/guided-ux-beginner-mode/after-contributor-preview-375.png) |
| Reviewer | Staking, available collateral, review locking, rewards, and slash consequences were difficult to distinguish. | Role introduction, invitation/decision journey, collateral summary, confirmation preview, release-versus-payment explanation, and timeout consequences. | [Before](evidence/guided-ux-beginner-mode/before-reviewer-375.png), [After](evidence/guided-ux-beginner-mode/after-reviewer-375.png), [Invitation preview](evidence/guided-ux-beginner-mode/after-invitation-preview-375.png) |

Contributor before/after reasoning is based on the pre-change source hash baseline and existing screens; no contributor-before screenshot was captured by the initial browser matrix.

## 3. Reusable guided components

`Guidance.tsx` provides ActionExplanation, StepProgress, AdvancedDetails, BeginnerTooltip, BeginnerGlossary, NextStepCard, DataStateGuide, and recoveryMessage. Shared reviewer guidance maps action kinds to financial effects and next steps. ContributorGuide explains permission, payment, funding, and refunds. Existing project and confirmation surfaces consume these components; NextStepCard is available but is not required by the current integrations.

## 4. Creator redesign

The existing five-step wizard remains authoritative. Stage guidance, numbered progress, automatic title-derived project identifiers, optional manual override, allocation-total/goal/difference feedback, and a final creation explanation improve orientation. Creation itself does not transfer the project's mUSDC funding target; gas and a transaction signature are explained. Advanced details expose Registry target, method, chain, wallet, and raw inputs. Draft restoration, upload/pinning, validation, session checks, and submit gates remain in place.

Project lifecycle guidance retains state-derived action eligibility. Disabled actions explain missing wallet/network/data/prerequisites rather than implying that an action succeeded.

## 5. Contributor redesign

Approval grants token permission and does not transfer money. Contribution is a separate transaction moving tokens into escrow. Funding progress and project failure risks are explicit. Refundable state displays wallet contribution, remaining pool, eligibility, and the proportional quote from remaining refund principal at the snapshot block. A failed read presents verification failure and retry, never a fabricated zero. Quote identity includes escrow, account, project state, block context, and pool context; stale account/project responses cannot populate the current view. Simulation remains authoritative before signing.

## 6. Reviewer redesign

Invitation acceptance explains the 100 mUSDC collateral lock and 10 mUSDC timeout slash. The preview shows available collateral before and after locking. Review decisions explain unlocking and reward credit separately from a wallet payout. Inspection, decision rationale, and confirmation are presented as a sequence. Deadline eligibility and authoritative review guards remain unchanged. Empty invitation guidance explains that Creators issue invitations.

## 7. Staking UX

Approval, staking, requesting withdrawal, cancellation, and withdrawal each open an action preview before the existing execution path. Available, locked, pending, and principal amounts remain distinct. Withdrawal request reserves funds and observes the existing delay; only withdrawal transfers them to the wallet. Preview state invalidates on account or snapshot changes. The stake input/button explanation is associated through aria-describedby.

## 8. Transaction preview system

Every integrated major action preview answers four explicit questions: what action, whether money moves, whether a signature is needed, and what happens next. Gas and irreversible execution are explained. Escrow previews display actual ABI method names, including activateProject, finalizeMilestone, withdrawReleasedFunds, and processMilestoneTimeout. Reviewer previews identify target contract, method, chain, parameters, and spender where relevant. No transaction transport or contract execution implementation was replaced.

## 9. Advanced/Web3 details

Guided mode emphasizes plain language and collapses technical details. Advanced mode makes Web3 details available without resetting the creation step. Native details/summary controls remain keyboard accessible; changing mode preserves existing inputs and progress. Contract addresses, hashes, raw amounts, chain, and methods remain inspectable.

## 10. Tooltip glossary

Nineteen terms have plain-language explanations: Approve, Escrow, Stake, Collateral, Reviewer, Evidence, Evidence hash, CID, IPFS, Slash, Timeout, Refundable, Milestone, Reward, Wallet, Network, Gas, Transaction hash, and Smart contract. Native disclosure controls support keyboard use.

## 11. Loading/error/empty states and accessibility

Loading, empty, failed, and stale/retrying data are distinguished. Recovery copy covers rejected signatures, unavailable network/RPC, rate limits, and insufficient funds. Existing data continuation and authorization guards remain intact. Modal focus trapping is covered by regression tests; browser acceptance verifies Escape dismissal. Label associations, progress semantics, keyboard disclosures, and disabled-action reasons are covered by source review and focused/full tests. These are basic accessibility checks, not a formal WCAG certification or screen-reader audit.

## 12. Responsive fixes

Shrinkable grid tracks, wrapping financial/raw details, and constrained form widths prevent horizontal overflow. The mobile two-column creation-step layout suppresses the connector at the start of each row. P3 responsive overflow is **RESOLVED locally**; production remains unchanged. Final browser checks use 375, 768, and 1440 px widths, including expanded previews.

## 13. Activity filters

Search, event type, and project filters have visible associated labels: Tìm hoạt động, Loại sự kiện, and Dự án. Existing controlled selection and filtering remain intact. Activity-filter label P3 is **RESOLVED locally**; this report does not assert a production update.

## 14. Tests

- Final frontend: **677 PASS, 65 files**; [log](evidence/guided-ux-beginner-mode/frontend.txt).
- Indexer: **25 PASS**, three Bun test files; [log](evidence/guided-ux-beginner-mode/indexer.txt). No indexer code changed after this run.
- Earlier focused run: **230 PASS**, 15 files; final full run also covers the subsequent refund-context regression.
- TypeScript: PASS; lint: PASS (repository lint command runs TypeScript); build: PASS.
- Final browser: **24 page/viewport combinations PASS**, zero JavaScript errors, no horizontal overflow, expanded previews, Escape dismissal, wizard mode preservation, and visible activity labels. [Results](evidence/guided-ux-beginner-mode/browser-after.json), [harness](evidence/guided-ux-beginner-mode/browser-acceptance.cjs).

Vitest excludes only the three Bun-only indexer files, which run separately under Bun. An initial combined runner could not import bun:sqlite/bun:test; this was a runner mismatch, corrected before acceptance.

## 15. Regression and preservation

The final suite preserves monetary precision, approval/payment distinction, collateral guards, review/timeout authorization, focus behavior, account switching, draft restoration, and lifecycle guards. Tests were adapted only for intentional labels and the new preview confirmation step; execution and amount assertions remain.

[Implementation manifest](evidence/guided-ux-beginner-mode/implementation-manifest.json) compares frontend source hashes against the pre-UX baseline. There are 26 added/modified source files, no removed source files, plus the local QA fixture script. Existing unrelated dirty work is retained. [Preservation evidence](evidence/guided-ux-beginner-mode/preservation.json) confirms 122 protected contract/blockchain/indexer files match the earlier preservation snapshot.

Original HEAD remains a5e7f7c043323d7757306da52d6c8a6842125706. Existing RC worktrees remain tracked-clean: financial-history RC at 37342be09740e819be7f5ffd1d6ce5a82e370533 and wallet-session RC at a865830190cb9a356870eb09952c429d9812c6f7. No commit, reset, clean, replacement worktree, deployment, or remote push was performed for this UX task.

Browser requests are restricted to the local server; all external requests and all POST requests are blocked. Local fixtures cannot send blockchain writes. D2-M mutated: NO. Live transactions: 0. Wallet signatures: 0. Contract changes: 0. Deployments: 0. Pushes: 0.

## 16. Remaining UX issues and limits

Acceptance uses local screenshots, deterministic financial fixtures, automated tests, and source review. No real novice study, production wallet signing, or live end-to-end transaction was conducted. Metadata pinning still depends on the existing configured service or metadata URI flow. Some legacy/advanced technical copy remains. Build reports the existing main-chunk size warning (approximately 675 kB minified); code splitting is outside this scoped redesign. Production P3 findings remain pending a separately authorized release.

## 17. Acceptance: PASS

Local functional acceptance passes the seven orientation questions through role headings/progress, state and prerequisite copy, next-action guidance, money-impact explanations, signing/gas copy, next-state explanations, and inspectable Web3 details. Creator, Contributor, Reviewer, wizard, previews, glossary, data states, disabled-action explanations, responsive behavior, and activity labels pass within the stated local scope.

Next: review local screenshots/browser QA, then prepare a clean frontend release candidate only after Phase 3 D2-M safety is confirmed. Stop after this report; no release action is authorized by this result.
