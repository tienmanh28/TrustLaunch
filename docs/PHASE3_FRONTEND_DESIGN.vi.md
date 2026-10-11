# Phase 3 — frontend design freeze

Ngày 2026-10-05 (Asia/Saigon). **DESIGN ONLY**. Baseline đã kiểm tra: `main`, `c6be4339732406b90a9155692d8648aacafe28e3` (`test: close Phase 3 core security review`). Phase 2 CLOSED/PASS; hai contract checkpoints CLOSED; contract core SECURITY REVIEWED/PASS. Kết quả 121 PASS/0 FAIL/0 SKIP và CI contracts/frontend PASS là evidence baseline được cung cấp, không phải tests chạy lại trong task thiết kế này.

Chỉ tạo tài liệu này và [frontend acceptance matrix](./PHASE3_FRONTEND_ACCEPTANCE_MATRIX.vi.md). Không sửa frontend/contracts/deployment, không deploy, không transaction, không commit/push. Hai untracked assets có sẵn `frontend/poc/` và `frontend/public/assets/trustlaunch-brand-source.png.png` giữ nguyên.

## 1. Nguồn và phạm vi freeze

Đã đọc đầy đủ [protocol design](./PHASE3_REVIEWER_SYSTEM_DESIGN.vi.md), [ADR contract](./adr/ADR_PHASE3_REVIEWER_STAKING_COORDINATOR.vi.md), [contract acceptance matrix](./PHASE3_ACCEPTANCE_MATRIX.vi.md), [staking implementation](./PHASE3_REVIEWERSTAKING_IMPLEMENTATION.vi.md), [coordinator implementation](./PHASE3_REVIEWCOORDINATOR_IMPLEMENTATION.vi.md), [core security review](./PHASE3_CORE_SECURITY_REVIEW.vi.md). Đối chiếu implementation [ReviewerStaking](../contracts/src/ReviewerStaking.sol), [ReviewCoordinator](../contracts/src/ReviewCoordinator.sol) và integration Registry/MilestoneEscrow. Source ở baseline quyết định ABI/predicates; những dòng NOT STARTED lịch sử trong protocol docs không thay thế checkpoint hiện tại.

Frontend đã inspect: router, SepoliaProjectPage/SepoliaEscrowPage, RegistryGateway/SepoliaGateway, readBatch/readCache/readModel, transactions, walletProvider, walletReconnect, RPC transport và [Phase 2 focus fix](./PHASE2_FRONTEND_FOCUS_LIFECYCLE_FIX_2026-09-28.vi.md). React Router lazy pages; viem public clients với Multicall3; public RPC pool; session cache display-only; lịch sử static độc lập; signer EIP-6963 trong gateway. `features/wallet/WalletContext.tsx` là **Demo Mode**, không dùng làm connected wallet, balance hoặc quyền Phase 3.

Freeze gồm IA, copy, flows, gates, source fields, snapshot/discovery, transaction/error models và planned tests. Đây là acceptance thiết kế mock-token v1; chưa chứng minh implementation, public HTTPS hoặc production readiness. Không cần ADR mới: quyết định frontend nằm tại §2; không thay authority contract.

## 2. IA và routes

| Tiêu chí | A: mọi thứ trên project detail | B: dashboard làm trung tâm + controls project | C: lifecycle tại project + một dashboard reviewer |
|---|---|---|---|
| Usability | Stake/reward lặp trên từng project; khó nhiều review | Workflow reviewer tốt, public phải chuyển trang xem lifecycle | Project đủ context; dashboard gom việc theo ví |
| Discoverability | Dễ từ project; khó tìm tất cả invitations | Nav Reviewer rõ; lifecycle dễ bị đẩy khỏi project | Nav + link từ card, cả hai entry rõ |
| Mobile | Project quá dài, lặp summary | Dashboard tốt; chuyển context thường xuyên | Cards xếp dọc, project chỉ có panel liên quan |
| Role clarity | Global stake lẫn project funds | Dễ thiên reviewer, creator/public thiếu context | Creator/public ở project, reviewer có workspace riêng |
| Complexity | Route ít nhưng page/state lớn | Dashboard nhiều orchestration/context | Thêm một route; dùng chung data/gates/cards |
| Reads | Lặp global account reads khi đổi project | Cần lists và lifecycle riêng | Project reads bounded; lists/history tách khỏi critical |
| Phase 4 | Page ngày càng lớn | Workspace mở rộng được | Có thể thêm section sau này, không đóng khung arbitration |

**Chọn C (hybrid).** Bản v1 có một dashboard; không trang riêng stake/proposal/reward/attempt. Không tạo reviewer pool, registration profile hoặc review inbox backend.

| Route | Freeze |
|---|---|
| `/sepolia/projects/:projectId` | Giữ route; thêm “Đánh giá milestone”, Creator budget và role-specific controls |
| `/sepolia/reviewer` | Route mới duy nhất; staking, proposals, active reviews, rewards, withdrawal |
| `/sepolia/create` | Giữ route; thêm lựa chọn rõ “Hệ thống đánh giá Phase 3” cho project mới |
| `/sepolia/dashboard` | Giữ portfolio; link tới Reviewer dashboard, không nhân bản stake ledger |
| `/sepolia`, Demo routes | Giữ baseline; không tự bật Phase 3 hoặc sửa A/B/C |

Nav trong Sepolia có “Reviewer”; project panel link `/sepolia/reviewer`. Links vào project dùng `#review`; query `?milestone=0&attempt=1` chỉ chọn record hiển thị, validate bounded index/attempt và không cấp quyền. Không có route cho từng proposal. Deep link phải tải lại live state độc lập từ URL. UI mặc định đánh số “Milestone 1 (ID 0)”, “Lần đánh giá 1 / 2”; mọi confirmation chứa cả số hiển thị và ID contract.

## 3. Ngôn ngữ, roles và project compatibility

| Khái niệm UI | Source / giải thích |
|---|---|
| Người tạo dự án (Creator) | Registry creator; quyền đề xuất và ngân sách |
| Reviewer được mời | `proposedReviewer`; chưa chấp nhận, chưa khóa stake, chưa có nghĩa vụ |
| Reviewer đã nhận | `assignedReviewer` trong accepted record; ví quyết định milestone |
| Hệ thống đánh giá | ReviewCoordinator: contract điều phối và chuyển quyết định, **không phải người reviewer** |
| Hợp đồng giữ vốn | MilestoneEscrow giữ contributor funds; `reviewer()` của escrow là địa chỉ hệ thống cho Phase 3 |

Primary copy: “Người tạo mời reviewer; reviewer tự chấp nhận và khóa tài sản bảo đảm. Hệ thống ghi nhận quyết định và cập nhật milestone.” Diagnostics giải thích escrow reviewer là gateway address. Không đặt coordinator address vào avatar/name “Reviewer”.

Detection: verified escrow.reviewer == configured verified coordinator, coordinator Registry/token/staking bindings đúng và `getProject(projectId).exists`. EOA reviewer => Phase 2 controls giữ nguyên, không stake gate. Gateway reviewer nhưng exists=false => “Chưa hoàn tất thiết lập hệ thống đánh giá”; chỉ creator Funding hợp lệ thấy enrollment. Gateway không nhận diện/khác version => “Hệ thống đánh giá chưa được hỗ trợ”; giữ public baseline reads, khóa Phase 3 writes, không suy ra EOA authority. Không retrofit projects A/B/C.

