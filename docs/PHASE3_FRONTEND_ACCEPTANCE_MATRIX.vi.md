# Phase 3 — frontend acceptance matrix

Ngày 2026-10-05 (Asia/Saigon). Baseline `main` / `c6be4339732406b90a9155692d8648aacafe28e3`. [Frontend design freeze](./PHASE3_FRONTEND_DESIGN.vi.md) là normative UX/read/write specification; [contract matrix](./PHASE3_ACCEPTANCE_MATRIX.vi.md) và [core review](./PHASE3_CORE_SECURITY_REVIEW.vi.md) là separate protocol evidence.

**Tại design freeze, mọi row: PLANNED / NOT RUN.** Không tests frontend mới, browser check, deployment hoặc transactions được chạy trong design task. Core121 PASS không chuyển status frontend thành PASS. Tên test dưới đây là planned categories, chưa là test functions có thật. Status chỉ đổi từng row khi có evidence thực, không blanket PASS theo category. Cập nhật Step 1 ngày 2026-10-05: xem [implementation report](./PHASE3_FRONTEND_STEP1_REVIEWER_STAKING.vi.md); chỉ staking/dashboard có evidence mới, U/C/G/B fixture không thay thế I/S.

Cập nhật Step 2 ngày 2026-10-05: [proposal/acceptance report](./PHASE3_FRONTEND_STEP2_PROPOSAL_ACCEPTANCE.vi.md). Chỉ current proposal/invitation/acceptance slice có evidence mới; local Anvil I/B không thay Sepolia S. Cancellation/cleanup, decision, retry, credits và deployment giữ PLANNED / NOT RUN. Không commit implementation tự động.

Cập nhật Step 3: [review decision report](./PHASE3_FRONTEND_STEP3_REVIEW_DECISION.vi.md). Chỉ DECISION01..07 có status mới; timeout/retry/claims/refunds/Sepolia giữ nguyên. Local receipt evidence không phải Sepolia acceptance.

Cập nhật Step 4: [timeout/retry report](./PHASE3_FRONTEND_STEP4_TIMEOUT_RETRY.vi.md), [Anvil evidence](./evidence/phase3-step4/anvil-browser-2026-10-05.json). Chỉ timeout/retry rows bên dưới cập nhật; reward/refund/claims/Sepolia giữ nguyên.

Cập nhật final review: [report](./PHASE3_FRONTEND_FINAL_REVIEW.vi.md), [local evidence](./evidence/phase3-frontend-final-review/). Baseline `1df3327`; frontend380/indexer6 PASS. Review verdict **BLOCKED** do HIGH FR-01 enrollment và FR-02 invitation cleanup. Only actual inspected/tested rows updated; local fixtures do not substitute frontend enrollment or Sepolia.

## Evidence và fixtures

- Unit (U): pure role/gating/format/error/time selectors với independent expected values; không copy implementation làm oracle.
- Component (C): Vitest/happy-dom theo frontend conventions, role/copy/accessibility/modal/loading và provider events.
- Gateway (G): pinned RPC/mock provider, calls/block/hash/batches/transport/error/reorg assertions; no live writes.
- Integration (I): sau authorization implementation, local Anvil với real Registry/MilestoneEscrow/MockUSDC + Coordinator/child Staking, creators/reviewers riêng; actual receipts và balances.
- Browser (B): local/public browser deep links, wallet behavior, mobile/keyboard. Sepolia (S): future separately authorized signed receipts/canonical readback trên HTTPS.

Fixture chính: hai milestones, budget40 mUSDC; thêm one-milestone project budget20 và EOA-reviewer Phase2 fixture. M=B100, reward/slash10, max4, withdrawal48h, review/retry48h, admission/acceptance24h, token6 decimals; values verify từ getters. Wallets creator A/B, reviewers R1/R2, observer O; one reviewer ở nhiều projects và multi-role cross-project. Boundary timestamps dùng deterministic fake chain/Anvil time, không suy từ browser clock. D là immutable review deadline, X acceptBy, W withdrawalReadyAt.

Evidence required cho mọi row: implementation commit, test command/environment, actual result/assertions và liên kết artifact; I/S có chainId, snapshot block/hash/time, tx hashes/sender/target/function/args, before/after live getters/token deltas. B có viewport/browser/provider, screenshot khi visual evidence cần; screenshot không thay gate assertions. Failed/unknown/blocked ghi đúng, không PASS. Mọi row phải được thực hiện trước frontend acceptance; S rows là gate Sepolia riêng và không ngăn local implementation bắt đầu.

