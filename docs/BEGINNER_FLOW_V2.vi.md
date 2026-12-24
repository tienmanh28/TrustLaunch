# Luồng "Người mới" (v2)

Tài liệu cho người sửa giao diện TrustLaunch. Luồng này dẫn người dùng đi từng việc một, thay cho việc tự tìm nút trong trang chuyên gia. Nó chạy trên testnet Sepolia với token thử; hợp đồng chưa được audit.

## Hai chế độ, hai nguồn dữ liệu

| | Bản đầy đủ (chạy trên máy) | Website công khai |
|---|---|---|
| Đường dẫn | `/` khi ở chế độ Người mới, `/bat-dau/<luồng>` | `/bat-dau`, `/bat-dau/<luồng>` |
| Dữ liệu | Đọc Sepolia tại một block | Bộ mô phỏng trong bộ nhớ |
| Ký | MetaMask, người dùng tự bấm | Ví mô phỏng, không gọi ví thật |
| Nhãn | Tên mạng đang dùng | Luôn ghi "MÔ PHỎNG" |

Hai bản dùng chung màn hình (`BeginnerFlow.tsx`, `forms.tsx`, `steps.ts`). Chúng chỉ khác nhau ở phần `Backend` trong `types.ts`: `useLiveBackend.ts` gọi các gateway có sẵn, `sim/useSimBackend.tsx` gọi `sim/simChain.ts`.

Nút "Người mới / Chuyên gia" thay cho "Hướng dẫn / Nâng cao". Khoá `trustlaunch.presentation` và giá trị lưu (`guided`, `advanced`) giữ nguyên, nên người dùng cũ không mất lựa chọn. Trang giới thiệu cũ nằm ở `/about`.

## Ba luồng

| Vai | Các bước |
|---|---|
| Chủ dự án (tím) | Kể về dự án → Để sẵn tiền công thẩm định → Chờ góp vốn → Khởi động → Nộp bằng chứng → Mời người thẩm định → Chờ kết quả → Nhận tiền → Nhận huy hiệu → (không bắt buộc) Lấy lại tiền công chưa dùng |
| Người góp vốn (xanh ngọc) | Nhận token thử → Góp vốn → Theo dõi → (khi thất bại) Nhận lại tiền |
| Người thẩm định (cam) | Nhận token thử → Đặt cọc → Nhận lời mời → Xem bằng chứng và quyết định → Nhận tiền công → (không bắt buộc) Rút cọc |

Dự án nhiều cột mốc lặp lại đoạn từ "Nộp bằng chứng" tới "Nhận tiền". Bị từ chối lần 1 thì bước nộp bằng chứng mở lại trong 48 giờ.

## Bước hiện tại lấy từ đâu

`getProjectNextAction` trong `features/guided/model.ts` là nơi duy nhất quyết định việc tiếp theo. Trang chuyên gia gọi nó như trước. Luồng Người mới truyền thêm `BeginnerFacts` (vai, số dư, cọc, huy hiệu) để nhận một việc cụ thể thay cho "chờ". Khi chưa chọn dự án, `getAccountNextAction` trả lời.

Trang không lưu bước ở trình duyệt. Địa chỉ URL chỉ nhớ dự án đang mở (`du-an`) và ý muốn rút cọc (`rut-coc`), nên tải lại trang hay đổi máy vẫn ra đúng bước.

Muốn thêm một việc: thêm nhánh trong `model.ts`, thêm nội dung trong `taskView` và `stepOf` của `steps.ts`, rồi thêm cùng quy tắc vào `simChain.ts`.

## Điều luồng này không được làm

- Không bỏ qua bước kiểm nào của trang chuyên gia. Mọi chữ ký đi qua cùng gateway: đọc lại chain, mô phỏng giao dịch, rồi đối chiếu event sau khi ký.
- Không tự gửi chữ ký thứ hai. Người dùng bấm từng lần. Từ chối ở lần 2 thì lần sau tiếp tục từ lần 2, vì allowance đã có trên chain.
- Không giấu rủi ro: tiền ra vào, 10 mUSDC mất khi thẩm định trễ, và các thao tác không sửa lại được đều ghi trên thẻ.
- Không để nút mờ mà không có lý do bên cạnh.

## Đưa file lên IPFS

Thông tin dự án và bằng chứng phải có đường dẫn công khai trước khi ký.

1. Trang tạo nội dung file, tính keccak256 và CID (`utils/cid.ts`), rồi tự điền đường dẫn `ipfs://`.
2. Người dùng tải file về và đưa lên một dịch vụ pin theo hướng dẫn trên màn hình.
3. Trang tải lại file từ gateway công khai và so từng byte qua hash. Không thấy file hoặc nội dung khác thì chặn ký và nói lý do.

CID chỉ tính trước được cho file nhỏ hơn một khối (256 KiB). File lớn hơn: người dùng dán đường dẫn mà dịch vụ trả về, bước 3 vẫn giữ nguyên. Website không chứa khoá API nào.

## Bộ mô phỏng

`simChain.ts` cài lại quy tắc của `ProjectRegistry`, `MilestoneEscrow`, `ReviewCoordinator`, `ReviewerStaking` và `CredentialNFT`: hạn, số tiền, thứ tự trạng thái, ai được gọi gì. `simWorld.ts` đóng vai những người còn lại, để một khách đi hết được cả ba vai. `simWorld.test.ts` bấm ngẫu nhiên qua nhiều vòng đời và kiểm hai điều: trang không bao giờ mời bấm một nút mà quy tắc sẽ từ chối, và không có màn hình bế tắc.

## Hình ảnh và khả năng tiếp cận

- Mỗi bước có biểu tượng lucide riêng; trạng thái luôn có chữ, không chỉ phân biệt bằng màu.
- Màu theo vai nằm trong `beginner.css` qua `data-role`, có cặp màu riêng cho nền sáng và nền tối.
- Bé Két (`BeKet.tsx`) có bốn nét mặt: hướng dẫn, chờ, vui, lo. Hình này chỉ để trang trí nên trình đọc màn hình bỏ qua.
- Nút chính cao ít nhất 44 px. Chuyển động dưới nửa giây và tắt khi hệ thống bật giảm chuyển động.

## Từ ngữ

Tiếng Việt đứng chính; thuật ngữ tiếng Anh nằm trong ngoặc ở lần đầu.

| Dùng | Thuật ngữ |
|---|---|
| chủ dự án | Creator |
| người góp vốn | Contributor |
| người thẩm định | Reviewer |
| cột mốc | Milestone |
| bằng chứng | Evidence |
| két giữ tiền | Escrow |
| đặt cọc | Stake |
| cho phép dùng token | Approve |
| chốt cột mốc | Finalize |
| huy hiệu hoàn thành | Credential |

## Kiểm thử

Chạy trong `frontend/`, sau khi đã `forge build` trong `contracts/`:

```bash
npx vitest run src/features/beginner
bun run build:full && npx playwright test browser/beginner-flow.e2e.ts
```

Bài Playwright dựng một chuỗi Anvil riêng với hợp đồng v2 thật và đi hết ba vai, gồm nhánh bị từ chối, hoàn tiền, sai ví, từ chối ký, trễ hạn và mạng chậm.
