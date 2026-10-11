# TRUSTLAUNCH — MISSING ATTEMPT #2 PROPOSAL UI DEBUG

Overall: **FAIL for the requested root-cause diagnosis; local visibility and validation PASS**. The reported omission was not reproduced in fresh browser sessions. No exact causal filter/query defect has been proven, so no disappearance-fix claim is made.

## Independently verified chain checkpoint

Exact proposal `0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4` remains exists/open, named Reviewer B, D2-M project/milestone0/attempt2 and H2 snapshot. Since getProposal takes projectId rather than proposalId, the reader fetched getProposal(D2-M) then verified its exact id and the project's openProposal. Acceptance and review deadlines remain2026-10-12 07:01:36 +07 and2026-10-13 07:01:36 +07. Reviewer principal100, available100, locked0, active0, compensation10, projectActive, milestoneSubmitted/count1. [Final block-pinned chain evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/final-chain.json).

## Discovery investigation and reproduction

`discoverInvitations` in frontend/src/blockchain/reviewDiscovery.ts uses a verified historical prefix only to seed candidate projects, then scans the live tail for ReviewProposed/ReviewAccepted from the configured Coordinator, with reviewer topics and bounded2000-block windows. It hydrates candidates using readProjectReview at the dashboard account's pinned block. It does not rely on the indexer API to establish current invitations. Direct production-transport execution found2 candidate projects including this attempt2 card; [discovery evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/discovery.json).

`readProjectReview` in reviewGateway.ts fetches current getProposal(projectId), chooses the current proposal reviewId when no openReview exists, and reads old attempts separately. It returned review2Absent, proposalOpen, milestoneSubmitted/count1, H2 and the exact deadline. Settled attempt1 does not replace the proposal2 snapshot.

`invitationStatus`/matchesProposal in reviewModel.ts classified this card pending: proposal open, openProposal exact ID, current milestone attempt=rejectionCount+1=2, evidence/criteria/deadline matched, acceptance window valid. Address matching is case-insensitive. No retry2 exclusion was observed.

`ReviewerInvitations` renders pending proposal cards separately from active and historical reviews. Card key includes project and proposal ID; the existing card is wired to the existing acceptReview flow. Discovery errors produce an alert and disable actions instead of proving an empty complete list. No duplicate render key, accepted-only rendering, missing component wiring, stale ABI or wrong Coordinator was demonstrated.

Port3001 was already serving `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery/frontend` (branch recovery/ui-rc-20261010, HEAD82ffbcd), a separate worktree rather than the chat checkout. Its discovery and model logic match this checkout; differences inspected were presentation-related. Existing server was preserved. A temporary checkout server landed on3002 and was stopped after investigation.

Before changing source, a headless browser at http://localhost:3001/sepolia/reviewer with synthetic read-only Reviewer B already rendered1 pending card and1 “Nhận đánh giá” button. A separate direct-browser-network run also rendered1 card/button with no request failures. Synthetic account selection is test instrumentation, not observation of the user's actual MetaMask session. [Before evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/before.json), [direct browser evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/direct.json).

The cause of the user's earlier omission remains **UNKNOWN**. Wrong worktree, stale browser state, historical cutoff, RPC failure and filters were investigated but are not asserted as causes without reproduction. A clarification was requested for the affected URL and empty/loading/error state; no answer has been received at report time.

## Minimal confirmed UI improvement

The existing ReviewInvitationCard showed invitation nonce but omitted full proposal ID. Added `Proposal ID: {p.id}` in frontend/src/features/reviewer/ReviewCards.tsx in both the chat checkout and actual serving ui-recovery worktree. This is a display improvement for exact checkpoint verification; it is not a proven fix for omission. No parallel accept flow was introduced. Existing button and confirmation retain exact acceptReview(proposalId).

Added regression coverage in ReviewLifecycle.test.tsx: pending retry2 displays full proposal ID, attempt2 context and enabled existing acceptance action; execute remains uncalled.

After change, browser assertions at port3001 verify exact proposal ID visible and existing button enabled. No action button was clicked. Wallet methods onlyeth_accounts/eth_chainId; public RPC writes refused. [Verified browser evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/verified.json), [screenshot](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/verified.png).

## Validation and stop

Focused initial discovery/gateway/page tests86 PASS; final lifecycle/discovery regression suite77 PASS. Full checkout frontend678 tests/65 files PASS. Typecheck (lint script)PASS; buildPASS. Separate serving-worktree full test suite, typecheck and buildPASS; logs retained. Indexer suitePASS, no production indexer data mutated.

Temporary read-only reproduction scripts are frontend/scripts/d2m-proposal-discovery-debug.ts, d2m-proposal-ui-debug.cjs and d2m-proposal-ui-direct.cjs. Browser dependencies/libraries were installed for testing; no app dependency manifest changed. Existing workspace changes preserved. No commit/push/deployment performed. Contracts unchanged and no D2-M mutation. Transactions0, signatures0, no private key access. Reviewer principal100/locked0/active0; proposal stillOpen. No second proposal, acceptance or timeout executed.

The local invitation is actionable, but final root-cause closure requires the affected user session's URL and observed task-section state. User may personally accept only after confirming the exact proposal card with Reviewer B on Sepolia; this debugging task did not click it. **STOP.**


## User-session clarification and matched-warning reproduction

User confirms port3001, Reviewer B, correct staking values, and the message “Chưa xác minh được lịch sử reviewer. Tài sản hiện tại vẫn được đọc riêng từ chain.” No task spinner or error was reported. The warning originates from ReviewerHistoryPanel/readReviewerHistory, a separate history flow.

Reproduced that exact warning by returningHTTP503 for the historical reviewer JSON while preserving live chain RPC. Result: the warning is visible, and the exact proposal2 card plus enabled “Nhận đánh giá” action are also visible. Discovery falls back to event replay from deployment and successfully reaches the recent proposal. Therefore history verification failure alone is experimentally excluded as a sufficient cause. [Matched-warning browser evidence](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/no-history.json).

Exact placement: “Nhiệm vụ và lời mời reviewer” → “INVITATIONS / LỜI MỜI”, below “Đánh giá cần xử lý” and above “Quyết định trước đây · lịch sử”/“Lịch sử reviewer” and the staking cards. The action is labeled **Nhận đánh giá**, not the user's guessed “Accept Review / Chấp nhận review”. It opens the existing confirmation, whose action is “Nhận đánh giá và khóa bảo đảm”; neither was clicked.

The exact proposal ID display added previously is present in the port3001 serving worktree. Tested synthetic browser state cannot establish what DOM the user's existing browser session currently receives. Actual missing-section cause remains unconfirmed; need the task section's rendered content or screenshot to reconcile the difference. No additional production frontend changes made during this clarification, and no chain mutation or wallet prompt occurred.