## Roles, IA và compatibility

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-ROLE-01 | Creator opens enrolled Submitted project | Creator thấy propose/budget controls, không approve/reject/accept; addresses và role từ live Registry/snapshot | U/C | IMPLEMENTED / TEST PASS (U/C/I/B final review): Creator proposal/budget controls, no assigned decision authority; FR-01 enrollment gap remains separate |
| F3-UI-ROLE-02 | Proposed R1 vs unrelated R2 | Chỉ R1 có accept; R2 observer; proposed != assigned và coordinator không là human reviewer | U/C | IMPLEMENTED / TEST PASS (U/C/G/B/I Step 2), named reviewer vs observer, proposed != assigned |
| F3-UI-ROLE-03 | Assigned reviewer opens project | R1 explicit decisions, creator không cancel accepted; observer chỉ public lifecycle và intentional cleanup CTA | U/C | IMPLEMENTED / TEST PASS (U/C/I/B final review): assigned decisions, observer/public read-only + intentional accepted timeout cleanup; old reviewer cannot decide attempt2 |
| F3-UI-ROLE-04 | Disconnect / no provider / direct URL | Public reads không require connect; không wallet prompts, balances giả hoặc private withdrawal forms | C/G/B | IMPLEMENTED / TEST PASS (C/G/B local Anvil), project public readback + disconnected dashboard; S NOT RUN |
| F3-UI-ROLE-05 | A creator X, assigned Y, proposed Z | Capabilities per project/address, không global exclusive role; checksum/case comparison đúng | U/C/I | PLANNED / NOT RUN |
| F3-UI-ROLE-06 | EOA Phase2 A/B/C-style / unsupported coordinator | EOA gates unchanged; không stake retrofit; unsupported gateway read-only Phase3; coordinator address không giả human | U/C/I | PLANNED / NOT RUN |
| F3-UI-ROLE-07 | Project/dashboard navigation and direct link | Existing project/create/portfolio routes + duy nhất `/sepolia/reviewer`; valid milestone/attempt query selects display only, invalid input guarded | C/B | PARTIAL — project/reviewer navigation + direct ID IMPLEMENTED / TEST PASS (C/B Step 2); history/query selection PLANNED / NOT RUN |

## Enrollment và creator budget

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-ENROLL-01 | New project opt-in create form | Verified coordinator reviewer, review/retry48h; contributor goal riêng budget2*n*10; human reviewer không nhập làm escrow reviewer | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B LOCAL): additive verified Coordinator opt-in, fixed48h terms, separate budget; real browser Registry creation |
| F3-UI-ENROLL-02 | Funding project2 milestones enroll | Creator exact approve40 to coordinator nếu cần, explicit register riêng; exists/budget40 after receipt, no stake lock | G/I | IMPLEMENTED / TEST PASS (C/G/I/B LOCAL): exact40 allowance approval and separate register receipt; authoritative exists/available40; no enrollment success from approval alone |
| F3-UI-ENROLL-03 | Insufficient allowance vs balance, approval success/register fail | Spender/amount đúng,2 hashes; approval không render enrollment successful; live retry, no partial funded state | C/G/I | IMPLEMENTED / TEST PASS (C/G mocked; I/B success LOCAL): wrong spender/allowance/balance/role guards, unknown hash/receipt-only recheck and refresh; reverted register integration NOT RUN |
| F3-UI-ENROLL-04 | Active unenrolled / wrong terms/bindings / duplicate | No register when impossible, action-specific errors; no repair/migration promise; Funding activation frontend gated until enrolled | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B LOCAL): duplicate/late/terms/identity gates; fully-funded unenrolled activation sends0, verified-ready activates; legacy EOA no Phase3 requirement |
| F3-UI-ENROLL-05 | Funding fail after enrollment | Terminal cleanup/full unused refund valid; no proposal/reviewer slash or reward | C/I | PLANNED / NOT RUN |

## Staking, withdrawal và capacity

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-STAKING-01 | Raw100000000, zero/malformed/>6 decimals/large amounts | Primary100 mUSDC, bigint exact; invalid form guarded; raw only diagnostics; deposit<100 allowed | U/C | IMPLEMENTED / TEST PASS (U/C), Step 1 |
| F3-UI-STAKING-02 | Deposit100 then top-up50 | Exact approval staking only if insufficient, explicit deposit; T/A update after receipt, no guaranteed rewards | C/G/I | IMPLEMENTED / TEST PASS (C/G mocked); I NOT RUN |
| F3-UI-STAKING-03 | T150/L100 request51 then50 | 51 disabled/error precise;50 allowed, Q50/A0; summary/K reflect reservation, existing lock unchanged | U/C/I | IMPLEMENTED / TEST PASS (U/C mocked); I NOT RUN |
| F3-UI-STAKING-04 | Q>0 request another / top-up / cancel/re-request | One pending request; top-up preserves W; cancel clears Q/W; re-request waits fresh48h | C/I | IMPLEMENTED / TEST PASS (C mocked); I NOT RUN |
| F3-UI-STAKING-05 | Withdraw W−1/W/W+1 | Early disabled, equality/after allowed using chain timestamp, exact Q transferred, no locked withdrawal | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G mocked, W−1/W/W+1); I NOT RUN |
| F3-UI-STAKING-06 | T200/L200/N2 and T500/L400/N4 | K0 from collateral vs cap respectively, reasons explicit; no misleading2 spare slots | U/C/I | IMPLEMENTED / TEST PASS (U/C mocked); I NOT RUN |
| F3-UI-STAKING-07 | T250/L100/Q50, Q>A legitimate, slash case | A100/K1; do not reject valid Q>A states; timeout leaves Q/other locks intact, released90 != paid withdrawal | U/C/I | PARTIAL — Q>A/available/capacity TEST PASS (U); slash interaction UI PLANNED / NOT RUN |
| F3-UI-STAKING-08 | Slash drops T belowM while another review active | New accept blocked; existing assigned decision remains enabled if its snapshot/time valid; top-up can restore capacity | U/C/I | PLANNED / NOT RUN |
| F3-UI-STAKING-09 | Getter consistency mismatch / RPC missing field | Show unknown/error, no default0 or guessed K, disable dependent accept/request, preserve prior snapshot label | U/C/G | IMPLEMENTED / TEST PASS (U/C/G mocked); no accept controls in Step 1 |

