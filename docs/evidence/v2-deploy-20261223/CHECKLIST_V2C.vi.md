# Checklist V2-C: buổi ký v2 trên Sepolia

> **Cập nhật 24/12/2026: hàng đợi ký đã dừng vĩnh viễn ở bước 8.** Bước 1–8 đã nằm trên chain ([sự cố bước 8](./SU_CO_BUOC_8.vi.md)). Owner quyết làm bước 9–20 trên web theo [hướng dẫn này](./HUONG_DAN_BUOC_9_20.vi.md). Không mở lại trang ký, không chạy `--reconcile`, `--release` hay `--recheck`. Mục A–D bên dưới giữ lại làm hồ sơ. Ở mục E: E1–E4 và E6 đã làm; E5, E9, E10 chưa.

Làm đúng thứ tự từ A tới E. Mỗi bước ghi ai làm, dấu hiệu thành công và cách xử lý khi hỏng.

**Ba quy tắc cho cả buổi**

1. **Không chắc giao dịch đã gửi hay chưa thì không ký lại.** Đợi trang tự đối chiếu với chain, hoặc đi theo mục D.
2. Trong buổi ký, ba ví demo chỉ dùng cho trang ký: không chuyển tiền, không swap, không sửa nonce.
   **Không bấm Cancel (Huỷ) một giao dịch đã gửi trong MetaMask.** Cancel thay giao dịch đó bằng giao dịch rỗng, và phiên ký dừng vĩnh viễn. Cũng không cần Speed up; lỡ bấm Speed up thì cứ đợi, trang tự nhận hash mới vì nội dung không đổi. Bấm Reject khi MetaMask **đang hỏi** thì không sao: chưa có gì được gửi.
3. Trang hiện chữ đỏ thì nhìn từ đầu tiên:
   - `CẦN KIỂM`: tạm khoá, mở lại được. Làm mục D5.
   - `ĐÃ DỪNG`: dừng vĩnh viễn. Làm mục D7.

Claude không giữ khoá và không ký thay.

**Mọi lệnh đều chạy trong thư mục này.** Mở cửa sổ dòng lệnh WSL mới thì gõ dòng này trước:

```bash
cd /home/tienm/blockchain/TrustLaunch/.worktrees/v2-frontend-20261223/frontend
```

## Mốc thời gian

Hạn tính từ **T**: giờ của block mới nhất khi chuẩn bị ký bước 3, làm tròn xuống đầu giờ. Ví dụ ký lúc 20:40 thì T là 20:00. Hạn gọi vốn là T + 3 ngày.

| Bước | Phải xong trước | Lỡ hạn thì sao |
|---|---|---|
| 4 tới 8 | T + 3 ngày | Không đăng ký hoặc góp vốn được nữa |
| 9 | T + 10 ngày | Ai cũng mở được hoàn tiền; tiền góp rút lại được |
| 13 | T + 11 ngày | Milestone quá hạn; tiền góp hoàn lại được |
| 14 và 15 | 24 giờ sau bước 13 | Không đủ thời gian review tối thiểu để đề xuất hoặc nhận review |
| 16 | 48 giờ sau bước 13 | Hết hạn review |

Không bước nào bắt phải chờ nhiều giờ, nên làm hết trong một buổi. **Đừng ký bước 13 nếu chưa chắc ký được tiếp bước 14 tới 16 ngay sau đó.**

Lỡ hạn thì contract v2 vẫn dùng được, chỉ dự án demo là không hoàn tất. Làm lại cần slug khác, commit mới và một lần diễn tập mới.

## A. Trước buổi ký

