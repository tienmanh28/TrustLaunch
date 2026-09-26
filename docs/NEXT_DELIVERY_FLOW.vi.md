# Luồng triển khai tiếp theo của TrustLaunch

**Điểm xuất phát (2026-09-26):** Escrow Phase 1 đã có hai nhánh giao dịch Sepolia được kiểm tra bằng receipt và accounting; báo cáo nghiệm thu vẫn phân biệt các bằng chứng trình duyệt được ghi nhận với các lần tải lại trong quá khứ không được ghi nhận. `ProjectRegistry` đã chạy và được kiểm thử trên Anvil, chưa tích hợp vào ứng dụng Sepolia và chưa deploy công khai. Catalog nhiều dự án hiện là Demo Mode.

**Checkpoint triển khai local:** Frontend đã có ABI Registry, cách tính project ID, định dạng metadata v1 với hash theo byte, cấu hình Registry tùy chọn, gateway kiểm tra Registry/escrow tại cùng một block và các route `/sepolia/projects`, `/sepolia/projects/:projectId`, `/sepolia/create`. Danh sách RPC phân trang tối đa 20 ID. Trang chi tiết kiểm tra hash metadata và criteria rồi mở luồng escrow Phase 1 trên địa chỉ Registry trả về; metadata lỗi được cảnh báo nhưng không che dữ liệu on-chain. Form tạo dự án tải file JSON để tự xuất bản tại HTTPS/IPFS, đọc lại byte trước khi ký, mô phỏng giao dịch và xác minh receipt/event cùng điều khoản escrow. Chưa có dịch vụ upload/pinning tự động. Vite dev có chế độ Anvil local chain 31337 rõ nhãn; cả hai gateway kiểm tra RPC chain ID trước khi đọc/ghi, và HTTPS/IPFS chỉ được nới sang localhost HTTP trong chế độ Anvil. Typecheck, 27 frontend tests, build và 31 Foundry tests đạt. Anvil smoke tạo hai dự án bằng builder/ABI frontend, đọc lại cả hai qua gateway, kiểm tra metadata/criteria và chứng minh snapshot cùng sự kiện đóng góp chỉ xuất hiện ở đúng escrow. Vite phục vụ `/sepolia/projects` và direct project link qua HTTP 200 trên cổng 3002. Hướng dẫn trình duyệt là [`PHASE2_BROWSER_ANVIL_CHECK.vi.md`](./PHASE2_BROWSER_ANVIL_CHECK.vi.md). Chưa có Registry Sepolia, quan sát browser của form/direct link, upload metadata tự động hoặc indexer. Không xem Phase 2 hoàn thành cho tới khi các cổng nghiệm thu còn lại đạt.

## Mục tiêu gần nhất: hai dự án thật, độc lập, tìm lại được sau khi tải lại trang

```mermaid
flowchart LR
    C[Creator nhập điều khoản và metadata] --> V[Kiểm tra dữ liệu và hash chính xác]
    V --> T[Ví ký createProject trên Registry]
    T --> E[Receipt và ProjectCreated]
    E --> R[Đọc getProject và escrow từ RPC]
    R --> L[Danh sách dự án Sepolia]
    L --> D[Trang chi tiết theo projectId]
    D --> A[Luồng escrow Phase 1 trên đúng địa chỉ]
```

### 1. Chốt dữ liệu trước khi tạo

- Creator nhập slug hợp lệ (3–64 ký tự ASCII thường, số, dấu `-` đơn ở giữa), reviewer khác creator, mục tiêu funding tính bằng mUSDC, deadline, review/retry period và các milestone có allocation cộng đúng bằng goal.
- Mỗi milestone có mô tả tiêu chí; ứng dụng tính `criteriaHash` từ **đúng byte UTF-8** của mô tả được lưu. Metadata chứa tiêu đề, mô tả dự án và tiêu chí đầy đủ. Trước khi cho ký, ứng dụng tạo file metadata xác định được byte, tính `metadataHash`, lưu lên nơi có URI truy cập được và đọc lại URI để so hash. Hash chỉ chứng minh tính toàn vẹn của byte, không chứng minh nội dung đúng hoặc URL luôn còn hoạt động.
- Màn hình xác nhận hiển thị ví creator, chain ID, token, reviewer, goal, từng allocation/deadline, metadata URI và hash. Đổi tài khoản hoặc mạng thì phải xác nhận lại.

### 2. Tạo và xác minh dự án

- Frontend mô phỏng `createProject(input)` trước khi yêu cầu chữ ký, gửi giao dịch từ chính ví creator và giữ transaction hash nếu chờ receipt quá lâu. Không tạo thẻ dự án “thành công” chỉ vì ví đã ký.
- Sau receipt `success`, giải mã `ProjectCreated`, so creator và `projectId` với `projectIdFor`, rồi đọc `getProject(projectId)` và `projectIdByEscrow`. Kiểm tra escrow có bytecode, token/creator/reviewer và điều khoản khớp input. Lưu transaction hash để mở explorer; không dùng `localStorage` làm nguồn dự án thật.
- Nếu upload metadata thành công nhưng giao dịch bị từ chối, file có thể còn tồn tại mà không thành dự án; UI phải nói rõ trạng thái này. Nếu receipt chưa xác định, tra hash trước khi cho gửi lại để tránh tạo trùng slug.

