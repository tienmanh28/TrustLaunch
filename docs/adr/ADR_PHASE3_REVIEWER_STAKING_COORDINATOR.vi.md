# ADR Phase 3 v1 — ReviewerStaking và ReviewCoordinator

Ngày: 2026-10-05. **Status: ACCEPTED FOR IMPLEMENTATION.** Design only; implementation NOT STARTED. Baseline Phase2 CLOSED/PASS, Project C PASS; tag `phase2-complete-2026-10-05` -> `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`.

Đã review đủ design/ADR/matrix hiện hữu trước khi freeze. Không sửa Solidity/frontend, deploy hoặc transactions; không retrofit A/B/C. Đây là acceptance thiết kế mock-token v1, không implementation/security/production acceptance. [Design](../PHASE3_REVIEWER_SYSTEM_DESIGN.vi.md) có normative predicates/API/ledgers; [matrix](../PHASE3_ACCEPTANCE_MATRIX.vi.md) map mọi invariant tới planned tests.

## So sánh trước khi chọn

| Tiêu chí | A — orchestration ngoài escrow | B — staking qua Registry associations | C — permission gateway tại reviewer address |
|---|---|---|---|
| Trách nhiệm | Staking custody; coordinator ghi assignment/decision bên ngoài; EOA reviewer thực thi escrow | Registry phiên bản mới lưu association/policy; staking custody; coordinator điều phối | Staking custody; coordinator vừa phân reviewer vừa là gateway duy nhất gọi approve/reject |
| Dependencies | Registry read, escrow read, staking | Registry mới + staking + coordinator + escrow | Registry hiện hữu read-only + staking mới + coordinator mới + escrow ABI hiện hữu |
| Trust | EOA có thể bypass coordinator, nhận reward phải chứng minh thực thi; không enforce eligibility tại escrow | Association không tự thay đổi quyền immutable reviewer; cần gateway hoặc escrow mới để enforce | Reviewer EOA không gọi escrow trực tiếp được; coordinator code là authority, creator vẫn có thể tạo project opt-out |
| Storage | Shadow rounds và receipts; khó xác minh decision trong contract chỉ bằng logs | Association thêm vào Registry; round/lock/reward ngoài Registry | Enrollment/terms/round trong coordinator; principal/lock trong staking; Registry không đổi |
| Escrow đã deploy | Chỉ advisory với A/B/C; không thể đổi reviewer | Không retrofit A/B/C | Không retrofit A/B/C; escrow mới tạo bằng Registry cũ với reviewer = coordinator |
| Complexity | Thấp cho advisory, cao để tránh trả reward sai | Cao; version discovery, Registry migration và gateway vẫn cần | Trung bình; atomic forwarding, deadline reconciliation, hai ledgers |
| Gas | Escrow tx + sidecar tx; thấp lúc review nhưng race | Storage association + deploy Registry mới + review calls | Lock/round/reserve storage, read Registry/escrow, forwarding trong một decision tx; không scan reviewers |
| Upgrade/migration | EOA cũ còn authority; khó chuyển enforcement | Version Registry, discovery/frontends cần migration | Non-proxy, terms immutable; version mới chỉ cho project mới; project cũ gắn gateway cũ vĩnh viễn |
| Security | Fake recording, bypass, quyết định thực thi không khớp sidecar | Authority phân tán, association sai, migration mistakes | Gateway bug có thể làm project timeout; slash/custody authority phải bounded |
| Frontend tương lai | Hai flows, phải ghi rõ advisory | Chọn Registry/version và association | Opt-in reviewer address khi tạo project, dashboard, live terms/round; hiện tại không sửa frontend |
| Testability | Phải test bypass và event/state ambiguity | Cross-version Registry/escrow matrix | Có thể dùng chính source escrow/Registry baseline làm fixture và adversarial callers |

## Quyết định kiến trúc

**Chọn Option C**, coordinator gateway duy nhất gọi approve/reject cho escrow **mới**, created bởi Registry hiện hữu với immutable reviewer=coordinator. Principal ở ReviewerStaking; assignment/authorization/reward ở ReviewCoordinator. Không sửa Registry/escrow, không third adapter; new project opt-in only. EscrowReviewer là contract, assignedReviewer là wallet. Authoritative project identity từ immutable trusted Registry forward/reverse mapping + escrow creator/token/reviewer readback.

A chỉ advisory vì EOA bypass gate. B tăng Registry migration và vẫn cần thay immutable reviewer authority. C enforce permission qua địa chỉ được escrow tin từ constructor. Coordinator code có thể gây mất contributor funds nếu sai; ưu tiên audit gateway trước economics.

## Freeze các high-impact open questions

