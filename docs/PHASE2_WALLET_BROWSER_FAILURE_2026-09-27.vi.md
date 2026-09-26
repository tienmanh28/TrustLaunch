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
