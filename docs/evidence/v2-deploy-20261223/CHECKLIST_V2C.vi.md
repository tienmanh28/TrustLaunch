# Checklist V2-C: buổi ký v2 trên Sepolia

Làm đúng thứ tự từ A tới E. Mỗi bước ghi ai làm, dấu hiệu thành công và cách xử lý khi hỏng.

**Ba quy tắc cho cả buổi**

1. **Không chắc giao dịch đã gửi hay chưa thì không ký lại.** Đợi trang tự đối chiếu với chain, hoặc đi theo mục D.
2. Trong buổi ký, ba ví demo chỉ dùng cho trang ký. Không chuyển tiền, không Speed up, không Cancel trong MetaMask.
3. Trang hiện `ĐÃ DỪNG` thì ngừng ký. Không có lệnh nào mở lại phiên này; báo Claude tìm nguyên nhân.

Lệnh chạy trong thư mục `frontend` của worktree, trừ khi ghi khác. Claude không giữ khoá và không ký thay.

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
| A1 | Người review độc lập | Review commit có tag `v2-sign-ready` | Không còn lỗi phải sửa | Có sửa code: Claude diễn tập lại, tạo tag mới, quay lại A1 |
| A2 | Owner | Pin ba file theo [`PIN_IPFS.vi.md`](./PIN_IPFS.vi.md) | Ba CID trên Pinata khớp bảng trong hướng dẫn | CID khác: file sai byte hoặc sai kiểu upload. Bỏ pin đó, làm lại từ thư mục `pin/` |
| A3 | Claude | `bun run v2:demo-files -- --published` | Cả ba file khớp từng byte, tải từ gateway công khai | Mới pin thì đợi 5–10 phút rồi chạy lại. Gateway trả nội dung khác: không ký |
| A4 | Claude | `git status --short` và `git log -1` | Không có file nào thay đổi; HEAD đúng commit đã review | Tìm lý do trước khi đi tiếp. Không sửa file trong lúc ký |
| A5 | Claude | `bun run v2:deploy -- --chain 11155111 --check` | Thoát mã 0; mọi mục `enough`, `ok` là `true` | Xem bảng dưới |
| A6 | Owner | Tắt chế độ ngủ của máy, cắm sạc; mở MetaMask, thấy đủ ba ví, chọn Sepolia | Ba địa chỉ trùng với trang ký | Thiếu ví: dừng, không thay bằng ví khác |

Khi `--check` báo lỗi:

| Báo | Nghĩa là | Làm gì |
|---|---|---|
| Nonce khác 16 / 89 / 36 | Ví đã gửi giao dịch từ sau lần diễn tập | Không ký. Claude tra giao dịch đó, sửa `chains.json`, commit, diễn tập lại |
| `enough: false` | Thiếu ETH, hoặc phí mạng đang cao | Phí cao: đợi. Thiếu ETH: nạp từ faucet Sepolia |
| Block lệch hoặc quá cũ | RPC trễ, hoặc đồng hồ WSL sai sau khi máy ngủ | So `date` với giờ thật. Sai thì chạy `wsl --shutdown` từ Windows rồi mở lại |

Phí của bước 1: ví deployer cần số dư gấp 3 lần chi phí tối đa. Với khoảng 0,81 ETH, trang khoá khi `maxFeePerGas` vượt khoảng 3,29 gwei. Đợi phí giảm là đủ, không cần sửa gì.

## B. Buổi ký

### B1. Mở trang ký (Owner)

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111
```

- Thành công: dòng lệnh in `"status": "LISTENING"` và `"mode": "LIVE"`. Mở `http://127.0.0.1:4340` trong trình duyệt có MetaMask; đầu trang ghi `MẠNG THẬT: Sepolia (11155111)`.
- `DỪNG: File quyết định nội dung ký khác bản đã commit`: quay lại A4.
- `Không mở được … Có thể một server khác đang chạy`: tìm cửa sổ dòng lệnh cũ và dùng nó. Không mở server thứ hai ở cổng khác.
- `Không thấy MetaMask`: mở trang bằng trình duyệt có cài MetaMask.
- Giữ cửa sổ dòng lệnh và **đúng trình duyệt này** tới hết buổi. Trình duyệt giữ hash nếu server chưa kịp ghi.

### B2. Cách ký mỗi bước (Owner)