| Decision | Accepted v1 rule | Rationale / consequence |
|---|---|---|
| Staking asset | Existing verified six-decimal MockUSDC, same trusted Registry token | Đủ learning/test; separate mock/ETH/protocol abstraction thừa; không real scarcity/Sybil security |
| Economics | M=B100e6; R=P10e6; withdrawal48h; cap4 | Source constants, không mutable admin/governance/project economics |
| Timing | Review48h, retry48h enrollment checks; propose/accept remaining>=24h; acceptance<=min(propose+24h,D−24h) | D thuộc baseline escrow, không extend; equality decision<=D/timeout>D |
| Assignment | Creator proposes named wallet; wallet explicit accepts | Thay first-come draft để tránh strangers sniping quyền approve/reject; collusion vẫn possible |
| Capacity | A=T−L−Q; min(4−activeCount,floor(A/B)) khi T>=M | Lock B riêng reviewId tại accept; proposals không forced lock; Q excluded |
| Reward | Creator register atomically prefunds exact2*n*R; coordinator reserves R lúc propose | No separate pre-enroll fund, no partial budgets; approve/reject payable equally; no insolvency |
| Timeout reward | No credit; reservation trở lại project available | Retry có thể dùng budget; no reward attempt disappearance |
| Refund | Only terminal Completed/Refundable, open pointer empty/reserved0, creator pull | Reviewer claimable retained; creator không clawback reward |
| Inactivity slash | Accepted + now>D + no decision/settlement; one fixed10e6; anyone trigger | Objective on-chain non-action, không subjective quality/collusion slash |
| Slash beneficiary | Affected verified creator, credit in staking, creator pull | No sink/treasury/admin/keeper reward; credit tách principal/reward |
| Collateral settlement | Atomic release at decision/timeout, no24h cooldown | Cooldown không challenge/rollback; simpler no delayed settle API; withdrawal48h remains |
| Reassignment | Proposal cancel/expire can re-propose before accept; after accepted timeout only escrow retry attempt2 | No same-submission replacement, no attempt3, no deadline reset |
| Reconciliation | Stored obligation + exact reachable escrow count/state proof | If old timeout already processed, never call timeout on newer submission |
| Registration | Creator-only Funding-state register using trusted Registry projectId, immutable association | Wrong reviewer/token/fake escrow/late enrollment rejected; future UX must register before activate |
| Roles | No owner/admin/pause/override/arbitrary calls/proxy | Creator proposal/budget rights, wallet consent/decision, coordinator staking authority, public objective keepers |
| Deployment binding | Coordinator constructor creates staking child bound to this; immutable addresses | Removes predicted-address/circular initializer trap; no rebind; constructor code-length caveat explicit |
| Storage | O(1) mappings/current proposal nonce, terminal records max2*n/project; events history | No enumerable pools/all-project loops; total storage grows with usage |
| Upgrade/migration | Non-proxy; new version for new projects; old projects/credits stay old | Escrow reviewer immutable, cannot rescue through upgrade; reviewers withdraw/re-stake voluntarily; đổi funding token cần Registry mới vì token immutable |

Source constants mean no mutable-parameter actor/bounds/timelock or retroactive assignments. Registry/token are immutable deployment inputs, not project caller choices. Project economics user sets in baseline remain unchanged; enrollment constrains review/retry periods only for opted-in new v1 projects.

## Threats chấp nhận và phạm vi không được hứa

Creator secondary wallet, Sybil, private bribery, bad evidence judgment có thể xảy ra; stake/commitment không chứng minh independent hoặc correct review. Malicious approve có thể finalize/release ngay, không challenge window. Mock faucet makes bonds cheap. On-chain absence có thể do censorship/outage và vẫn slash theo volunteered obligation; không discretionary exemption. Keeper không guarantee inclusion/liveness. Immutable gateway bugs có thể strand collateral; baseline permissionless timeout/refund bảo vệ project liveness nhưng không sửa gateway. Những limits này không blockers cho learning mock-token v1; real-value production cần design/security/economic review riêng.

Safe-call/CEI/guards + exact deltas áp dụng với verified known MockUSDC; không hỗ trợ fee/rebase/malicious token. [ERC-20 specification](https://eips.ethereum.org/EIPS/eip-20) và [SafeERC20 documentation](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20#SafeERC20) là reference; design chọn existing safe-call library, không sửa Phase2 hoặc claim universal token safety.

## Phase boundary và simplification

Phase3 bao gồm staking/eligibility/consent assignment/capacity/fixed reward/objective accepted-timeout slash/gateway/baseline integration. Yêu cầu hiện tại đưa duy nhất bounded objective inactivity slash vào Phase3, supersede nhóm Phase4 lịch sử trong ROADMAP cho scope này. Không sửa historical acceptance evidence.

Hoãn Phase4+: subjective slashing, disputes/arbitration/appeals, identity/reputation, pools/randomness/committees/voting, governance, dynamic pricing, yield/multi-token/protocol token. Bỏ cooldown/liveness statistics/sponsor ledger/proxy/extra adapter vì v1 không cần. No automatic slash cho bad judgment/collusion/plagiarism/low-quality evidence: cần future evidence/resolver design.

## Conditions cho implementation và implementation order

Design blockers: **NONE**. Các token/policy/recipient/assignment/deadline/accounting/registration/authority/reconciliation/migration decisions đã chốt trong design. Code tests, static/security review, deployment identity checks, frontend và Sepolia acceptance là future gates; tất cả tests PLANNED/NOT RUN, không blocking design open question.

Order: (1) staking interface/storage/errors/events, (2) core accounting, (3) staking unit/fuzz/invariants, (4) coordinator child binding/registration/proposal/state machine, (5) narrow decision forwarding, (6) timeout/retry/reward/slash/refund, (7) unchanged-escrow integration + Phase2 regression, (8) security/invariant review, (9) separately authorized frontend, (10) separately authorized Sepolia deployment/acceptance mới. Không bắt đầu code trước authorization riêng.

**Status: ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 DESIGN = ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 IMPLEMENTATION = NOT STARTED**

## Implementation status — 2026-10-05

ReviewerStaking implemented/tested locally; [Step 1 evidence](../PHASE3_REVIEWERSTAKING_IMPLEMENTATION.vi.md). Frozen design unchanged. ReviewCoordinator implemented/tested locally; [Step 2 evidence](../PHASE3_REVIEWCOORDINATOR_IMPLEMENTATION.vi.md). Phase 3 IN PROGRESS, not public acceptance PASS. Historical design-only statements above describe the freeze task.