Role là tập capabilities theo ví, không enum exclusive: creator trên project X có thể reviewer trên Y, đồng thời proposed ở Y và assigned ở Z. Normalize address bằng comparison case-insensitive; display checksum, copy full. Observer không có private account cards, approval prompts hoặc connect modal tự mở. Permissionless cleanup là ngoại lệ có chủ ý: public thấy eligibility và “Kết nối ví để xử lý”; sau explicit connect bất kỳ ví Sepolia có thể làm cleanup. Creator/proposed/assigned controls chỉ hiện đúng role; disabled controls có lý do khi state/network chưa đủ. Ví chưa connect chỉ thấy read-only + CTA chung.

## 4. Bố cục project detail (wireframe nội dung)

```text
Dự án · Sepolia testnet · block snapshot · Đọc lại từ chain
Milestone hiện tại / trạng thái vốn (baseline)
Đánh giá milestone
  Hệ thống: Đã thiết lập / Chưa thiết lập / Không áp dụng / Không xác minh được
  Milestone 1 (ID 0) · Lần đánh giá 1 / 2
  Trạng thái lời mời · Reviewer được mời · Hạn chấp nhận
  Reviewer đã nhận · Hạn đánh giá · Quyết định
  Tiêu chí đã xác minh · Bằng chứng / tình trạng xác minh
  Timeline: lần 1; lần 2 chưa mở / cần gửi lại bằng chứng / đã mở / đã kết thúc
  Trạng thái timeout · retry · khoản phí reviewer của lần này
  Controls phù hợp role (hoặc lý do bị khóa)
Ngân sách reviewer (Creator controls; public chỉ xem project buckets)
Thông tin kỹ thuật [mở rộng]
Lịch sử [tải theo yêu cầu]
```

Không gộp invitation accepted và milestone Approved: “Đã nhận đánh giá” khác “Milestone được chấp thuận”. Panel công khai hiển thị proposed/assigned address nếu có, acceptBy, D, result, reserved/reward credited của attempt khi nguồn có đủ; absent dùng “Chưa có”, không giả zero address thành reviewer. Proposed wallet sau accept là context lời mời, assigned là human authority. Deadline exact theo timezone trình duyệt với tên timezone/UTC offset, seconds; mặc định kiểm chứng tại Asia/Saigon UTC+07:00, có UTC trong diagnostics. Countdown phụ, không là gate.

Public accountability summary: bond100, timeout slash10, trạng thái lock và “Tài sản bảo đảm đã được giải phóng”/“Đang chờ xử lý hết hạn”. Không tự đọc full wallet balances/pending withdrawal của người khác. Xem chi tiết stake công khai chỉ theo explicit mở rộng. Không score hoặc claim reviewer độc lập/đáng tin chỉ vì stake.

## 5. Creator UX và enrollment

Project mới chọn Phase 3 trong `/sepolia/create`: reviewer contract field được điền coordinator đã xác minh; form giải thích human reviewer sẽ mời **sau submit evidence**. ReviewPeriod/retryPeriod fixed48h cho opt-in. Hiển thị contributor funding goal riêng với reviewer budget `2 × milestoneCount × 10 mUSDC`. Creation không atomic với enrollment và không nói một transaction bao gồm cả hai.

Flow: create project theo Registry baseline → receipt + verify project → project Funding page → kiểm tra balance/allowance cho coordinator → explicit approve exact budget nếu thiếu → `registerProject(projectId)` → receipt + verify exists/buckets/bindings → “Đã thiết lập hệ thống đánh giá”. Approve thành công không đồng nghĩa register thành công. Register failed vẫn Funding/chưa enroll; retry bằng live reads. UI gate activate cho opted-in project cho đến enrollment confirmed (UX safeguard, escrow contract vẫn có thể activate trực tiếp). Nếu đã Active mà chưa enroll: “Đã quá thời điểm thiết lập; không thể mời reviewer qua hệ thống này”, hướng baseline timeout/refund hiện có, không hứa repair/migration. Funding failed và enrolled có thể terminal close/refund dù chưa từng review.

Creator panel có budget, invitation status, deadline, acceptance, current decision, retry, refund và compensation. Không có creator approve/reject, không cancel accepted hoặc replace assigned wallet. Proposed wallet syntax/address exclusions bắt buộc (zero/creator/escrow/coordinator/staking); stake không là proposal gate.

## 6. Dashboard reviewer và staking UX

Một trang với thứ tự: wallet/network status → staking/capacity → invitations → active reviews → reward → withdrawal → optional history/diagnostics. Desktop summary grid; mobile compact definition list và cards dọc. Disconnected hiển thị mô tả quy tắc + explicit “Kết nối ví”; không render số0 như balance thật. Nếu chưa có deployment verified: read-only “Phase 3 chưa được cấu hình trên Sepolia”, không dùng addresses fixtures.

Staking summary: “Tổng đang stake” T; “Có thể dùng” A; “Đang bảo đảm đánh giá” L; “Đang chờ rút” Q; active `N / C`; “Có thể nhận thêm K đánh giá”. Getter `remainingCapacity(wallet)` là primary K; kiểm tra consistency bằng `T<M ? 0 : min(C−N, floor(A/B))`, A=T−L−Q. Sai invariant => data error và khóa accepts. Không chỉ tính C−N. Thresholds từ verified constants (v1 M=B100, slash10, cap4, W48h); integer bigint raw6, parse tối đa6 decimals, format human mUSDC, không float tài chính hoặc scientific notation. `100000000` chỉ diagnostics.

Reasons độc lập và có thể cùng hiện: “Đã đạt tối đa 4 đánh giá đang hoạt động”; “Tổng stake chưa đạt 100 mUSDC”; “Không đủ stake khả dụng để bảo đảm thêm 100 mUSDC”; Q>0 thêm “Yêu cầu rút đang giữ X mUSDC, làm giảm stake khả dụng”. T200/L200/Q0 => N2/4 nhưng K0; T500/L400 => N4/4 K0; T250/L100/Q50 => A100 K1. Request/cancel/settle changes phải refresh K, không giả tăng capacity sau tx pending. Stake dưới100 vẫn được deposit; minimum là điều kiện accept, không minimum deposit.

| Flow | Form/confirmation | Thành công và edge states |
|---|---|---|
| Deposit | Số mUSDC >0, <=wallet token balance, <=6 decimals; show token/spender; approve exact amount nếu allowance thiếu, sau đó “Stake X mUSDC” | T/A tăng, Q/readyAt không reset; staking reward không được cộng vào principal |
| Request withdrawal | 0<x<=A, Q=0; preview A/K sau request, W48h từ inclusion; “Yêu cầu rút X mUSDC” | Q/time live; một request, không replace/aggregate; được rút available khi có active locks |
| Cancel | Q>0; “Hủy yêu cầu rút X mUSDC”; giải thích request mới sẽ chờ48h lại | Q/time clear, A/K cập nhật; không token transfer |
| Execute | Q>0, chain.timestamp>=readyAt; show exact amount/time; “Rút stake đã đến hạn” | T−Q, Q0; không chi active bond; early disabled có maturity reason |

Deposit/request/withdraw không xin token approval thêm nếu function không transferFrom. Q có thể lớn hơn A hợp lệ; không đặt invariant sai Q<=A. Stake/reward/compensation/contributor money là ledgers riêng. Sau slash T<M không khóa nút quyết định cho existing accepted reviews. Reward claim không tự stake lại.

