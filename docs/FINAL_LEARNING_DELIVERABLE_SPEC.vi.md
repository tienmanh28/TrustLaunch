# Đặc tả bàn giao giáo trình TrustLaunch cuối dự án

**Trạng thái:** SPECIFICATION / PLANNED. Chưa tạo PDF. Đây là một phần Definition of Done của **toàn bộ TrustLaunch**, sau khi mọi Phase trong `ROADMAP.md` được đối chiếu và nghiệm thu theo phạm vi cuối cùng; không phải điều kiện đóng riêng Phase 2.

## Sản phẩm và người đọc

Bàn giao một bản nguồn Markdown có thể chỉnh sửa, một PDF tiếng Việt hoàn chỉnh được dựng lại từ bản nguồn, và các sơ đồ kiến trúc, luồng dữ liệu, trạng thái, trình tự. Độ dài theo nhu cầu giải thích (100–200 trang hoặc hơn nếu cần), không thêm nội dung lặp để đạt số trang. Người mới với Web3 phải đọc từ đầu và tự giải thích được kiến trúc, luồng tiền, ranh giới tin cậy, cách kiểm chứng, lỗi đã gặp và lựa chọn thiết kế. Bản này vừa là giáo trình vừa là hồ sơ kỹ thuật có thể truy vết.

Mọi khái niệm đi theo thứ tự **trực giác → ví dụ đơn giản → bản chất kỹ thuật → code/contract → kiểm thử → trường hợp lỗi → hệ quả bảo mật**. Khi thuật ngữ xuất hiện lần đầu, giải thích bằng tiếng Việt trước. Mỗi thành phần phải trả lời: giải quyết vấn đề gì, vì sao cần, nếu bỏ đi sẽ thế nào, input/output/state/quyền của ai, nguồn dữ liệu nào có thẩm quyền, cách kết nối, failure mode và bằng chứng kiểm chứng. Các giải thích dùng commit, code, test và evidence cuối cùng, không dựa vào trí nhớ hội thoại.

## Khung chương bắt buộc

1. Bài toán, mục tiêu sản phẩm, actor, threat model, trust assumptions, phạm vi và tiêu chí thành công.
2. Kiến thức nền theo ví dụ xuyên suốt: EVM, contract, token/allowance, giao dịch/gas/receipt/event, ví/provider/signer/RPC/chain ID, escrow, hash, state machine, invariant, indexer, read model, replay, reorg và các thuật ngữ của Phase sau khi thực sự dùng.
3. Kiến trúc ban đầu, lý do chia Phase và dependency Phase 1 → 6; đánh dấu IMPLEMENTED, VERIFIED, PLANNED / EXPERIMENTAL tại phiên bản cuối.
4. **Mỗi Phase một chương:** bài toán, nền tảng, kiến trúc trước/sau, thành phần và code, data flow, state transitions, security assumptions, automated tests, manual checkpoint, từng acceptance criterion, bug và cách debug/sửa, bằng chứng nghiệm thu, giới hạn, phần Phase sau kế thừa.
5. Luồng thực tế theo sequence/data-flow: tạo project, approve/contribute, evidence/review/finalize, withdrawal/refund, Registry → event → indexer → SQLite → API → UI → RPC verification, wallet/provider interaction. Với mỗi bước chỉ rõ input/output, ai ký, on-chain/off-chain, gas, state/event, nguồn đọc và source of truth.
6. **Security Engineering & Threat Model of TrustLaunch:** với từng nguy cơ có liên quan, trình bày lỗi → nguyên nhân → ví dụ → hậu quả/cách lợi dụng ở mức khái niệm → kiểm soát thực tế → test/evidence → residual risk. Bao quát quyền và vai trò, rút/hoàn/settle lặp, accounting/token/allowance, external call/reentrancy khi áp dụng, state/deadline/retry, đơn vị số, sai account/chain/provider, RPC, event/indexer/replay/reorg/read model, metadata/hash/availability, deployment/ABI/bytecode/secret. Gắn nhãn **đã xảy ra**, **đã chủ động phòng/test**, **chỉ là threat**, hoặc **không áp dụng**; không mô tả threat như một bug đã xảy ra.
7. **Bug diary & failure case studies:** triệu chứng, giả định ban đầu, bằng chứng, nguyên nhân gốc hoặc phần chưa rõ, sửa, regression test, hệ quả bảo mật và bài học. Giữ cả lỗi đã sửa. Nguồn tích lũy là `DEVELOPMENT_JOURNAL.vi.md` và báo cáo chi tiết.
8. **Những lỗi thiết kế hệ thống thường gặp:** frontend/database làm nguồn sự thật cho tiền; sai ví/chain; state cũ/lặp; thiếu idempotency/invariant/trust boundary/diagnostics; chỉ test happy path; unit PASS nhưng browser FAIL; không test reload, quyền, failure path, artifact/deployment/config drift. Dùng ví dụ TrustLaunch với trạng thái bằng chứng đúng.
9. **Testing philosophy:** cho unit, integration, contract, fuzz, invariant, replay, frontend, smoke, browser/manual, Sepolia/on-chain, regression và end-to-end: test kiểm tra gì, tại sao, bắt/không bắt được bug nào, PASS chứng minh gì và không chứng minh gì. Nêu rõ automated PASS không thay cho MetaMask browser acceptance.
10. **Source of truth:** bảng so sánh contract state, events, RPC, indexer, SQLite, API, React state, wallet state, metadata về thẩm quyền, độ bền, stale, rebuild và hậu quả khi tin nhầm.
11. Code walkthrough chọn đoạn quan trọng, không chép cả repository: input/output, guard/modifier, state/event/invariant, security implication và lý do thiết kế.
12. Decision log và trade-off; lịch sử thay đổi kiến trúc, deployment, kiểm chứng và giới hạn cuối.
13. **How to Explain TrustLaunch in an Interview:** bài giải thích 30 giây/2 phút/5 phút, kiến trúc, bảo mật, bug khó, testing, trade-off và câu hỏi kỹ thuật dựa trên code thật, hướng tới hiểu bản chất thay vì học thuộc.
14. Glossary Anh–Việt: mỗi thuật ngữ có định nghĩa dễ hiểu, định nghĩa kỹ thuật và ví dụ TrustLaunch. Phụ lục tái lập build/test/deploy/receipt; bài tự kiểm tra có đáp án, nguồn tham khảo, mục lục, danh mục hình/bảng.

