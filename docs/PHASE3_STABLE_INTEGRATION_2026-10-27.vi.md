# Tích hợp mã Phase 3 ổn định — 27/10/2026

Đây là tích hợp source để chuẩn bị Phase 4, không phải quyết định nghiệm thu Phase 3 hoặc promotion Preview V2. Base main: `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8`.

## Phạm vi được chọn

- Homepage storytelling, ba case study với nguồn, Evidence Hub và modal đọc nguồn có quản lý focus/inert.
- Demo Journey, liên kết evidence/Project B, Back theo ngữ cảnh, giữ scroll và disclosure khi đi qua lịch sử trang.
- Mobile pagination, popover vừa viewport, dark/light và reduced-motion; giữ các cải tiến theme, footer, card và create wizard đã có trên main.
- Mock persistence theo key, kiểm tra schema và fallback khi storage hỏng/bị chặn; phục hồi render/lazy route rõ ràng.
- Wallet session, disconnect/reconnect và cảnh báo sai mạng; phân biệt simulation/preparation/submission/confirmation failure, không suy lỗi transport thành receipt revert hoặc tự gửi lại.
- RPC batching/rate-limit fallback; kiểm tra receipt/canonical block, settlement readback và chống nhầm kết quả giữa account/session.
- Indexer receipt validation, snapshot đọc nhất quán, COUNT/pagination, cursor lossless và HTTP error boundary. Reviewer backend chỉ dành local/staging, có env template, health CLI và runbook.
- Tests và cấu hình browser có thể chạy từ checkout sạch; CI kiểm type/build/frontend/indexer/API/browser/contracts, không có deploy/migration step.

Nguồn frontend/engineering được chọn theo từng file từ `b74d208e17668dc00c88a7071476796acdd9f05c`, đã tích lũy các cải tiến của `ux/homepage-storytelling-2026-10-12` (`d9c56d12c59dfe0a5adaac519ac76d2bd6f3d5e2`). Không merge nguyên các nhánh CI: bỏ snapshot manifests/corpus nội bộ và lịch sử publication-policy chỉ phục vụ revision cũ. Các cấu hình browser được chỉnh đường dẫn portable và tách gate final UX dùng port riêng.

## Phần giữ riêng

- Phase 4 candidate/workbench và các nghiên cứu/chẩn đoán chưa thuộc bản ổn định.
- Preview V2 runtime/deployment namespace, source/artifact đã seal và thay đổi liveness/ABI đi kèm: chưa promotion hoặc final Owner acceptance.
- Hồ sơ G1 provenance, raw RPC/email/ZIP, transaction packets, procedure gaps, revised-scope amendment và các journals/matrices đang sửa.
- POC Cloudflare indexer, scripts gửi giao dịch một lần, generated artifacts, screenshots/raw logs và credentials/config local.
- Hai Solidity deadline investigation probes trong nhánh CI cũ: giữ riêng với hồ sơ audit; không thay contract runtime đang dùng.

Các branch/worktree cũ và mọi thay đổi chưa commit được giữ nguyên. Không xóa file vốn có trên main. Không thay chain ID, deployment addresses, contract source, acceptance matrices hoặc policy. D3 snapshot/pin V1 được cập nhật đồng bộ bằng dữ liệu canonical đã kiểm trước đó; đây không phải evidence RPC independence của G1.

## Trạng thái và giới hạn

G1 original vẫn BLOCKED bởi independent RPC provenance; G7 final Owner acceptance chưa hoàn tất và Phase 3 original vẫn PARTIAL. Không cấp waiver, không đổi procedure FAIL/STOP (gồm STEP14), không suy business FINALIZED thành procedure PASS. Kiểm thử tích hợp source không lặp giao dịch Sepolia.

Lint của repo là TypeScript (`tsc --noEmit`); không có ESLint được cấu hình. Browser dùng fixture local/read-only, bao desktop/mobile, hai theme, accessibility, focus/history và fault recovery; không thay cho Safari trên máy thật hoặc ký MetaMask.

Production không thuộc phạm vi promotion của lần tích hợp. Các commit nhánh dùng prefix `[CF-Pages-Skip]` để bỏ automatic Pages build theo cơ chế Git integration chính thức; GitHub CI vẫn chạy. Owner yêu cầu dừng trước merge trong lượt này vì main gắn automatic production deploy. PR/CI không phải production approval; không merge, sửa cấu hình hosting hoặc DB.

## Kiểm chứng tích hợp local

Typecheck, các nhóm script typecheck, build, public runtime/pin và public assets scan PASS (78 assets, không findings). FE có 1.374 tests: 1.369 PASS lượt đầu; 5 timezone subprocess cases bị sandbox EPERM, sau đó đúng file timezone 24/24 PASS với quyền tạo process local. Không chạy lại toàn suite local. Indexer 198/198, contracts 172/172 cùng formatter Foundry 1.8.4 PASS. Năm API integration runners và 45 reviewer-backend packaging cases PASS bằng SQLite/loopback tạm. Browser production-build 30/30 và final UX 5/5 PASS, không skipped/retry hoặc giao dịch thật. CI trên GitHub sẽ kiểm chính commit PR; trạng thái run là nguồn xác nhận hosted CI.