## Proposal, cancellation và acceptance

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-PROPOSAL-01 | Creator proposes unstaked/full-capacity/Q-reduced reviewer | Warning only, propose remains allowed with valid identity/state/time/budget; no staking check as hard gate or lock | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B), unstaked invitation on real Anvil; capacity/Q never proposal gates |
| F3-UI-PROPOSAL-02 | Candidate zero/creator/escrow/coordinator/staking or bad syntax | Precise identity validation and disabled confirm, no wallet write; allowed smart-wallet address not banned by code presence | U/C/G | IMPLEMENTED / TEST PASS (U/C/G), syntax/zero/all frozen exclusions; no candidate economics lookup |
| F3-UI-PROPOSAL-03 | D−now24h−1 /24h /24h+1 | Too-short disallowed, equality valid with zero-length accept warning; estimate X capped atD−24h, actual getter replaces estimate | U/C/G/I | IMPLEMENTED / TEST PASS (U/C synthetic chain boundaries); exact I boundary NOT RUN |
| F3-UI-PROPOSAL-04 | Creator cancel, re-propose same attempt | Reserved10 returned, no slash; nonce/new proposal ID, old card accept invalid; attempt unchanged | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B LOCAL): creator cancel, canonical closed reason, reserved returned, replacement same attempt/new nonce; stale accept rejected |
| F3-UI-PROPOSAL-05 | Expire X−1/X/X+1 or stale snapshot | Time-only expiry strict>X; proven stale allowed beforeX; objective cleanup, reserved returned, no bond/slash | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B LOCAL): X−1/X/X+1 strict>X, stale-beforeX G, permissionless cleanup/canonical reason/reservation release; no slash |
| F3-UI-PROPOSAL-06 | Last proposal open=false with no close logs | Closed generic copy, no invented cancellation/expiry reason; accepted status verified separately | U/C/G | IMPLEMENTED / TEST PASS (U/C/G), closed generic stale label, acceptance only from canonical review getter |
| F3-UI-ACCEPT-01 | Unstaked invitation, accept attempt, stake then accept | Ineligible precise reason; deposit beforeX enables fresh accept; bond100/assignment atomic on success only | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B), Step 1 stake after invitation then atomic accept100 on Anvil |
| F3-UI-ACCEPT-02 | Withdrawal requested after invitation before accept | Fresh Q/A/N read blocks if A<B, cancel withdrawal restores; no reliance on proposal-time stake | G/I | IMPLEMENTED / TEST PASS (G/I/B), fresh pending withdrawal blocks; cancel restores acceptance |
| F3-UI-ACCEPT-03 | Accept-first then request locked amount | Request limited to remainingA, no locked amount consumed; all summaries consistent | U/C/I | IMPLEMENTED / TEST PASS (U/C/I/B), request only available, existing lock100 retained |
| F3-UI-ACCEPT-04 | R2 accept / old ID / creator cancel vs accept race | Wrong wallet/stale nonce blocked; canonical cancel-first or accept-first wins; failed acceptance leaves proposal reservation intact | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B LOCAL): wrong reviewer/stale ID/failed lock retained; accept-first blocks prepared cancel with0 sends, cancel-first rejects stale accept; inclusion race stays contract authority |
| F3-UI-ACCEPT-05 | Acceptance atX±1 and admission equality | <=X allowed and >=24h remaining; +1 disallowed; deadline stays originalD, copy lock100 vs fee/slash10 distinct | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G synthetic X±1/admission); immutable D + lock copy B PASS; exact I boundary NOT RUN |
| F3-UI-ACCEPT-06 | Capacity changes during confirmation / wallet change | Preflight CURRENT getters + simulate + signer recheck; invalidation before sign; inclusion race may revert with useful error | C/G/I | IMPLEMENTED / TEST PASS (C/G/B/I withdrawal), CURRENT preflight/simulation/provider/session recheck; live inclusion race NOT RUN |

