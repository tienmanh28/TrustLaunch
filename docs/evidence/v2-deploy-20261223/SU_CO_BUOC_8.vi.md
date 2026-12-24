# Sự cố bước 8 của buổi ký v2 (Sepolia, 24/12/2026)

**Tóm tắt.** Bước 1–7 đúng kế hoạch. Ở bước 8, MetaMask gói lệnh góp 10 mUSDC vào một giao dịch gửi tới hợp đồng khác. Tiền vẫn vào đúng Escrow và đúng người góp, nhưng trang ký thấy địa chỉ nhận khác bản đã duyệt nên dừng vĩnh viễn, đúng như thiết kế. Owner quyết bỏ hàng đợi và làm bước 9–20 trên web.

Tại thời điểm viết, bước 9–20 **chưa được thực hiện** trên Sepolia.

## 1. Tám giao dịch

Cả tám có status 1, biên nhận giống nhau trên publicnode và Tenderly, và đều nằm trước block finalized 12398734.

| Bước | Việc | Ví | Giao dịch | Block | Gas |
|---:|---|---|---|---:|---:|
| 1 | Deploy Registry, Staking, Coordinator | deployer | `0x2d85b3a2e0a8ecfdcf27d8b20ee1a8d3878122975eb1a08b0b3dd27d4a285263` | 12398558 | 62.793.702 |
| 2 | Deploy CredentialNFT | deployer | `0x384070dd402a0f8de4666187b47ffc8d5b642de32f0713d0968e0e5bb00175b4` | 12398565 | 11.873.355 |
| 3 | Tạo dự án | creator | `0xa36535584a374ca4c8d99354d6224d824f272b1e807847fc39b43b956b583657` | 12398680 | 15.328.631 |
| 4 | Approve ngân sách 20 mUSDC | creator | `0x69f9bae7069b484a5d71659097d43cbc1a65037b2d14b28666c2bc0a38f96d6d` | 12398689 | 128.077 |
| 5 | Đăng ký với Coordinator | creator | `0x50a2552574569e93993eca67dec51d2e031c020c53f30173de7d26f35598c34e` | 12398695 | 780.921 |
| 6 | Faucet | deployer | `0x9e79769ecce3f2e2d4d0ff5441a76c6cf3fbdde2c1846842ed0706190a96ae36` | 12398701 | 362.069 |
| 7 | Approve 10 mUSDC | deployer | `0xb32162f6789572648e2df334c36a19616a551849dceb163469501c71c2754e47` | 12398705 | 128.077 |
| 8 | Góp 10 mUSDC, bị gói | deployer | `0x4c5775f1735755e15f8ab7ac243e9b7bc640ff104ae45aa45eae9456275ea545` | 12398710 | 747.152 |

## 2. Bên trong bước 8

- Giao dịch loại 4 (EIP-7702), gọi `redeemDelegations` của DelegationManager `0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3`.
- Bên trong có đúng một lệnh: `contribute(10000000)` tới Escrow, không kèm ETH. Event `ContributionReceived` ghi người góp là ví deployer. Ngoài kiểm chữ ký, hai lần kiểm số dư và event của DelegationManager, không có hành động nào khác.
- Uỷ quyền EIP-7702 chỉ có hiệu lực trên Sepolia (chainId 11155111, không phải 0) và gắn với nonce 21, đã dùng. Không phát lại được ở chain khác.

**Người khác có dùng lại được chữ ký delegation trong calldata không? Không.** Delegation chỉ định người dùng là chính ví deployer. Mô phỏng trên cả hai RPC, ví lạ luôn bị từ chối với `InvalidDelegate`. Chữ ký cũng gắn với chain và hợp đồng.

Chính ví deployer thì vẫn dùng lại được delegation này: mô phỏng chuyển 1 và 11 mUSDC đi được, 12 mUSDC bị chặn, 1 wei ETH bị chặn. Giới hạn tính cho mỗi lần dùng, không phải tổng. Điều này không cho ai thêm quyền, vì muốn dùng phải điều khiển được ví deployer.

