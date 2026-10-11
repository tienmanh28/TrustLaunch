# Phase 3 — Reviewer invitation auto-discovery fix — 2026-10-09

## 1. Observed defect

A connected reviewer could read an invitation by opening its exact project, but the reviewer dashboard did not automatically reach the event that identified that project. A real reviewer had to know a Project ID. The current D2-M invitation has already been accepted; current acceptance therefore checks an active review, without another acceptance transaction.

The worktree contained substantial existing Phase 3 work, including initial auto-continuation, section separation, refresh, and normalization changes. Those changes were preserved and completed; unrelated files and contracts were not edited. Diagnosis compares the tracked discovery/page baseline with canonical live event evidence, rather than assuming an empty worktree.

## 2. Exact root cause and tested hypotheses

The tracked `discoverInvitations` scans forward from coordinator deployment **11,852,524**, with 2,000-block chunks and **20 event requests per invocation**. Two requests (proposal and acceptance) consume each chunk, so the first invocation covers only 20,000 blocks, ending at **11,872,523**. The tracked page offered a manual “Tải tiếp danh sách” button but did not schedule continuation automatically. Refresh resumed another bounded invocation; a new mount lost its in-memory cursor.

Canonical D2-M events are:

- `ReviewProposed`: **11,873,463**, transaction `0x953e7f7e3711400e8092a156b211091cb3c2b4b371372af85a6ee93d7a532c6a`.
- `ReviewAccepted`: **11,873,502**, transaction `0xfdffcb2d1acc8d90a0d78ed367a0dd52515006714ab0de770d0a458ff58205cc`.

Both are outside the first scan. The proposal is 940 blocks beyond that cutoff. This explains why direct lookup worked while initial dashboard discovery did not. A reproduction test puts an invitation beyond 20,000 blocks: the first result is incomplete and empty; continuation discovers it once.

An intermediate chat update incorrectly identified reward-claim block 11,872,580 as the proposal block. Decoded evidence corrected that identification; that event is `RewardPaid`, not `ReviewProposed`. This report uses the decoded event names and correct blocks.

| Hypothesis | Inspection / result |
| --- | --- |
| Scan window too narrow | Confirmed: the per-invocation budget ends before both D2-M discovery events. |
| Stale snapshot block | Account reads obtain a fresh head and pin all cards to it. D3's finalized prefix is older (11,868,544), but was not the original dashboard discovery source. It cannot be a current-only source. |
| Incorrect from/to block | Deployment start is correct. Inclusive ends and next=end+1 are correct; the missing continuation is the defect. |
| Pagination stops early | Confirmed for tracked page: continuation was manual. Scan coverage and 10-card display pagination are separate. |
| Proposal events not indexed | Rejected: D3 projection handles `ReviewProposed` as `REWARD_RESERVED`, retains reviewer/project identity, and the indexer sync source includes coordinator/staking logs. |
| Wrong reviewer field | Rejected: proposal queries use `proposedReviewer`; acceptance queries use `assignedReviewer`, matching ABI and live topics. |
| Address casing | Comparisons use `sameAddress`; candidate IDs are now normalized and sorted. Account switching/filtering tests pass. |
| Wallet reconnect race | Generation guards and aborts invalidate old work; same-account stale response and changed-account response tests pass. |
| Stale cache overwrites fresh result | No localStorage invitation cache exists. Transport caches only in-flight calls; generation checks gate result updates. Reload reconstructs from verified D3 prefix plus chain tail. |
| Indexer behind chain | Published D3 cutoff predates D2-M, but original discovery read RPC directly. The fix always scans past the verified prefix to the current pinned block. |
| Event dedup removes invitation | Dedup is by normalized Project ID for candidate discovery, not by terminal event removal. Duplicate-event and continued-scan tests return one card. |
| UI only queries active reviews | Rejected: both proposal and acceptance event queries already existed. Pending, active, and historical display filters are now explicit. |
| RPC range limits | Existing shrinking-window retry is retained and tested. Live 2,000-block requests succeeded. No range-limit failure is needed to explain the exact cutoff. |

## 3. Architecture decision

Canonical chain events identify candidate projects; pinned contract reads determine their **current** invitation/review state and collateral. D3's existing digest-, deployment-, policy-, and canonical-block-verified finalized history is reused as a prefix. No second reviewer history projection was introduced.

A verified prefix supplies candidate projects for the connected wallet and a last indexed block. It never supplies current status alone. New proposal/acceptance events are queried from prefix+1 through the account snapshot block. If the prefix is unavailable, invalid, mismatched, or newer than the pinned block, discovery falls back to a chunked replay from coordinator deployment. An incomplete replay stays partial, never a complete empty result.

## 4. Files changed / completed

