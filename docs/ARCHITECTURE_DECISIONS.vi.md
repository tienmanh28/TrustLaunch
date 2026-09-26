# Decision log kiến trúc TrustLaunch

**Trạng thái:** đang duy trì. Mỗi quyết định ghi vấn đề, phương án, lựa chọn, lý do, trade-off/hậu quả, bằng chứng và điều kiện xem xét lại. Một lựa chọn có code không mặc nhiên đã nghiệm thu browser/deployment.

## ADR-001 — Escrow giữ token; Registry chỉ tạo và tra cứu dự án

- **Vấn đề:** nhiều project cần định danh/discovery mà không trộn tiền và quyền của từng project.
- **Phương án:** một contract giữ tiền cho mọi project; hoặc Registry/factory tạo escrow riêng mỗi project.
- **Chọn:** escrow riêng giữ tài sản/trạng thái tiền; Registry tạo và ghi nhận project/địa chỉ.
- **Lý do:** quyền, deadline, hạch toán và lỗi của một project được tách khỏi project khác. Phase 1 chứng minh luật một escrow trước khi Phase 2 thêm Registry.
- **Trade-off/hậu quả:** nhiều contract và event cần indexer/lookup; phải test uniqueness, địa chỉ canonical và isolation.
- **Bằng chứng/trạng thái:** Phase 1 Sepolia PASS; Phase 2 Registry và isolation VERIFIED local, browser create còn PENDING. Xem `PHASE1_ACCEPTANCE_2026-09-27.vi.md` và `PHASE2_ANVIL_FULL_FLOW_2026-09-27.vi.md`.
- **Xem xét lại khi:** chi phí triển khai hoặc yêu cầu nâng cấp đa project khiến kiến trúc hiện tại không phù hợp; mọi thay đổi phải giữ invariant tiền/quyền.

## ADR-002 — Event indexer và SQLite là read model có thể dựng lại

- **Vấn đề:** discovery/activity nhiều project khó truy vấn trực tiếp từ RPC trong UI.
- **Phương án:** UI quét RPC toàn bộ; hoặc indexer chiếu event vào database phục vụ API.
- **Chọn:** indexer/SQLite cho danh sách và lịch sử; state tài chính, identity và commitment quan trọng vẫn đối chiếu qua Registry/escrow RPC.
- **Lý do:** truy vấn nhanh và có replay; database có thể stale/hỏng, nên không là nguồn sự thật về tiền.
- **Trade-off/hậu quả:** cần cursor, idempotency, xử lý RPC lag/reorg, API identity check và fallback; list có thể chưa cập nhật kịp.
- **Bằng chứng/trạng thái:** replay local, browser Registry fallback khi projection chậm, CLI catch-up/idempotency và frontend live source selection PASS. Trong checkpoint browser create, count-only verification bị phát hiện thiếu: cùng count vẫn có thể sai ID/escrow/metadata. Frontend nay đối chiếu ID và immutable Registry record gồm creator/escrow/metadata hash/URI trước khi gắn nhãn `Indexer + Registry`; regression test kiểm tra dữ liệu giả cùng count. Public continuous indexer chưa nghiệm thu. Xem `PHASE2_INDEXER_CHECKPOINT_2026-09-27.vi.md`, `PHASE2_READ_MODEL_INTEGRATION_2026-09-27.vi.md` và `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`.
- **Xem xét lại khi:** khối lượng sự kiện, reorg hoặc SLA đòi hỏi hạ tầng lưu trữ/đồng bộ khác.

## ADR-003 — Metadata ngoài chain được ràng buộc bằng hash

- **Vấn đề:** mô tả/criteria dài không phù hợp lưu toàn bộ trên chain nhưng URI có thể đổi nội dung hoặc biến mất.
- **Phương án:** lưu JSON trên chain; lưu URI không cam kết; hoặc lưu URI cùng hash nội dung.
- **Chọn:** metadata off-chain với hash commitment on-chain; local Anvil path lưu theo nội dung và đọc lại để xác minh trước chữ ký.
- **Lý do:** phát hiện sửa nội dung; giảm chi phí chain.
- **Trade-off/hậu quả:** hash không bảo đảm file luôn truy cập được hoặc mô tả là đúng; public pinning/availability còn mở.
- **Bằng chứng/trạng thái:** local store/readback/hash tests PASS; public hosting và browser create PENDING. Xem `PHASE2_METADATA_LOCAL_CHECKPOINT_2026-09-27.vi.md`.
- **Xem xét lại khi:** yêu cầu availability lâu dài hoặc versioning metadata đòi hỏi cơ chế pinning/lưu trữ khác.

