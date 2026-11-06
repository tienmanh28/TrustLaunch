# P5-10 — Quy trình MetaMask do Owner kiểm soát

Code chuẩn bị cho local origin `http://127.0.0.1:4337`; mặc định `signingAllowed=false`, `executionAllowed=false`. Không có deployment hay Sepolia acceptance từ việc kiểm thử code này. Portfolio Public và Full DApp không import giao diện local này.

## Năm mục phê duyệt riêng

Codex chuẩn bị packet ignored gồm candidate SHA có CI PASS, exact manifest SHA, D/B/V đã xác nhận, lịch UTC/ICT, initial nonces và đủ 18 gas/fee ceilings cùng tổng theo ví. Owner phê duyệt riêng manifest, lịch, caps/confirmations, activation procedure và exact transaction; chấp thuận một mục không suy ra những mục còn lại. Chỉ tổng hợp activation record sau khi đủ approvals:

- Candidate/manifest và sandbox parameters; không phải production tokenomics.
- T0, funding cutoff, vesting start/cliff/end, thời gian tham gia ký D/V.
- Per-transaction gas/max fee/priority fee, D/V/total spending ceilings và confirmation policy (ít nhất hai canonical confirmations; không đồng nghĩa finalized).
- Quy trình ký này, fixed-cap fee policy và việc kích hoạt trên local origin.
- Exact transaction: from/chain/nonce/constructor/calldata/gas/fees/hash/CREATE address; không cấp quyền cho giao dịch khác.

Mẫu `OWNER-APPROVAL.example.json` luôn không hợp lệ để kích hoạt. Codex chỉ hoàn thiện approval thực tế **sau Owner approval riêng**, không để Owner phải sửa JSON hoặc chạy CLI. Approval file chứa public metadata, không private key/seed/signature; đây là consent record trên trusted local machine, không phải chứng minh chữ ký Owner.

Kích hoạt tương lai đòi đồng thời `P510_OWNER_SIGNING=1`, `P510_OWNER_APPROVAL`, `P510_OWNER_APPROVAL_SHA256`; hash phải khớp file đã review, approval phải đúng current clean Git HEAD, manifest, roles, timestamps, expiry, confirmation policy và đủ 18 caps. Missing/inconsistent/expired configuration chặn startup. Không có endpoint bật signing. Fixture browser không cho kích hoạt thật. Phiên read-only hiện tại không được thay các biến này.

## Ngoại lệ chỉ ProjectToken trước T0

Không đổi smart contract, T0 hoặc các vesting timestamps. Manifest dành riêng cho ngoại lệ có `preT0ProjectToken`, bind cửa sổ trước T0, fromD/nonce, calldata hash, unsigned signing-payload hash và expected CREATE. Vì thêm policy và thay candidate, SHA của manifest mới phải được Owner duyệt lại; không dùng approval của manifest cũ.

Approval bắt buộc có `projectTokenOnly` khớp policy cùng năm references riêng, không rỗng/không trùng, trong `approvals.manifest/schedule/caps/activation/transaction`. Approval thiếu scope hoặc bất kỳ reference nào bị từ chối. Đây là consent record trên trusted local machine, không phải chữ ký mật mã chứng minh Owner. Mặc định vẫn OFF; không tạo approval thực tế từ test hoặc từ yêu cầu chuẩn bị.

Permit chỉ mở step1 `deploy-project-token`: contract creation/value0, đúng calldata/nonce/from/chain/gas/fee hash. Preview và handoff recheck hai RPC, predicted address chưa dùng/chưa funding, account/nonces, budget, expiry, canonical prefix và simulation. Các steps2–18 bị khóa bằng scope này kể cả sau T0; không tự mở tiếp sau receipt1. Một authority rộng hơn sau này cần review/approval riêng và bảo toàn canonical receipt/journal evidence, không suy ra từ approvaltx1.

Scope hết hạn **đúng T0**. Receipt chỉ được chấp nhận nếu inclusion nằm trong cửa sổ pre-T0 đã duyệt; saved scope và confirmations đi cùng preview để vẫn reconcile chỉ đọc sau restart/expiry. Mọi mint event/runtime/immutable/supply/balance assertions giữ nguyên. Các manifest không dùng ngoại lệ giữ timing/dependency behavior cũ. Không dùng read-only path hoặc fake clock để tránh guard.

## Mỗi giao dịch

