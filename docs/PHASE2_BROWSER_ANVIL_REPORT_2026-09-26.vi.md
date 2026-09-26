# Báo cáo kiểm tra Phase 2 trên trình duyệt Anvil — 2026-09-26

**Trạng thái:** Kiểm tra đọc hai dự án và Reload dự án B đạt; browser acceptance toàn luồng vẫn đang kiểm tra vì form tạo dự án chưa được quan sát và số dư A sau Reload chưa hiện trong ảnh mới. Đây là Anvil local, không phải Sepolia.

## Bằng chứng đã nhận

Người dùng gửi một ảnh giao diện escrow Anvil local. Ảnh hiển thị:

| Mục | Quan sát trực tiếp từ ảnh |
|---|---|
| Chế độ | `Anvil local Mode · dữ liệu blockchain thật` |
| Snapshot block | `7` |
| Project state | `Funding` |
| Đã góp / goal | `100 / 1.000 mUSDC` |
| Đã credit creator | `0 mUSDC` |
| Refund pool còn lại | `0 mUSDC` |
| Ví trình duyệt | `0x87Dd4D…61A270` (địa chỉ bị rút gọn trên ảnh) |
| Mạng ví | `11155111 · Sai mạng`; trang hiện nút `Chuyển sang Anvil local` và transaction state `Sai mạng` |

Các số liệu này khớp kỳ vọng của **dự án Anvil đầu tiên** trong smoke test local, nơi escrow đầu nhận 100 mUSDC và escrow thứ hai nhận 0. Ảnh xác nhận giao diện phân biệt RPC Anvil với mạng Sepolia của ví. Ảnh hiện tại không cho thấy URL/project ID, địa chỉ escrow, phần event history hoặc trạng thái disabled của từng nút giao dịch; các mục đó chưa được đánh dấu đạt chỉ từ ảnh này.

Người dùng sau đó gửi ảnh **trang chủ Demo Mode**; ảnh này không xác nhận kết quả dự án thứ hai. Qua đó phát hiện Header trước đây chỉ nhận chính xác `/sepolia` là On-chain Mode, nên các route con `/sepolia/projects/...` vẫn hiện badge ví/faucet demo và link “Sepolia thật”. Đã sửa Header để nhận toàn bộ `/sepolia/*` là On-chain Mode; trong cấu hình Anvil local, link chính ghi **Anvil local** và mở danh sách Registry. Cần Reload trên phiên frontend mới để quan sát kết quả sửa này.

Ảnh tiếp theo của người dùng hiển thị Header **Anvil local** và badge **Anvil local Mode** (xác nhận bản sửa điều hướng đã hiện trong browser), snapshot block `7`, project `Funding`, **0 / 1.000 mUSDC** đã góp/goal, credit creator `0`, refund pool `0`, ví chưa kết nối. Giá trị `0 / 1.000` khớp escrow thứ hai của smoke test ở block 7, trong khi ảnh đầu là `100 / 1.000`. Hai ảnh hỗ trợ kiểm tra phân tách số dư ở giao diện, nhưng ảnh thứ hai không hiển thị URL/project ID, địa chỉ escrow hoặc lịch sử sự kiện. Vì vậy chưa thể xác nhận từ ảnh đơn lẻ rằng đây đúng ID/escrow thứ hai hay trạng thái sau full Reload; không ghi các mục đó là PASS.

Ảnh mới nhất cho thấy thẻ Registry của **dự án thứ hai** tại snapshot block `7`: Project ID `0x5e8e3840f2729789057d7acca6d8c2c930fa8bfe45b3c3dccee82a6e8a876afd`, creator `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, escrow `0x9f1ac54BEF0DD2f6f3462EA0fa94fC62300d3a8e`. ID và escrow khớp chính xác kết quả smoke Anvil; kết hợp với ảnh `0 / 1.000 mUSDC` trước đó, đã xác nhận danh tính và số dư của dự án thứ hai trên giao diện. Metadata URI là `https://metadata.example.test/smoke-beta.json`, nên cảnh báo `Failed to fetch` là kết quả dự kiến của URL giả trong smoke; các điều khoản on-chain vẫn đọc được từ Registry. Ảnh cũng phát hiện link quay lại còn ghi “Dự án Sepolia” khi chạy Anvil; đã đổi nhãn theo chain cấu hình. Ảnh không hiển thị thanh địa chỉ, phần lịch sử sự kiện hoặc thao tác Reload, nên không suy diễn các mục đó đã được xác nhận trong browser.