Invitation cards: project link/name (fallback ID nếu metadata chưa verified), creator, milestone/attempt, evidence/criteria, acceptBy/D, B, A,N/K, accept và lý do. Active review cards: cùng context + immutable assigned wallet + evidence/deadline/decision buttons. Discovery incomplete/RPC failure khác empty list: “Đã kiểm tra đến block …; danh sách có thể chưa đầy đủ”. Reward card hiển thị global `rewardCredit(wallet)` luôn độc lập với discovery; lịch sử đã nhận chỉ khi canonical logs đầy đủ cho range, không giả zero nếu chưa tải.

## 7. Invitation/proposal/accept flow

Creator chọn current Submitted milestone → nhập địa chỉ → validate syntax và exclusions → optional read current stake cùng snapshot (warning-only) → confirmation project/milestone ID/attempt/reviewer/reserved10/acceptBy estimate/D → preflight current state + simulation → sign `proposeReview`.

Warning: “Reviewer hiện chưa đủ stake khả dụng. Bạn vẫn có thể gửi lời mời; họ cần đủ điều kiện khi chấp nhận.” Optional stake lookup unavailable: “Chưa đọc được stake reviewer; không ảnh hưởng quyền gửi lời mời.” Không disable vì N=4, Q hoặc unstaked. Creator phải registered, project Active/current Submitted, count0/1, no open proposal/review, available reward>=10 và D−chainTime>=24h. `acceptBy=min(propose inclusion timestamp+24h,D−24h)`; trước receipt chỉ estimate; sau receipt dùng getter. Equality D−now=24h vẫn protocol-valid, warning có thể không có thời gian nhận trong block sau; không âm thầm thêm frontend safety margin.

Creator có “Hủy lời mời” khi current open. Cancellation/reproposal cùng attempt tăng nonce, không tăng attempt. Public cleanup “Dọn lời mời hết hạn” gọi expireProposal khi chainTime>acceptBy hoặc proven stale snapshot, không slash. Không gọi timeout như một cách hủy invitation.

Reviewer accept: mở card/project → đọc đầy đủ criteria/evidence → summary project/creator/milestone/attempt/acceptBy/D/B/A/N; refresh **current** staking Q/T/L/count/capacity, proposal ID/open pointer, escrow snapshot, reserved10 → disable precise reason nếu ineligible → simulation → xác minh selected account/network lại → sign acceptReview(proposalId). Không dùng proposal-time balance. Acceptance locks B và assignment atomic; failed accept giữ invitation/reserved10.

Copy bắt buộc: “Nhận đánh giá khóa 100 mUSDC làm tài sản bảo đảm đến khi đánh giá được xử lý hoặc hết hạn được xử lý. Đây là khoản khóa, không phải phí đã chi. Nếu bạn không ghi nhận quyết định đúng hạn, 10 mUSDC bị trừ và ghi có cho người tạo.” “Hạn đánh giá đã bắt đầu từ lúc gửi bằng chứng; nhận lời mời không gia hạn.” Deadline sau accept chính là snapshot.deadline, không now+48h. Accept <=acceptBy và D−now>=24h; chain simulation/receipt là ultimate authority; inclusion có thể trễ dù preflight pass.

## 8. Decision, evidence và rationale

Chỉ assigned wallet + Accepted + exact live Submitted snapshot + chainTime<=D. Không yêu cầu current remainingCapacity>0 để quyết định. Evidence URI/hash từ escrow, criteriaHash từ escrow và text từ verified metadata. Tách “Có đường dẫn bằng chứng” khỏi “Đã xác minh nội dung khớp hash”; metadata/evidence lỗi hiển thị rõ, retry/download/copy hash được cung cấp. Chặn decision confirmation đến khi criteria/evidence đã được người dùng kiểm tra: mặc định verification pass; khi endpoint unavailable cho phép explicit acknowledgment “Tôi đã kiểm tra tài liệu bằng nguồn khác”, ghi rõ frontend không xác minh được, không claim hash matches. Hash mismatch không cho dùng nội dung sai để xác nhận; phải lấy đúng bytes hoặc acknowledgment đã kiểm tra đúng hash ở nguồn khác. Không iframe/untrusted script; link HTTPS/IPFS theo baseline, external link mô tả rõ.

Form chung cho approve/reject: bắt buộc lý do không rỗng; UTF-8 text với CRLF/CR normalized LF, không auto-trim payload (chỉ whitespace validation). Tính Keccak256 chính xác bytes, preview text/hash, download `.txt` trước sign. `rationaleHash != 0`; gửi **chỉ hash** qua recordDecision; không hứa lưu plaintext/IPFS rationale, không mandatory pinning mới. Plaintext chỉ memory của form; reload không phục hồi từ contract. History hiển thị hash từ DecisionForwarded, chỉ dùng text user tự cung cấp nếu khớp hash.

Buttons “Chấp thuận milestone” / “Từ chối milestone”, không “Submit”. Confirmation: “Bạn đang chấp thuận/từ chối Milestone 1 (ID 0), lần đánh giá 1, dự án X bằng ví …”; show D, evidence/criteria hashes và rationale hash. Approve không tự finalize hoặc creator withdraw. Reject1 mở retry evidence; reject2 dự án Refundable. Cả hai valid decisions credit10 và release100 atomic; không gọi riêng settle/release. Credit != token đã nhận, cần claimRewards.

## 9. Time, timeout, retry và state machine

Chain timestamp của block snapshot là authority. Local clock dùng display/countdown; khi đếm về0 chỉ “Có thể đã qua hạn — đọc lại chain để xác minh”, không tự đặt TimedOut hoặc enable cleanup. Không polling focus/visibility. Trước action lấy head snapshot + simulation. UI disabled reason “Trạng thái được đọc tại block …; cần xác minh lại” khi thiếu live data. Deadline tại D: decision allowed, timeout forbidden; tại D+1 ngược lại. Withdrawal equality readyAt allowed; acceptance equality acceptBy allowed; expiry strict >acceptBy. Receipt inclusion quyết định.

| State projection | Trình bày/gates |
|---|---|
| Không có proposal/review | “Chưa mời reviewer”; proposer chỉ khi admission window/live Submitted hợp lệ |
| Proposal exists/open + matching pointer/snapshot | “Đã gửi lời mời”; accept đúng ví; creator cancel; expiry chỉ khi đủ rule |
| Open nhưng time expired / snapshot stale | “Lời mời hết hạn / không còn áp dụng — chờ dọn”; chưa gọi closed, reserve vẫn có thể10 |
| Review Accepted, now<=D, snapshot current | “Đã nhận · Đang đánh giá”; explicit decisions |
| Review Accepted, now>D | “Đã quá hạn · Chờ xử lý”; stake còn locked, chưa slash/credit |
| Escrow đã timeout nhưng review vẫn Accepted | “Milestone đã hết hạn; tài sản bảo đảm chờ đối soát”; cleanup old review ID |
| DecidedApprove / DecidedReject | “Đã chấp thuận / Đã từ chối · Đã xử lý tài sản bảo đảm” |
| TimedOut | “Hết hạn · Đã xử lý”; credit/slash/release xác minh live |