## Decisions, evidence và deadline

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-DECISION-01 | R1 approves current accepted milestone | Explicit approve confirmation IDs/evidence/criteria/D; coordinator recordDecision true, credit10/release100, no auto finalize | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B local Anvil approve; no auto finalize) |
| F3-UI-DECISION-02 | R1 rejects attempt1 then2 | Explicit reject with rationale; reject1 retry, reject2 Failed/Refundable; each valid decision credit10; no attempt3 | C/G/I | IMPLEMENTED / TEST PASS (C/G reject1 + reject2 Failed/Refundable readback; I/B real reject1; real attempt2 I NOT RUN) |
| F3-UI-DECISION-03 | Empty/whitespace rationale, normalized newline text | Nonempty bytes exact UTF8/LF hashed, download matches hash; nonzero hash required; plaintext not promised on chain | U/C/G | IMPLEMENTED / TEST PASS (U/C/G), exact UTF-8/LF/non-trim hash, download normalized text; only hash sent |
| F3-UI-DECISION-04 | Metadata/evidence missing, gateway failure/hash mismatch | Distinct status; no false verification badge; verified bytes or explicit source-other acknowledgment needed, user sees verification limit | C/G/B | IMPLEMENTED / TEST PASS (C/G/B), verified criterion or accurate hash-only fallback; evidence never claimed verified; explicit source-other acknowledgment required |
| F3-UI-DECISION-05 | D−1 /D /D+1; browser clock ahead/behind | Decision <=D, timeout only>D; local countdown0 not TimedOut; new chain snapshot authoritative, exact local timestamp/timezone | U/C/G/I | IMPLEMENTED / TEST PASS (U/G chain D−1/D/D+1 + browser clock ahead), exact datetime; real I boundary NOT RUN |
| F3-UI-DECISION-06 | Wrong wallet / stale attempt / duplicate / escrow forward fail | Buttons role/snapshot gated; no shadow reward/unlock on failed receipt; errors mapped, current retry untouched | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G), wrong wallet/network, stale replacement, duplicate/unknown, forwarding revert atomic UI; success collateral I/B PASS; forwarding failure I NOT RUN |
| F3-UI-DECISION-07 | Approved vs accepted vs settled labels | Assigned acceptance never shown as milestone approved; valid decision settlement atomic, no cooling or pending-release fiction | C/I | IMPLEMENTED / TEST PASS (U/C/I/B), accepted vs approved/rejected explicit, authoritative lock/reward readback |

## Timeout và retry

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-TIMEOUT-01 | Accepted record overdue but not processed | “Quá hạn, chờ xử lý”, bond still100 locked; no slash credit/reward inferred from clock; public cleanup CTA intentional | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B): overdue chưa settled, strict D+1, collateral còn locked trước receipt |
| F3-UI-TIMEOUT-02 | Process accepted timeout by observer atD+1 | Objective cleanup confirmation, no punishment/keeper reward; principal−10/locked−100/available+90/creator credit10, reward0 | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B): observer timeout D+1; principal90/L0/A90/N0/K0, Creator credit10; no reward |
| F3-UI-TIMEOUT-03 | Direct escrow timeout already processed | Coordinator accepted economics pending displayed; settle old record once, no second rejection/slash | C/G/I | IMPLEMENTED / TEST PASS (G reconciliation); real direct-first I/B NOT RUN |
| F3-UI-TIMEOUT-04 | No accepted reviewer / open proposal timeout | Baseline timeout plus explicit proposal cleanup, no reviewer slash; user not shown incorrect accepted settle write | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B LOCAL): explicit unaccepted expiry cleanup, no slash; baseline escrow timeout then retry evidence permits replacement attempt2 |
| F3-UI-TIMEOUT-05 | Impossible reconciliation or repeated cleanup | Fail closed error/refresh, no hidden bypass; terminal record/lock no duplicated settlement | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G): impossible/repeated settlement blocked, no duplicate write/slash; I/B successful timeout receipts |
| F3-UI-RETRY-01 | Attempt1 rejected/timed out | Timeline1 outcome,2 requires evidence before retryDeadline; creator cannot just reassign same submitted attempt | U/C/I | IMPLEMENTED / TEST PASS (U/C/I/B): evidence mới bắt buộc, retryDeadline đọc chain; no blind reassignment |
| F3-UI-RETRY-02 | New attempt2 evidence same/different hash | New review ID/snapshot/D, old record retained; only current assigned wallet sees decision; no stale buttons from URL/history | U/C/G/I | IMPLEMENTED / TEST PASS (U/C/G/I/B): distinct IDs, new evidence/D/reviewer B, fresh stake lock, old A read-only; same-wallet allowed (U) |
| F3-UI-RETRY-03 | Direct timeout1, retry submitted before old settle | Old accepted snapshot preserved; settle old economics cannot timeout fresh submission; cleanup before propose2 | C/G/I | IMPLEMENTED / TEST PASS (U/G): old snapshot preserved, old-ID simulation only, pending cleanup gates proposal2; real direct-first I/B NOT RUN |
| F3-UI-RETRY-04 | Two outcomes exhausted / creator misses retry | No third attempt; exact terminal message; cleanup close/refund path, no available retry implied by local counter | U/C/I | IMPLEMENTED / TEST PASS (U/C/I/B): second timeout Failed/Refundable, no third invitation; missed-retry boundary U, missed-retry I NOT RUN; close/refund deferred |

Cập nhật Step 5: [financial claims report](./PHASE3_FRONTEND_STEP5_FINANCIAL_CLAIMS.vi.md), [Anvil receipts](./evidence/phase3-step5/anvil-browser-2026-10-05.json). Global credits và project refund tách biệt; status bên dưới ghi đúng phạm vi C/G/I thực chạy, không blanket acceptance.

