# P6 — Verification report

> **Snapshot 2026-11-13 00:40, trước lần push đầu.** Trạng thái hiện hành (GitHub CI, CredentialNFT badge, Draft PR): xem [P6_FINAL_ACCEPTANCE_PACKAGE.vi.md](./P6_FINAL_ACCEPTANCE_PACKAGE.vi.md).

Ngày chạy: 2026-11-13, 00:11:39 → 00:29:22 (+07). Một lượt chạy liên tục, theo thứ tự các job trong `.github/workflows/ci.yml`, rồi thêm các bước chỉ có ở local.

| Mục | Giá trị |
|---|---|
| Source baseline | HEAD `51f311fa60bc328314495eac11bfcabff7003585`, tree `7770b7ca17645aa93124e772491ecd0d64b98f8b`. Lúc chạy, các file source/test sạch; chỉ có tài liệu đang được sửa, và không test nào đọc chúng (đã kiểm bằng `git grep`) |
| Máy | WSL2 (Linux 6.18), Chromium của Playwright 1.64.0 (thư viện hệ thống qua `LD_LIBRARY_PATH`) |
| Công cụ | Node 24.19.0, Bun 1.4.2, Forge 1.8.4, Anvil 1.8.4, Python 3.14.4 — khớp CI |
| Script | `docs/evidence/phase6-readiness-2026-11-13/run_final_regression.sh` |
| Kết quả máy | `docs/evidence/phase6-readiness-2026-11-13/REGRESSION-SUMMARY.json`; log đầy đủ ở `~/trustlaunch-evidence/phase6-readiness-20261113/` |

**Đây là kết quả LOCAL, không phải GitHub CI.**

## 1. Kết quả

**36/36 bước exit 0. Không có FAIL, SKIPPED, FLAKY hay BLOCKED.** (Phiên bản đầu ghi nhầm "37/37"; `REGRESSION-SUMMARY.json` có 36 bước.)

| Nhóm | Bước | Kết quả |
|---|---|---|
| evidence-tools | `test_phase3_evidence.py` · `test_vendor_pins.py` · `verify_vendor_pins.py` | 9/9 · 12/12 · 59 file OpenZeppelin khớp pin |
| contracts | `forge fmt --check` · `forge build` · `forge test` | PASS · PASS · **329/329** (26 suite; gồm CredentialNFT 30) |
| Cài đặt | `bun install --frozen-lockfile` | PASS (lockfile không đổi) |
| Typecheck ("lint" của repo, không có ESLint) | `bun run lint` (`tsc --noEmit`) + 6 lệnh typecheck script | 7/7 PASS |
| Binding (source ↔ bytecode Sepolia) | vesting · governance · governance-wallet | 3/3 PASS |
| Unit/integration frontend | `bun run test --maxWorkers=2` (Vitest) | **3286/3286**, 159 file |
| Indexer | `test:governance-indexer` · `test:indexer` · `test:indexer-api` · `test:reviewer-backend` | 20/20 · 198/198 · 5 script PASS · 45 case PASS |
| Public build + guard | `build` (gồm `check-portfolio-build`) · `check:public-runtime` · `check:public-assets` · `check:portfolio-build` | PASS · PASS · 40 file, 0 finding · PASS |
| Browser Public | `test:portfolio-browser` (portfolio-public + 5 suite lab) · phase5-readiness | **61/61** · 10/10 |
| Full build + guard | `build:full` · `check:full-runtime` | PASS · PASS |
| Browser Full | `test:browser` · final-ux · vesting · governance · 5 suite lab trên `dist-full` | **32/32 · 5/5 · 8/8 · 7/7 · 56/56** |
| Golden vector | Kiểm độc lập PoS (`independent_pos_check.py`) | **736/736** |

Tổng số test riêng lẻ PASS: 3286 Vitest + 329 Forge + 218 indexer (20 + 198) + 21 Python + 179 browser case.

Build tái lập: 130 file `dist`/`dist-full` build lại trong lượt này **trùng byte** với bản ghi P6-POS-02 (`build-artifacts-sha256.txt`).

Sau khi chạy, `git status` chỉ còn các file tài liệu đang sửa. Không test nào ghi vào file được track.

## 2. Hai suite trước đây NOT RUN

Báo cáo 2026-11-12 ghi `test:vesting-browser` và `test:governance-browser` là NOT RUN, với lý do cổng 8545 đang bận. Kiểm tra lại cho thấy lý do đó không đúng. `scripts/vesting-anvil-fixture.ts` gọi `availablePort(0)` và khởi Anvil riêng trên **cổng ngẫu nhiên**, chain 31337; governance dùng chung fixture này. Hai suite không cần 8545 và không cần sửa cấu hình. Cả hai PASS (8/8, 7/7) trong lượt chạy riêng lúc 00:09 và lại PASS trong final regression. Sau khi chạy không còn tiến trình Anvil hay Vite nào. Fixture có ghi `.verification/p5-04` và `p5-08` trong worktree (gitignore). Tôi không đụng tới tiến trình GovVote; nó đã không còn chạy trước khi tôi bắt đầu.