Proposal.closed không có closeReason storage: không suy ra cancel/expired chỉ từ open=false. Phân biệt accepted bằng review record; lý do Cancelled/Expired/Stale từ canonical ProposalClosed logs, thiếu logs => “Lời mời đã đóng; chưa tải lý do”. Reward local projection: no credit / claimable getter>0 / tx pending / paid canonical receipt+live read; không permanently “claimed” nếu sau đó có credit mới. Withdrawal: Q0 / Q>0 waiting / matured theo chain / submitted; tất cả rebuild từ getter, không authoritative local enum. Không tạo intermediate on-chain Settling/Cooling state; atomic settlement đã terminal.

Expose permissionless “Xử lý đánh giá quá hạn” cho accepted review khi chainTime>D và simulation reachability pass. Copy: “Đây là bước xử lý khách quan theo thời hạn của hệ thống. Khóa 100 mUSDC được xử lý: trừ 10 mUSDC, giải phóng 90 mUSDC vào stake khả dụng; người tạo được ghi có khoản bù 10 mUSDC.” Không “punish”, không keeper reward, không automatic signing. Wallet gas cần Sepolia ETH.

Routing cleanup: có Accepted obligation thì ưu tiên coordinator.settleTimeout(oldReviewId); nếu escrow đã advance/retry, chỉ đối soát old economics, không timeout new attempt. Không có accepted review thì baseline processMilestoneTimeout theo current state/deadline; open invitation dọn bằng expireProposal riêng. Deadline submission/retry vẫn baseline. UI không ghép hai writes thành một. Inconsistent combinations fail closed, không admin bypass.

Retry attempt1 reject hoặc timeout => “Lần 1 — Từ chối/Hết hạn”; “Lần 2 — Cần gửi lại bằng chứng trước [retryDeadline]”. Creator submitEvidence trước/đúng retryDeadline; mới có Submitted count1 và D mới thì đề xuất reviewer cho attempt2. Nếu old obligation/proposal còn open, xử lý/dọn trước propose2. Retry submission trực tiếp trước old coordinator settlement vẫn có thể xảy ra: hiển thị cả old pending settlement và new submission, không overwrite old snapshot. Retry exhausted sau attempt2 hoặc creator missed retry => terminal message “Không còn lần đánh giá tiếp theo”; không có lần3. Public history chọn attempt1/2 không bật lại stale controls.

## 10. Reward, budget, refund và compensation

Reward10 cho **valid approved hoặc rejected decision**, không phải guarantee tại accept; timeout reward0. `claimRewards()` claim **tất cả** credit của ví tại coordinator, không theo card/project. Confirmation show total và “Số tiền có thể thay đổi nếu có đánh giá khác được xử lý trước giao dịch”. RewardPaid lịch sử global; project card chỉ “Lần này đã ghi có 10 mUSDC” khi outcome/event đủ, không gọi project reward “đã claim” dựa vào global credit0.

Creator primary budget: “Đã nạp” budget; “Đang dành cho lời mời/đánh giá” reserved; “Chưa dùng” available; “Có thể hoàn lại” refundable. Expanded accounting: funded from canonical RewardFunded hoặc verified registered terms `2*n*R`; available/reserved/refundable từ getProject; credited project reward tổng ReviewSettled.rewardCredited và refund paid từ RewardRefunded nếu history complete. Global rewardCredit không phải project liability; không thể chia project “claimable/paid” chính xác bằng getter. UI ghi “Đã ghi có cho reviewer (bao gồm khoản chưa nhận/đã nhận)”; global paid chỉ tại wallet history. Không fabricate per-project paid allocation. Thiếu lịch sử => unavailable với coverage label, không tính residual thành đã chi. Contributor escrow budget không cộng vào reviewer budget.

Refund hai bước: terminal escrow Completed (sau finalization)/Refundable + no openProposal/openReview + reserved0 → permissionless `closeProjectBudget(projectId)` “Chốt ngân sách reviewer” → verified closed/refundable → creator `claimProjectRefund(projectId)` “Nhận lại ngân sách reviewer chưa dùng”. Không gọi terminal Approved; không refund early khi lời mời/accepted còn active hoặc stale chưa cleanup. Claimable reviewer credit đã tách khỏi reserved và được giữ; nó **không** ngăn close/refund unused available. Close với amount0 vẫn hợp lệ, show “Không còn ngân sách chưa dùng” và không claim0. Không có early refund, partial budget withdraw hoặc top-up API.

Compensation card riêng: “Bù do reviewer không phản hồi: X mUSDC”; source staking.slashCredit(creator). “Được ghi có vì reviewer đã nhận nhưng không quyết định đúng hạn.” Button “Nhận khoản bù” gọi claimSlashCredit(), all own global credit (có thể từ nhiều projects), không “reward”. Project attribution từ StakeSlashed/ReviewSettled verified join; project subtotal không là global claim amount. Reward/refund/compensation approvals không cần ERC20 allowance. Refresh token balance + own credit + project buckets sau claim, giữ lịch sử hash khi readback lỗi.

## 11. Wallet và transaction lifecycle

Reuse selected EIP-6963 provider/watchProviderChanges/walletReconnect và gateway signer checks; không Demo WalletContext. Explicit connect eth_requestAccounts, hiển thị tên provider/address/network. Reads qua public RPC không cần wallet; silent authorizedAccount chỉ eth_accounts/eth_chainId. Chuyển Sepolia do user click, không tự switch/connect sau mount, refresh hoặc focus. accountsChanged/chainChanged/disconnect invalidate signer/gates ngay, cancel confirmation form authority; giữ project snapshot/history. Account-dependent slice read lại tại block hiện có và guard version/account/provider/chain sau response. Chain sai => reads Sepolia vẫn xem được, writes disabled “Chuyển sang Sepolia”. Pending tx giữ sender/chain/target ban đầu kể cả đổi account.

Testnet banner “Sepolia · mUSDC thử nghiệm”; ETH là gas, mUSDC không là real USDC. Không seed phrase/private key, không bypass MetaMask warning, không hướng dẫn tắt security. Reputation remediation ngoài scope; nếu wallet từ chối site, show nguyên nhân, giữ read-only. Approvals exact amount và exact spender, explicit tx riêng: staking cho deposit; coordinator cho enrollment; escrow chỉ contributor funding baseline. Không unlimited approvals mặc định, không approve coordinator khi chỉ nhận review.

Consistent flow: Idle → Preparing (validate role/head snapshot/allowance/simulation) → Wallet confirmation → Submitted (hash ngay) → Confirming → Confirmed; failure xác định => Failed/Rejected. Map vào existing phases awaiting_signature/pending/confirmed/user_rejected/reverted/wrong_network; Preparing/Submitted/Confirming là presentation wrapper. `confirmation_unknown` là nhánh **Chưa xác minh**, không Failed. Signature request timeout mà chưa nhận hash cũng là unknown nếu provider có thể đang xử lý; không tự resend. Có hash thì giữ explorer link, account/chain/action/args; nút “Kiểm tra giao dịch” đọc receipt, không gửi write lại. Approval và final action có hai hashes/lifecycles.

Validate signer trước simulation và ngay trước wallet.writeContract; nếu account/network đổi hủy stale request trước sign. Simulation thành công không guarantee inclusion. Không optimistic assignment/outcome/balance trước receipt. Receipt success + readback RPC failed: “Giao dịch đã xác nhận; chưa đọc lại được trạng thái”, giữ confirmed/hash, khóa dependent writes đến fresh read. Read snapshot tối thiểu receipt.blockNumber, verify canonical blockHash, sau đó một consistent head refresh. Receipt reorg/orphan => unknown/reconcile canonical receipt + live state, không tiếp tục dùng orphan events, không auto-resubmit. Pending identity/hash có thể lưu session display-only để reload kiểm tra; không dùng để grant quyền hoặc số dư.

