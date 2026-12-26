# TrustLaunch

[English](./README.md) | Tiếng Việt

**Gọi vốn theo từng mốc, tiền do contract giữ, trên mạng thử nghiệm Sepolia của Ethereum.** Tiền góp nằm trong contract, không nằm trong tay chủ dự án. Contract trả dần theo từng mốc, và chỉ trả khi một người thẩm định có đặt cọc đã duyệt bằng chứng công khai. Dự án thất bại thì người góp lấy lại phần chưa trả.

**Thử ngay, không cần ví: [trustlaunch.pages.dev](https://trustlaunch.pages.dev/?lang=vi)** · [Trạng thái](./PROJECT_STATUS.md) · [Kiến trúc](./docs/ARCHITECTURE.md) · [Bằng chứng](./EVIDENCE_INDEX.md) · [Hạn chế đã biết](./docs/KNOWN_LIMITATIONS.md)

> Dự án học tập và portfolio. Chỉ chạy trên testnet, token thử không có giá trị, **chưa được audit**. Website có tiếng Việt và tiếng Anh.

![Màn hình đầu: "Hôm nay bạn muốn làm gì?" với ba lựa chọn: tạo dự án, góp vốn, thẩm định dự án](./docs/images/vi/home-desktop.png)

## Bài toán

Gọi vốn kiểu thường: chủ dự án nhận hết tiền từ ngày đầu, người góp chỉ biết hy vọng. TrustLaunch thay đổi ba điều:

| Câu hỏi | Câu trả lời nằm trong contract |
|---|---|
| Ai giữ tiền? | Mỗi dự án có một `MilestoneEscrow` riêng. Không ai có khoá quản trị, kể cả người viết code. |
| Khi nào trả tiền? | Sau khi chủ dự án nộp bằng chứng (hash được ghi lên chain) và một người thẩm định đang cọc 100 token thử duyệt nó. |
| Lỡ hỏng thì sao? | Không đủ vốn, trễ hạn, hoặc bằng chứng bị từ chối hai lần: phần tiền chưa trả được hoàn cho người góp theo tỷ lệ. |

## Thử trong hai phút

1. Mở [trang bắt đầu](https://trustlaunch.pages.dev/?lang=vi) và chọn một vai. Trang chạy bản **mô phỏng** ngay trong trình duyệt, có ghi nhãn rõ, theo cùng luật với contract.
2. Mỗi bước là một thẻ với một nút chính: làm gì, vì sao, ví sẽ hiện gì, tiền đang ở đâu. Có thể đổi giữa ba vai trên cùng một dự án, hoặc từ chối bằng chứng để xem đường hoàn tiền.
3. Mở [dự án v2 thật](https://trustlaunch.pages.dev/sepolia/projects/0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96?lang=vi): đã hoàn tất trên Sepolia, có link tới 15 giao dịch chính.

<p>
<img src="./docs/images/vi/creator-phone.png" width="240" alt="Luồng chủ dự án trên điện thoại: một thẻ việc với một nút">
<img src="./docs/images/vi/backer-phone.png" width="240" alt="Luồng người góp vốn trên điện thoại">
<img src="./docs/images/vi/reviewer-phone.png" width="240" alt="Luồng người thẩm định trên điện thoại">
</p>

Website công khai không thể ký hay gửi giao dịch. Bản có thao tác ví thật là **Full DApp**, chạy trên máy của bạn (xem [Chạy dự án](#chạy-dự-án)).

## Kiến trúc

Sơ đồ nằm ở [README tiếng Anh](./README.md#architecture). Tóm tắt:

- **Contract:** Solidity 0.8.30, Foundry. Không proxy, không owner, không nâng cấp được.
- **`ProjectRegistry`** tạo cho mỗi dự án một `MilestoneEscrow`. **`ReviewCoordinator`** và **`ReviewerStaking`** lo việc thẩm định, tiền cọc và thời hạn. **`CredentialNFT`** là chứng nhận không chuyển nhượng được, cấp cho dự án đã hoàn tất.
- **Hai bản build từ một bộ code:** website công khai chỉ đọc và Full DApp chạy trên máy. Bản công khai từ chối mọi giao dịch khi chạy; thêm một bước kiểm khi build sẽ báo lỗi nếu trang có thể ký bị lọt vào.
- **Một nguồn duy nhất cho "bước tiếp theo":** thẻ việc đọc bước hiện tại từ trạng thái trên chain, nên tải lại trang hay đổi máy vẫn ra đúng bước đó. Bản mô phỏng được so với contract thật bằng một bài test đối chiếu.

**Công nghệ:** Solidity, Foundry/Anvil, Halmos (chỉ cho các mốc thời gian của escrow), React 19, TypeScript, Vite, Tailwind CSS, viem, Bun/SQLite, Playwright, IPFS, Cloudflare Pages.

## v2 trên Sepolia

Bảng địa chỉ và link mã nguồn trên Etherscan nằm ở [README tiếng Anh](./README.md#v2-on-sepolia-chain-11155111). v1 vẫn nằm trên Sepolia, không sửa được và còn các lỗi đã biết; xem [PROJECT_STATUS](./PROJECT_STATUS.md).

## Tự kiểm chứng

```bash
# 1. 12 giao dịch ví cuối của dự án demo (bước 9 đến 20) và trạng thái cuối, đọc từ hai RPC tại cùng một block đã finalized
python3 docs/evidence/v2-deploy-20261223/verify_owner_steps.py

# 2. Code đang chạy trên chain đúng là code biên dịch từ repo này
#    (chạy trong frontend/, sau `bun install` và sau `forge build` trong contracts/)
bun run check:sepolia-bytecode
```

Lệnh đầu so người ký, địa chỉ đích, giá trị trong event, phí và số dư: 202 kiểm tra đạt ngày 24/12/2026 ([kết quả](./docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md)). Lệnh cần `cast` của Foundry và ghi lại hai file kết quả theo block mới nhất; `git restore docs/evidence/v2-deploy-20261223` để lấy lại bản đã lưu.

## Đã sai ở đâu và xử lý thế nào

- **H1, mức cao, có ở v1.** Dự án góp đủ vốn trước khi chủ dự án đăng ký thẩm định thì không khởi động được, cũng không hoàn tiền được. Nếu điều khoản thẩm định khác thường, tiền bị khoá vĩnh viễn. v1 không sửa được nên website chặn đường đó. v2 không nhận tiền trước khi đăng ký, từ chối điều khoản như vậy ngay lúc tạo dự án, và cho hoàn tiền nếu dự án không khởi động trong 7 ngày sau hạn góp vốn.
- **M1, mức trung bình, có ở v1.** Hạn của hai mốc có thể sát nhau tới mức xong mốc trước hơi muộn là mốc sau hết hạn ngay. v2 bắt buộc khoảng cách trong constructor.
- **Ví bọc lệnh gọi.** Ở bước 8 của lần chạy thật, MetaMask gửi lệnh góp vốn bên trong `redeemDelegations` (EIP-7702). Tiền vẫn tới nơi, nhưng công cụ ký đã duyệt một địa chỉ đích khác nên dừng lại. Việc này làm lộ một lỗi thật của website: trang tin vào trạng thái của biên nhận, trong khi giao dịch bên ngoài có thể thành công còn lệnh bên trong thất bại. Nay website chỉ công nhận khi có event của contract TrustLaunch ([biên bản sự cố](./docs/evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md)).

Chi tiết và những gì còn mở: [KNOWN_LIMITATIONS](./docs/KNOWN_LIMITATIONS.md).

## Kiểm thử

Số test của lần chạy đầy đủ gần nhất nằm ở [README tiếng Anh](./README.md#tests). CI: [GitHub Actions](https://github.com/tienmanh28/TrustLaunch/actions).

## Chạy dự án

Cần Node 24.19.0, Bun 1.4.2, Forge 1.8.4.

```bash
git clone https://github.com/tienmanh28/TrustLaunch.git
cd TrustLaunch/contracts && forge build && forge test
cd ../frontend && bun install --frozen-lockfile
bun run dev:portfolio     # website công khai, chỉ đọc
bun run dev               # Full DApp ở http://localhost:3000, thao tác ví thật trên Sepolia
```

## Giới hạn, nói thẳng

- Chỉ testnet và token thử. Chưa có audit độc lập, không nhận là sẵn sàng cho tiền thật.
- Ba ví của dự án demo v2 (chủ dự án, người góp, người thẩm định) thuộc về **cùng một người**. Lần chạy đó cho thấy contract hoạt động, không cho thấy có người lạ đã tin dùng.
- Chủ dự án tự chọn người thẩm định. Người thẩm định mất cọc khi không trả lời, không mất cọc khi duyệt sai. Hash chứng minh file không bị đổi, không chứng minh nội dung đúng.
- Phase 3 được nhận trong phạm vi đã điều chỉnh, có ghi lại sai lệch. Phase 4 (khiếu nại) mới làm **một phần**: xong 1 trong 6 kịch bản chạy thật, và mã nguồn của các contract khiếu nại nằm ở [`contracts/phase4`](./contracts/phase4/README.md), là bản thử chứ không phải v3.
- MetaMask từng hiện cảnh báo với tên miền demo. Ngày 24/12/2026 tên miền không nằm trong danh sách lừa đảo công khai của MetaMask, nhưng chưa tìm ra nguyên nhân nên mục này [vẫn để mở](./docs/KNOWN_LIMITATIONS.md#4-prod-reputation-001--hosted-domain-warning). Xem demo không cần ví.

## Tài liệu

| Đọc | Để biết |
|---|---|
| [PROJECT_STATUS](./PROJECT_STATUS.md) | Cái gì đã xong, làm một phần, còn mở |
| [ARCHITECTURE](./docs/ARCHITECTURE.md) | Các contract, đường đi của tiền, vòng đời dự án |
| [SECURITY_MODEL](./docs/SECURITY_MODEL.md) | Ai làm được gì, thiết kế không bảo vệ được gì |
| [KNOWN_LIMITATIONS](./docs/KNOWN_LIMITATIONS.md) | Lỗi, giới hạn và rủi ro đã chấp nhận |
| [DEVELOPMENT](./docs/DEVELOPMENT.md) | Cài đặt, kiểm thử, phát hành và quay lại bản cũ |
| [EVIDENCE_INDEX](./EVIDENCE_INDEX.md) | Kiểm từng tuyên bố ở đâu |
| [V2_SPEC](./docs/V2_SPEC.vi.md) | Mọi quy tắc của contract v2 kèm lý do |
| [ARCHIVE](./docs/ARCHIVE.md) | Báo cáo cũ, link cố định theo commit |

Các tài liệu trên viết bằng tiếng Anh, trừ V2_SPEC.

Mã nguồn theo giấy phép [MIT](./LICENSE). Báo lỗi bảo mật: [SECURITY.md](./SECURITY.md).
