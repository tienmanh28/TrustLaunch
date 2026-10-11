# TRUSTLAUNCH — REVIEWER PRUNED-HISTORY FIX

Implementation and actual localhost:3001 served-page validation: PASS. User's existing MetaMask browser reload confirmation remains pending. Transactions submitted0, signatures0; acceptance never clicked.

## Exact cause and failed read path

User's actual diagnostic identifies PublicNode `https://ethereum-sepolia-rpc.publicnode.com` rejecting historical `eth_getLogs` for Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`, events ReviewProposed and ReviewAccepted, reviewer topic `0x87Dd4D01056B295dEAe4396d8A7603175361A270`, with “pruned history unavailable”. The supplied cursor through11888243/next11869423 contains only old project0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38. The user's summary does not supply each original request's exact toBlock; no value is fabricated.

`discoverInvitations` in frontend/src/blockchain/reviewDiscovery.ts previously scanned oldest-first from the verified prefix or deployment, required both event queries to succeed before advancing, and halved ranges on every error. Pruning is missing historical data, not a range-size limit. Rejected pages consumed the20-call budget without advancing; an exception prevented new hydration and cursor publication. The retained old candidate only hydrated its closed proposal0x83d7…7fca. Current D2-M proposal2 event at block11888003 lay beyond the stuck frontier and never became a candidate. `ReviewerInvitations`' discovery error then globally blocked actions. Successful account balance reads do not complete this separate discovery flow.

The cursor was preserving contiguous historical coverage, not intentionally filtering out attempt2. The failure was coupling forward historical reconstruction with discovery of current invitations. No retry, address casing, milestone-status, duplicate-key or ABI defect is asserted as this cause.

## Correctness-preserving fix

- Scan the newest10,000 blocks first in descending2000-block windows, bounded per invocation. This is candidate discovery, not a claim that all older history is complete. Older candidates remain reachable through canonical cursor continuation and the optional verified prefix.
- Merge recent candidates with canonical cursor/prefix candidates before hydration. Preserve successful event results even if the other query fails. Keep recent candidates in the cursor when historical progress stalls.
- Pruned history immediately stops that historical scan instead of repeated range halving. Other range-limit handling remains bounded. Prefix reads have an independent3-second budget and older scans6seconds, so they cannot consume the full reviewer read watchdog while current candidates wait.
- Use the existing PublicNode/Tenderly pool: explicitly pruned eth_getLogs skips to the next chain-verified provider without retrying the same unavailable resource or poisoning live-read provider cooldown.
- Return historyDegraded/historyError with incomplete coverage rather than throwing away freshly verified cards. ReviewerInvitations shows a separate incomplete-history warning and retains full diagnostics. It does not auto-loop on a known unavailable old range. Manual refresh still tries current discovery and direct validation again.
- Hydrate each selected project through existing readProjectReview at the fresh account snapshot block. Existing proposal/escrow/milestone/attempt/binding/stake/canonical-hash checks and acceptanceReasons remain authoritative. A direct hydration failure still rejects discovery and disables retained actions; stale cached cards cannot authorize acceptance. Closed and wrong-reviewer proposals remain excluded. Signing flow is unchanged and rereads state before signing.

Changed production files: frontend/src/blockchain/reviewDiscovery.ts, frontend/src/blockchain/rpcTransport.ts, frontend/src/features/reviewer/ReviewerInvitations.tsx. Mirrored the changes into the worktree actually serving port3001, preserving that worktree's UI presentation and server. Diagnostic revision is invitation-trace-2. No contracts changed, deployment, commit or push.

## Served-page validation and preserved chain state

Controlled browser test loads actual http://localhost:3001/sepolia/reviewer with a synthetic read-only Reviewer B wallet. Both endpoints are forced to return−32001 “pruned history unavailable” for old ranges while recent logs and current contract reads remain live. Result: historyDegraded=true, complete=false, discoveryError empty, finalInvitationsLength1, exact current proposal0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4 visible, existing “Nhận đánh giá” enabled. The full old errors remain in historyError. The separate canonical reviewer-history panel in the serving worktree may also make older queries and degrade independently; its errors do not block acceptance.

[Pruned-history served-page capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/pruned-history-fixed.json), [screenshot](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/pruned-history-fixed.png).

Independent browser-native-network test without injected pruning also passes: proposal exists/open, proposedReviewer exact Reviewer B, current attempt2/milestone0/evidence/criteria/deadlines match, acceptance window valid, fresh account snapshot same block/hash, acceptanceReasons empty, card visible and enabled. [Live capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/pruned-fix-live.json), [screenshot](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/pruned-fix-live.png).

Both captures show reviewer principal100000000 raw (100 mUSDC), locked0, active0, Creator compensation10000000 raw (10 mUSDC). Wallet methods onlyeth_accounts/eth_chainId, public RPC reads only; no acceptance click, signatures, new proposal, collateral mutation or transaction submitted. Proposal remains Open. Browser instrumentation is not access to the user's existing MetaMask session. Asked the user to reload and confirm this same result there; no confirmation received at report time.

## Regression coverage and checks

Focused93 testsPASS. Added coverage for fresh attempt2 before pruned old ranges; current candidate retained across refresh; independent historical degradation without an automatic retry loop; failed fresh getProposal blocks prior acceptance; closed/wrong-reviewer proposals are not actionable; explicitly pruned primary fallback is attempted once without live cooldown pollution.

Full checkout688 tests/65filesPASS. Actual served worktree679 tests/68filesPASS. Typecheck/lint (the repository lint script is tsc --noEmit) and production buildPASS in both worktrees. Initial simultaneous full-suite run had an unrelated RegistryProjectCard5-second timeout under CPU contention; reran the full checkout with4workers, all688 passed, without changing that test. Logs retained beside the browser captures.

STOP. No further D2-M protocol action performed.

## Waiting-window finalization

The user subsequently confirmed the invitation appeared and manually accepted attempt2. During read-only waiting-window preparation, removed the temporary full-object trace/helper, retained production history/error diagnostics and the direct-validation fail-closed path, preserved the serving worktree's existing UI styles, and committed the reviewed 8-file fix as `7991a4e2f7631771d42ca373002ec741454b7d0e` on `recovery/ui-rc-20261010`. Serving frontend679 tests and main frontend702 tests pass. Actual localhost:3001 read-only browser check now correctly shows accepted review2 with100 locked under forced pruned older logs. No accept action or other transaction was executed by this preparation. See [waiting-window report](PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md) for source/worktree identity and evidence. Phase3 final live acceptance remains pending.