| # | Ai | Việc | Dấu hiệu thành công | Khi hỏng |
|---|---|---|---|---|
| A1 | Người review độc lập | Review commit có tag `v2-sign-ready-2` | Không còn lỗi phải sửa | Có sửa code: Claude diễn tập lại, tạo tag mới, quay lại A1 |
| A2 | Owner | Pin ba file theo [`PIN_IPFS.vi.md`](./PIN_IPFS.vi.md) | Ba CID trên Pinata khớp bảng trong hướng dẫn | CID khác: file sai byte hoặc sai kiểu upload. Bỏ pin đó, làm lại từ thư mục `pin/` |
| A3 | Claude | `bun run v2:demo-files -- --published` | Cả ba file khớp từng byte, tải từ gateway công khai | Mới pin thì đợi 5–10 phút rồi chạy lại. Gateway trả nội dung khác: không ký |
| A4 | Claude | `git status --short` và `git log -1` | Không có file nào thay đổi; HEAD đúng commit có tag `v2-sign-ready-2` (`git rev-parse v2-sign-ready-2`) | Tìm lý do trước khi đi tiếp. Không sửa file trong lúc ký |
| A5 | Claude | `bun run v2:deploy -- --chain 11155111 --check` | Thoát mã 0; mọi mục `enough`, `ok` là `true`; mục `providers` có đủ 4 RPC | Xem bảng dưới |
| A6 | Owner | Tắt chế độ ngủ của máy, cắm sạc | | |
| A7 | Owner | Dùng một hồ sơ (profile) trình duyệt **chỉ cài MetaMask**, tải từ `metamask.io`. Tắt mọi tiện ích khác | Trang quản lý tiện ích chỉ còn MetaMask đang bật | Không tắt được tiện ích nào thì tạo hồ sơ mới. Tiện ích lạ có thể giả làm MetaMask |
| A8 | Owner | Mở MetaMask, chọn mạng Sepolia, so ba ví với bảng "Ba ví" dưới đây | Ba địa chỉ trùng từng ký tự | Thiếu ví: dừng, không thay bằng ví khác |

**Ba ví**

| Vai | Địa chỉ | Nonce đầu tiên | Uỷ quyền EIP-7702 trên Sepolia |
|---|---|---:|---|
| deployer | `0x778e766f6A761914e1B5363108F4F2a3F732F008` | 16 | Không có |
| creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` | 89 | Có, tới delegator chính thức của MetaMask |
| reviewer | `0x87Dd4D01056B295dEAe4396d8A7603175361A270` | 36 | Có, tới delegator chính thức của MetaMask |

Creator và reviewer đang là "smart account" trong MetaMask. Để nguyên như vậy. Trong suốt buổi ký:

- MetaMask mời đổi ví (nhất là deployer) sang smart account: từ chối. Cũng không đổi creator hay reviewer về ví thường. Đổi thì trang khoá vì code của ví khác với bản đã duyệt.
- MetaMask cho chọn token trả phí gas: luôn chọn **ETH** (Sepolia).
- Không mở phần sửa nonce.

Khi `--check` báo lỗi:

| Báo | Nghĩa là | Làm gì |
|---|---|---|
| Nonce khác 16 / 89 / 36 | Ví đã gửi giao dịch từ sau lần diễn tập | Không ký. Claude tra giao dịch đó, sửa `chains.json`, commit, diễn tập lại |
| `enough: false` | Thiếu ETH, hoặc phí mạng đang cao | Phí cao: đợi. Thiếu ETH: nạp từ faucet Sepolia |
| Một mục trong `providers` có `ok: false` | RPC đó đang hỏng hoặc không mô phỏng được bước 1 | Còn ít nhất 3 RPC tốt: ký được, ở B1 thêm `--rpc` với tên các RPC tốt (mục D6). Còn 2: nên đợi. Còn dưới 2: không ký |
| `code của … là …, đã duyệt …` | Uỷ quyền EIP-7702 của ví đã đổi | Không ký. Báo Claude |
| Block lệch hoặc quá cũ | RPC trễ, hoặc đồng hồ WSL sai sau khi máy ngủ | So `date` với giờ thật. Sai thì chạy `wsl --shutdown` từ Windows rồi mở lại |

Phí của bước 1: ví deployer cần số dư gấp 3 lần chi phí tối đa. Với khoảng 0,81 ETH, trang khoá khi `maxFeePerGas` vượt khoảng 3,29 gwei. Đợi phí giảm là đủ, không cần sửa gì.

## B. Buổi ký

### B1. Mở trang ký (Owner)

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111
```

Trước khi chạy: đóng mọi tab trang ký còn mở từ lần trước.