## 3. Vì sao trang ký dừng

Trang ký so `to` và `data` của giao dịch với bản đã duyệt. Dạng gói có cả hai giá trị khác, và trang ký không giải mã lệnh bên trong. Dừng là phản ứng an toàn, nhưng phiên không đi tiếp được dù kết quả trên chain đúng. Buổi diễn tập dùng ví giả luôn gửi thẳng, nên không phát hiện ra trường hợp này.

## 4. Đã sửa gì ở web

- **Kết quả lấy từ event.** Trước đây web coi biên nhận status 1 là thành công. Với dạng gói, lệnh bên trong có thể hỏng mà giao dịch ngoài vẫn thành công; bản cũ báo "đã xác nhận" sai trong trường hợp đó (đã tái hiện trên fork). Giờ web chỉ báo thành công khi hợp đồng TrustLaunch phát đúng event của thao tác. Không có event thì web báo "Ví đã gửi nhưng thao tác chưa được thực hiện". Web không dựa vào `to` hay `data`.
- **Ghi chú "Redeem Delegations"** trong mọi cửa sổ xác nhận trước khi mở ví.
- **Nút Kích hoạt dự án** bị khoá, kèm lý do, khi ví không phải Creator. Trước đây nút vẫn sáng rồi báo lỗi sau khi bấm.

## 5. Kiểm sau deploy và thử trên fork

- `v2:verify-deployment` đạt mọi phép kiểm trên hai RPC tại block 12398734. Một script riêng đọc chain độc lập: 41 phép kiểm đạt, 0 sai. `v2:verify-source`: 5 contract khớp mã tạo và runtime; chưa gửi lên Sourcify.
- Fork từ trạng thái Sepolia ngay sau bước 8, đi bước 9–20 bằng bản web đầy đủ, với đúng `evidence.md` và `rationale.md` đã pin:

| Lượt | Ví làm gì | Kết quả |
|---|---|---|
| Thường | Gửi thẳng tới hợp đồng | 12/12 bước xong |
| Gói | Mọi giao dịch đi qua `redeemDelegations` | 12/12 bước xong |
| Gói, lệnh trong hỏng | Mỗi bước: một lần hỏng bên trong, rồi một lần đúng | 12/12 lần hỏng được web báo là chưa thực hiện, trạng thái trên chain không đổi; 12/12 bước xong ở lần đúng |

Chạy lại: `cd frontend && bun run v2:fork-owner-steps --wallet normal|wrapped|failing --out <thư mục>`. Lệnh này cần Sepolia còn ở trạng thái ngay sau bước 8.

**Fork không chứng minh được:** ví được giả lập, không có chữ ký thật; dạng gói trên fork không có delegation đã ký, hai lần kiểm số dư hay uỷ quyền EIP-7702 như bước 8. Biên nhận thật của bước 8 được dùng làm dữ liệu cho unit test. MetaMask thật ở bước 9–20 vẫn chưa được thử.

## 6. Bài học

1. Biên nhận status 1 chỉ nói giao dịch ngoài thành công. Muốn biết thao tác đã xảy ra, phải đọc event và trạng thái của hợp đồng đích.
2. `to` của giao dịch không còn là dấu hiệu tin cậy cho việc ví đã làm gì, vì ví thông minh có thể gói lệnh.
3. Diễn tập phải có cả ví gói lệnh, không chỉ ví gửi thẳng.
4. Cả ba ví đã có uỷ quyền EIP-7702 từ trước buổi ký. Claude đã không nhắc lại việc xem kỹ màn hình "smart account" đúng lúc tới bước 8.
5. Công cụ ký (`v2Deploy.ts`, `v2Queue.ts`) chưa hiểu dạng gói. Muốn dùng lại cho lần deploy khác thì phải bổ sung trước, hoặc tắt "Added protection".
