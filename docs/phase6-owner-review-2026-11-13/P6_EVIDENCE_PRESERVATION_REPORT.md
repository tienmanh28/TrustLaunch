# P6 — Evidence preservation report

> **Snapshot 2026-11-13 00:40, trước lần push đầu.** Trạng thái hiện hành (GitHub CI, CredentialNFT badge, Draft PR): xem [P6_FINAL_ACCEPTANCE_PACKAGE.vi.md](./P6_FINAL_ACCEPTANCE_PACKAGE.vi.md).

Ngày: 2026-11-13, 00:06–00:08 (+07). Không xoá hay sửa evidence gốc.

## Kết quả

| Kiểm tra | Kết quả | Trạng thái |
|---|---|---|
| Inventory | 11 thư mục Phase 6 trong `/tmp`, **1247 file, 89 584 994 byte** | VERIFIED |
| Manifest `evidence-sha256.json` có sẵn (8 thư mục) | 442/442 mục khớp SHA-256 | VERIFIED |
| Manifest source/artifact gần nhất (P6-POS-02, readiness) | 15/15 source, 130/130 artifact khớp với build hiện tại | VERIFIED |
| Bản sao 1 — `~/trustlaunch-evidence/phase6-20261112/` (ext4 của WSL, bền qua reboot) | 1247 copied, 0 ghi đè, **1247/1247 khớp byte** | VERIFIED |
| Đọc lại sau sao lưu | Mở được báo cáo Markdown và parse được JSON | VERIFIED |
| Bản sao 2 — ngoài WSL: `C:\Users\tienm\Documents\trustlaunch-evidence-backup\phase6-20261112.tar.gz` (66 890 804 byte) | `sha256sum -c` OK; 1248 mục (1247 file + manifest) | VERIFIED |
| Quét dữ liệu nhạy cảm (private key, mnemonic, API token, RPC có key, GitHub/AWS/Slack token) | 1 kết quả: placeholder `GEMINI_API_KEY="MY_GEMINI_API_KEY"` trong bản chụp `.env.example` đã commit sẵn trong repo — không phải secret | VERIFIED |

SHA-256 của archive: `~/trustlaunch-evidence/phase6-20261112.tar.gz.sha256`. Manifest từng file: `~/trustlaunch-evidence/phase6-20261112/BACKUP-MANIFEST.sha256.json`. Báo cáo máy: `~/trustlaunch-evidence/phase6-backup-report-copy.json`. Script: `~/trustlaunch-evidence/p6_backup.py`.

## Thư mục đã bảo toàn

| Thư mục | File | Nội dung chính |
|---|---:|---|
| `trustlaunch-phase6-checkpoint-20261112` | 746 | Checkpoint docs/Merkle/Signature (gồm snapshot source) |
| `trustlaunch-p6-sig02` | 37 | P6-SIG-02 và thư viện Chromium dùng cho Playwright trên WSL |
| `trustlaunch-p6-evm01`, `-evm02`, `-evm-checkpoint-20261112` | 11 / 31 / 32 | EVM model, UI, checkpoint |
| `trustlaunch-p6-pow01`, `-pow02`, `-pow-checkpoint-20261112` | 17 / 35 / 42 | PoW model, UI, checkpoint |
| `trustlaunch-p6-pos01-20261112` | 23 | PoS model, generator golden vector |
| `trustlaunch-p6-pos02-20261112` | 180 | PoS UI/Worker, browser evidence, ảnh chụp |
| `trustlaunch-p6-pos-checkpoint-readiness-20261112` | 93 | Handoff Codex → Claude, readiness report 2026-11-12, audit commit |

Không có thư mục nào MISSING. Các thư mục `/tmp/trustlaunch-snapshot-*` và `/tmp/trustlaunch-index-restart-*` là SQLite tạm do test indexer sinh ra, không phải evidence Phase 6, nên không sao lưu.

## Ghi chú về manifest cũ

Manifest artifact của các checkpoint EVM/PoW và P6-POS-01 lệch ở `dist/index.html`, `dist-full/index.html` và một số file lab. Lý do: các task sau đó đã cố ý thêm lab và build lại. Đây là trạng thái đúng của lịch sử, không phải evidence hỏng. Mọi file evidence (file trong thư mục `/tmp`) vẫn khớp manifest của chính nó.

## Evidence mới trong repository

Chỉ đưa vào Git những file nhỏ, không nhạy cảm và cần cho việc tái lập:

- `docs/evidence/phase6-pos-vectors-2026-11-12/`: generator golden vector PoS (byte-identical, SHA `747c9cf9…` đúng như fixture ghi), script kiểm độc lập, kết quả 736/736, `SHA256SUMS`.
- `docs/evidence/phase6-readiness-2026-11-13/`: tóm tắt final regression và audit Git.

Raw logs, ảnh chụp, browser JSON và thư viện Chromium ở lại `~/trustlaunch-evidence` (ngoài Git).

## Rủi ro còn lại

- Bản gốc trong `/tmp` vẫn mất khi WSL khởi động lại. Đây là điều chấp nhận được vì đã có hai bản sao đã kiểm chứng.
- Cả hai bản sao vẫn nằm trên cùng một máy vật lý. Nếu cần chống mất máy, Owner tự chọn nơi lưu bên ngoài. Tôi không tải dữ liệu lên dịch vụ ngoài.
