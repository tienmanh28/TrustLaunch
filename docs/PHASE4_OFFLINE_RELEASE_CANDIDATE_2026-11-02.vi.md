# Candidate verifier offline — 02/11/2026

Candidate này bổ sung CLI chỉ đọc và các module kiểm tra event/evidence/reputation. Public DApp giữ các route và luồng tài chính Phase 1–3 hiện hữu. Phase 4 operator UI, authority, ledger và companion đang LIVE nằm trong hồ sơ riêng; code candidate không ghi đè hoặc kích hoạt chúng.

## Chức năng và giới hạn

- Reject vote sai cửa sổ primary/backup; kiểm tra proposal/Accept/Decide clocks theo contract hiện hữu.
- Require negative witness có đầy đủ request/response, block/hash/timestamp, actor/target/calldata và đúng revert.
- Require đúng từng credit event về identity, amount, transaction, multiplicity/order; không chỉ so tổng.
- Reject reputation/event histories mâu thuẫn, replay, duplicate settlement hoặc quorum/block identity sai.
- CLI chọn validator V2 theo `resolverSelection`, vì V1/V2 dùng chung schema string; null/malformed selection không được hạ xuống V1. Synthetic fixture bind code cho đúng actor giả.
- Sáu review/project riêng xuất phát từ playbook sáu scenario, không phải điều kiện mới để core DApp Phase 3 được nhận. Workbench/CSS/local-events chỉ hỗ trợ compatibility/render tests, không thêm production route.

CLI đọc bốn file supplied-record, không mở RPC, không gọi ví, không ghi input, không cấp permit hoặc broadcast. Kết quả `OFFLINE_SUPPLIED_RECORD_CHECKS_PASS` luôn đi cùng `liveAcceptance: NOT_ASSESSED`; sourceKind hoặc hashes trong JSON không tự chứng minh nguồn dữ liệu thật.

```bash
cd frontend
bun install --frozen-lockfile
bun scripts/phase4-verify-offline.ts --help
bun scripts/phase4-verify-offline.ts \
  --bundle /path/to/bundle.json --policy /path/to/policy.json \
  --record /path/to/record.json --timestamps /path/to/timestamps.json
```

Input phải đủ sáu case theo evaluator; thiếu case phải trả blocking exit code. Fixture trong tests là dữ liệu synthetic/local EVM, không dùng để lấp case LIVE còn thiếu. Acceptance thực tế vẫn cần canonical RPC/receipts/finality, accounting, authority và approved strict companion; CLI này không thay companion đó.

## Validation đã thực hiện

Base `7181e0cb8d57c9ad209c196461141dc8835a6900` cộng đúng 17 source/test/fixture/style files, không có 45 file sprint khác; dependency copy riêng. Sáu test roots đạt **123 PASS / 0 FAIL**, TypeScript PASS, production build PASS, public-runtime và public-assets checks PASS. Compiled-browser checks đạt **5 PASS / 0 FAIL**: ví giả/disconnect, 20 routes/accessibility cho hai theme và RPC pagination; không dùng extension Owner hoặc giao dịch thật. Raw local reports được giữ trong checkpoint verification của worktree release.

```bash
# Chạy trong frontend/ trên candidate chỉ có bộ 17 file Phase 4 được chọn.
bunx --no-install vitest run src/features/phase4 src/features/phase4-sepolia --maxWorkers=2
bun run lint
bun run build
bun run check:public-runtime
bun run check:public-assets
CI=1 bunx --no-install playwright test \
  browser/connection-session.independent.e2e.ts browser/release.e2e.ts \
  --grep 'compiled header preserves|20 routes, accessibility|built RPC pagination 21'
```

Browser cần Chromium và thư viện hệ thống theo Playwright. CI hiện có tự discover các tests mới; không thêm skip hoặc giảm required checks. Các kết quả Foundry, indexer và generic wallet/client regressions khác được tái sử dụng theo scope/hashes đã ghi, không cộng thành một lần chạy integrated mới.

## Release và LIVE là hai kết quả riêng

Phase 3 original vẫn **PARTIAL**; G1/G7 original **BLOCKED**; revised scope **PASS WITH DOCUMENTED DEVIATION** theo approval đã lưu. Candidate mới không mở rộng approval của exact archived Preview V2 sang build khác. Local technical checks cho phép review candidate, không phải release publication hoặc hosted acceptance.

Ở lần đọc chain 19:00 ICT ngày 02/11: Objective-timeout FINAL PASS; Unchallenged chờ Finalize; Primary-overturn đã Funding/Activate nhưng chưa SubmitEvidence; ba scenario Primary-uphold/Backup/Fallback-reject chưa có finalized acceptance. Canonical seal 90, 32 finalized transactions, một Submit reservation 0.001714892 SepETH được giữ nguyên. Cửa sổ readiness 17:40 đã qua; không mở clock bằng lịch cũ tới22:00. Những trạng thái này là checkpoint có ngày, không phải khẳng định chain vẫn không đổi về sau.

Để Phase 4 FULL PASS cần đủ original LIVE criteria và evidence thật trên deployment/build được duyệt. Để phát hành Portfolio v1.0 cần review/publish approval, deployment candidate và hosted checks riêng; không tự làm Phase 4 advanced cases thành blocker của Phase 3-only accepted scope. Không claim audited/mainnet safety hoặc production readiness.
