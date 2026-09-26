# Phase 2 — browser FAIL trước chữ ký: provider/chain chẩn đoán

**Trạng thái:** Browser create vẫn chưa nghiệm thu; không có transaction nào được ký. Người dùng xác nhận MetaMask hiển thị Anvil chain `31337`, account `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, đã cấp quyền cho `127.0.0.1:3002`; metadata local lưu/đọc lại đúng JSON. Form vẫn báo “Hãy chuyển ví sang Anvil local trước khi tạo dự án”. Đây là FAIL hợp lệ, không phải lỗi contract hoặc metadata.

## Trigger đã xác định từ source

Form lấy `window.ethereum`, gọi `eth_requestAccounts` rồi `eth_chainId`, so với `config.chainId` (`31337`). Lỗi chỉ phát ra khi chain ID trả về bởi **provider mà app chọn** khác `31337`. Trước sửa, app không phân biệt MetaMask với ví khác cùng inject vào trang; nhãn “Anvil local” chỉ phản ánh cấu hình ứng dụng, không phản ánh `eth_chainId` của provider. Form cũng không hiển thị detected chain/account và không theo dõi event khi ví đổi account/network. Giá trị chain thực tế của `window.ethereum` trong browser người dùng lúc FAIL chưa được thu thập, nên chưa kết luận đó là chain `1` hay provider cụ thể nào.

## Sửa và test

- Ưu tiên MetaMask được công bố qua EIP-6963; fallback tới MetaMask trong `window.ethereum.providers`, rồi mới tới provider duy nhất hoặc `window.ethereum`. Form chuyển **cùng provider đã chọn** sang transaction gateway, tránh kiểm tra một ví nhưng ký bằng ví khác.
- Bảng chẩn đoán chỉ đọc hiển thị expected/detected chain ID, account, provider/source và trạng thái `isConnected`. Nó đọc lại khi có `chainChanged`, `accountsChanged`, focus tab hoặc bấm **Đọc lại ví**. Lúc submit vẫn đọc chain/account mới, không tin vào React state cũ; thông báo sai mạng nêu detected/expected/provider.
- 4 regression tests PASS: chọn MetaMask từ legacy multi-provider; ưu tiên EIP-6963; đọc lại sau account/network change; gateway dùng provider được form truyền thay vì global khác. Tổng frontend 43/43 tests, typecheck/build PASS.

## Cổng browser kế tiếp

**Chỉ đọc, không ký:** giữ tab form đang mở, chờ Vite HMR (đã báo `hmr update`, không yêu cầu Reload), bấm **Đọc lại ví** và gửi ảnh bảng chẩn đoán. Cần thấy `Expected 31337`, `Detected 31337`, account `0xf39F...2266`, provider MetaMask và trạng thái kết nối. Nếu chưa khớp, giữ nguyên form và gửi chính xác detected/provider/error để debug tiếp. Chỉ sau khi bảng đó đúng mới tiếp tục bước ký create-project. Reload có thể làm mất form vì form hiện giữ bằng React state; không yêu cầu Reload ở bước này.

## Quan sát browser lần 2 và xử lý tiếp

Người dùng bấm **Đọc lại ví**: expected `31337`, detected `11155111`, account đúng `0xf39F...2266`, provider `MetaMask (eip6963)`, `isConnected() = true`. Vì vậy trigger sai mạng đã được xác nhận trên **provider MetaMask mà app đọc**, dù popup MetaMask hiện Anvil. `isConnected()` chỉ nói provider còn kết nối với một chain, không chứng minh chain đó là Anvil. Chưa có transaction, Registry vẫn `projectCount = 0`.

Vẫn chưa có bằng chứng để khẳng định tại sao popup và provider trả chain khác nhau: có thể context của tab, nhiều instance MetaMask, hoặc cập nhật network chưa tới provider. Code nay khám phá lại mỗi lần, đếm candidate, chọn MetaMask instance đang trả chain kỳ vọng nếu có; không giữ provider toàn cục qua HMR. Nút **Yêu cầu MetaMask chuyển sang Anvil local** gửi `wallet_switchEthereumChain` tới provider vừa được khám phá. Chỉ khi lỗi `4902` mới đề nghị `wallet_addEthereumChain` với loopback RPC đã xác minh trả `31337`. Sau đó đọc lại *cùng provider*; nếu nó vẫn trả Sepolia, báo lỗi và không gửi giao dịch.

Regression tests bổ sung: đúng account/sai chain, MetaMask trùng EIP-6963 announcement với hai chain, chọn instance đúng, switch trên instance sai mạng, xử lý `4902`, từ chối RPC local sai chain, và không xem lời đáp switch là PASS khi `eth_chainId` vẫn là `11155111`. Frontend 49/49 Vitest, typecheck/build PASS. Browser HMR không yêu cầu Reload; form vẫn là React state, nên tránh Reload khi chưa cần.

**Checkpoint tiếp theo chỉ là network switch/read-only:** trên tab form hiện tại, nếu detected vẫn `11155111`, bấm nút yêu cầu switch; kiểm tra lời nhắc MetaMask nếu xuất hiện; sau đó bấm **Đọc lại ví** và gửi ảnh expected/detected/account/provider/candidate count cùng lỗi nguyên văn. Chưa bấm tạo dự án hoặc ký transaction.

## Kết quả browser sau explicit switch — PASS cho cổng ví

Người dùng đã bấm **Yêu cầu MetaMask chuyển sang Anvil local** rồi **Đọc lại ví**. Diagnostic thực tế: expected/detected chain cùng `31337`, account `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, `MetaMask (eip6963)`, 1 candidate, UUID `e4c1e446-8da9-462a-af3c-9ac84645d28c`, trạng thái đã kết nối và thông báo “Chain khớp cấu hình; chưa có giao dịch nào được gửi.” Đây là browser evidence rằng explicit switch + đọc lại trên provider đã vượt cổng sai chain. Nó cũng xác nhận fail-closed trước đó đã ngăn chữ ký khi provider còn trả `11155111`. Chưa có bằng chứng tạo project/receipt/event; nguyên nhân sâu vì sao MetaMask popup ban đầu và provider lệch chain vẫn chưa được xác định. Checkpoint tiếp theo: xác nhận nội dung form, rồi ký tối đa một giao dịch `createProject` trên Anvil nếu cả màn xác nhận của app và MetaMask khớp.
