# TRUSTLAUNCH — ATTEMPT #2 INVITATION PIPELINE DEBUG

Status: diagnosis pending actual user-session trace. Transactions submitted0. No proposal creation, acceptance, signing or contract mutation.

## Capture method and source

Port3001 serves `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery/frontend`. Added a read-only diagnostic to that actual serving worktree and the chat checkout. “Chẩn đoán lời mời reviewer” under “Nhiệm vụ và lời mời reviewer” shows JSON with revision `invitation-trace-1`. It records the wallet/account/snapshot, discovery loading/error, scan progress, raw events, all hydrated snapshots before actor filtering, every pending predicate and final invitation IDs/length. A missing revision would mean the displayed browser did not receive this instrumented module; that possibility is not asserted as the cause without user evidence.

`discoverInvitations` in `frontend/src/blockchain/reviewDiscovery.ts` discovers project candidates from a verified historical prefix and reviewer-topic-filtered live Coordinator events. Selected project IDs are sorted and paged10 at a time, hydrated at the account snapshot block through `readProjectReview`. Its hydration filter retains a snapshot if proposed reviewer, assigned reviewer or a historical assigned reviewer matches the account.

`ReviewerInvitations` retains visible data only when its cursor account matches the selected wallet, then filters cards by `sameAddress(proposal.proposedReviewer, account) && invitationStatus(snapshot) === 'pending'`. The resulting array is mapped to the existing `ReviewInvitationCard`. The card uses existing acceptanceReasons and blocked/loading/error state to enable acceptance. Historical-only reviews are rendered separately. Metadata failure does not suppress the on-chain card.

## Read-only browser result

Both the RPC-forwarded browser and an independent browser-native-network run loaded the actual localhost:3001 page with a synthetic Reviewer B provider. They are not access to the user's existing MetaMask session. Both returned2 hydrated current proposal records and final invitation array length1. Exact proposal2 visible, “Nhận đánh giá” enabled, no discovery error, account snapshot not stale. Account principal100/locked0/active0.

Full objects, raw logs and all scan requests are saved in [instrumented browser capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/invitation-pipeline.json) and [browser-native-network capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/invitation-pipeline-direct.json).

Raw ReviewProposed events discovered3: historical0x83d7ba971f4811a834591d5a6e1efa42cfa5c2e2daae49cb567d529ec8767fca (other project, attempt1), D2-M attempt1 0x3bc391dd848733c99857dea5fb7b2a97ef9c873e7a0d0aca6ed5278044ea48d7, and D2-M attempt2 0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4. All target Reviewer B. Project-candidate deduplication yields2 current project reads; the current D2-M proposal replaces its old attempt1 proposal rather than rendering both as pending.

At block11888232 the primary capture contains:

| Field | D2-M attempt2 | Historical completed project |
|---|---|---|
| Proposal ID | 0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4 | 0x83d7ba971f4811a834591d5a6e1efa42cfa5c2e2daae49cb567d529ec8767fca |
| Reviewer | 0x87Dd4D01056B295dEAe4396d8A7603175361A270 | Same Reviewer B |
| Exists / open | true / true | true / false |
| Derived status | pending | stale |
| Acceptance deadline | 1791763296 =2026-10-12 07:01:36 +07 | 1791455712 |
| Project ID | 0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840 | 0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38 |
| Milestone index | 0 | 0 |
| Attempt | 2 | 1 |
| Included in pending array | true | false |

Every reported D2-M predicate:

| Predicate | Value |
|---|---|
| proposedReviewerMatches | true |
| assignedReviewerMatches | false (review2 absent) |
| historicalReviewerMatches | true (attempt1 history) |
| proposalExists | true |
| proposalOpen | true |
| reviewStillAbsent | true |
| reviewIdMatchesProposal | true |
| openProposalMatches | true |
| projectActive | true |
| milestoneSubmitted | true |
| retriesRemaining | true |
| deadlineHasSupportedPeriod | true |
| submissionTimeReached | true |
| projectIdMatches | true |
| milestoneMatches | true |
| supportedAttempt | true |
| attemptMatchesRejections | true |
| deadlineMatches | true |
| evidenceMatches | true |
| criteriaMatches | true |
| withinAcceptanceDeadline | true |
| statusPending | true |

Hydration actor filter=true; cursorAccountMatches=true; final pending filter=true; acceptanceReasons=[]; acceptBlocked=false. Final IDs=[0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4]. Final length1. No condition excludes this proposal in either test session.

## Actual user browser comparison

User reports fresh account read100/0/0, diagnostic “Chưa có”, but no proposal/action. Actual browser discovery objects, cursor, predicate results and final array length are not yet available. They cannot be inferred from the successful account read or replaced with the test browser's result. Requested the instrumented JSON from the user after reload/finished discovery, or after35seconds if discovery remains loading. No exact exclusion condition is claimed until that trace is received. If it shows the exact proposal absent from candidates, inspect scan/prefix coverage; if absent from hydrated snapshots, inspect selection/page/hydration; if present but excluded, the boolean predicates identify the exact condition; if final length1, compare DOM/bundle/layout rather than changing protocol filters.

The diagnostic catches validation exceptions as data so it cannot crash the reviewer page. Tests cover reporting a foreign proposal before actor filtering, preserving its ID and exact exclusion predicate. Focused discovery/lifecycle suite78 PASS. Full checkout681 tests PASS; served worktree672 tests PASS; typecheck and buildPASS in both. Existing accept flow and all authorization checks preserved. No functional disappearance fix is claimed yet.
