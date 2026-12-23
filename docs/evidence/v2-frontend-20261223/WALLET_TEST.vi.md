# Hướng dẫn chạy trang thử ví

Trang này trả lời một câu hỏi trước khi deploy v2: MetaMask và Sepolia có nhận giao dịch với gas limit 82.281.202 (đúng bằng bước ký số 1) hay không. Nó gửi 0 ETH từ một ví tới chính ví đó.

## Kết quả: ĐẠT

Owner đã chạy với MetaMask thật trên Sepolia. Giao dịch vào block 12395028 với gas limit đúng 82.281.202:
[`0x953874143842bb89f4b592e4270c28bea5c90ef87b97d19b7c7b5624bf955c21`](https://sepolia.etherscan.io/tx/0x953874143842bb89f4b592e4270c28bea5c90ef87b97d19b7c7b5624bf955c21).

Đối chiếu lại bằng lệnh chỉ đọc trên hai RPC công khai ngày 2026-12-23: status 1, chain đúng, gửi từ một ví phụ tới chính ví đó, value 0, gas limit 82.281.202, gas đã dùng 15.055. Ví này không phải ví demo; nonce của ba ví demo vẫn đúng bằng số đã duyệt (16, 89, 36).

Phần dưới giữ lại để chạy lại khi cần.

## Chuẩn bị

1. Dùng một ví phụ trong MetaMask. Không dùng ba ví demo (deployer, creator, reviewer): trang sẽ từ chối, vì thêm một giao dịch sẽ làm lệch nonce đã duyệt.
2. Ví cần đủ Sepolia ETH. Mạng đòi số dư ít nhất bằng gas limit nhân phí tối đa, dù giao dịch chỉ dùng tối đa 21.000 gas. Trang hiện con số chính xác theo phí lúc đó. Lần đo ngày 2026-12-23 là 0,10 đến 0,12 ETH, nên chuẩn bị khoảng 0,2 ETH. Chi phí thật dưới 0,0001 ETH; phần còn lại vẫn ở trong ví.
3. Chọn mạng Sepolia trong MetaMask.

## Chạy

```bash
cd /home/tienm/blockchain/TrustLaunch/.worktrees/v2-frontend-20261223/frontend
bun run v2:wallet-test -- --chain 11155111 --live
```

1. Mở `http://127.0.0.1:4340` trong trình duyệt có MetaMask.
2. Bấm **Kết nối ví**, chọn ví phụ.
3. Xem "Số ETH tối thiểu phải có trong ví". Nếu thiếu, trang ghi rõ và khoá nút gửi.
4. Bấm **Gửi giao dịch thử 0 ETH**. Trong MetaMask, mở phần chi tiết phí và xem gas limit có đúng 82281202 không, rồi duyệt.
5. Chờ dòng kết quả. Trang đọc giao dịch từ hai RPC công khai.
6. Tắt server bằng Ctrl+C.

Bỏ `--live` để diễn tập trên fork với ví giả, không cần MetaMask.

## Đọc kết quả

| Kết quả | Nghĩa |
|---|---|
| ĐẠT | Giao dịch vào block và gas limit trên chain đúng 82.281.202. |
| "Ví đã tự sửa gas limit" | MetaMask đổi con số. Bước 1 thật cũng sẽ bị đổi, cần xử lý trước khi deploy. |
| MetaMask hoặc RPC báo lỗi | Chụp màn hình lỗi. RPC của MetaMask có thể không nhận gas limit này; khi đó cần đổi RPC trong MetaMask rồi thử lại. |

Kết quả cũng được ghi vào `.verification/v2-deploy/wallet-test/`. Trang chỉ gửi tối đa một giao dịch mỗi lần mở; không tự gửi lại.
