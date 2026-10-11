# Phase 3 waiting-window preparation — 2026-10-11

Overall **PASS for preparation**. Phase3 final live acceptance remains PENDING. **D2-M live mutations NONE; transactions submitted 0.** No timeout, decision, proposal, evidence, accept, claim, withdraw, refund or deployment was executed.

## Worktree safety and source authority

Before modifications, inspected full modified/untracked status, branch/HEAD and worktree list; retained [baseline](evidence/phase3-waiting-window-2026-10-11/main-status-before.txt) and [worktree map](evidence/phase3-waiting-window-2026-10-11/worktrees-before.txt). No reset/clean/check-out over changes was performed. Existing main protocol, docs, UI and evidence changes were preserved. Removed only the temporary invitationDiagnostics helper and full-object trace instrumentation introduced during this debugging session, as requested.

| Worktree | Role / authority | Result |
| --- | --- | --- |
| `/home/tienm/blockchain/TrustLaunch`, main, HEAD a5e7f7c043323d7757306da52d6c8a6842125706 | Protocol source/artifacts, read-only tools, acceptance evidence and docs | Existing dirty work retained; preparation files remain uncommitted; no broad staging |
| `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery`, recovery/ui-rc-20261010 | Actual frontend serving localhost:3001; authority for reviewer fix commit | Reviewed/tested 8-file fix committed as **7991a4e2f7631771d42ca373002ec741454b7d0e**; worktree clean |
| Existing `/tmp/trustlaunch-*` worktree entries | Prior release/recovery checkpoints | Left untouched; no cleanup or reconstruction |

Main has matching discovery/RPC behavior while its separate existing UI changes remain intact. UI recovery's existing action styles and chain-aware links are preserved in the commit. Do not automatically cherry-pick or replace all files across these branches. Exact final audited Phase3 SHA remains **PENDING**; the UI patch SHA is not a final protocol acceptance freeze.

## Task A — reviewer fix PASS

Root cause: ascending ReviewProposed/ReviewAccepted scans could not progress past historical Publicnode `eth_getLogs` errors `pruned history unavailable`, leaving current attempt2 absent from candidates and turning partial coverage into an action-blocking error.

`frontend/src/blockchain/reviewDiscovery.ts:discoverInvitations` now scans a bounded recent tail first (10000 blocks, descending <=2000 windows), preserves useful query results and candidates, verifies canonical history prefix/cursor only as discovery input, and treats old-log failure independently. Hydration through `readProjectReview` at the dashboard's pinned block remains authoritative; direct validation errors reject discovery and block acceptance. Closed proposals/wrong reviewers are not actionable. The selected page's direct reads conservatively fail together on any hydration failure; there is no per-card stale-data bypass. Older historical coverage may remain partial; that is never labelled complete.

`rpcTransport.ts` retains existing endpoint fallback, retries identical pinned missing resources, tries the existing alternate endpoint once for explicitly pruned logs and does not cool unrelated live reads or retry a contract revert as availability. `ReviewerInvitations` exposes a separate history warning and concise underlying error details, avoids automatic retry loops on explicit historical failure and displays the full proposal ID. Removed temporary DiscoveryTrace/full JSON panel/helper and diagnostic-only collection. Historical browser harnesses and logs remain preserved as evidence, outside production imports.

The user confirmed the invitation appeared and manually accepted it before this preparation. It is now correctly an **active accepted review**, not a pending invitation with another accept button. A read-only synthetic Reviewer B browser check against **actual localhost:3001** forced older ranges to return pruned errors; attempt2 active card and 100 lock remained visible, fresh-read warning absent, temporary trace absent, wallet methods limited to accounts/chain reads. No button was clicked. This test does not claim access to the user's MetaMask session. [Browser evidence](evidence/phase3-waiting-window-2026-10-11/reviewer-active-readonly.json).

## Tasks B–G — READY

- [Timeout2 preflight plan](PHASE3_D2M_TIMEOUT2_PREFLIGHT_PLAN.md) and `frontend/scripts/d2m-timeout2-preflight.mjs`.
- [Timeout2 verification template](PHASE3_D2M_TIMEOUT2_VERIFICATION_TEMPLATE.md) and `frontend/scripts/d2m-timeout2-verify.mjs`.
- [Reconciliation plan](PHASE3_D2M_FINAL_RECONCILIATION_PLAN.md) and `frontend/scripts/d2m-reconcile-readonly.mjs`.
- Shared `frontend/scripts/d2m-timeout2-readonly.mjs`, regression `d2m-timeout2-readonly.test.ts`.
- [24-category final re-audit checklist](PHASE3_FINAL_REAUDIT_CHECKLIST.md), final live verdict pending.
- [62 conceptual learning questions](PHASE3_LEARNING_QUESTIONS_DRAFT.md), answers/finalization pending completion.
- [Phase4 handoff preparation](PHASE4_HANDOFF_PREP.md), final SHA/v2 design freeze values pending; no Phase4 implementation.

All tools use read-only public RPC, no wallet/key loader/signing/sending path. They verify chain, exact domain and immutable identities, code/artifact/source consistency, pinned canonical blocks and conservation. Verifier requires an actual timeout hash, rejects the real acceptance hash as wrong method, rejects deadline equality, duplicate slash and payouts, checks lifetime review logs in bounded ranges, and treats missing archive/pruned history as incomplete evidence. Same-block competing mutations require state replay; they are not silently attributed to the provided receipt.

## Live freeze check

[52-field comparison](evidence/phase3-waiting-window-2026-10-11/frozen-state-comparison.json) PASS: first block11888409 at1791681960 and final reconciliation block11888468 at1791682668 (**2026-10-11 08:37:48 +07**) have identical common state fields, including nested proposal/review/project/milestone, all account liabilities and custody balances. Final chain timestamp is still before deadline1791849696. Final preflight reports **NOT YET EXECUTABLE**, simulation NOT RUN, gas estimate null, transactions0.