## 12. Authoritative reads và snapshot ownership

| Field | Source ở cùng block B |
|---|---|
| projectId/creator/escrow/metadataURI/hash | Registry.getProject; reverse projectIdByEscrow, fundingToken |
| project lifecycle/current milestone/funding/refund/release | Escrow.projectState/currentMilestoneId và baseline getters |
| milestone count/criterion/evidence URI+hash/rejection count/D/retryDeadline | Escrow.milestoneCount/getMilestone(id); criteria text từ verified metadata |
| escrow reviewer | Escrow.reviewer; contract address chỉ diagnostics, kiểm tra gateway |
| enrollment/closed/available/reserved/refundable/open IDs | Coordinator.getProject(projectId) |
| invitation reviewer/nonce/acceptBy/reviewId/snapshot/open | Coordinator.getProposal(projectId); đối chiếu openProposal và latest ID |
| human assigned/outcome/attempt snapshot | Coordinator.getReview(reviewId); attempt từ snapshot, không derive current rejectionCount cho old record |
| current submitted attempt | escrow rejectionCount+1 chỉ Submitted/count0..1; lịch sử dùng review snapshot |
| canonical review ID | ABI encode exact domain tuple hoặc reviewIdFor getter; verify against pointer; không packed encoding |
| T/A/L/Q/readyAt/N/K/eligibility | Staking.principal/availableStake/lockedStake/pendingWithdrawal/withdrawalReadyAt/activeReviewCount/remainingCapacity; isEligible optional redundant |
| individual bond settlement | Staking.locks(reviewId), constants B/P |
| reward claimable / compensation claimable | Coordinator.rewardCredit(wallet) / Staking.slashCredit(wallet), global own balances |
| token balance/allowance/gas | verified token.balanceOf/allowance(owner,exact spender), public getBalance ETH |
| policy/bindings | Coordinator.registry/token/staking/policyHash/constants; Staking.token/coordinator/constants; code/source manifest verified riêng |
| proposal close reason/rationale hash/paid history/discovery | canonical bounded events; không thay live authorization |
| chain timestamp/network | getBlock(B).timestamp/hash và verified RPC chainId; selected wallet chain riêng |

Không shadow copy project state trong coordinator UI; absence coordinator enrollment không đồng nghĩa absent Registry project. Public critical read lỗi không fallback historical rồi enable write. Policy/bindings/code checks cache immutable theo chain/coordinator/Registry/token/source version, invalidate khi config hoặc canonical verification đổi; live record/state luôn refresh.

Một orchestration snapshot cho Registry + escrow + Phase3 tại project: acquire B/hash/time → resolve verified identity → grouped getters cùng B → dependent milestone/proposal/review/lock cùng B → kiểm tra hash block trước commit snapshot. Dashboard own-account snapshot cũng B; project cards từ discovery hydrated tại B (có nhãn B). Nếu RPC failover không phục vụ B/hash giống nhau, retry toàn nhóm hoặc giữ snapshot cũ stale; không merge half-new buckets. Key `(chainId,registry,coordinator,staking,projectId,account,B,hash)`; in-flight dedupe, request version và cleanup guards, StrictMode không nhân request. Không giant global app context mutable.

State read: initial skeleton; ready; refreshing giữ nguyên cards với line nhỏ; stale/error giữ last snapshot timestamp + disable writes; partial-history error không khóa verified reward/stake action độc lập. Unknown numeric field dùng “Chưa đọc được”, không0. Manual “Đọc lại từ chain” hợp nhất project refresh với Phase3; mount/project change/post-user transaction là full refresh triggers. Focus/blur/pageshow/visibility: **0 RPC**, không spinner. Account event chỉ slice, dashboard discovery đổi ví được tải chủ động theo wallet event một lần với old-list invalidation (không full project refresh loop). Timer chỉ render countdown.

## 13. Discovery, history và RPC budget

Contracts không enumerate reviewer reviews/proposals. Freeze **bounded direct canonical log discovery**, không bắt buộc backend/indexer mới hoặc đổi historical asset Phase2. Sau explicit wallet connection, lấy logs ReviewProposed topic proposedReviewer và ReviewAccepted topic assignedReviewer từ verified coordinator deployment block đến snapshot B. Hai event streams cho candidates; getProposal(projectId)/getReview(reviewId)/getProject/escrow xác minh current status, không giữ expired/settled thành active chỉ từ logs. ReviewAccepted cung cấp projectId; proposed logs projectId non-indexed nhưng decoded từ cùng event. Dedupe chain/address/txHash/logIndex và blockHash; proposal ID/nonce chống replay. Permissionless observer project không cần wallet-wide scans.

Log windows tối đa2,000 blocks/request, concurrency2; provider range rejection giảm window, không unbounded retry. Budget mỗi discovery tranche tối đa20 getLogs calls tổng (hai streams) trước yielding; cursor/coverage hiển thị và “Tải tiếp danh sách”. Không tuyên bố “không có lời mời” cho đến deployment..B coverage complete. v1 deployment mới nên range nhỏ; tốc độ lịch sử lớn vẫn paginated. Cached candidate IDs/cursor chỉ display hints; reverify canonical cursor hash, nếu mismatch bỏ orphan range/rebuild; simple v1 có thể reset toàn cached discovery. Thêm ô “Mở dự án bằng Project ID” làm direct authoritative lookup khi discovery incomplete/provider unavailable. Global stake/reward critical không chờ logs, không enumerate tất cả Registry projects. Lists tối đa10 cards/page; hydration boundedMap concurrency4 và same-block multicall; tiếp tục discovery không tự sign hay focus fetch. On manual refresh kiểm tra canonical cursor và overlap trước hydrate mới. History của paid rewards/slash/proposals là explicit load với coverage range, độc lập critical state.

Current stack đã hỗ trợ viem batch.multicall. Plan reuse public transport/boundedMap; không JSON-RPC batch assumption vì transport hiện xử lý từng request; grouped readContract bằng Multicall3 thật. Anvil khi Multicall3 không có code: bounded parallel eth_call tại B, diagnostics ghi fallback; Sepolia verified Multicall3 failure không tự trả guessed state.

| Critical path | Logical contract calls (ước lượng, cold binding tách) | Healthy transport target |
|---|---|---|
| Public project Phase3 increment | getProject + getProposal + <=2 attempt records + <=2 locks = <=6; reuse Registry/escrow fields đã có | <=3 thêm eth_call multicall groups, 0 critical getLogs; tổng project cold target <=18 JSON-RPC logical requests cho fixture1–2 milestones |
| Dashboard account summary | T,L,Q,readyAt,N,A,K,rewardCredit + balance/allowance (10 calls), ETH riêng | Warm <=6 logical requests gồm B/block/ETH và <=2 multicall groups; cold bindings target <=12 |
| Creator propose preflight | project/proposal/current milestone+state/id and Registry bindings, optional candidate stake warning | Warm <=8 logical requests + simulate/estimate; không history request |
| Accept preflight | proposal/project/review/escrow snapshot + own staking current fields | Warm <=8 logical requests + simulation; no per-field HTTP loop |

