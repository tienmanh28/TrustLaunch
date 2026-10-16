# Hoàn thiện các phần tự làm được — 15/10/2026

**Đã hoàn tất thêm môi trường độc lập, kiểm chứng rebuild423 và bộ công cụ chỉ đọc G5→G6. Phase3 vẫn PARTIAL vì cần điều kiện bên ngoài.**

Worktree: `/home/tienm/blockchain/TrustLaunch/.worktrees/phase3-completion-durable-20261014`; branch `phase3/completion-durable-20261014`; HEAD `9dd174248558a6e7cb444f3474cc6eb8a58a50ff`. Không thay main/UI, commit/merge/push, runtime/contracts, canonical history/pin, production configuration hoặc candidate/proposal hiện có.

## Hoàn thành mới

- **Môi trường kiểm thử độc lập PASS:** giữ nguyên symlink dependency cũ, cài bộ node_modules riêng từ frozen lockfile/cache offline. Default `bun run lint` và standalone tooling typecheck PASS, không còn phụ thuộc cấu hình cache-path workaround để resolve Playwright/axe. Không sửa package.json/bun.lock. Xem [environment-ready.json](environment-ready.json), [install-authorized.log](install-authorized.log), [lint-final-corrected.log](lint-final-corrected.log). Lần install đầu bị EROFS ở thư mục tạm; giữ log lỗi và đã hoàn tất qua escalation được duyệt.
- **Rebuild đúng source423 PASS:** phát hiện build trực tiếp từ worktree rộng tạo CSS khác (55/78 assets khớp), điều tra về Tailwind auto-discovery ngoài tập source release. Bổ sung script dựng từ source archive allowlist/hash trong output mới. Kết quả **78/78 assets giống từng byte** candidate đã đóng gói. Hai scanner PASS/0 findings. Đây là second independent build parity cho tập source423, dùng dependency cài riêng từ lockfile; không là remote CI PASS hoặc network-cold install. Candidate/proposal cũ không bị đổi. Xem [rebuild-exact.json](rebuild-exact.json), [build-comparison-initial.json](build-comparison-initial.json), [runtime-scan.log](runtime-scan.log), [asset-scan.log](asset-scan.log).
- **Bộ kiểm chứng withdrawal chỉ đọc:** `withdrawal-readonly.mjs` bắt buộc explicit client; chặn wallet/send methods, không dùng pool RPC STOP, không chạy monitoring loop. Kết nối helper SEP05 đã nghiệm thu với parent linkage/log provenance checks và exact final accounting; giữ nguyên financial approval/signing của owner.
- **Chuẩn bị G6 sau withdrawal:** finality check riêng, bounded canonical-gap reader, snapshot/pin staging và hai SQLite replay độc lập. Dừng nếu history có thêm event chưa thuộc single-withdrawal successor scope; không đặt finalized chỉ từ hai descendants; không ghi output vào canonical public files.
- **25 tests mới PASS/0 FAIL/34 Bun expect calls**, gồm positive integration receipt→finality→history gap→staging→dual SQLite replay và negative cases explicit client, pre-maturity, orphan, wrong hash, fee cap, immature receipt, peers, duplicate transfer, parent mismatch, log provenance, unrelated accounting mutation, finalized head còn phía trước receipt, changed pin, missing finality/gap, wrong chain, cutoff replacement, intervening events, removed/foreign/forked gap logs và quá giới hạn gap. Tất cả fixture tài chính là SYNTHETIC, fetch thật bị chặn. Xem [withdrawal-final.log](withdrawal-final.log), `docs/evidence/phase3-offline-ready-2026-10-15/withdrawal-readonly.test.ts`.

## Lỗi trong quá trình triển khai đã xử lý

1. Default tsc phụ thuộc dependency UI đã được xử lý bằng install độc lập; không loại browser tests.
2. Contextual build không byte-equal: không đổi expected hash hoặc candidate để làm xanh; dùng verified-source rebuild. Dist khác được giữ nguyên để audit, dist phục vụ preview hiện trả về bản exact đã kiểm chứng.
3. SQLite JSON không lưu optional fields có giá trị undefined trong projector object. Bộ staging so sánh đầy đủ public JSON shape, giữ nguyên mọi trường được serialize, thứ tự entry, cursor và totals; không sửa test để bỏ qua dữ liệu có giá trị. Log lần chạy đầu18PASS/1FAIL được giữ.
4. Declaration Bun matcher hiện tại thiếu `.not`; đổi assertion sang `node:assert/strict.notEqual`, giữ nguyên điều kiện pin phải khác. Lint lỗi và lint sau sửa đều được giữ.

## Trạng thái gate

| Gate/scope | Trạng thái sau phiên |
|---|---|
| G1 | OPEN — chưa có endpoint mới được phép, không gọi endpoint STOP |
| G2 | PARTIAL — automated evidence trước giữ nguyên; real MetaMask/session/FR05 còn thiếu |
| G3/G4 | CLOSED/PASS theo scope cũ; không chạy lại |
| G5 offline readiness | PASS các guard/tooling mới; overall PARTIAL, chưa fresh mature preflight/approval/withdrawal thật |
| G6 independent history | Scoped PASS trước giữ nguyên; pipeline post-withdrawal mới PASS SYNTHETIC; overall PARTIAL chờ canonical receipt/finality/gap/UI thật |
| G7 local readiness | Isolated dependency/default lint/exact-source rebuild78/scanners/identity PASS; overall PARTIAL chờ hosting/publication/integration/final acceptance |

Bun tests mới đặt ngoài frontend Vitest root; file discovery đã xác minh không bị Vitest thu nhầm. Không đổi include/exclude của các suite hiện có.

Các suite cũ receipt27, software230/36, synthetic post-withdrawal35, Anvil21samples, G3/G4, historical canonical32 không chạy lại. Chỉ thực hiện các tests/checks cần cho tooling/môi trường mới. Không cộng các số test giao nhau thành một tổng mới.

## Artifact và việc còn lại

Candidate vẫn `/home/tienm/blockchain/TrustLaunch/.phase3-candidates/autonomous-20261014`; source423/contracts42/assets78, không repack. Supplemental tooling nằm ngoài source archive của runtime candidate. Manifest phiên mới có hashes mọi tooling/log và dependency tới helper cũ: [completion-manifest.json](completion-manifest.json).

- Source manifest: `9471c59a44ad0358354620b5f15f098f8be884f0f6941b9a66b4c8e62b3eb53f`.
- Source archive: `c74234b294687fccf1828dd45ef018c3b87756602126122ca2b2b72fe2a8ff70`.
- Dist archive: `9b857888f35f340eafe39969b7956632ebd8481502be20bcf17fd51214c1c955`.

Không gọi public RPC, không gọi wallet, không ký/gửi, không deploy. Phần còn lại cần endpoint được phép, owner browser/MetaMask thật, approval Preview đúng artifact/destination, fresh maturity trên chain và financial approval/signing. ReadyAt dự kiến16/10/2026 10:18 UTC+07 không phải bằng chứng maturity. Sau receipt thật, đã có công cụ để tự chạy canonical/accounting/finality/gap/staging/replay; actual UI/publication/final owner acceptance vẫn cần đúng scope.

Hướng dẫn thực hiện: [RUNBOOK.vi.md](RUNBOOK.vi.md). Không còn hạng mục offline cụ thể của phiên này chưa xử lý hoặc test đang FAIL; không tuyên bố toàn bộ Phase3/G5/G6/G7 PASS.