Unchanged checkpoint: principal100 mUSDC; locked100; available0; active1; compensation10; Submitted milestone/count1; Active project; accepted review2/deadline1791849696 unchanged. Escrow funding/allocation/custody1 raw; Creator is sole contributor; released/withdrawn/refunded0. Coordinator budget available10/reserved10/refundable0, closedfalse. Staking custody110=principal100+compensation10.

Conditional timeout2 expectations are derived from matching deployed sources: principal90, unlocked0, active0, compensation20, count2, Failed milestone, Refundable escrow, refund pool1 raw. Crucially reward reservation returns to available20; **Coordinator budget does not close automatically**, and no claim transfers occur. Later closure and three distinct possible claim ledgers are documented, not executed.

[Preparation source/config/artifact manifest](evidence/phase3-waiting-window-2026-10-11/preparation-source-freeze.json) records SHA256 digests, deployed runtime hashes, public addresses/policyHash and UI commit. This is preparation evidence, not final audited Phase3 source acceptance.

## Safe validation

| Check | Result / evidence |
| --- | --- |
| Contracts full `forge test` | **175 PASS**, 14 suites, no failures; [log](evidence/phase3-waiting-window-2026-10-11/contracts-full.txt) |
| Local strict-boundary rehearsal | **PASS**, new `contracts/test/D2MWaitingWindow.t.sol:testTwoTimeoutsTopUpStrictBoundaryAndSingleSettlement`; [log](evidence/phase3-waiting-window-2026-10-11/local-rehearsal.txt) |
| Reviewer focused tests | **92 PASS**, discovery/RPC/lifecycle; [log](evidence/phase3-waiting-window-2026-10-11/waiting-ui-focused.log) |
| Serving frontend full | **679 PASS**, 68 files; [log](evidence/phase3-waiting-window-2026-10-11/waiting-ui-final-tests.txt) |
| Main frontend full incl tools | **702 PASS**, 66 files; [log](evidence/phase3-waiting-window-2026-10-11/main-frontend-tests.txt) |
| Tool focused regressions | **14 PASS**; [log](evidence/phase3-waiting-window-2026-10-11/tool-tests.txt) |
| Indexer (unchanged in this task) | **25 PASS**, 3 files; [log](evidence/phase3-waiting-window-2026-10-11/indexer-tests.txt) |
| Typecheck / lint | **PASS** in both worktrees; repository `lint` is `tsc --noEmit`, not a separate ESLint suite |
| Build | **PASS** in both worktrees; main retains existing large-chunk advisory |
| Read-only live scripts | Preflight correctly waits; reconciliation PASS; no-hash and wrong-method verifier checks rejected as expected |
| Scoped git diff checks | PASS; clean UI worktree after commit; existing main changes retained |

The full main-worktree `git diff --check` still reports trailing whitespace in previously modified milestone/dashboard/project UI files outside this task. Those existing user changes were preserved; the scoped reviewer commit passes its diff check.

**LOCAL REHEARSAL ≠ LIVE ACCEPTANCE.** Foundry warped isolated local state, rehearsed two accepted timeouts with top-up, equality revert, deadline+1 success, exact second slash, repeat AlreadySettled, compensation20, terminal failure and conservation. It did not access or mutate Sepolia. Foundry's optional signature-cache write warning did not affect passing tests.

Next live action: wait until a **fresh Sepolia timestamp >1791849696 / 2026-10-13 07:01:36 +07**, then run timeout2 preflight under the next separately authorized execution gate. Do not execute anything merely because host time advances. STOP.

## Exact preparation file list

Created:

- `docs/PHASE3_D2M_TIMEOUT2_PREFLIGHT_PLAN.md`
- `docs/PHASE3_D2M_TIMEOUT2_VERIFICATION_TEMPLATE.md`
- `docs/PHASE3_D2M_FINAL_RECONCILIATION_PLAN.md`
- `docs/PHASE3_FINAL_REAUDIT_CHECKLIST.md`
- `docs/PHASE3_LEARNING_QUESTIONS_DRAFT.md`
- `docs/PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md`
- `frontend/scripts/d2m-timeout2-readonly.mjs`
- `frontend/scripts/d2m-timeout2-preflight.mjs`
- `frontend/scripts/d2m-timeout2-verify.mjs`
- `frontend/scripts/d2m-reconcile-readonly.mjs`
- `frontend/scripts/d2m-timeout2-readonly.test.ts`
- `contracts/test/D2MWaitingWindow.t.sol`
- `docs/evidence/phase3-waiting-window-2026-10-11/` (read-only JSON reports, source/config/runtime manifest, statuses, logs and browser harness/screenshot).

Updated:

- `docs/PHASE4_HANDOFF_PREP.md`
- `docs/PHASE3_D2M_REVIEWER_PRUNED_HISTORY_FIX_2026-10-11.md`
- Eight reviewer fix files in both main and serving worktrees: `frontend/src/blockchain/{reviewDiscovery.ts,reviewDiscovery.test.ts,rpcTransport.ts,rpcTransport.test.ts}` and `frontend/src/features/reviewer/{ReviewCards.tsx,ReviewLifecycle.test.tsx,ReviewerInvitations.tsx,useReviewerAccount.ts}`. Main also contained prior changes; only the coherent serving-worktree diff was committed.

Removed the temporary `frontend/src/blockchain/invitationDiagnostics.ts` helper in both worktrees and its full trace/panel imports. Prior historical debugging scripts/evidence were retained. No deployed contract or protocol source was changed.