Counts là **mục tiêu thiết kế chưa đo**, logical calls khác actual HTTP/failover/chain verification. Diagnostics đo cả critical/history/account/attempt counts, duration, retries; code cold checks và token/config binding phải được tính trong report. Nếu implementation vượt target phải giải thích dependency/batching hoặc sửa trước acceptance, không drop safety reads. Mục tiêu p95 critical-ready<=5s trên healthy test RPC/fixture1–2 milestones, không chờ metadata/history. Với public stall dùng existing RPC policy timeout4s/deadline20s; page critical watchdog30s đưa visible retry error, không spinner vô hạn. 20-log tranche có progress/cancel/yield, không nằm trong critical p95. Manual refresh dedupe, không auto refresh mỗi tiny field hay focus. Không hứa p95 live public trước đo. UI critical render không chờ đầy đủ metadata tất cả milestones; verification evidence chỉ cần khi user chuẩn bị quyết định.

## 14. Action gating matrix

Tất cả rows áp dụng common gate **G**: user explicit intent; supported verified deployment/live snapshot; selected provider đúng account; network Sepolia11155111 (Anvil31337 chỉ explicit dev); sufficient gas estimate; no same-sender conflicting pending/unknown action; fresh head read + simulation + recheck signer. Disconnected chỉ CTA connect; wrong role ẩn protected action; right role sai state disabled với reason. Public cleanup thấy read-only eligibility trước connect. Contract là ultimate authority, UI không dựa revert làm UX chính. Preflight không gửi transaction. Post-refresh **P** = snapshot đồng bộ sau receipt (project/escrow/coordinator/lock nếu liên quan), account token/ETH/allowance và staking/credits liên quan; invalidate only matching caches, không reload mọi project/history. Tất cả rows là planned implementation.

| Write / label | Ai thấy / click thêm G | State và preflight reads | Likely errors (mapping §15) | Refresh sau receipt |
|---|---|---|---|---|
| token.approve / “Cho phép dùng X mUSDC” | Owner đang deposit/enroll; click allowance<amount | balance/token/decimals/chain/exact spender + bounded amount; simulation | InsufficientBalance, token call failure, rejection | allowance/balance; vẫn chờ user final action; không auto register/stake |
| staking.stake(x) / “Stake X mUSDC” | Connected dashboard owner | x>0, <=balance, allowance>=x; dưới M vẫn hợp lệ | ZeroAmount, UnsupportedTokenBehavior, token errors | T/A/Q/readyAt/K, token/allowance P |
| requestWithdraw(x) / “Yêu cầu rút” | Owner | Q0,0<x<=A; reread T/L/Q/A/K,W | WithdrawalPending, ZeroAmount, InsufficientAvailableStake | T/A/Q/readyAt/K P |
| cancelWithdraw / “Hủy yêu cầu rút” | Owner Q>0 | reread Q/time | NoWithdrawalRequest | Q/time/A/K P |
| withdraw / “Rút stake đã đến hạn” | Owner Q>0; mature | Q/time, chainTime>=readyAt, token transfer simulation | WithdrawalNotReady, NoWithdrawalRequest, token errors | T/Q/time/A/K + token P |
| registerProject / “Nạp ngân sách và thiết lập đánh giá” | Registry creator, gateway project not enrolled | Funding/current0/first Pending count0, terms48h/48h, bindings/count, exact2*n*R balance/allowance | AlreadyRegistered, EnrollmentTooLate, UnsupportedProjectTerms, InvalidEscrow, token errors | Registry/escrow/coordinator exists/buckets + allowance/token P |
| proposeReview / “Mời reviewer” | Creator enrolled | Active/current Submitted/count0..1; empty open slot; review Absent; available>=R; remaining>=24h; address exclusions; candidate stake warning-only | InvalidReviewer, OutstandingReview, StaleSnapshot, InsufficientReviewTime, InsufficientRewardBalance | getProject/getProposal + current milestone; no stake mutation P |
| cancelProposal / “Hủy lời mời” | Creator current open | current proposal ID/open pointer; not accepted; không thêm time gate | StaleProposal, Unauthorized | proposal/open/reserved/available P |
| expireProposal / “Dọn lời mời hết hạn” | Public cleanup; any connected caller | current open; chainTime>acceptBy OR !_matches live escrow snapshot | DeadlineNotReached, StaleProposal, InvalidEscrow | proposal/buckets; no slash/stake mutation P |
| acceptReview / “Nhận đánh giá” | Named proposed wallet | current ID/open, <=acceptBy, D−now>=24h, exact snapshot/reservedR, reviewAbsent; CURRENT T>=M/A>=B/N<C/K>0 | NotProposedReviewer, AssignmentExpired, IneligibleReviewer, CapacityExceeded, InsufficientAvailableStake, stale errors | project/proposal/review/lock + T/L/A/N/K P |
| recordDecision(true/false) / explicit milestone action | Assigned wallet Accepted | now<=D, exact current snapshot, rationaleHash nonzero; evidence acknowledgment; **không** economic eligibility gate | NotAssignedReviewer, ReviewExpired, InvalidRationaleHash, StaleSnapshot, DuplicateDecision, EscrowStateMismatch | escrow outcome/count/retry/project, review/lock/reward/T/L/A/N/K P |
| settleTimeout / “Xử lý đánh giá quá hạn” | Public cleanup; any caller | Accepted,now>D, stored attempt's escrow milestone + exact _matches OR _reconciled reachability, lock | DeadlineNotReached, AlreadySettled, EscrowStateMismatch | old record/lock, live milestone (possibly retry), staking principal/K/creator slash credit/project budget P |
| baseline processMilestoneTimeout / state-specific deadline label | Public baseline controls | Current active escrow; submission/review/retry deadline passed; accepted obligation uses coordinator cleanup first; no blind old-attempt write | DeadlineNotReached, InvalidMilestoneState/ProjectState | escrow + coordinator projection; flag needed invitation/review cleanup P |
| claimRewards / “Nhận phí đánh giá” | Owner rewardCredit>0 | CURRENT own global credit, token binding; no allowance | NothingToClaim, token errors | rewardCredit/token; paid receipt/history invalidate P |
| claimSlashCredit / “Nhận khoản bù” | Creator/beneficiary own credit>0 (dashboard/project if applicable) | CURRENT staking.slashCredit(account), all global credit | NothingToClaim, token errors | own slashCredit/token + project history display P |
| closeProjectBudget / “Chốt ngân sách reviewer” | Public cleanup; Creator primary placement | enrolled notclosed; escrow Completed/Refundable; open IDs0/reserved0 (rewardCredit may remain) | OutstandingReview, ProjectNotTerminal, AlreadyClosed | available/refundable/closed P |
| claimProjectRefund / “Nhận lại ngân sách reviewer chưa dùng” | Project creator | registered current refundable>0; closed reflected; creator Registry match | Unauthorized, NothingToClaim, token errors | refundable/token + canonical refund history P |

Baseline create/contribute/activate/submitEvidence/finalize/creatorWithdraw/contributorRefund giữ gates Phase2. Opt-in create cố định reviewer/terms; activate frontend bổ sung enrolled gate; submit retry sau count1 theo retryDeadline; finalize không tự claim reward/refund. Phase3 human decision chỉ Coordinator, không dùng existing escrow direct approve/reject buttons cho assigned wallet. Staking.lock/settleLock chỉ internal authority, **không** expose wallet buttons.

## 15. Custom Solidity errors → Vietnamese UI

Decode ABI nested revert theo target và signature/payload (Unauthorized()/DeadlineNotReached() baseline khác overload có args). Mọi tên custom errors trong hai contracts mới được map dưới đây; raw selector/args/cause chỉ diagnostics. Không show error name làm sole message; unknown revert có message generic + diagnostic reference, không fabricate retry exhaustion error (không có coordinator RetryExhausted).