1. Đợi dòng lệnh in `"status": "LISTENING"` và `"mode": "LIVE"`. Thường mất khoảng 10 giây, RPC chậm thì lâu hơn. Quá 2 phút chưa thấy thì bấm Ctrl-C rồi chạy lại; vẫn vậy thì đổi RPC (mục D6).
2. Mở **`http://127.0.0.1:4339`** (đúng địa chỉ ở dòng `"url"`) trong trình duyệt ở A7. Đầu trang ghi `MẠNG THẬT: Sepolia (11155111)`. Cổng 4340 là trang thử ví cũ, không dùng cho buổi này.
3. Lần đầu: bấm "Kết nối ví", chọn **cả ba ví** trong MetaMask rồi duyệt. Trang hiện dòng "Ví đang chọn".

Nếu không được như vậy:

- Trang báo `Server đang khởi động`: đợi `LISTENING` rồi tải lại trang.
- `DỪNG: File quyết định nội dung ký khác bản đã commit`: quay lại A4.
- `DỪNG:` kèm lý do khác: chưa có gì được gửi. Lý do nhắc tới RPC hoặc block thì chạy lại sau một phút, vẫn lỗi thì D6. Lý do khác thì gửi nguyên dòng đó cho Claude.
- `Không mở được … Có thể một server khác đang chạy`: tìm cửa sổ dòng lệnh cũ và dùng nó. Không mở server thứ hai ở cổng khác.
- `Không thấy MetaMask`: mở trang bằng trình duyệt có cài MetaMask.
- Giữ cửa sổ dòng lệnh và **đúng trình duyệt này** tới hết buổi. Trình duyệt giữ hash nếu server chưa kịp ghi.

### B2. Cách ký mỗi bước (Owner)

1. Chọn đúng ví trong MetaMask. Trang ghi ví cần dùng ở dòng "Ví phải ký".
   Dòng "Ví đang chọn" không đổi theo thì ví đó chưa được nối với trang: trong MetaMask, mở phần các trang đã kết nối, chọn `127.0.0.1:4339` và thêm ví đó.
2. Đợi mọi dòng kiểm có dấu ✓. Nút sáng lên với chữ "Ký bước … bằng ví …". Thường dưới 10 giây; quá 2 phút thì đọc dòng `✗ KHOÁ` hoặc dòng đỏ rồi xem mục C.
3. Bấm nút **một lần**. Cửa sổ MetaMask hiện sau vài giây tới 2 phút, vì trang kiểm lại lần cuối trước khi đưa giao dịch cho ví. Đừng bấm gì thêm.
4. Trong MetaMask, so với trang rồi mới duyệt:
   - Mạng: Sepolia. Ví gửi: đúng "Ví phải ký".
   - Nơi nhận: trùng dòng "Gửi tới" trên trang. **Riêng bước 1 và 2 không có nơi nhận**, vì đó là giao dịch tạo contract; MetaMask ghi "Contract deployment" hoặc "Triển khai hợp đồng". Hai bước này so dòng "Dữ liệu" trên trang với bảng ngay dưới.
   - Số ETH gửi đi: 0. Phí trả bằng ETH. Không sửa gas limit, phí hay nonce.
   - Có gì khác: bấm Reject và báo Claude.
5. Đợi trạng thái thành "xong" (2 xác nhận, thường dưới một phút). Trang tự sang bước kế. Quá 10 phút vẫn "đã gửi": không ký lại, xem mục C.

| Bước | Dòng "Dữ liệu" trên trang phải là |
|---:|---|
| 1 | 43666 byte, keccak256 `0x525a9c0c3030068d4e10a4bc3d57f4aba764800416755dca269495166521edcf` |
| 2 | 8249 byte, keccak256 `0x6b22ab6dbca790ca1e426408372cb91ee7ec0d9728267112a085509847597263` |

Giá trị của bước 2 chỉ đúng khi bước 1 dùng nonce 16 của deployer. Khác bảng thì không ký, báo Claude.

Trang khoá nút (`✗ KHOÁ`) thì chưa có gì được gửi. Đọc lý do, sửa, bấm "Kiểm lại".

### B3. 18 bước bắt buộc và 2 bước tuỳ chọn

Lỗi chung cho mọi bước nằm ở mục C. Cột cuối chỉ ghi điểm riêng của từng bước.