1. Chọn đúng ví trong MetaMask. Trang ghi ví cần dùng ở dòng "Ví phải ký".
2. Đợi mọi dòng kiểm có dấu ✓. Nút sáng lên với chữ "Ký bước … bằng ví …".
3. Bấm nút **một lần**. Trong MetaMask, so mạng Sepolia, ví và địa chỉ nhận với trang rồi duyệt.
4. Giữ nguyên gas limit và phí trang đưa ra.
5. Đợi trạng thái thành "xong" (2 xác nhận, thường dưới một phút). Trang tự sang bước kế.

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
| Claude | Chép `.verification/v2-deploy/11155111/live` sang thư mục sao lưu ngoài worktree | Có `session.json`, `journal.jsonl`, `verify-deployment.json` | Đĩa đầy: dọn chỗ trước khi ký tiếp |

Phép kiểm báo Registry đã có dự án nghĩa là người lạ tạo dự án trước. Claude tra lại trên chain; đúng vậy thì Owner bấm Ctrl-C rồi chạy lại lệnh B1 kèm `--allow-projects`.

Server ghi manifest v2 vào worktree là đúng dự kiến và không chặn việc khởi động lại server. Để tới mục E mới commit.

## C. Khi một bước trục trặc

| Trang hiện | Đã gửi chưa | Owner làm gì |
|---|---|---|
| Lý do `✗ KHOÁ` bất kỳ | Chưa | Sửa theo lý do, bấm "Kiểm lại" |
| Bấm Reject trong MetaMask | Chưa | Trang mở lại bước đó. Kiểm rồi ký lại |
| "Đã đưa giao dịch cho ví nhưng chưa biết ví có gửi hay không" | **Chưa rõ** | Xem MetaMask còn cửa sổ chờ duyệt không. Còn thì xử lý ở đó. Không còn thì sang D2 |
| "Đã gửi, đang chờ vào block" | Rồi | Đợi. Không ký lại, không Speed up |
| "Đã có hash nhưng server chưa ghi được" | Rồi | Giữ tab mở, chạy lại server. Trang tự báo lại hash |
| "Chưa đối chiếu được với chain" | Tuỳ bước | RPC lỗi. Đợi; trang tự thử lại |
| `REVERT` | Rồi, thất bại | Không ký tiếp. Claude tìm nguyên nhân, sau đó D3 |
| Nonce khác dự kiến khi bước chưa ký | Ví gửi giao dịch ngoài hàng đợi | D4 |
| `ĐÃ DỪNG` | Rồi | Ngừng ký. Giữ nguyên mọi file, báo Claude |

## D. Mất điện, treo máy, mở khoá

### D1. Mất điện, tắt máy hoặc tắt server giữa chừng

Trạng thái được ghi xuống đĩa **trước** khi giao dịch được đưa cho ví, nên chạy lại không làm mất dấu giao dịch.

1. Bật máy. Mở lại WSL. So `date` với giờ thật.
2. **Đừng duyệt gì trong MetaMask.** Nếu còn cửa sổ chờ duyệt từ trước lúc mất điện thì bấm Reject.
3. Kiểm thư mục `.verification/v2-deploy/11155111/live` còn đủ file. **Mất `session.json` thì không chạy lại và không tự tạo file mới**; báo Claude phục hồi từ bản sao và đối chiếu với chain.
4. Chạy lại đúng lệnh B1, mở lại trang trong đúng trình duyệt cũ.
5. Đợi trang đối chiếu, ít nhất một phút, rồi theo bảng:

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

Thành công: in `Đã mở khoá bước <n>`. Công cụ từ chối nếu nonce đã đổi hoặc RPC vẫn thấy giao dịch. Lần ký sau dùng lại đúng nonce cũ, nên nhiều nhất một trong hai giao dịch vào được block.

### D3. Mở khoá sau khi giao dịch revert

Chỉ làm sau khi Claude nêu được nguyên nhân và nguyên nhân đó đã hết. Dùng cùng lệnh D2, không phải chờ 15 phút.

### D4. Ví đã gửi giao dịch ngoài hàng đợi

Đợi giao dịch đó vào block. Owner bấm Ctrl-C rồi chạy:

```bash
V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain 11155111 --reconcile
```

Thành công: in từng giao dịch tìm thấy và cách tính nonce mới. Báo "Nonce … chưa ổn định" thì đợi thêm rồi chạy lại.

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
- Thời gian chờ `finalized` trên Sepolia thật.
- Gateway công khai có thể trả chậm hoặc từ chối đúng lúc ký. Khi đó trang khoá nút, không ký nhầm.