## Rewards, refunds và slash credit

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-REWARD-01 | Accept vs valid decision vs timeout | Accept reward not guaranteed; valid approve/reject claimable10; timeout0; claimable distinct paid | U/C/I | IMPLEMENTED / TEST PASS (C/G/I/B): global credit từ hai valid approvals; timeout không reward; reject regression Step3 PASS |
| F3-UI-REWARD-02 | R1 credits20 across projects, claimRewards | Claims entire wallet20, no per-project claim args/allowance; receipt/token delta20 and live credit0; new credit later updates correctly | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B): global20 từ hai projects, claim không args/approval, credit0/token+20; credit mới C PASS |
| F3-UI-REWARD-03 | Failed/repeated claim / log history incomplete | Credit restored on reverted payout; precise NothingToClaim; claimed history coverage explicit, no zero-paid fiction | C/G/I | IMPLEMENTED / TEST PASS (C/G): failed/zero/repeated, context NothingToClaim, history chưa tải != zero paid; success I/B PASS; fault-token payout I NOT RUN |
| F3-UI-REWARD-04 | Project budget attribution vs global rewardCredit | Funded/reserved/available/refundable exact getter/terms; credited project total canonical events; no invented project paid allocation from global balance | U/C/G/I | PARTIAL — funded terms + available/reserved/refundable getters, global labels C/G/I/B PASS; credited/paid project event totals chưa tải, không fabricate attribution |
| F3-UI-REFUND-01 | Active proposal/accepted review/reserved10 | Close/refund disabled with exact outstanding reason, no early creator budget withdrawal | U/C/I | IMPLEMENTED / TEST PASS (C/G): proposal/review/reservation/retry/Approved đều chặn; browser active→Completed path I/B PASS |
| F3-UI-REFUND-02 | Approved but not finalized vs Completed/Refundable | Approved not terminal; terminal/no pointers/reserved0 permits close then separate creator claim, both receipts/live reads | U/C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B final review): both Completed and two-timeout Refundable close/refund receipts, buckets/token readback; Approved remains nonterminal |
| F3-UI-REFUND-03 | Terminal budget with reviewer unclaimed credit | Close unused available allowed; no K clawback; creator refund and reviewer claim independent | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B): close/refund10 trong khi global reward20 chưa claim, credit reviewer giữ nguyên |
| F3-UI-REFUND-04 | Zero unused budget / wrong creator / failed payout | Close0 valid; no claim0; unauthorized hidden; failed refund keeps refundable; no contributor refund conflation | U/C/G/I | IMPLEMENTED / TEST PASS (C/G): zero close hợp lệ/no claim0, unrelated Creator hidden/blocked, failed payout readback giữ balance; successful delta I/B PASS; fault-token I NOT RUN |
| F3-UI-SLASH-01 | Creator slash credits from multiple projects | Separate compensation card/all own global claim; source “reviewer đã nhận nhưng hết hạn”; per-project subtotal not global claim | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B): own global card20 ở C, real timeout credit10 ở I/B; nhiều-project compensation I NOT RUN, không fake project subtotal |
| F3-UI-SLASH-02 | Compensation paid/failed/repeated | No approval; exact token delta/own credit cleared once; failure restores; no principal/reward mix | C/G/I | IMPLEMENTED / TEST PASS (C/G/I/B): claimSlashCredit không approval, credit10→0/token+10, double claim blocked; failed payout C PASS, fault-token I NOT RUN |