- `frontend/src/blockchain/reviewDiscovery.ts`: reuse verified D3 candidate prefix; preserve generic live-tail scans, canonical cursor checks, normalized dedup, deterministic ordering, and bounded hydration.
- `frontend/src/blockchain/reviewDiscovery.test.ts`: verified-prefix/tail, future-cutoff, incremental-head, and beyond-first-window tests.
- `frontend/src/features/reviewer/ReviewerInvitations.tsx`: automatic bounded continuation and read-only recovery; pending/active/history sections; loading/partial/error/empty states; technical lookup; avoid global-empty wording on a paginated subset.
- `frontend/src/features/reviewer/ReviewCards.tsx`: display verified invitation title when available and full Project ID.
- `frontend/src/features/reviewer/ReviewDecisionCard.tsx`: display full Project ID in the active task.
- `frontend/src/features/reviewer/ReviewLifecycle.test.tsx`: reload, same-wallet stale-fetch protection, terminal section transition, and loading-state coverage; retained wallet/chain changes, manual lookup, acceptance, and focus recovery tests.
- `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.test.tsx`: update obsolete no-focus-refresh expectation to the required read-only recovery behavior; wallet permission requests remain absent.
- `frontend/scripts/reviewer-discovery-readonly.ts`: instrumented RPC-allowlisted live acceptance and decoded root-cause events.
- `frontend/scripts/reviewer-discovery-browser.cjs`: built-page read-only browser acceptance with a synthetic wallet that refuses signing and a strict RPC allowlist.
- This report and `docs/evidence/phase3-reviewer-discovery-2026-10-09/` verification artifacts.

No indexer source/schema, contract, deployment manifest, or historical snapshot/pin changes were required for this task.

## 5. Invitation discovery algorithm

1. Pin discovery to the refreshed account snapshot block and obtain its canonical hash.
2. Validate an existing cursor's account, height, and canonical hash; discard it on mismatch/reorg.
3. On a cold start, try the existing verified D3 history loader. Seed only proposal/acceptance projects attributed to this reviewer and start after its finalized cutoff.
4. Otherwise start at coordinator deployment. Query both indexed reviewer topics in inclusive chunks, shrinking ranges on provider rejection. Each invocation makes at most 20 event requests; the page automatically invokes the next batch until coverage is complete.
5. Ignore removed/unidentified logs; deduplicate lowercased project IDs and sort deterministically.
6. Hydrate up to ten candidate projects per display page, at most four concurrently, using the same pinned block. Recheck account attribution from current proposal/review/attempt state.
7. Recheck the pinned block hash before publishing results. Advance the cursor only with a successful result.
8. Render pending invitations, active accepted reviews, and previous decisions separately; preserve D3 canonical history and its explicitly labeled cutoff.

This scans from deployment only when a verified prefix is unavailable; it never scans genesis. Subsequent reads use the cursor's next block and rehydrate current state even if no new proposal arrives.

## 6. Indexer changes

**NOT REQUIRED.** `ReviewerIndex` already persists raw canonical logs and materializes reviewer-specific history. `projectReviewerHistory` already joins proposal, acceptance, decision, settlement/timeout, lock/release/slash, and reward events. Rebuild/replay, attribution, fork rejection, dedup, and namespace isolation remain covered by existing tests. No local DB mutation or migration was performed.

The static D3 snapshot remains unchanged at block 11,868,544. The dashboard now reuses this verified prefix and extends it with live discovery events; the history panel continues to state its own finalized cutoff.

## 7. Frontend state changes

- Pending: connected wallet is proposed reviewer and `invitationStatus` is pending.
- Active: accepted review state is 1 and the connected wallet is assigned reviewer.
- Historical: terminal state is at least 2; D3 history remains available separately.
- Loading: “Đang tải lời mời reviewer...” during account/discovery reads, without a complete-empty message.
- Empty: “Hiện chưa có lời mời hoặc đánh giá đang hoạt động.” only after complete coverage and settled reads on a nonpaginated result; paginated subsets use page-specific wording.
- Partial: “Đang dùng dữ liệu dự phòng; danh sách có thể chưa đầy đủ.” with automatic continuation and technical recovery controls.
- Error: actionable retry/technical lookup text; actions stay blocked for failed/stale reads.

Invitation cards show project title if verified metadata is available, full Project ID, Creator, reviewer, milestone ID, attempt, status, acceptance deadline, review deadline, collateral, and “Nhận đánh giá”. Active cards retain accepted status, deadline, evidence hash/link, and locked collateral. Manual lookup remains under “Công cụ kỹ thuật · tra cứu dự án”.

## 8. Reload / reconnect behavior

Cold mounts and browser reloads reconstruct candidates from the verified D3 prefix plus current tail; no manual Project ID or stored component state is necessary. Wallet/accountsChanged and chainChanged invalidate asynchronous reads and prepared actions. Focus/visibility and a 60-second interval trigger read-only refresh. Unmount cancels pending discovery; route return starts a fresh verified read. Generation checks prevent a late response from erasing newer results, including for the same account.

## 9. Tests and checks

- Focused frontend: **105 PASS** across discovery, lifecycle, cards, and reviewer page.
- Full frontend: **641 PASS**, 61 files.
- Indexer: **25 PASS**, 3 files.
- TypeScript / repository lint (`bun run lint`, which runs `tsc --noEmit`): **PASS**.
- Production build: **PASS**. Vite retains its bundle-size advisory.
- Diff whitespace check for touched implementation/tests: **PASS**.
- Live read-only discovery script: **PASS**.
- Built frontend Chromium acceptance: **PASS** — auto-discovery, empty manual input, reload, account switch away/back, attempt, deadline, and locked collateral.

