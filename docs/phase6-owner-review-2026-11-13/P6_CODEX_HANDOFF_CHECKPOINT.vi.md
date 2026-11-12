# Phase 6 — checkpoint tiếp quản Codex (13/11/2026)

Nguồn chỉ thị: bản Owner cung cấp `TRUSTLAUNCH — CODEX TAKEOVER & PHASE 6 FINAL COMPLETION`. Các quyền push feature branch và mở Draft PR có điều kiện được giữ; merge, deploy và giao dịch trên mạng công khai không được phép.

## Trạng thái thực tế khi tiếp quản

- Worktree ban đầu là branch UI cũ, có nhiều thay đổi ngoài nhiệm vụ. Không chỉnh sửa worktree đó. Worktree Phase 6 đúng là `.worktrees/phase6-labs-20261112`, branch `feature/phase6-labs`.
- Local HEAD `443edbccbb7c18568e741766f0f2fdbb577ee396`; remote HEAD đọc trực tiếp qua GitHub API là `928f033498185d1289b79784aef82b551855f16e`.
- Hai commit Claude chưa push: `aa251f486450b471d79b5827411337f8b5c2485f` (badge dashboard, lý do không đủ điều kiện, creator/block pinning) và `443edbccbb7c18568e741766f0f2fdbb577ee396` (unit/component/integration và 4 browser cases trên Anvil).
- 14 file tài liệu modified, không có staged change hoặc untracked source. Đã lưu patch nguyên vẹn và Git status trong `.verification/p6-codex-takeover-20261113/` trước khi chỉnh sửa tiếp. Đây là evidence local bị gitignore, không đưa nội dung credential hoặc log thô vào Git.
- Không thấy tiến trình Claude, Anvil, Vite hay test runner đang hoạt động khi kiểm tra host. Hai tiến trình Codex thuộc VS Code; không có bằng chứng chúng đang sửa worktree Phase 6. Source/tài liệu không đổi trong quá trình discovery.
- Regression Claude tại `~/trustlaunch-evidence/phase6-final-20261113/` ghi HEAD `443edbcc`, chạy tới 34 bước đã exit 0, chưa có bản kết thúc đầy đủ. Không dùng lượt dở này để kết luận final PASS.
- GitHub CI run [43272914131](https://github.com/tienmanh28/TrustLaunch/actions/runs/43272914131) PASS 3/3 tại `928f0334`, chưa bao gồm hai commit badge. API không tìm thấy PR nào từ branch này.

## Phân loại công việc nhận bàn giao

| Phần việc | Phân loại tại thời điểm nhận | Việc Codex tiếp tục |
|---|---|---|
| Năm lab, Hash Lab, contract CredentialNFT v1 | COMPLETE_AND_VERIFIED đối với baseline `928f0334`; chưa phải final HEAD | Giữ source/checkpoint; đối chiếu requirement và chạy pipeline final trên source mới |
| Badge dashboard, trạng thái không đủ điều kiện | IMPLEMENTED_NOT_VERIFIED trên toàn bộ pipeline final | Review source, tests, wallet/chain và creator binding; sửa lỗi tìm thấy |
| Unit/component/integration và browser CredentialNFT | IMPLEMENTED_NOT_VERIFIED đối với final HEAD | Chạy lại; bổ sung regression; đưa browser suite vào CI |
| 14 file tài liệu chưa commit | IN_PROGRESS | Giữ nội dung hợp lệ, sửa trạng thái và các mâu thuẫn theo evidence mới |
| Final acceptance package | NOT_STARTED (chưa có file) | Tạo package và nối traceability/evidence |
| Controlled push và Draft PR | NOT_STARTED sau `928f0334` | Chỉ thực hiện khi local verification, security và Cloudflare gate PASS |
| Hosted acceptance, Owner acceptance | BLOCKED bởi release/approval gate ngoài phạm vi hiện tại | Giữ PENDING, không deploy hoặc tự nghiệm thu |
| Revocation v1, ERC-4337/paymaster | OUT_OF_SCOPE | Không triển khai |

## Sửa lỗi được kiểm chứng

Review phát hiện `CreatorCredentialBadge` giữ kết quả theo project/escrow/creator/block nhưng thiếu chain, contract, Registry, Coordinator và RPC client. Khi đổi nguồn dữ liệu mà giữ project/block, badge "đã cấp" cũ vẫn hiện trong lúc chờ đọc nguồn mới.

Năm regression cases mới đều FAIL trước sửa; sau sửa, 53 tests credential/dashboard và 4 browser cases PASS. Commit `4971d1b1bcdec33ebea95d1a52b149076af4e65d` ghim đủ trust context vào kết quả hiển thị và thêm browser CredentialNFT vào job frontend của CI. Không đổi contract, bindings, deployment manifest hoặc checkpoint đã nhận.

Evidence trước/sau: `.verification/p6-codex-takeover-20261113/stale-context-before.log`, `credential-after.log`, `credential-browser.log`. Verification cuối: [gói nghiệm thu](./P6_FINAL_ACCEPTANCE_PACKAGE.vi.md).
