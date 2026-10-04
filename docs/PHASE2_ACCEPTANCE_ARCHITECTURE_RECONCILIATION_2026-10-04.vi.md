# Phase 2 acceptance architecture reconciliation — 2026-10-04

> **Current closure checkpoint — 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. Xem [final summary](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) và [Project C acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md). Các trạng thái pending/not sent/chưa deploy bên dưới là checkpoint lịch sử theo ngày/section; giữ nguyên chronology, không phải current gate.

## Quyết định được duyệt

**ACCEPTED cho kiến trúc public Phase 2; Phase 2 chưa đóng.** Phase 2 public read architecture dùng live Sepolia Registry/escrow RPC làm nguồn authoritative cho current project discovery, project identity, lifecycle/current state, balances, financial state và permissions; static historical snapshot đã checked-in và independently replay-verified cung cấp indexed activity/history tới documented finalized cutoff.

Bun/SQLite indexer đã implementation và test như subsystem local có thể dựng lại để replay/persistence, kiểm tra projection và tạo snapshot. Nó có schema versioning, re-index từ deployment/genesis scope, cursor/block-hash validation, dedupe/conflict detection và replay/idempotency. Nó **không** là production authority.

TrustLaunch không vận hành và không tuyên bố đã deploy hosted continuously updating production indexer trong Phase 2. Hosted continuous indexer không phải acceptance requirement để đóng Phase 2; đây là lựa chọn future production-hardening/scaling nếu sau này cần freshness SLA, public indexer API hoặc hạ tầng vận hành liên tục.

## Trust boundary public

| Nhu cầu | Nguồn Phase 2 |
| --- | --- |
| Current project discovery và identity | Live Registry RPC |
| Lifecycle/current state, balances, financial state, permissions | Live Registry/escrow RPC |
| Indexed historical activity/history | Checked-in independently replay-verified static snapshot tới finalized cutoff được ghi trong artifact |
| Replay, persistence, projection verification, snapshot generation | Local Bun/SQLite indexer và verification tooling |

Events sau snapshot cutoff có thể chưa đầy đủ trong static historical feed cho tới khi snapshot được regenerate và re-verified. Điều này không chặn project mới: fresh project vẫn được discover ngay qua live Registry RPC, không phụ thuộc snapshot/indexer freshness.

Snapshot không cấp quyền giao dịch, không thay current balances/state và không được dùng làm financial authority. Khi live RPC không khả dụng, historical UI phải được ghi nhãn rõ và financial actions phải fail closed theo public foundation.

## Reconciliation với tài liệu lịch sử

Các dòng cũ trong `PHASE2_REGISTRY_DESIGN.md`, `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md`, `ARCHITECTURE_DECISIONS.vi.md` và các checkpoint lịch sử từng coi hosted/public continuous indexer là `PENDING`, “remaining gate” hoặc checkpoint riêng phản ánh scope tại thời điểm ghi. Chúng được giữ làm audit trail nhưng, kể từ quyết định này, **đã superseded/reconciled** về mặt acceptance scope. Không được dùng các dòng lịch sử đó để yêu cầu deploy hosted indexer hoặc để claim một hosted indexer đã tồn tại.

Không thay đổi các kết luận lịch sử khác về receipts, browser evidence, replay, public origin hoặc transaction gates.

## Gate duy nhất còn lại để đóng Phase 2

**REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE** là composite acceptance gate còn lại:

- tạo Project C bằng ví thật trên production origin;
- lưu và kiểm tra transaction receipt cùng Registry event;
- xác nhận fresh live Registry discovery, project detail, direct-link và F5/readback;
- xác nhận metadata CID/hash;
- xác nhận selected account, selected chain và receipt handling;
- nếu ambiguous receipt thực sự xảy ra, kiểm tra handling tương ứng; không cố tình tạo lỗi để ép tình huống này.

Project C không phụ thuộc hosted indexer. Không cần recreate A/B, replay lại B financial lifecycle, regenerate static snapshot chỉ để C xuất hiện, deploy hosted indexer, hoặc upload Pinata ngoài flow thực sự cần cho Project C.

## Ranh giới lượt reconciliation

Lượt này chỉ thay đổi documentation. Không sửa Solidity, frontend/indexer runtime, deployment/config/secrets; không deploy, pin/upload, tạo Project C hay gửi blockchain transaction. Không bắt đầu Project C acceptance trước khi documentation được duyệt.