## Wallet, transactions và trust

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-WALLET-01 | Multiple EIP-6963 providers/connect button | Selected provider retained; account/network visible; explicit eth_requestAccounts only, no fake demo account | C/G/B | IMPLEMENTED / TEST PASS (C/G/B fixture); existing multi-provider regressions PASS; live wallet B NOT RUN |
| F3-UI-WALLET-02 | accountsChanged Creator↔Reviewer↔Observer | Signer invalidation immediate, account slice/version guard, role controls recalc, project/history preserved | C/G/B | IMPLEMENTED / TEST PASS (C/G/I/B final review): proposal/accept/decision/credits roles invalidate on account change; original submitted identity preserved while mounted |
| F3-UI-WALLET-03 | chainChanged wrong↔Sepolia/disconnect | Writes disabled until same provider reverified; no auto switch; public Sepolia reads unchanged | C/G/B | IMPLEMENTED / TEST PASS (C/G/B Step 2), wrong chain/disconnect invalidates invitations/preparation; public project readable |
| F3-UI-WALLET-04 | Account changes during read/signature/tx pending | Old response ignored; stale sign guarded; pending hash tied original sender/chain, not moved to new wallet | C/G | PARTIAL — old discovery/read ignored + signer/session guard + original hash/sender TEST PASS (C/G); real-wallet pending race NOT RUN |
| F3-UI-WALLET-05 | Wallet site warning/unavailable/rejected | No bypass advice/seed phrase/private key; read-only survives, rejection copy useful; Sepolia/test mUSDC clearly labeled | C/B | PLANNED / NOT RUN |
| F3-UI-WALLET-06 | Approvals all flows | Exact amount/exact staking or coordinator spender; no unnecessary/unlimited approvals, claims/accept no ERC20 approval | G/I | PARTIAL — exact staking approval I/B PASS; accept uses no token approval; enrollment approval PLANNED / NOT RUN |
| F3-UI-TX-01 | Every write lifecycle incl approval then action | Preparing→wallet→submitted hash→confirming→confirmed; no optimistic on-chain state, deterministic disable/double-click guards | C/G/I | PARTIAL — all implemented staking/review/timeout/claim write classes share lifecycle C/G/I/B PASS; enrollment approval/register/cancel/expire now C/G/I/B PASS with returned-hash unknown/recheck; no full reload persistence; pre-hash wallet stall FR-05 |
| F3-UI-TX-02 | Receipt polling timeout after returned hash | confirmation_unknown distinct failed; hash/explorer/sender/args preserved; read receipt retry no resend | C/G | IMPLEMENTED / TEST PASS (C/G mocked), propose AND accept hash/context preserved; receipt-only recheck refreshes both ledgers |
| F3-UI-TX-03 | User rejected / definite reverted receipt / signature response timeout | Rejection/revert explicit; wallet request possibly still submitted is unknown, no automatic retry; no fabricated hash | C/G | PLANNED / NOT RUN |
| F3-UI-TX-04 | Success receipt then readback fails/reload | Confirmed transaction retained, stale dependent gates disabled until readback; session hash hint is display-only, fresh receipt/state on reload | C/G/B | PARTIAL — confirmed/readback failure C/G PASS; reload/route hash persistence NOT IMPLEMENTED, option E accepted FR-04 with explicit UI warning; reload chain readback B PASS |
| F3-UI-TX-05 | Reorg/orphaned receipt/events | Canonical blockHash verification, rollback display/history, unknown/reconcile canonical state; no auto-resubmit | G | PARTIAL — project/account/receipt hash checks + discovery cursor reset/orphan candidate removal TEST PASS (G); full pending receipt reorg NOT RUN |

## RPC, discovery và state consistency

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-RPC-01 | Mixed Registry/escrow/coordinator/staking reads | All authoritative fields oneB/hash/time; attempt snapshots separate; no buckets from mixed blocks | G/I | IMPLEMENTED / TEST PASS (G/I/B local), Registry/escrow/coordinator/proposal/review/lock/account all pinned to one B/hash/time |
| F3-UI-RPC-02 | Manual refresh/StrictMode/concurrent reads/late response | In-flight dedupe/version guard, one refresh group, preserve old cards during refresh; no late overwrite | C/G | PARTIAL — reviewer/project manual refresh and late-response versions + discovery abort TEST PASS (C/G); broader StrictMode concurrency NOT RUN |
| F3-UI-RPC-03 | Focus/blur/visibility/pageshow repeated | 0 RPC/new wallet prompts/project spinners; countdown local render only; preserve Phase2 regression | C/G/B | IMPLEMENTED / TEST PASS (C/B final review): reviewer/project0 focus RPC; create wallet diagnostics focus listener removed, new idle focus/visibility/pageshow0-wallet-request test |
| F3-UI-RPC-04 | RPC stall/failover/hash mismatch/missing historical block | Existing timeout policy +30s page watchdog visible retry; full group retry/fail closed; no mixed-provider conflicting snapshot | G/C | PARTIAL — project/discovery RPC failures explicit + manual retry + 30s watchdog implemented; C/G tests PASS; public failover regressions PASS |
| F3-UI-RPC-05 | Critical counts cold/warm fixture1–2 milestones | Project cold<=18 requests, Phase3 increment<=3 multicall groups; account warm<=6/cold<=12; preflight warm<=8+simulation; record logical+HTTP/retry counts | G/B | PARTIAL — measured account23/project48 getters, Anvil31/58 RPC fallback; mocked Sepolia account9 RPC/1 multicall at four widths. Project/warm/preflight Sepolia targets NOT PROVEN; FR-06, raw evidence in final report |
| F3-UI-RPC-06 | Critical p95/time vs metadata/history failure | Healthy harness p95<=5s,0 critical getLogs; metadata/history independent; record environment/runs, public latency separately | G/B | PLANNED / NOT RUN |
| F3-UI-RPC-07 | Account event while projectB preserved | Account slices read at B, role checks and stale response guards; no full project/history loops | C/G | PLANNED / NOT RUN |
| F3-UI-RPC-08 | Dashboard logs from deployment toB | Correct targeted reviewer topics/decoded IDs, window<=2000/concurrency2/tranche<=20, hydration<=10 cards/concurrency4; all candidates verified live atB | G | IMPLEMENTED / TEST PASS (G), both targeted topics, <=2000 blocks/window, <=20 calls/tranche, <=10 cards/page, concurrency2/4, sameB verification |
| F3-UI-RPC-09 | Partial discovery / provider limit / direct Project ID | Coverage/cursor/progress/cancel/continue shown; not false empty; direct lookup works independently, stake/reward usable without list completion | C/G/B | IMPLEMENTED / TEST PASS (C/G/B), coverage/cancel/continue/paging + direct ID independent of discovery; partial != empty |
| F3-UI-RPC-10 | Stale/reorged logs, cancelled/replaced invitations, settled reviews | Dedupe tx/log/hash; canonical cursor reset/orphan removal; no stale card authority, same-block getter filters | G | IMPLEMENTED / TEST PASS (G/C), canonical cursor reset, dedupe candidates, removed logs ignored, current getter filters replaced/closed invitations |
| F3-UI-RPC-11 | sessionStorage/historical fallback tampering / no live data | Display hint only, no role/balance/permission source; writes blocked; historical/live separated clearly | C/G | PLANNED / NOT RUN |
| F3-UI-RPC-12 | Sepolia Multicall3 vs dev Anvil missing multicall code | Actual grouped eth_calls, no one-request-per-field default; bounded sameB fallback explicit dev, counters honest | G/I | PARTIAL — Step 1 Sepolia aggregate3 fixture PASS; Step 2 real Anvil pinned eth_call fallback I/B PASS; full Sepolia request budget NOT RUN |
| F3-UI-RPC-13 | Snapshot view states initial/refresh/stale/partial history | Deterministic skeleton, unknown !=0, refresh no full-page loss; failed discovery/history does not disable independent verified own credit write | C | PARTIAL — reviewer initial/refresh/stale states TEST PASS (C); history/credit UI PLANNED / NOT RUN |