1. Owner tự chọn Sepolia và đúng tài khoản D/V trong MetaMask, rồi click **Connect MetaMask**. Không tự request accounts trên load, tự switch chain, thêm mạng hay dùng Anvil account. Các role đã được phê duyệt giữ nguyên khi đổi tài khoản; không phải gán lại D/B/V cho từng bước.
2. Codex chọn bước kế tiếp, đọc lại prefix receipts/bindings, chain/account/nonces/balance, timing, gas/fees và simulation qua PublicNode/Tenderly. Chỉ tạo unsigned intent từ ABI/bytecode và policy của đúng bước; không nhận arbitrary target/calldata từ HTTP.
3. Owner xem preview: actor, network, contract/action, exact calldata, nonce, gas/fee và ETH exposure, simulation, expected receipt và post-state. Preview có tuổi thọ tối đa60s. Đổi account/chain/provider, refresh, expiry hoặc metadata change làm mất quyền dùng preview cũ.
4. Chỉ khi activation và tất cả gates đạt, UI mới hiện checkbox/nút **Review this transaction in MetaMask**. Owner tick xác nhận riêng, click nút rồi tự kiểm tra và ký trong MetaMask. Không bỏ qua warning, kể cả PROD-REPUTATION-001.
5. Server re-simulate, kiểm nonce/fees/balance, rồi **fsync journal `SUBMISSION_UNKNOWN` trước khi trả one-shot handoff**. Process lock và busy guard chống hai tab/process dùng cùng checkpoint. Server RPC vẫn chỉ đọc; duy nhất browser có `eth_sendTransaction` sau trusted click và hai lần kiểm account/chain.
6. Hash trả về được giữ trong sessionStorage/public UI ngay cả khi account đổi hoặc server không ACK. Codex đối chiếu receipt/transaction identity, exact gas/fee envelope, canonical hash, confirmations, scoped events và post-state trên hai RPC. Chỉ sau `VERIFIED` mới lưu binding thật và chuẩn bị bước phụ thuộc.

Owner chỉ cần review chung, kết nối đúng tài khoản và review/ký từng giao dịch. Codex vận hành API, ước lượng lại, theo dõi thời gian/receipt, cập nhật evidence và chuẩn bị bước kế tiếp. API readback không tự mở MetaMask. Không gửi batch18 giao dịch hoặc tự chuyển sang lần ký tiếp theo.

## STOP và phục hồi

Rejection4001, popup gián đoạn, response mất, unknown hash/receipt, pending nonce, changed payload/fee/gas, cap breach, simulation failure, wallet warning hoặc reorg đều STOP. Không tự retry, replacement, cancel, tăng gas/fee hoặc reset journal. Sau handoff, ngay cả khi Owner từ chối, giữ unknown state để Codex điều tra activity/hash/nonces trước khi đề xuất phục hồi riêng. Không suy ra “chưa gửi” chỉ từ latest=pending.

Một global lock bảo vệ actual-session directory; lock stale sau crash làm startup STOP. Codex xác minh process đã chết và bảo toàn journal trước khi xử lý lock; không tự xóa evidence. Atomic rename + file/directory fsync giữ checkpoint trước wallet request. Refresh chỉ invalidates PREPARED, không xóa known/unknown submissions. Confirmation và reorg checks không thay thế finality proof.

## 18 bước và thời gian thật

Giữ thứ tự `STEPS`/ledger hiện có: deploy token → vault → exact approve/fund → TESTVOTE → voting Governor → atomic bootstrap → delegateD/V → partial claim → timed proposal/votes/queue/execute → voting-only proposal/vote → final claim. Năm external deployments tạo tám contracts, D12/V6/B0. Không cần B ký để nhận permissionless claim.

Chỉ materialize địa chỉ từ canonical receipt/runtime/getters; bootstrap child phải khớp CREATE nonce1/2/3, role handover và full role-event history. Predictive addresses không được dùng làm verified bindings. Chờ actual Active/Succeeded/Queued, voting clock và ETA; không timewarp Sepolia. Các bước1–4 phải trước funding cutoff; partial claim trong [cliff,end), final claim sau end. Missed window yêu cầu STOP và review mới, không sửa immutable vesting timestamps sau deploy.

## Gas và fee policy

Anvil gas không là ceiling Glamsterdam. Giữ tổng gas/state và execution cap riêng; không áp scalar16.7M cho tổng bootstrap state-heavy. Actual RPC/wallet phải hỗ trợ rules hiện hành; không vượt guard của ví bằng thủ thuật.

Mỗi quote dùng dual-RPC exact state và gas estimate, margin20%, bị chặn nếu vượt row cap. Fee bid lấy **fixed maxFee/priority được Owner duyệt**, phải đủ canonical base fee đồng ý giữa hai RPC. `feeHistory.reward` là advisory, không tạo quyền chi hoặc tự tăng bid. Provider percentile divergence vẫn được giữ trong evidence; policy này cần Owner review, không phải tuyên bố discrepancy đã biến mất. Mismatch block/basefee/nonce/runtime/receipt vẫn STOP. Cumulative exposure giữ cả unknown/reverted/verified handoffs, không tái sử dụng phần chưa tiêu để vượt row cap.

## Kết thúc nghiệm thu

`/api/phase5/acceptance` trả INCOMPLETE nếu thiếu18 actual verified receipts. Khi đủ, kiểm tra supply/balances, vesting, proposal votes/quorum, Timelock Done/config30, roles/history và canonical receipt events; frontend hiển thị cùng API projection. Không giả làm persisted production indexer. Output vẫn yêu cầu Owner acceptance review và không tự đánh dấu Phase5 PASS.

P5-01 production decisions deferred, Phase3/4 FULL PARTIAL, PROD-REPUTATION-001 OPEN và legacy P509-03 LOW tiếp tục được công bố. Không thay escrow, contracts, production, main, v1.0.0 hoặc sealed recovery records.
