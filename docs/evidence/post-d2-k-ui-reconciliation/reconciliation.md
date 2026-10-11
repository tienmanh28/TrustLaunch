D2 POST-FINALIZATION UI RECONCILIATION = PASS

Root cause

The project page had independent escrow and reviewer React snapshots. SepoliaEscrowPage.refresh updated setSnapshot(next) locally and onSnapshotReady only notified the parent that a read completed. ProjectReviewerPanel.refresh instead used readProjectReview(..., accountSnapshot?.blockNumber), permanently selecting the pre-finalization wallet snapshot until that account was read again. The escrow refresh button did not refresh that panel. Refresh live Registry changed only Registry identity, with no lifecycle state fields; the unchanged escrow config did not trigger a fresh escrow read.

The independent pre-fix wiring reproduced all six regression failures. The same tests passed with coordinated wiring. A clean production load before the fix already showed Completed/Released: this bug depends on retained snapshots and refresh sequencing, rather than an incorrect contract enum.

Source audit

- Registry/readCachedProject contain immutable project identity and metadata, not actionable lifecycle state.
- SepoliaEscrowPage initializes from a session cache, gates actions until a fresh gateway read, and rejects backwards blocks. Its summary, milestone list, evidence status, action eligibility and creator credit use its snapshot directly; currentMilestone is derived on each render, without a separate memo.
- ProjectReviewerPanel had its own independent ProjectReviewSnapshot, pinned to the retained account snapshot. The decision/timeout/proposal/budget widgets all consumed that separate object. Budget terminal eligibility uses raw projectState 2/3 correctly.
- readProjectReview pins its escrow, coordinator and account contract reads to one selected block. The stale block selection came from the component, not RPC caching; configured clients have cacheTime 0 and RPC pooling shares only in-flight reads.
- HistoricalProject uses a separate replay snapshot and cannot write lifecycle state into the escrow or reviewer snapshot. Its state labels now explicitly say Historical; late replay reads remain history only.

Fix

The fresh escrow snapshot and freshness status now coordinate the project page. Reviewer current-state reads are pinned to that block and must agree on project state, milestone index and milestone state. All three refresh paths update the escrow and dependent reviewer widgets. Account changes/reviewer receipt readbacks also request an escrow refresh. Pending/failed shared reads hide stale reviewer controls; late or backwards responses cannot restore old eligibility. No D2-specific values were added to runtime code.

Regressions

Six integration tests cover reviewer/escrow/Registry refreshes across Approved -> Released and Active -> Completed, all current widgets using the escrow block despite an old wallet snapshot, creator credit of 1 mUSDC, budget close eligibility, late historical data and reviewer responses, mocked finalization receipt readback, and failure/retry behavior. The mocked transaction test sends no real transaction.

Validation

Frontend: 442 tests across 47 files passed. Indexer: 7 tests across 2 files passed. Regression suite: 6 passed. Typecheck passed. Repository lint command (tsc --noEmit) passed. Production build passed.

Local built frontend and production were checked using real Sepolia RPC reads. Browser audits block all signing and transaction methods. Creator eligibility was checked with an explicitly simulated read-only account provider allowing only eth_accounts/eth_chainId; no real wallet connection was requested. A separate clean wallet-free production audit passed. Each audit verified fresh load and all three refresh paths, matching escrow/reviewer block numbers, Completed, Released, 1 mUSDC creator credit, available 10 mUSDC, reserved 0, no active review, and correct budget terminal eligibility.

Deployment

Existing Cloudflare Pages project: trustlaunch. Production branch: main. Deployment version: 1a8c7630-60f2-4359-9e1e-b0c7ef7023d2. Production: https://trustlaunch.pages.dev. See deployment-list.txt and production-browser.json.

Contracts, ABI semantics, deployed addresses, transaction/preflight logic, economics, and indexer semantics were not changed by this fix. No withdrawal, reward claim, budget close, or budget refund was performed.

Production HTML and all four relevant JavaScript assets match the local build byte-for-byte. Fresh postdeployment contract readback at block 11865844 confirmed projectState 3, milestone state 5, creatorWithdrawable 1000000, totalCreatorWithdrawn 0, reviewer credit 10000000, and budget closed false / available 10000000 / reserved 0 / refundable 0.

STATE-CHANGING TX: 0
WALLET SIGNATURES: 0