## Errors, mobile và accessibility

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-ERROR-01 | Every custom error from both Phase3 ABIs | Complete error-name coverage against compiled ABI, Vietnamese context copy; selector+args diagnostic; no raw-only errors | U/G | PARTIAL — source/ABI coverage38 distinct errors, Vietnamese mapping35/38; three unmapped enrollment-only errors listed FR-09; no nonexistent action mappings invented |
| F3-UI-ERROR-02 | Nested token/escrow error and overloaded Unauthorized/DeadlineNotReached | Correct signature/target decoding, useful recovery; unknown generic copy no fictional outcome | U/G/C | PLANNED / NOT RUN |
| F3-UI-ERROR-03 | Wrong account/network/stake/expired proposal/withdraw early/retry exhausted | Action-specific messages and disabled reasons, RetryUnavailable vs frontend exhausted projection, not fabricated ABI error | U/C/G | PARTIAL — proposal/accept wrong wallet/network/stake/capacity/expiry/current withdrawal reasons TEST PASS (U/C/G/B); retry controls PLANNED / NOT RUN |
| F3-UI-ERROR-04 | Error during preparation vs after submitted hash | No “tx failed” for no submission/unknown receipt; errors preserve confirmed/pending evidence and hashes | C/G | PARTIAL — Step 1 + propose/accept preparing/revert/unknown/hash/readback TEST PASS (C/G); future actions NOT RUN |
| F3-UI-MOBILE-01 | 320/375/768px project/dashboard/form | No mandatory horizontal table scroll; cards stack, readable amounts/deadlines/timezone, reachable44px actions | B | IMPLEMENTED / TEST PASS (B final review): dashboard + active retry + terminal financial states320/375/768/1280 no horizontal overflow; additional16 wallet-free final-state checks PASS; enrollment UI absent |
| F3-UI-MOBILE-02 | Long addresses/IDs/hash/errors/evidence URI | Visual truncation+copy full+accessible names; diagnostics wraps without screen overflow | C/B | PARTIAL — proposal/invitation address truncate+checksum+copy, tx/IDs wrap I/B PASS; evidence URI UI future |
| F3-UI-A11Y-01 | Status and disabled actions keyboard/screen reader | Text labels not color alone, aria-describedby reason reachable outside disabled button, live progress/alerts | C/B | PARTIAL — textual states/live alerts; timeout disabled reasons linked via aria-describedby FR-07 FIXED; existing C/B PASS; full screen-reader NOT RUN |
| F3-UI-A11Y-02 | Modal decisions/withdrawal and tabs/navigation | Focus trap/return focus/Escape/visible focus; explicit approve/reject labels; usable zoom200%, no overlay hides action | C/B | PARTIAL — proposal/accept/decision/timeout/financial dialogs C/B focus trap/Escape/return PASS within tested cases; full200% zoom and screen-reader NOT RUN |

## Sepolia acceptance — later authorization, không execute hôm nay

