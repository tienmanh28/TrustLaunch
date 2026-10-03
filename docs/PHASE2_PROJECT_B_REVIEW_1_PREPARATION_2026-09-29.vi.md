# Project B — Review milestone 1 preparation

**Trạng thái:** Submit 1 checkpoint CLOSED. Read-only RPC/evidence và **cả hai** simulation approve/reject PASS tại head `11802283`. **REVIEW 1 SIGNING GATE CLOSED**: cần browser Reviewer exact-block và quyết định nội dung từ user. Không có transaction được gửi.

## Chain, ví và trạng thái

[Preflight evidence](./evidence/phase2-sepolia-b/review-1-preparation-2026-09-29.json) đọc Sepolia `11155111` block `11802283` (`1790619756`): Registry/token/2 project đúng baseline sau Submit 1. A Funding/0, cả hai milestone Pending, escrow/credit/refund 0. B Active/currentMilestoneId 1; milestone 0 Released/300, milestone 1 Submitted/700, evidence hash/URI đúng, rejection count 0/retryDeadline 0. B escrow token và totalContributed 1.000 mUSDC; credit/creatorWithdrawable 300, refund 0. Review deadline `1790791656` = **2026-10-01 01:07:36 UTC+7**, còn mở tại head. Creator nonce `23/23`; Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` có `0.052034145852670496 ETH`, token 0, nonce latest/pending `11/11`. Số dư Reviewer vượt ngưỡng vận hành 0.020 ETH; MetaMask smart-account quote vẫn cần kiểm tra nếu sau này mở gate.

## Đánh giá evidence và giới hạn nội dung

File frozen [`milestone-1-report-v1.md`](./evidence/phase2-sepolia-b/milestone-1-report-v1.md) dài 1628 bytes, Keccak-256 `0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d`. On-chain `criteriaHash` khớp chuỗi “Publish the Phase 2 project B milestone 2 report”; evidence hash/URI on-chain khớp file/`ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a`. Pinata và Filebase đều HTTP 200 và trả **đúng bytes** file local.

Nội dung report là tài liệu **preflight tài chính và kiến trúc tại snapshot lịch sử `11795217`**, mô tả hai project khi còn Funding/0, reviewer chưa có token/allowance và các transaction tương lai dự kiến. Nó tự ghi rõ không nhận đã hoàn thành funding, review, finalization, withdrawal hoặc hosted indexing. Vì vậy bằng chứng mạnh cho việc **đã công bố một report đúng file/criterion**, nhưng **không chứng minh hoàn tất workflow hiện tại**; câu “As of 2026-09-28 … remained at a read-only preflight” cần hiểu theo snapshot lịch sử cụ thể, không phải trạng thái tại cuối ngày. Reviewer phải quyết định liệu phạm vi nội dung đó có đáp ứng milestone đã cam kết hay cần reject/yêu cầu báo cáo khác. Hash/CID chỉ chứng minh tính toàn vẹn và availability lúc kiểm tra, không tự quyết định chất lượng.

## Hai simulation riêng, chưa chọn action

Từ Reviewer tới đúng B escrow, ETH value 0, milestone ID 1: `approveMilestone(1)` `eth_call` PASS/direct gas `37819`; `rejectMilestone(1)` `eth_call` PASS/direct gas `43554`. Đây là **hai phương án loại trừ nhau**, chưa action nào được mở để ký. Approve sẽ chỉ đổi milestone 1 `Submitted→Approved`, `MilestoneDecisionRecorded(1,true,0)`; chưa credit thêm 700 hay chuyển token. Reject lần đầu sẽ đổi milestone 1 `Submitted→Rejected`, rejectionCount `0→1`, retryDeadline = mined timestamp + `259200s`, `MilestoneDecisionRecorded(1,false,1)`; chưa tạo refund ở lần reject đầu. Cả hai giữ credit 300, escrow token 1.000, contribution 1.000 và A không đổi nếu mined đúng một call. Simulation chỉ chứng minh executable tại head, không thay đánh giá nội dung hoặc receipt tương lai.

## Browser gate còn thiếu

Chuyển MetaMask sang Reviewer; trên Project B Reload → **Đọc lại từ chain**. Gửi ảnh kèm snapshot block: full wallet Reviewer, selected MetaMask EIP-6963 provider, Sepolia `11155111`, B escrow, Active/1.000, credit 300/refund 0, milestone 1 **Submitted**/700, evidence hash/URI và review deadline. **Chưa bấm Reviewer approve hoặc reject.** User xác nhận rõ chọn **Approve** hay **Reject** sau khi cân nhắc phạm vi report; nếu cần thêm bằng chứng, giữ gate đóng. Sau khi có đủ sẽ đối chiếu RPC đúng browser block và chạy lại pre-sign riêng cho action đã chọn trước khi xem xét mở đúng một signing gate.