## 3. Kiểm chứng mô hình PoS

| Hạng mục | Kết luận | Căn cứ |
|---|---|---|
| Stake và trọng số validator | Đúng: weight = stake nếu eligible, ngược lại 0; khoảng tích luỹ `[lower, upper)` | `posModel.ts` `normalize`; "selects ticket … at the correct half-open boundary"; 100 ticket → đúng 10/30/60 |
| Chọn validator | Đúng: ticket đầu tiên `< upper`; khoảng rỗng không thể thắng | "never selects leading/middle/trailing zero-length or ineligible intervals" |
| Tất định | Cùng snapshot + seed + round → cùng kết quả; không clock/RNG | "uses neither uncontrolled randomness nor browser clock…" (chặn `Math.random`, `Date.now`, `performance.now`); replay 1024 round khớp |
| Độ chính xác số nguyên | Bigint cho stake, tổng, ticket, interval, tỷ lệ; từ chối Number cho stake | "rejects invalid or imprecise stake", case > 2^53 và > 2^200, uint256 max |
| Fixture tất định | Golden literal sinh trước từ Python, không lấy từ chính implementation; kiểm lại độc lập 736/736 | `docs/evidence/phase6-pos-vectors-2026-11-12/` |
| Chống modulo bias | Rejection sampling `x < L = floor(2^256/T)·T`; tối đa 128 draw; hết thì `sampling-exhausted`, không fallback | Case biên `L−1`/`L`, `L = 2^256`, draw thứ 128 |
| Chuyển trạng thái | `ready → running → completed/cancelled`; terminal là idempotent; Worker có thêm PAUSED | "keeps completed and cancelled sessions terminal/idempotent…"; 19 test runtime |
| Edge case | Tổng 0, ID trùng (kể cả ineligible), mảng thưa, accessor, 128 validator, round uint64 cuối | posModel.test.ts (300 test) |
| Reward/penalty/slashing | **Không thuộc phạm vi** (P6-POS-03 loại trừ); không triển khai, UI nói rõ | `PosLabPage.tsx` mục 05 |
| Không lẫn với PoS production | Header model và UI ghi rõ: không phải Beacon Chain, seed công khai dự đoán được | Component test nội dung |

Về test giả: fault injection (`vi.spyOn(sha256Hex)`) chỉ dùng cho nhánh khó gặp tự nhiên (exhaustion, lỗi nội bộ) và được đánh dấu rõ. Mọi golden test dùng SHA-256 thật. Không có `.only`/`.skip` trong test PoS.

## 4. Review chất lượng (Phase H)

Rà toàn bộ 29 file production của `frontend/src/features/lab/` (3191 dòng) và 15 file PoS.

| Mức | Số | Nội dung |
|---|---:|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 0 | — |
| Low | 3 | Ghi nhận, **không sửa** (xem dưới) |

Kết quả rà tĩnh: không `fetch`, WebSocket, `sendBeacon`, `window.ethereum`, storage, `innerHTML`/`dangerouslySetInnerHTML`, `eval`, `Math.random`, `Date.now()` hay `import.meta.env` trong code production lab. Mọi `Number()` đều chạy trên giá trị đã chặn biên (byte `& 255`, budget ≤ 1024, độ rộng kiểu từ regex). Mọi `target="_blank"` có `rel="noreferrer"`. Không có TODO hay `console.log`. Ba lab một-lần (Merkle, Signature, EVM) để main thread `terminate()` Worker khi có kết quả hoặc khi unmount, và bỏ phản hồi cũ qua `epoch` + id. Hai lab dài (PoW, PoS) tự `close()` khi kết thúc và có hard-cancel.

Các phát hiện Low (không sửa vì đúng với spec đã duyệt; sửa sẽ đổi hành vi đã nghiệm thu kỹ thuật):

1. PoS: "Số rounds" không hợp lệ khiến nút single-round cũng bị khoá, dù single-round không dùng giá trị này. Đây là quy tắc validation toàn form.
2. PoS: `validatePosEvent` duyệt lại toàn bộ lịch sử mỗi progress message; chặn trên bởi 1024 round.
3. Public bundle vẫn cảnh báo chunk > 500 kB; có từ baseline `main`.

**Không có code nào bị sửa trong nhiệm vụ này.** Thay đổi chỉ gồm tài liệu và evidence.

## 5. Chưa kiểm chứng

| Mục | Nhãn |
|---|---|
| GitHub CI trên branch | NOT VERIFIED (chưa push) |
| Hosted (Cloudflare) | NOT VERIFIED (chưa publish) |
| Trình duyệt khác Chromium | NOT VERIFIED |
| Browser E2E CredentialNFT | MISSING (không có suite) |