| Error(s) | Copy Vietnamese / recovery |
|---|---|
| Unauthorized(address), escrow Unauthorized() | “Ví này không có quyền thực hiện thao tác. Kiểm tra ví đang kết nối.” |
| InvalidBinding(), UnsupportedToken() | “Cấu hình hợp đồng hoặc token không phù hợp. Chưa thể giao dịch.” Khóa writes, không đề nghị user approve để sửa |
| UnsupportedTokenBehavior() | “Token không chuyển đúng số lượng yêu cầu; giao dịch đã bị hoàn tác.” |
| InvalidProject(bytes32), Registry UnknownProject(bytes32) | “Không tìm thấy dự án hợp lệ. Kiểm tra Project ID.” |
| InvalidEscrow(bytes32,address) | “Không xác minh được hợp đồng giữ vốn của dự án. Đã khóa thao tác.” |
| InvalidReviewer(address) | “Địa chỉ reviewer không được phép: không dùng ví người tạo hoặc địa chỉ hợp đồng hệ thống.” Zero cũng invalid |
| AlreadyRegistered(bytes32) | “Dự án đã thiết lập hệ thống đánh giá. Đọc lại trạng thái.” |
| EnrollmentTooLate(bytes32) | “Chỉ thiết lập hệ thống đánh giá khi dự án còn đang gọi vốn.” |
| UnsupportedProjectTerms(bytes32) | “Dự án cần thời hạn đánh giá và gửi lại bằng chứng đều là 48 giờ.” |
| ZeroAmount() | “Nhập số mUSDC lớn hơn 0.” |
| InsufficientAvailableStake(required,actual) | “Stake khả dụng không đủ: cần X mUSDC, hiện có Y mUSDC.” Context request dùng requested amount, accept dùng B; Q reason bổ sung |
| WithdrawalPending() | “Đã có yêu cầu rút. Hủy hoặc hoàn tất yêu cầu đó trước.” |
| NoWithdrawalRequest() | “Không còn yêu cầu rút đang chờ. Đọc lại trạng thái.” |
| WithdrawalNotReady(readyAt) | “Chưa đến hạn rút; có thể rút từ [timestamp/timezone].” |
| IneligibleReviewer(address) | “Tổng stake chưa đạt mức tối thiểu 100 mUSDC để nhận đánh giá mới.” Read constants v1 |
| CapacityExceeded() | “Đã đạt tối đa 4 đánh giá đang hoạt động.” |
| DuplicateLock(bytes32), InvalidLockState(bytes32) | “Bản ghi bảo đảm không phù hợp với thao tác này. Đọc lại đánh giá; nếu vẫn lỗi, xem thông tin kỹ thuật.” Không expose privileged retry |
| NothingToClaim() | Context: “Chưa có phí đánh giá / khoản bù / ngân sách hoàn lại để nhận.” |
| TimestampOverflow() | “Thời gian chain không nằm trong phạm vi hệ thống hỗ trợ. Chưa thể thực hiện.” |
| NotProposedReviewer(bytes32,address) | “Lời mời này dành cho ví reviewer khác.” |
| NotAssignedReviewer(bytes32,address) | “Chỉ ví reviewer đã nhận đánh giá này được ghi nhận quyết định.” |
| InvalidState(bytes32,uint256) | “Đánh giá không ở trạng thái cho phép thao tác này. Đọc lại chain.” |
| StaleProposal(bytes32) | “Lời mời đã thay đổi hoặc đã đóng. Mở lời mời hiện tại.” |
| StaleSnapshot(bytes32) | “Milestone hoặc lần đánh giá đã thay đổi. Không thể dùng bản ghi cũ.” |
| InsufficientReviewTime(deadline) | “Không còn đủ 24 giờ để nhận đánh giá trước hạn. Không thể mời hoặc nhận lời mời này.” |
| AssignmentExpired(acceptBy) | “Đã hết hạn chấp nhận lời mời lúc [timestamp].” |
| ReviewExpired(deadline) | “Đã qua hạn đánh giá; không thể ghi nhận quyết định.” |
| DeadlineNotReached(uint256), baseline DeadlineNotReached() | Context: “Chain chưa qua hạn để xử lý hết hạn.” Include appropriate D/acceptBy/submission/retry timestamp |
| AlreadySettled(bytes32), DuplicateDecision(bytes32) | “Đánh giá này đã được xử lý / đã có quyết định; không thể thực hiện lại.” |
| InvalidRationaleHash() | “Cần lý do đánh giá hợp lệ trước khi xác nhận quyết định.” |
| InsufficientRewardBalance(required,actual) | “Ngân sách phí reviewer không đủ cho thao tác này. Đọc lại ngân sách dự án.” Không suggest nonexistent top-up API |
| OutstandingReview(bytes32) | “Còn lời mời hoặc đánh giá chưa xử lý. Hoàn tất bước đó trước.” |
| ProjectNotTerminal(bytes32) | “Chỉ chốt ngân sách khi dự án đã hoàn tất hoặc chuyển sang hoàn vốn.” |
| AlreadyClosed(bytes32) | “Ngân sách reviewer đã được chốt. Đọc lại khoản hoàn.” |
| EscrowStateMismatch(bytes32) | “Trạng thái đánh giá không khớp hợp đồng giữ vốn. Đã chặn thao tác để tránh xử lý sai.” No blind retry |
| SafeTransferLib.TokenCallFailed(), TokenBalanceQueryFailed() | “Không thực hiện được chuyển token / đọc số dư token.” Refresh balance/allowance; không gọi success |
| ReentrancyGuard.ReentrantCall() | “Hợp đồng đã chặn thao tác lồng nhau; giao dịch bị hoàn tác.” |
| MockUSDC.InsufficientBalance(), InsufficientAllowance() | “Số dư mUSDC không đủ” / “Quyền dùng mUSDC chưa đủ cho đúng hợp đồng nhận.” |
| MockUSDC.ZeroAddress(), FaucetCooldownActive(uint256), FaucetCapReached() | “Địa chỉ nhận không hợp lệ” / “Faucet thử nghiệm chưa đến lượt nhận tiếp” / “Đã đạt giới hạn faucet.” Faucet baseline, không tự mint |
| Escrow.RetryUnavailable() | “Không thể gửi lại bằng chứng: đã hết hạn hoặc đã dùng lần thử cuối.” Distinguish bằng fresh count/time |
| Escrow.DeadlinePassed(), InvalidProjectState(...), InvalidMilestoneState(...), InvalidMilestoneId(...) | “Đã quá hạn thao tác” / “Trạng thái dự án hoặc milestone đã thay đổi” / “Milestone không hợp lệ.” Refresh context |
| Escrow.InvalidEvidence() | “Cần hash và đường dẫn bằng chứng hợp lệ.” |
| Other baseline creation/funding/refund errors | Giữ action-specific Phase2 mapping; không thay bằng reviewer error. Financial constructor/config errors không cấp quyền skip checks |

Client errors: wrong network “Ví đang ở mạng khác; chuyển sang Sepolia”; 4001 “Bạn đã từ chối yêu cầu trong ví”; provider unavailable “Chưa tìm thấy ví tương thích”; RPC unavailable “Chưa đọc được chain; thử Đọc lại từ chain”; insufficient ETH “Không đủ Sepolia ETH để trả phí gas”; confirmation_unknown “Chưa xác minh được giao dịch; kiểm tra hash trước khi gửi lại”. Reverted receipt là failed đã xác định; timeout receipt polling không phải revert. Error lúc preparation chưa có tx phân biệt tx submitted. Generic retry không gọi write lần nữa tự động.