Ảnh tiếp theo hiển thị phần **Lịch sử on-chain**: giao diện báo đã đọc block `2–7` và “Chưa có sự kiện trong khoảng block đã đọc”. Điều này khớp escrow dự án B chưa nhận góp vốn và xác nhận giao diện không hiển thị `ContributionReceived` của dự án A ở phạm vi đã đọc. Ảnh không hiển thị thanh địa chỉ hay thao tác Reload; việc duy trì trạng thái sau full Reload vẫn chưa được chứng minh trực tiếp. Footer trong ảnh còn ghi Sepolia Testnet dù Header ghi Anvil local; đã sửa footer để dùng nhãn Anvil local ở các route on-chain khi chain cấu hình là `31337`.

Sau hướng dẫn Reload, người dùng gửi hai ảnh mới của dự án B. Ảnh đầu vẫn hiển thị đúng Project ID `0x5e8e3840f2729789057d7acca6d8c2c930fa8bfe45b3c3dccee82a6e8a876afd`, escrow `0x9f1ac54BEF0DD2f6f3462EA0fa94fC62300d3a8e`, snapshot block `7` và cảnh báo metadata URI giả như trước. Ảnh thứ hai cho thấy lịch sử vẫn rỗng trong block `2–7`; footer nay ghi **Anvil local**. Theo ngữ cảnh người dùng gửi ảnh để đáp lại yêu cầu Reload, ghi nhận phép kiểm tra **dữ liệu B còn ổn định sau Reload: PASS theo xác nhận bằng ảnh của người dùng**. Thanh địa chỉ không có trong ảnh, nên direct URL chưa được xác nhận trực tiếp.

Người dùng tiếp tục gửi hai ảnh dự án A sau yêu cầu kiểm tra A. Thẻ Registry hiển thị Project ID `0x02514343864b09790d8a1b11a5d25eaf6ec24e9249536e81dbbe1095c2cb23fe`, creator `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, escrow `0xCafac3dD18aC6c6e92c921884f9E4176737C052c`, snapshot block `7`, đều khớp smoke test. Ảnh lịch sử báo đã đọc block `2–7`, có đúng sự kiện **Đóng góp 100 mUSDC**, block `7`, log `2`, hash `0xb883d23fdd84cc421f4c99b00331d3ba0da7fda5a79d8bee112645753e8d37eb`. Cùng với ảnh A trước đó hiện `100 / 1.000 mUSDC`, đây là bằng chứng giao diện hiển thị đúng tiền và event của escrow A riêng biệt với B. Ảnh mới không có thanh địa chỉ hoặc ô số dư A, vì vậy không ghi nhận direct URL hay số dư A **sau Reload** như quan sát trực tiếp từ ảnh. Cảnh báo metadata `Failed to fetch` là dự kiến vì smoke dùng URI giả.

## Còn cần quan sát

1. Project ID, escrow, snapshot block và event góp 100 mUSDC của A đã được đối chiếu; ảnh A trước đó có `100 / 1.000 mUSDC`. Còn cần xác nhận direct URL và ô số dư A sau Reload nếu muốn đóng đầy đủ tiêu chí đó.
2. Project ID, địa chỉ escrow, `0 / 1.000 mUSDC` và lịch sử rỗng block `2–7` của dự án thứ hai đã được đối chiếu; ảnh sau yêu cầu Reload cho thấy ID/escrow/lịch sử vẫn ổn định. Direct URL vẫn chưa hiện trong ảnh.
3. Nếu kiểm tra form tạo dự án: dùng ví phát triển ở chain `31337`, metadata local khớp byte, ghi receipt và link dự án mới; sau Reload danh sách có ba dự án. Không dùng ví/key Sepolia cho bước này.

Hướng dẫn tái lập và kỳ vọng chi tiết: [`PHASE2_BROWSER_ANVIL_CHECK.vi.md`](./PHASE2_BROWSER_ANVIL_CHECK.vi.md).