## ADR-004 — Giao dịch fail closed khi provider trả sai chain

- **Vấn đề:** MetaMask popup hiện Anvil nhưng EIP-6963 provider của dApp trả chain Sepolia; cùng account không chứng minh cùng chain.
- **Phương án:** tin nhãn app/popup, tin React state/event, hoặc đọc chain/account trên chính provider dùng để ký ngay trước giao dịch.
- **Chọn:** phương án cuối; khám phá lại provider, switch có điều kiện, verify sau switch, chặn khi `eth_chainId` khác expected.
- **Lý do:** sai chain có thể dẫn tới giao dịch trên deployment khác; chỉ câu trả lời của provider thực dùng mới phù hợp với transaction gateway.
- **Trade-off/hậu quả:** UI có thể chặn dù popup trông đúng; cần diagnostic và checkpoint browser để xác định context thực tế.
- **Bằng chứng/trạng thái:** browser đã chứng minh mismatch và sau explicit switch/readback đã thấy đúng chain; automated regression PASS. Xem case P2-WALLET-CHAIN-001 trong `DEVELOPMENT_JOURNAL.vi.md`.
- **Xem xét lại khi:** chuẩn provider/wallet thay đổi, hoặc browser evidence cho thấy flow hiện tại vẫn chọn sai context; vẫn giữ yêu cầu kiểm tra chain trước chữ ký.

## ADR-005 — Metadata Sepolia qua IPFS có pin, kiểm tra exact bytes

- **Vấn đề:** URI localhost phục vụ checkpoint Anvil không truy cập được từ người dùng khác; mở local upload service vô danh ra Internet sẽ thêm bề mặt tấn công/vận hành.
- **Phương án:** deploy upload API công khai ngay; dùng static HTTPS có URL ghim phiên bản/commit; hoặc IPFS với pinning/gateway.
- **Chọn cho checkpoint Sepolia:** hai file JSON v1 cố định trong repo được upload dạng raw file và pin trên IPFS; Registry lưu `ipfs://<file CID>`. Trước khi ký, agent tải lại từ hai gateway không cần đăng nhập và so exact bytes/Keccak-256. Frontend làm cùng phép hash check; nếu gateway đầu lỗi thì thử gateway thứ hai, còn byte sai hash thì chặn. CID/pin/public readback hiện **chưa VERIFIED**.
- **Lý do:** dùng được kiểm soát integrity hiện có mà không biến API local chưa harden thành dịch vụ Internet.
- **Trade-off/hậu quả:** IPFS vẫn phụ thuộc pinning và gateway để phục vụ byte. Hash bảo vệ integrity của byte đã tải, không chứng minh truth của mô tả hay availability dài hạn. Cần giữ file nguồn, ghi pin status/CID và kiểm tra lại công khai; không gọi dữ liệu là permanent/decentralized chỉ vì có CID.
- **Xem xét lại khi:** yêu cầu availability/SLA dài hạn, versioning hoặc quyền upload đòi storage service có authentication, backup và monitoring.

## ADR-006 — Indexer liên tục là projection có thể dựng lại

- **Vấn đề:** lệnh replay một lần không theo kịp project/event mới; SQLite có thể giữ event cũ hoặc event trùng khóa nhưng khác nội dung nếu replay bỏ qua xung đột.
- **Chọn:** cùng hàm `syncIndex` chạy một lần hoặc poll tuần tự; mỗi vòng xác minh hash cursor, các block chứa log và ghi log+cursor trong một transaction. Event trùng khóa phải có cùng dữ liệu bất biến; khác dữ liệu thì dừng. Sau reorg phải dựng database mới, chưa tự rewind.
- **Lý do:** cho phép catch-up mà không biến projection thành source of truth. Frontend so từng ID/record/hash với Registry trước khi tin danh sách; tiền và state vẫn đọc escrow RPC.
- **Trade-off/hậu quả:** nhiều RPC call hơn để xác minh block log; process hosted, monitoring/restart, API production và Sepolia replay còn phải triển khai. API local `127.0.0.1` và Vite proxy không chứng minh public availability. Upload metadata local bị giới hạn Anvil; khi proxy production chỉ công bố đường đọc indexer.
- **Bằng chứng/trạng thái:** Bun tests replay/conflict/poll/reorg và frontend fallback tests PASS; public hosted indexer PENDING. Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md`.