## 16. Components/hooks theo conventions hiện có

Giữ React lazy page và blockchain gateways; chia feature `features/reviewer/` và `pages/SepoliaReviewerPage/`, không đặt logic trong Demo contexts. Planned structure (không files/code được tạo ở task này):

| Module | Trách nhiệm |
|---|---|
| Phase3ReviewPanel | Project composition/status/role gates + attempt timeline; nhận typed snapshot, không tự read từng child |
| ReviewerStakingSummary + WithdrawalControls | T/A/L/Q/N/K, deposit/request/cancel/execute forms |
| ReviewerProposalCard + ActiveReviewerCard | Project context, deadlines, explicit acceptance/decisions; reuse ở dashboard/project |
| ReviewerBudgetPanel + ReviewerCreditsCard | Project buckets/refund vs wallet rewards/compensation, tách attribution |
| ReviewDecisionDialog | Evidence acknowledgment, rationale bytes/hash/download, exact summary |
| ReviewDiagnostics | Addresses/IDs/raw amounts/B/hash/time/chain/provider/policy/tx hashes/errors |
| blockchain/reviewerGateway.ts (planned) | ABI/bindings, same-block reads, simulation/write adapter reuse transactions/provider/RPC, no EOA escrow decision |
| blockchain/reviewerAvailability.ts (planned) | Pure capability functions role+chain snapshot+timestamp; reasons, identity checks; no duplicated mutable lifecycle |
| blockchain/reviewerDiscovery.ts (planned) | Bounded canonical logs/cursor/candidate verification; history never authority |
| usePhase3ProjectReview / useReviewerAccount / useReviewerDiscovery | Snapshot lifecycle/dedupe/version; compose read APIs, explicit refresh; no focus loops |

Reuse Button/Modal/ConfirmationDialog/StatusBadge/Skeleton/EmptyState và existing toast patterns. Wallet ownership một selected provider session của on-chain gateway flow, tránh page/card mỗi cái reconnect. Khi tách reuse từ SepoliaEscrowPage phải giữ lifecycle regression tests; không tạo global store ghi quyền ví trong localStorage. ABI mới derive từ compiled source ở authorized implementation, include all custom errors để decode. Hooks không gọi writes trong useEffect, chỉ controller user action. Tx controller reuse hash/error phases.

## 17. Mobile/accessibility/loading

Test320/375/768px và desktop: summary2 columns tối đa trên phone hoặc definition list; proposal/review vertical cards, no mandatory wide table; diagnostic raw values wrap. Addresses truncate visual + copy full + accessible label; deadline hiển thị hai dòng có timezone, không truncate. Buttons reachable gần card/confirmation, tối thiểu44px target, không sticky bar che content. Approve/reject separate labels, destructive reject confirm; keyboard order rõ, modal focus trap/return focus/Escape, visible focus. State có text/icon, không color-only. Disabled reason text liên kết aria-describedby ngoài disabled button (keyboard đọc được); aria-live polite cho progress, role=alert cho actionable errors. Loading không biến data absence thành0; reward/RPC errors tại section liên quan. Empty thật, partial list, no wallet, no deployment, wrong network, stale snapshot, metadata unavailable và retry exhaustion có messages khác nhau.

## 18. Test strategy và exit

[Acceptance matrix](./PHASE3_FRONTEND_ACCEPTANCE_MATRIX.vi.md) là executable expectations trước code, tất cả **PLANNED / NOT RUN**. Pure tests role/gates/format/errors/time at D±1/X/W; Vitest component tests giống lifecycle tests hiện có (happy/empty/loading/stale/account races); gateway tests mocked pinned RPC, counts/multicall/failover/code identity; meaningful local Anvil integration với real baseline Registry/escrow + two new contracts; browser mobile/keyboard/deep-link/reload. Không viết tests mirrored implementation ở design task. Contract test PASS không là frontend PASS. Required later regression: Phase2 wallet/focus/confirmation_unknown/direct-link/metadata/portfolio suite, TypeScript/build, public runtime; không chạy hôm nay vì không đổi code.

Evidence mỗi row: implementation commit + command/environment + expected/actual + assertion/screenshot nơi hữu ích + block/hash/tx sender/target/args nếu có write. Synthetic boundary tests kiểm tra contract timestamp semantics; browser manual không thể tự chứng minh equality đúng block. Reorg dùng deterministic synthetic RPC/log fixtures, không gây live chain reorg. No blank PASS cho categories chỉ từ một happy path.

## 19. Sepolia preparation (không thực hiện)

Later authorization riêng cần verified new coordinator deployment cùng immutable trusted Registry/token và child staking; source/constructor/bytecode/policy constants/getters/deployment block/address manifest; no A/B/C mutations. Frontend config verified before enabling writes, HTTPS deployment/direct route fallback verified. Test accounts creator/reviewer và gas/mUSDC/explicit approvals có đủ, không lấy private keys vào browser.

Planned sequence: new opt-in project create → Funding enrollment/full budget → contributor funding/activate → creator evidence → reviewer stake → proposal/accept → approve hoặc reject → reward claim → baseline finalize/release → close unused budget/refund → compensation scenario riêng. Withdrawal request/cancel/re-request/mature48h có acceptance schedule, không shortcut contract time trên Sepolia. Inactivity/retry mandatory acceptance scenario riêng được đồng ý: submit/early propose/accept before window, đợi D+1 chain, settle timeout, credit10/release90/no reward, retry evidence within48h, distinct attempt2/reviewer, stale ID blocked, terminal/refund/slash claim. Timing cần plan nhiều ngày, không deploy-only claim PASS.

Mỗi step user-signed receipt + canonical state readback/exact token deltas; browser reload/direct link/dashboard discovery coverage/public HTTPS wallet-free reads; provider/account/network changes without writes; hash retention/unknown polling test synthetic hoặc safe read-only, không resend ambiguous tx. Cross-reference contract SEP01..09; frontend matrix SEP rows distinct. Existing wallet unsafe-site warning remediation là separate readiness concern; không bypass để đạt PASS.

## 20. Deferred, decisions và blockers

Hoãn reputation, arbitration, governance, committees/voting, random selection, protocol token UI, analytics/charts, reviewers directory/pool, push notifications/automatic keepers, mandatory backend/indexer và plaintext rationale publishing. Không extra adapter/migration/admin rescue/cooling vì contract không có. Public log scans + project direct lookup là v1 choice; nếu production history quá lớn, evaluate indexed discovery riêng, vẫn verify live state.

Không còn major design ambiguity/blocker cho mock-token v1. Những thiếu deployment addresses, HTTPS evidence, measured RPC performance, frontend implementation/tests và scheduled Sepolia48h scenarios là **future execution gates**, không địa chỉ giả hoặc frontend PASS. Mọi limitations (global credits, partial history, immutable deadline, enrollment trước activate) đã có cách trình bày/gating cụ thể. Scope docs đã kiểm tra; không thay baseline CI/security evidence.

**PHASE 3 FRONTEND DESIGN = ACCEPTED FOR IMPLEMENTATION**

**PHASE 3 FRONTEND IMPLEMENTATION = NOT STARTED**

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