**Checkpoint form local:** Sau khi ví trả transaction hash, form hiển thị hash và project ID dự kiến, đồng thời chặn gửi lại trong phiên trang nếu giao dịch đang pending, xác nhận chưa rõ hoặc receipt đã thành công nhưng bước đọc lại dự án lỗi. Đây là chốt chặn tại giao diện; trạng thái tạm mất khi Reload. Trước khi thử lại sau Reload, cần tra hash/receipt hoặc mở project ID dự kiến để tránh gửi trùng. Khả năng khôi phục tự động sau Reload và browser acceptance của chữ ký vẫn chưa hoàn tất.

### 3. Khám phá và thao tác trên đúng escrow

- Tuyến `/sepolia/projects/:projectId` lấy địa chỉ escrow từ Registry khi mở trực tiếp hoặc tải lại. Project ID là khóa chuẩn; slug chỉ để hiển thị. Project không tồn tại cho trạng thái lỗi rõ ràng.
- Danh sách Sepolia ban đầu có thể đọc `projectCount`/`projectIdAt` theo trang từ RPC. Không chặn việc tạo dự án thật vì chưa có indexer. Tuyến và nhãn phải tách biệt với catalog Demo Mode.
- Trang chi tiết tái sử dụng gateway escrow Phase 1 theo địa chỉ dự án, đọc các số dư và trạng thái tại cùng một block. Các nút chỉ bật theo mạng, ví, vai trò, thời hạn và trạng thái contract. Sau mỗi receipt, đọc lại từ chain; link trực tiếp phải mở đúng dự án sau refresh.
- Hiển thị metadata sau khi tải và kiểm tra hash. Nếu URI lỗi hoặc hash sai, vẫn hiển thị điều khoản và trạng thái on-chain, kèm cảnh báo metadata không xác minh được.

### 4. Indexer có thể dựng lại

- Khi luồng RPC trực tiếp đã chạy, thêm indexer lưu `ProjectCreated` và sự kiện của từng escrow. Khóa sự kiện là `(chainId, transactionHash, logIndex)`; lưu cursor, block hash và schema version. Khi gặp chain reorg, quay lui các block bị ảnh hưởng rồi phát lại.
- Có lệnh xóa projection và replay từ registry deployment block. Kết quả sau replay phải giống trước replay; xử lý cùng event hai lần không được nhân đôi dự án hay tiền. Indexer phục vụ tìm kiếm, bộ lọc và lịch sử; số dư, quyền và trạng thái quyết định giao dịch vẫn đọc từ RPC.

## Thứ tự thực hiện và cổng nghiệm thu

| Chặng | Kết quả cần bàn giao | Điều kiện qua cổng |
|---|---|---|
| A. Dữ liệu và tuyến | ABI/config Registry, định dạng metadata, route theo project ID | ID/slug/hash thống nhất với contract; direct link hoạt động với dữ liệu Anvil |
| B. Tạo dự án | Form thật, kiểm tra input, upload/read-back metadata, mô phỏng/ký/receipt | Tạo được hai dự án độc lập trên Anvil; slug trùng bị từ chối; lỗi ví/mạng/receipt rõ ràng |
| C. Khám phá và escrow | Danh sách RPC, trang chi tiết, thao tác Phase 1 theo escrow được Registry trả về | Reload không mất dự án; tiền và lịch sử dự án A không xuất hiện ở B |
| D. Indexer | Projection, replay, dedupe, xử lý reorg ngắn | Xóa DB rồi replay cho cùng kết quả; RPC xác nhận số dư quan trọng |
| E. Sepolia | Registry manifest/ABI/source checkpoint, hai dự án, luồng create → fund → submit → settle | Receipt, event, trạng thái sau reload và link explorer được ghi trong báo cáo mới |

Không deploy Registry trước khi A–D được kiểm thử local. Không ghi Phase 2 hoàn thành chỉ vì contract Registry đã chạy trên Anvil.

## Sau Phase 2

Chỉ chuyển sang reviewer staking/challenge khi cơ chế reviewer, nguồn thưởng, thời hạn phản đối và quyền xử lý tranh chấp đã có đặc tả và invariant riêng. Vesting, governance, credential và account abstraction vẫn là các chặng tùy theo phạm vi sản phẩm thực tế; mỗi chặng cần mục tiêu, mô hình đe dọa và nghiệm thu riêng trước khi lập trình. Khi phạm vi cuối cùng hoàn tất và được kiểm chứng, biên soạn PDF giáo trình tiếng Việt cùng bản nguồn theo [`LEARNING_GUIDE_BRIEF.vi.md`](./LEARNING_GUIDE_BRIEF.vi.md), chỉ giảng các thành phần thật sự đã xây dựng.
