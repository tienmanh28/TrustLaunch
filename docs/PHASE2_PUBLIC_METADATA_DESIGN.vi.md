# Phase 2 — thiết kế metadata công khai cho Sepolia

**Trạng thái:** đã chốt IPFS có pin và chuẩn bị hai file byte cố định; **chưa upload, chưa có CID hoặc bằng chứng pin/public readback**. Local `http://127.0.0.1:3002/api/metadata/...` chỉ là bằng chứng Anvil, không đưa vào Registry Sepolia.

## Metadata dùng để làm gì?

Registry ghi `metadataHash` và `metadataURI`; escrow ghi `criteriaHash` của từng milestone. JSON ngoài chain gồm title, description và criteria đầy đủ. Người đọc tải **đúng byte** từ URI, tính Keccak-256 và so với `metadataHash`; từng criteria cũng được băm và so với escrow. Blockchain giữ cam kết, không giữ toàn bộ văn bản. Nó không bảo đảm nội dung mô tả là sự thật.

## Hai file canonical cho public E2E

Các file ở `docs/metadata/phase2-sepolia/` là JSON UTF-8 do `JSON.stringify` xuất ra, **không có BOM hoặc newline cuối file**. Không mở rồi Save lại bằng editor nếu editor thay byte. `bun scripts/verify-phase2-ipfs-metadata.ts` chạy trong `frontend/` kiểm tra lại byte/cấu trúc/hash.

| File | Số byte | Keccak-256 của byte |
| --- | ---: | --- |
| `project-a-v1.json` | 305 | `0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080` |
| `project-b-v1.json` | 293 | `0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd` |

Đây là **nội dung mô tả thử nghiệm**; tên, description và criteria phải được dùng đúng như file khi nhập form Sepolia. Terms tài chính (creator, reviewer, goal, allocation, deadline) nằm trong giao dịch tạo project, chưa bị hai file JSON này ấn định. Mỗi milestone criteria được hash riêng vào escrow khi create.

## Phương án IPFS đã chọn

Upload/pin **từng file nguyên byte** tại một dịch vụ IPFS pinning; lấy CID của **file**, không lấy CID của thư mục chứa file. Đợi trạng thái pin `Pinned`, lưu CID cùng tên file vào evidence. URI Registry sẽ là `ipfs://<CID>` và không chứa gateway hoặc path local. Nên duy trì bản sao/pin độc lập nếu cần tăng khả năng phục vụ. Frontend thử gateway `ipfs.io`, rồi `dweb.link` khi gateway đầu lỗi mạng/HTTP; byte trả về sai hash luôn bị chặn. Cơ chế gateway là cách lấy byte, còn hash on-chain mới là phép kiểm tra integrity. [IPFS gateway guidance](https://docs.ipfs.tech/how-to/gateway-best-practices/) và [IPFS URI guidance](https://docs.ipfs.tech/how-to/address-ipfs-on-web/) mô tả rõ rủi ro gateway và điều kiện availability.

**Ba thuộc tính khác nhau:** integrity là byte tải được khớp hash on-chain; truth là nội dung mô tả có đúng thực tế hay không, hash không chứng minh điều đó; availability là còn ít nhất một nơi phục vụ được byte khi người khác cần đọc. CID và một lần pin không bảo đảm availability lâu dài. Cần lưu file nguồn trong repository và theo dõi trạng thái pin; không gọi dữ liệu là “permanent” hay “decentralized” khi chưa có vận hành/quan sát hỗ trợ. Registry giữ URI bất biến sau create; nếu pin mất, có thể phục vụ lại cùng byte nhưng phải công bố cách đọc thay thế minh bạch.

## Quy trình trước một create transaction Sepolia

1. Tải đúng hai file trong repo lên dịch vụ pinning theo dạng file raw; không dùng tính năng chỉnh sửa JSON của dịch vụ. Đợi cả hai pin `Pinned`, ghi CID file và evidence trạng thái pin. Không gửi API token/credential vào chat.
2. Chạy `bun scripts/verify-phase2-ipfs-metadata.ts --cid-a <CID-A> --cid-b <CID-B>` trong `frontend/`. Script tải từ hai gateway công khai **không cần cookie**, so exact bytes và Keccak-256 với file local. Nếu một gateway lỗi, điều tra availability; chưa ký create. Nếu byte lệch, không dùng CID đó.
3. Nhập đúng title/description/criteria từ file vào form cùng `ipfs://<CID>` tương ứng. `fetchVerifiedProjectMetadata` trong form kiểm tra hash ngay trước màn xác nhận và chữ ký. So thêm creator/reviewer/goal/allocations/deadline ở màn xác nhận.
4. Chỉ sau khi pin, public readback và form gate đạt mới ký create. Sau receipt, đọc lại Registry/escrow từ RPC và URI trong phiên đọc độc lập.

## Phạm vi và giới hạn

Local metadata service chỉ bind `127.0.0.1`; không mở nó ra Internet như upload service vô danh. Dịch vụ pinning cụ thể và CID chưa được chọn, nên không tuyên bố pin/public metadata PASS. Hai gateway độc lập ở bước đọc giảm phụ thuộc một endpoint nhưng không chứng minh file được pin lâu dài. Hosted indexer và public end-to-end là gate riêng của Phase 2.