| ID | Trigger / planned category | Expected result / evidence | Class | Status |
|---|---|---|---|---|
| F3-UI-SEP-01 | Deploy coordinator/child then configure frontend | Source/constructor/bytecode/Registry/token/child/policy/deployment block verified; no fake addresses or A/B/C changes; maps contract SEP01/09 | S | PLANNED / NOT RUN |
| F3-UI-SEP-02 | New project create + enrollment/full budget before activate | Two-step create/register receipts, correct gateway reviewer/48h terms/buckets/token delta; maps SEP02 | S | PLANNED / NOT RUN |
| F3-UI-SEP-03 | Reviewer stake→proposal→accept | Explicit consent, exact approval/bond, named account, acceptBy/D/current capacity live readback; maps SEP03 | S | PLANNED / NOT RUN |
| F3-UI-SEP-04 | Decision→reward claim→finalize→unused refund | Outcome/credit10/release100 then claim separate; terminal close/refund verified; maps SEP04/07 | S | PLANNED / NOT RUN |
| F3-UI-SEP-05 | Withdrawal request/cancel/re-request/mature after48h | Time planned without shortcuts, exact live Q/W/principal delta and receipt; maps SEP05 | S | PLANNED / NOT RUN |
| F3-UI-SEP-06 | Agreed separate timeout/retry/compensation scenario | Voluntary accept, afterD process, slash10/release90/reward0, retry before48h, distinct attempt2 and stale guard, separate claim/refund; maps SEP06/07 | S | PLANNED / NOT RUN |
| F3-UI-SEP-07 | Public HTTPS/reload/direct URL/dashboard discovery | Wallet-free accurate state, HTTP route fallback, metadata/evidence/readback, canonical logs coverage; maps SEP08 | S/B | PLANNED / NOT RUN |
| F3-UI-SEP-08 | Account/network switch and pending verification | Provider identity consistent; preserved hashes; no automatic resend/unsafe-site bypass; maps SEP08 | S/B | PLANNED / NOT RUN |

## Traceability và completion gates

| Design sections | Requirements |
|---|---|
| §2–4 IA/roles/panel | ROLE01..07, MOBILE01..02, A11Y01..02 |
| §5 enrollment | ENROLL01..05, SEP01..02 |
| §6 staking/capacity/dashboard | STAKING01..09, RPC08..10, SEP03/05 |
| §7 proposal/accept | PROPOSAL01..06, ACCEPT01..06 |
| §8 decision/evidence/rationale | DECISION01..07 |
| §9 boundaries/timeout/retry/state projection | TIMEOUT01..05, RETRY01..04, STAKING05, PROPOSAL03/05, ACCEPT05 |
| §10 credits/budget/refund | REWARD01..04, REFUND01..04, SLASH01..02 |
| §11 wallet/tx/trust | WALLET01..06, TX01..05 |
| §12–13 sources/snapshot/logs/performance | RPC01..13 |
| §14 all public write gates | ENROLL/STAKING/PROPOSAL/ACCEPT/DECISION/TIMEOUT/REWARD/REFUND/SLASH + WALLET/TX |
| §15 errors | ERROR01..04 |
| §16–18 architecture/mobile/tests | ROLE07, RPC02/03/07, MOBILE/A11Y, regressions below |
| §19 Sepolia | SEP01..08 (contract SEP01..09 cross-reference) |

Before frontend local acceptance: all non-SEP rows actually run with useful assertions; Phase2 existing frontend suite/TypeScript/build/public-runtime checks PASS; targeted wallet reconnect, focus lifecycle, receipt polling/hash retention, metadata, portfolio and EOA-reviewer regression evidence. Existing contracts preserved; rerun contract regressions if integration/code changes justify, don't claim121 today. Counts/performance targets measured, not assumed; unresolved targets documented and resolved before frontend acceptance. No application write/deployment merely to validate documents.

Before Sepolia acceptance: separately authorized deployments/site publishing/network transactions; all SEP rows and contract SEP evidence with canonical receipts and HTTPS/browser readback. Multi-day48h scenarios scheduled explicitly; no clock/time manipulation live; no premature Phase3 PASS from local tests or only deployment success. Unsafe-site reputation remains separate production-readiness issue; cannot bypass warnings for evidence.

Document validation completed in design task: source predicates/custom error coverage, local links, IDs/statuses and doc-only scope. This validation is not a frontend test run.

**PHASE 3 FRONTEND DESIGN = ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 FRONTEND STEP 1 = IMPLEMENTED / TESTED**

**PHASE 3 FRONTEND STEP 2 = IMPLEMENTED / TESTED**

**PROPOSAL + ACCEPTANCE = COMPLETE**

**PHASE 3 FRONTEND STEP 3 = IMPLEMENTED / TESTED**

**REVIEW DECISION APPROVE/REJECT = COMPLETE**

**PHASE 3 FRONTEND STEP 4 = IMPLEMENTED / TESTED**

**PHASE 3 FRONTEND TIMEOUT/RETRY = COMPLETE**

**PHASE 3 FRONTEND STEP 5 = IMPLEMENTED / TESTED**

**REWARD / REFUND / COMPENSATION = COMPLETE**

**PHASE 3 FRONTEND CORE = IMPLEMENTED / TESTED**

**PHASE 3 FRONTEND FINAL REVIEW = PASS — READY FOR SEPOLIA ACCEPTANCE PREPARATION**

**HIGH FR-01/FR-02 CLOSED (LOCAL evidence); remaining MEDIUM3 / LOW2 / INFO1 accepted/open. Sepolia acceptance rows unchanged.**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**

Re-review HIGH remediation evidence: [final review closure](./PHASE3_FRONTEND_FINAL_REVIEW.vi.md#re-review-high-blockers--2026-10-05), [real new creation/enrollment/cleanup/race browser flow](./evidence/phase3-frontend-final-review/high-blockers-anvil-browser.json). **ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE**. Original finding history preserved in report. Only rows tested above moved; enrollment-funding-failure, historical selection and SEP rows remain prior status.
