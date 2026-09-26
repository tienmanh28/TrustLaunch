# Phase 2 — browser create một project Anvil: đối chiếu on-chain

**Trạng thái:** browser signature/transaction và đối chiếu on-chain **PASS** cho một project; direct link sau Reload, indexer catch-up và toàn bộ Phase 2 vẫn **PENDING**. Nguồn browser: người dùng xác nhận một lần ký trong MetaMask Anvil, app hiển thị Project ID đã xác minh và khóa nút thành “Đã gửi giao dịch”. Nguồn on-chain: RPC Anvil `127.0.0.1:18545`, chain ID `31337`, đọc receipt và getter tại thời điểm checkpoint. Đây là local development chain, không phải Sepolia/public deployment.

## Receipt và Registry

- Transaction `0x45f80f6c95588baf2e3047224515880f2574bfe1e77184b79c37e968f124e742`: receipt `status = 0x1`, block `3`, transaction index `0`, `from = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, `to = ProjectRegistry 0xe7f1725e7734ce288f8367e1bb143e90bb3f0512`, `value = 0`. Receipt có đúng **một** `ProjectCreated` log từ Registry, log index `0`.
- Project ID trong log, UI, `projectIdAt(0)` và `projectIdFor(creator, "browser-one")` cùng là `0xa674232c69da764f9a16e6c2371b2269da00a396f6255dac373a1a4077d02ab8`.
- Registry `projectCount() = 1`, nên trong Registry đang chỉ có một project; `projectIdAt(0)` là ID trên. `getProject(ID)` trả creator trên, escrow mới `0xCafac3dD18aC6c6e92c921884f9E4176737C052c`, slug hash `0xbe0cd9f1e2739bfe4a7f9f86562fc28786294896f8c6740ee9dfcf8358ede5cc`, metadata hash `0xdb09cdbe6c1808c8d258b70758542c19aa5d446956ec0cef777200eac72a0506`. `projectIdByEscrow(escrow)` trả đúng ID. Escrow address có deployed code. Bằng chứng này không chứng minh không có một giao dịch thất bại khác trong toàn lịch sử; nó chứng minh một project được đăng ký và receipt được cung cấp chỉ có một create event.

## Escrow và metadata

- Escrow getter: creator `0xf39F...2266`, reviewer `0x70997970C51812dc3A010C7d01b50e0d17dc79C8`, token `0x5FbDB2315678afecb367f032d93F642f64180aa3` (khớp `Registry.fundingToken()`), goal `1,000,000,000` raw = `1,000 mUSDC` với 6 decimals. Funding deadline `1790532000`, review/retry `172800`/`259200` giây.
- Hai milestone: allocation `400,000,000` và `600,000,000` raw; submission deadlines `1790704800` và `1790964000`; criteria hashes lần lượt `0x00412755b22a8d8b8e40cd19ff994881856131f9b1b362530213cd49c3b5aa86` và `0x10d89f2dd46c44f80b8423251e4cc05b782f5a7547c4a63da6c56fcf66490643`. Hash tính lại từ chuỗi `Complete milestone 1`/`Complete milestone 2` khớp getter. Tổng allocation = goal. Hai milestone đang `Pending` (enum `0`); project đang `Funding` (enum `0`), `totalContributed = 0`.
- URI trong Registry là `http://127.0.0.1:3002/api/metadata/0xdb09cdbe6c1808c8d258b70758542c19aa5d446956ec0cef777200eac72a0506.json`. HTTP GET trả 200, đúng 183 byte JSON `version:1`, title `Browser one`, description `Browser test project for TrustLaunch Phase 2`, hai criteria trên. Keccak-256 tính trên đúng byte HTTP trả `0xdb09cdbe6c1808c8d258b70758542c19aa5d446956ec0cef777200eac72a0506`, khớp Registry. Hash chứng minh nội dung không đổi so với commitment; không chứng minh nội dung mô tả là thật hay URI local luôn sẵn có.

## Indexer trước replay và checkpoint kế tiếp

API indexer trên `127.0.0.1:8787` đang ở `indexedBlock = 2`, `total = 0`, trong khi Registry RPC ở block 3 có `projectCount = 1`. **Chưa chạy reindex** để giữ nguyên tình huống projection chậm cho browser fallback test. Checkpoint tiếp: người dùng mở direct link ID, xem state/metadata, Reload, rồi mở danh sách để xác minh frontend hiện một project qua Registry RPC dù indexer chưa bắt kịp. Sau khi có bằng chứng browser đó, agent chạy replay từ block 3, đối chiếu API `total = 1` và event `ProjectCreated`, rồi người dùng kiểm tra danh sách sau đồng bộ. Không ký thêm giao dịch.

## Ý nghĩa và giới hạn

Browser + receipt chứng minh form và MetaMask đã gửi một giao dịch hợp lệ tới Registry trên đúng Anvil; Registry tạo escrow độc lập và ghi canonical ID/metadata commitment. RPC getters xác nhận dữ liệu đã được lưu, không chỉ nằm trong React state. Direct link/Reload và indexer UI chưa được nghiệm thu nên chưa đánh dấu toàn bộ browser E2E hoặc Phase 2 PASS. Khi Anvil local bị reset, dữ liệu này biến mất; không dùng nó làm bằng chứng deployment bền vững.
