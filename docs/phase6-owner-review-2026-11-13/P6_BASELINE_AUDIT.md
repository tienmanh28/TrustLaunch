# P6 — Baseline audit

> **Snapshot 2026-11-13 00:40, trước lần push đầu.** Trạng thái hiện hành (GitHub CI, CredentialNFT badge, Draft PR): xem [P6_FINAL_ACCEPTANCE_PACKAGE.vi.md](./P6_FINAL_ACCEPTANCE_PACKAGE.vi.md).

Ngày kiểm tra: 2026-11-13, 00:05 (+07). Chỉ đọc; không fetch, pull hay đổi remote-tracking ref.

## Vị trí làm việc

| Mục | Giá trị | Trạng thái |
|---|---|---|
| Repository | `/home/tienm/blockchain/TrustLaunch` | VERIFIED |
| Worktree | `.worktrees/phase6-labs-20261112` (1 trong 29 worktree của repo) | VERIFIED |
| Branch | `feature/phase6-labs` | VERIFIED |
| HEAD | `51f311fa60bc328314495eac11bfcabff7003585` | VERIFIED, khớp baseline Owner |
| Working tree trước khi làm | Sạch (0 dòng `git status`) | VERIFIED |
| Remote | `origin` → `github.com/tienmanh28/TrustLaunch` | VERIFIED |
| `origin/main` (ref local) | `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39` | VERIFIED |
| `main` trên GitHub (`git ls-remote`, 00:05) | `d09e0d12…` — không đổi | VERIFIED |
| `feature/phase6-labs` trên GitHub | Không tồn tại | VERIFIED |
| Ahead / behind so với `origin/main` | 9 / 0 | VERIFIED, khớp baseline Owner |
| Tiến trình test/build còn chạy | Không có; `anvil` của GovVote đã không còn chạy | VERIFIED |

## Chín commit Phase 6 (mới nhất trước)

| SHA | Subject | Thời gian commit |
|---|---|---|
| `51f311fa60bc328314495eac11bfcabff7003585` | feat(phase6): add interactive PoS simulation | 2026-11-12 23:38 |
| `2a400c2fd0d6999f4d389e4f0031ea579ecf2024` | feat(phase6): add educational proof-of-stake model | 2026-11-12 23:38 |
| `ac474c691c39809bb274c084f46b2dfb7ff02ff2` | feat(phase6): add interactive PoW simulation | 2026-11-12 20:46 |
| `9a15e0f564696f3449e56f8efd9e7c0028207bab` | feat(phase6): add educational proof-of-work model | 2026-11-12 20:45 |
| `c7f9ca490b10ffe5ecca9fa1b6c42625cc1011ae` | feat(phase6): add interactive EVM transaction lab | 2026-11-12 17:34 |
| `adebe63b7c21405656e693a51f619d7e6ec65465` | feat(phase6): add EVM transaction model and unit tests | 2026-11-12 17:33 |
| `4f0a14a7d961120d30be4e2c6409a91162787d57` | feat(phase6): add EIP-712 signature learning lab | 2026-11-12 16:08 |
| `093ef38101ff6dc1796a6e08d5b2e8e7761b02ee` | feat(phase6): add interactive Merkle learning lab | 2026-11-12 16:06 |
| `6c120a672b87a84929342fc4c6985a785fa06fa3` | docs(phase6): reconcile status and acceptance criteria | 2026-11-12 16:04 |

Bảy checkpoint cũ (`6c120a67` → `ac474c69`) giữ đúng SHA và thứ tự. Hai commit PoS có parent đúng (`2a400c2f` → `ac474c69`, `51f311fa` → `2a400c2f`). Lịch sử tuyến tính, không có merge commit kể từ `main`.

## Khác biệt so với báo cáo trước

Không có khác biệt về Git. Một điểm môi trường đã đổi: tiến trình `anvil` của dự án GovVote, từng giữ cổng `127.0.0.1:8545`, đã không còn chạy. Dù vậy, các suite vesting/governance không cần cổng này (xem `P6_VERIFICATION_REPORT.md`).

Tôi không reset, checkout, rebase, stash, sửa commit hay đụng tới worktree khác.