| Bước | Ví | Việc | Dấu hiệu thành công | Điểm riêng khi hỏng |
|---:|---|---|---|---|
| 1 | deployer | Deploy Registry, Staking, Coordinator | "xong", có hash | Gas limit khoảng 82 triệu là đúng. Revert thì không có contract nào được tạo |
| 2 | deployer | Deploy CredentialNFT | "xong", rồi dòng "Kiểm sau deploy" | Xem B4 |
| 3 | creator | Tạo dự án demo | "xong" | Khoá "File công khai trên IPFS": chạy lại A3 |
| 4 | creator | Approve ngân sách review 20 mUSDC | "xong" | |
| 5 | creator | Đăng ký dự án với Coordinator | "xong" | |
| 6 | deployer | Nhận mUSDC từ faucet để góp vốn | "xong" | |
| 7 | deployer | Approve 10 mUSDC | "xong" | |
| 8 | deployer | Góp phần vốn còn thiếu | "xong" | Người lạ góp trước: trang giảm số tiền, hoặc tự ghi xong nếu đã đủ |
| 9 | deployer | Kích hoạt dự án | "xong" | Người lạ gọi trước: tự ghi xong, không ký |
| 10 | reviewer | Nhận mUSDC từ faucet | "xong" | |
| 11 | reviewer | Approve 100 mUSDC | "xong" | |
| 12 | reviewer | Stake 100 mUSDC | "xong" | |
| 13 | creator | Nộp bằng chứng | "xong" | Bắt đầu tính 24 giờ và 48 giờ. Khoá IPFS: chạy lại A3 |
| 14 | creator | Đề xuất reviewer | "xong" | Ký trong 24 giờ sau bước 13 |
| 15 | reviewer | Nhận review | "xong" | Ký trong 24 giờ sau bước 13 |
| 16 | reviewer | Ghi quyết định duyệt | "xong" | Ký trong 48 giờ sau bước 13. Khoá IPFS: chạy lại A3 |
| 17 | deployer | Chốt milestone | "xong" | Người lạ gọi trước: tự ghi xong |
| 18 | deployer | Mint credential | "xong"; server ghi `v2-demo.json` | Người lạ gọi trước: tự ghi xong, NFT vẫn thuộc creator |
| 19 | creator | Tuỳ chọn: rút tiền milestone | "xong" | Bỏ qua được |
| 20 | reviewer | Tuỳ chọn: nhận thưởng review | "xong" | Bỏ qua được |

### B4. Sau bước 2: chờ kiểm contract

| Ai | Việc | Dấu hiệu thành công | Khi hỏng |
|---|---|---|---|
| Trang | Chờ block được `finalized`, thường khoảng 15 phút, rồi chạy 46 phép kiểm | "Kiểm sau deploy: khớp"; dòng lệnh in `Đã ghi manifest v2` | "KHÔNG KHỚP": không ký bước 3. Trang thử lại mỗi phút. Vẫn sai sau vài lần thì báo Claude |
| Claude | Chép thư mục `.verification/v2-deploy/11155111/live` (nằm ở gốc worktree, không phải trong `frontend`) sang thư mục sao lưu ngoài worktree | Có `session.json`, `journal.jsonl`, `verify-deployment.json` | Đĩa đầy: dọn chỗ trước khi ký tiếp |

Quá 40 phút vẫn "đang chờ": mạng Sepolia chậm finalize. Đợi tiếp được, không phải làm gì; bước 3 chưa ký thì chưa có hạn nào chạy.

Phép kiểm báo Registry đã có dự án nghĩa là người lạ tạo dự án trước. Claude tra lại trên chain; đúng vậy thì Owner bấm Ctrl-C rồi chạy lại lệnh B1 kèm `--allow-projects`.

Server ghi manifest v2 vào worktree là đúng dự kiến và không chặn việc khởi động lại server. Để tới mục E mới commit.

## C. Khi một bước trục trặc