Requirement mapping:

| Required behavior | Evidence |
| --- | --- |
| Open invitation without Project ID | Lifecycle/dashboard/card tests and generic RPC proposal-topic tests. |
| Active review without Project ID | Live script and production-build browser check. |
| Reload/reconnect recovery | Remount test, live browser reload, focus recovery, wallet/chain invalidation tests. |
| AccountsChanged / unrelated account | Lifecycle generation/filter tests and live browser switching away/back. |
| Dedup / deterministic paging | Discovery duplicates, continued-window tests, indexer replay tests. |
| Stale result cannot overwrite newer state | Changed-account and same-account delayed-result tests. |
| Pending -> active | Existing mocked acceptance lifecycle test; no live acceptance invoked. |
| Terminal -> historical | New terminal section test and unchanged D3 event/history tests. |
| Manual technical lookup | Valid Project ID link test, without any write. |
| Invitation outside initial scan | Explicit 21,050-block reproduction and automatic-continuation lifecycle test. |
| D3 regression | Full frontend includes canonical history/gateway/panel tests; all indexer tests pass. |
| Live fixture remains read-only | RPC and wallet allowlists, method traces, no signer/transaction calls. |

Existing shared wallet browser harness was attempted and could not start because it hardcodes a removed `/tmp/trustlaunch-project-c-browser` Playwright installation. This setup failure is recorded in `shared-browser-check.txt`. The new targeted browser check ran successfully with isolated tooling/libraries in `/tmp`; repository dependencies were not changed. Historical local Anvil browser scripts require separate fixture files and write scenarios and were not presented as current live acceptance.

## 10. Read-only D2-M verification

See [decoded live evidence](evidence/phase3-reviewer-discovery-2026-10-09/live.json), [browser evidence](evidence/phase3-reviewer-discovery-2026-10-09/browser.json), and [built-page screenshot](evidence/phase3-reviewer-discovery-2026-10-09/active-review.png).

- Reviewer: `0x87Dd4D01056B295dEAe4396d8A7603175361A270`.
- Automatically discovered project: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`.
- Review: `0x3ddd841ff3ec425b32656ec42c403e1764d40d32b10ad2a2343e89d51ce76ef5`.
- State: **1 — active / accepted**.
- Attempt: **1 / 2**, milestone ID **0**.
- Review deadline: **1791674844**, **2026-10-10 23:27:24 UTC**, **2026-10-11 06:27:24 UTC+07:00**; browser display was checked against this value.
- Collateral: **100,000,000 token units = 100 mUSDC**, lock state **1**.
- Evidence hash: `0x13c7525506a5d16023f2ac345ea13d913aaeb054ebdba836c0c12cb1c3b0ee84`.
- Browser manual Project ID input stayed empty. Switching to an unrelated wallet removed the active task; switching back restored it automatically.

The live script invokes the same discovery/hydration as the page. Its fixture ID is used only to assert the result **after generic wallet discovery**, not to seed candidates. Browser acceptance similarly asserts a generically discovered task. Application discovery contains no D2-M identifier or reviewer hardcode.

Observed RPC methods: `eth_chainId`, `eth_blockNumber`, `eth_getBlockByNumber`, `eth_getCode`, `eth_call`, `eth_getLogs`. Browser wallet methods: `eth_accounts`, `eth_chainId`. **Live transactions 0; wallet signatures 0; contract changes 0; deployments 0; D2-M mutations 0.** No approve/reject/timeout/accept/finalize/claim button was activated in live checks.

## 11. Limitations

- This implementation is local and **not deployed**. Production remains unchanged until a separate deployment task.
- Public RPC outages can yield explicit error/partial state; no system can establish complete live coverage without a working canonical source. Range reduction, bounded continuation, retry, and technical lookup remain available.
- A missing/invalid D3 prefix requires the slower deployment-to-head replay. The current pinned prefix avoids this on the canonical deployment. Future growth can be addressed by the existing snapshot generation workflow; this task does not republish history.
- Candidate project cards are paginated ten at a time; complete-empty wording is not applied globally to one page of a larger set. D3 historical activity remains bounded by its published finalized cutoff.
- Browser acceptance uses a synthetic already-authorized wallet to expose the specified public address; it does not control, connect, sign with, or mutate the human wallet.
- The older shared browser harness could not run in its original environment; targeted real Chromium acceptance and the full component/integration suites passed instead.

## 12. Decision

**PASS** for the reviewer invitation auto-discovery implementation and read-only current D2-M acceptance. All requested frontend/indexer/type/build checks pass. The historical shared browser environment limitation is explicit; targeted built-page browser acceptance passed. No live write or deployment occurred.

NEXT: Continue Phase 3 non-time-dependent acceptance work while the D2-M timeout clock continues running, as a separate task. This task stops after this report.