## Bộ sơ đồ tối thiểu

System/contract/frontend/deployment architecture; Phase evolution; trust boundaries; data flow và transaction lifecycle; project creation, contribution, review/finalization, withdrawal/refund, Registry-indexer-DB-API-UI, wallet/provider sequences; project/milestone state machines. Ưu tiên Mermaid trong Markdown; PDF phải render rõ và có chú giải. Sơ đồ phải khớp code cuối, không biến thiết kế dự kiến thành kiến trúc đã chạy.

## Quy tắc bằng chứng và soạn thảo

- Phân biệt **IMPLEMENTED** (có code), **VERIFIED** (có test/evidence tương ứng), **PLANNED / EXPERIMENTAL** (chưa nghiệm thu). Riêng test phải phân biệt contract, frontend, integration, RPC/receipt, browser và deployment.
- Truy vết bài toán → quyết định → code → test → kết quả quan sát → giới hạn. Ghi commit, đường dẫn code/test, chain/address/hash/block khi liên quan; không công bố key/secret.
- Ghi nhận assumption sai, FAIL, manual checkpoint và quyết định trong `DEVELOPMENT_JOURNAL.vi.md`; mỗi milestone/bug/decision đáng kể cập nhật ngay khi phát sinh. Decision log ở `ARCHITECTURE_DECISIONS.vi.md`.
- Dùng nguồn kỹ thuật gốc cho khẳng định bên ngoài repository, đối chiếu lại khi biên soạn. Chương người mới và lượt soát kỹ thuật độc lập phải phát hiện thuật ngữ chưa giải thích, toán/accounting sai, sơ đồ lệch code và claim quá bằng chứng.

## Cổng tạo PDF cuối

Chỉ bắt đầu bản PDF cuối khi tất cả Phase theo scope cuối đã được xử lý, acceptance criteria đối chiếu, test suite cuối chạy, deployment/evidence cuối ghi, trạng thái từng tính năng được chốt và kiến trúc ổn định. Trước khi xuất, audit lại toàn repo, `ROADMAP.md`, commit history, contract/frontend/indexer tests, manifest, receipts, browser reports và toàn bộ `docs/`. Từ bản Markdown cuối dựng PDF có font tiếng Việt, mục lục/tham chiếu/sơ đồ/liên kết đọc được trên màn hình và bản in; dựng lại lần nữa để kiểm chứng khả năng tái tạo. Chỉ đánh dấu bàn giao hoàn tất khi **cả Markdown và PDF** đã được kiểm tra.

Brief trước đó ở `LEARNING_GUIDE_BRIEF.vi.md` vẫn là nguồn mục tiêu sư phạm; đặc tả này bổ sung cấu trúc, quy tắc bằng chứng và cổng bàn giao.

## Nguồn Phase 2 đã sẵn cho giáo trình, chưa phải chương cuối

- `PHASE2_WALLET_BROWSER_FAILURE_2026-09-27.vi.md`: ví hiển thị Anvil nhưng provider EIP-6963 trả Sepolia; phân biệt popup, `eth_chainId`, account, signer và fail-closed.
- `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`: một chữ ký Anvil tạo Registry record/escrow; direct link, Reload, fallback và indexer catch-up, không suy diễn nhiều transaction từ ảnh UI.
- `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`: receipt Phase 1 xác định deployer, read-only simulation, exact-byte metadata, integrity/truth/availability. Chưa có CID/pin/Registry Sepolia.
- `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md`: bảng criterion → loại bằng chứng → gap; dùng để tránh biến local test thành public PASS.
- `DEVELOPMENT_JOURNAL.vi.md` mục P2-READ-MODEL-002: vì sao unique key và project count chưa đủ, chain cursor/reorg, SQLite projection và source of truth. Khi viết chương cuối phải cập nhật kết quả public E2E thực tế hoặc giữ nhãn PENDING.
- `PHASE2_INDEXER_HARDENING_2026-09-27.vi.md`: test Bun synthetic và Anvil thật cho hai SQLite bằng nhau, watch block 17→18, cùng negative gate khi thiếu Sepolia Registry manifest; phân biệt catch-up local với vận hành hosted.