| Trang hiện | Đã gửi chưa | Owner làm gì |
|---|---|---|
| Lý do `✗ KHOÁ` bất kỳ | Chưa | Sửa theo lý do, bấm "Kiểm lại". Lý do là RPC: đợi 2 phút, vẫn khoá thì D6 |
| Bấm Reject khi MetaMask đang hỏi | Chưa | Trang mở lại bước đó. Kiểm rồi ký lại |
| "Đã đưa giao dịch cho ví nhưng chưa biết ví có gửi hay không" | **Chưa rõ** | Xem MetaMask còn cửa sổ chờ duyệt không. Còn thì so như B2 rồi duyệt hoặc Reject. Không còn thì đợi đủ 15 phút rồi D2 |
| "đã gửi", chờ vào block | Rồi | Đợi. Không ký lại. Quá 10 phút: mở Etherscan xem hash. Còn "Pending" thì đợi tiếp, giao dịch không hết hạn. Quá 1 giờ hoặc Etherscan không thấy hash: báo Claude |
| "Đã có hash … nhưng server chưa ghi được" | Rồi | **Không đóng tab.** Dòng lệnh đã tắt thì chạy lại lệnh B1. Thấy `LISTENING` thì bấm "Tải lại trang" ngay trong tab đó; trang tự báo lại hash |
| "Server chưa trả lời" | Tuỳ bước | Xem cửa sổ dòng lệnh. Đã tắt thì chạy lại lệnh B1 |
| "Server đã chạy lại. Nút ký ở tab này bị khoá" | Tuỳ bước | Còn cửa sổ MetaMask thì duyệt hoặc Reject trong đó trước. Không còn cửa sổ nào thì bấm "Tải lại trang" |
| "Chưa đối chiếu được với chain" | Tuỳ bước | RPC lỗi hoặc trễ. Trang tự thử lại. Quá 5 phút thì đổi RPC (D6) |
| Hai RPC trả lời khác nhau | Tuỳ bước | Trang khoá cho tới khi hai bên khớp. Quá 5 phút thì D6 |
| `CẦN KIỂM` | Tuỳ bước | Không ký. Làm D5 |
| `REVERT` | Rồi, thất bại | Không ký tiếp. Claude tìm nguyên nhân, sau đó D3 |
| Nonce khác dự kiến khi bước chưa ký | Ví gửi giao dịch ngoài hàng đợi | D4 |
| `ĐÃ DỪNG` | Tuỳ bước | Ngừng ký. Làm D7 |

## D. Mất điện, treo máy, mở khoá

### D1. Mất điện, tắt máy hoặc tắt server giữa chừng

Trạng thái được ghi xuống đĩa **trước** khi giao dịch được đưa cho ví, nên chạy lại không làm mất dấu giao dịch.

1. Bật máy. Mở lại WSL. So `date` với giờ thật.
2. **Đừng duyệt gì trong MetaMask.** Nếu còn cửa sổ chờ duyệt từ trước lúc mất điện thì bấm Reject.
3. Kiểm thư mục `.verification/v2-deploy/11155111/live` còn đủ file. **Mất `session.json` thì không chạy lại và không tự tạo file mới**; báo Claude phục hồi từ bản sao và đối chiếu với chain.
4. Chạy lại đúng lệnh B1, đợi `LISTENING`. Tab cũ còn mở thì bấm "Tải lại trang" trong tab đó. Không còn thì mở lại `http://127.0.0.1:4339` trong đúng trình duyệt và hồ sơ cũ.
5. Đợi trang đối chiếu, một tới ba phút, rồi theo bảng:

| Mất điện lúc | Trang sẽ hiện | Làm gì |
|---|---|---|
| Chưa bấm ký | "chưa ký" | Ký bình thường |
| Ví đang hỏi, chưa duyệt | "đã đưa cho ví" | Bấm Reject nếu cửa sổ còn, rồi D2 |
| Đã duyệt, chưa có kết quả | "đã gửi", hoặc "đã đưa cho ví" rồi tự tìm ra hash | Đợi |
| Giao dịch đã vào block | "xong" | Đi tiếp |
| Đang chờ `finalized` sau bước 2 | "đang chờ" | Đợi, không phải ký gì |

Mất điện lâu thì xem lại bảng mốc thời gian trước khi ký tiếp.

### D2. Mở khoá một bước ví chưa gửi

Chỉ làm khi đủ cả ba điều:

- Đã qua 15 phút từ lúc bấm ký.
- Mục Activity của ví đó trong MetaMask không có giao dịch này, kể cả đang chờ.
- Không còn cửa sổ chờ duyệt.

Owner bấm Ctrl-C rồi chạy, thay `<n>` bằng số bước:

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111 --release <n> --i-checked-wallet-activity
```

Thành công: in `Đã mở khoá bước <n>` rồi `LISTENING`. Server này dùng tiếp luôn: bấm "Tải lại trang". Công cụ từ chối nếu nonce đã đổi hoặc RPC vẫn thấy giao dịch. Lần ký sau dùng lại đúng nonce cũ, nên nhiều nhất một trong hai giao dịch vào được block.

Báo `Mới qua … giây`: đợi cho đủ rồi chạy lại. Báo `RPC vẫn thấy giao dịch`: giao dịch đã gửi, chạy lại lệnh B1 và đợi.

### D3. Mở khoá sau khi giao dịch revert

Chỉ làm sau khi Claude nêu được nguyên nhân và nguyên nhân đó đã hết. Dùng cùng lệnh D2, không phải chờ 15 phút.

Có một trường hợp đã biết: người lạ góp vốn ngay trước bước 8, làm số tiền góp vượt mức còn thiếu. Bước 8 revert, không mất token. Mở khoá bước 8 rồi ký lại; trang tự giảm số tiền.

### D4. Ví đã gửi giao dịch ngoài hàng đợi

Đợi giao dịch đó vào block. Owner bấm Ctrl-C rồi chạy:

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111 --reconcile
```

Thành công: in từng giao dịch tìm thấy và cách tính nonce mới. Rồi thấy `LISTENING` thì bấm "Tải lại trang" và ký tiếp. Báo "Nonce … chưa ổn định" thì đợi thêm rồi chạy lại.

Giao dịch ngoài hàng đợi là của ví deployer và **bước 1 chưa xong** thì đừng ký tiếp: địa chỉ contract sẽ khác, và dòng "Dữ liệu" của bước 2 sẽ không khớp bảng ở B2. Báo Claude.

### D5. Trang hiện `CẦN KIỂM`

Hai RPC cùng nói trạng thái trên chain khác dự kiến. Phiên tạm khoá, chưa mất gì. Lệnh dưới đây chỉ đọc chain: nó không gửi giao dịch và không đánh dấu bước nào là "chưa gửi".

1. Không ký gì. Chép lại dòng `CẦN KIỂM`, gửi Claude.
2. Đợi ít nhất 20 phút để các block liên quan được finalized.
3. Bấm Ctrl-C ở cửa sổ dòng lệnh, rồi chạy:

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111 --recheck
```

| Dòng lệnh in | Làm gì |
|---|---|
| `Đối chiếu xong ở block finalized …`, rồi `LISTENING` | Đã mở khoá. Server này dùng tiếp luôn: bấm "Tải lại trang" và ký tiếp |
| `DỪNG: CHƯA QUA --recheck: … chưa finalized …` hoặc `… Đợi … rồi chạy lại` | Đợi 10 phút, chạy lại đúng lệnh này |
| `DỪNG: CHƯA QUA --recheck:` kèm lý do khác | Vẫn khoá, không ký. Gửi nguyên dòng đó cho Claude |

### D6. Đổi RPC giữa buổi

Bình thường không phải làm gì. Trang dùng hai RPC một lúc; một bên im lặng quá 3 giây thì trang tự hỏi RPC dự phòng. Dòng "RPC đang dùng" trên trang cho biết đang dùng bên nào. Chỉ tự đổi khi mục C bảo làm vậy.

Bốn RPC đã duyệt, theo thứ tự mặc định: `publicnode`, `tenderly`, `ethpandaops`, `thirdweb`. Bỏ tên đang hỏng, ghi ba tên còn lại. Ví dụ `publicnode` hỏng: bấm Ctrl-C rồi chạy

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111 --rpc tenderly,ethpandaops,thirdweb
```

Thấy `LISTENING` thì bấm "Tải lại trang". Phiên và các bước đã ký giữ nguyên. Đổi được cả khi một giao dịch đang chờ vào block. Từ đó, lệnh D2, D4, D5 cũng thêm đúng phần `--rpc …` này.

