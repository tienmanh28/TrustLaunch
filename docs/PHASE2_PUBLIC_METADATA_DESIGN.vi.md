# Phase 2 — thiết kế metadata công khai cho Sepolia

**Trạng thái:** thiết kế/checklist; chưa có URI metadata công khai của hai project Phase 2. Local `http://127.0.0.1:3002/api/metadata/...` chỉ là bằng chứng Anvil, không đưa vào Registry Sepolia. Quyết định lưu trữ cuối cho hai project cần có URL thực, bằng chứng HTTP/IPFS và hash trước khi ký giao dịch create.

## Metadata dùng để làm gì?

Registry ghi `metadataHash` và `metadataURI`; escrow ghi `criteriaHash` của từng milestone. JSON ngoài chain gồm title, description và criteria đầy đủ. Người đọc tải **đúng byte** từ URI, tính Keccak-256 và so với `metadataHash`; từng criteria cũng được băm và so với escrow. Blockchain giữ cam kết, không giữ toàn bộ văn bản. Nó không bảo đảm nội dung mô tả là sự thật.

## Phương án vận hành cho checkpoint Sepolia

Ưu tiên một file JSON v1 cố định cho mỗi project, phát hành qua **HTTPS công khai không yêu cầu đăng nhập**, tại URL có phiên bản hoặc content hash trong đường dẫn. Có thể dùng static hosting/repository raw URL được ghim vào commit cụ thể; nếu dùng IPFS thì cần pinning và thử ít nhất một gateway từ mạng ngoài. Không dùng URL local, URL chỉ truy cập qua tài khoản cá nhân, redirect tới trang HTML, hoặc link có thể âm thầm đổi byte mà không kiểm tra lại. Không gọi HTTPS/GitHub raw là phi tập trung hoặc vĩnh viễn; availability phụ thuộc nhà cung cấp, tài khoản và chính sách lưu giữ. IPFS CID hỗ trợ định danh nội dung nhưng cũng không tự bảo đảm file tiếp tục được pin/serve.

**Integrity khác availability:** hash khớp nghĩa là byte tải được chưa bị thay so với commitment; nếu host ngừng phục vụ, hash vẫn đúng trên chain nhưng UI không đọc được title/criteria. Cần lưu bản nguồn JSON trong repository hoặc nơi sao lưu riêng, ghi hash/URI trong evidence, và có kế hoạch mirror/pin. Không đổi URI on-chain sau create vì Registry hiện lưu metadata bất biến; nếu host mất, có thể phục vụ lại cùng byte ở mirror nhưng UI cần biết URL mirror một cách minh bạch.

## Quy trình trước một create transaction Sepolia

1. Hoàn tất nội dung title/description/criteria của project, dùng form xuất **đúng byte JSON v1**; không mở rồi lưu lại theo định dạng khác. Tính hash bằng công cụ local.
2. Xuất bản byte đó tại HTTPS/IPFS công khai. Từ máy không có cookie/quyền đăng nhập, GET URI trả `200`, `Content-Type` phù hợp và đúng JSON byte; tránh URL localhost/private IP. Ghi ngày kiểm tra, URL, kích thước và hash.
3. Tải lại từ URI, tính Keccak-256 byte phản hồi và so với hash dự kiến. Dùng `fetchVerifiedProjectMetadata` của frontend để kiểm tra cùng quy tắc. Xác minh criteria hash/allocations/deadline ở màn xác nhận với project terms.
4. Chỉ sau khi content, URI, hash và availability đạt mới ký create. Sau receipt, đọc lại Registry/escrow từ RPC và URI từ một phiên đọc độc lập. Nếu URI không truy cập được hoặc byte lệch, không ký.

## Phạm vi và giới hạn

Local metadata service hiện chỉ bind `127.0.0.1`; không mở nó ra Internet như một upload service vô danh. Dịch vụ đó chưa có authentication, rate limiting, backup và vận hành public. Phase 2 có thể nghiệm thu metadata bằng hai URL HTTPS/IPFS tĩnh do người dùng phát hành, nhưng phải ghi rõ host, cách tái lập byte và rủi ro availability. Public hosting liên tục và hosted indexer là các gate riêng nếu vẫn nằm trong scope cuối Phase 2.