Công cụ không nhận URL lạ. Chỉ còn một RPC tốt thì ngừng ký và đợi.

### D7. Trang hiện `ĐÃ DỪNG`

Nội dung một giao dịch hoặc bytecode trên chain khác với bản đã duyệt, hoặc nonce đã bị giao dịch khác dùng. Không có lệnh nào mở lại phiên này.

1. Ngừng ký. Có cửa sổ MetaMask đang hỏi thì bấm Reject.
2. Chụp màn hình trang, chép nguyên dòng `ĐÃ DỪNG`, rồi bấm Ctrl-C.
3. Không xoá, không sửa, không đổi tên gì trong `.verification/v2-deploy/11155111/live`. Đừng chạy `--release`, `--reconcile` hay `--recheck`.
4. Không dùng ba ví demo cho tới khi Claude báo nguyên nhân.
5. Claude sao lưu thư mục đó, tra từng giao dịch trên chain và báo Owner hai việc: contract nào đã deploy còn dùng được, và cần làm lại từ đâu. Làm lại luôn cần commit mới, diễn tập mới và Owner duyệt.

## E. Sau khi ký

| # | Ai | Việc | Dấu hiệu thành công | Khi hỏng |
|---|---|---|---|---|
| E1 | Owner | Bấm Ctrl-C tắt server | Dòng lệnh trở lại | |
| E2 | Claude | Sao lưu lại `.verification/v2-deploy/11155111/live` | Bản sao giống bản gốc | Chưa sao lưu xong thì chưa đi tiếp |
| E3 | Claude | `bun run v2:verify-deployment -- --chain 11155111 --allow-projects` | Trạng thái `OK` | Không commit manifest; tìm phép kiểm sai |
| E4 | Claude | `bun run v2:verify-source -- --chain 11155111 --target v2` (chỉ tạo dữ liệu, chưa gửi) | Bytecode dựng lại khớp | Không gửi; so phiên bản compiler |
| E5 | Owner đồng ý, Claude chạy | Lệnh E4 thêm `--submit` để gửi source lên Sourcify | Sourcify báo khớp | Gửi lại được. Không chặn các bước sau |
| E6 | Claude | `bun run deployments:sync`, rồi `bun run deployments:check` | `index.json` có v2 là bản hiện hành; check thoát mã 0 | Không sửa tay `deploymentBundle.json` |
| E7 | Claude | Chạy test, `bun run build:publication`, mở bản build | Web hiện v2; v1 chỉ đọc và khoá góp tiền | Sửa rồi chạy lại. Chưa push |
| E8 | Claude | Commit `contracts/deployments/` và `deploymentBundle.json`; push nhánh khi Owner cho phép | CI xanh, bản preview hiện v2 | Sửa trên nhánh, chưa merge |
| E9 | Owner | Xem preview, đổi PR #25 khỏi Draft, merge bằng merge commit | PR ở trạng thái Merged | **Merge vào `main` tự đưa web lên bản chính thức** |
| E10 | Claude | Kiểm check-run "Cloudflare Pages" của merge commit và trang chính thức | Trang chính thức hiện v2 và địa chỉ v2 | Owner quay về bản deploy trước trong Cloudflare; Claude chuẩn bị PR sửa |

Câu "addresses are in the repository" trong `evidence.md` chỉ đúng với nhánh `main` sau E9, nên đừng để E9 quá lâu sau buổi ký.

## Chưa kiểm được trước buổi ký

- Trọn hàng đợi mới chạy với ví giả trên fork. MetaMask thật mới thử một giao dịch với gas limit của bước 1 ([`WALLET_TEST.vi.md`](../v2-frontend-20261223/WALLET_TEST.vi.md)).
- Chữ và vị trí nút trong MetaMask thay đổi theo phiên bản, nên có thể khác vài từ so với mục B2.
- Hai ví creator và reviewer có uỷ quyền EIP-7702: fork cho kết quả đúng, nhưng chưa ký thử bằng MetaMask thật với hai ví này.
- Thời gian chờ `finalized` trên Sepolia thật.
- Gateway công khai có thể trả chậm hoặc từ chối đúng lúc ký. Khi đó trang khoá nút, không ký nhầm.
