# Phase 3 Completion Sprint — 02/11/2026

**Phase 3 gốc: PARTIAL. G1 và G7 gốc: BLOCKED. G2–G6: PASS trong scope đã nghiệm thu. Phạm vi điều chỉnh đã được Owner duyệt: PASS WITH DOCUMENTED DEVIATION. Portfolio Release v1.0 tổng thể: PARTIAL.**

Đánh giá lúc **02/11/2026 00:42:00 ICT**. Worktree riêng: `.worktrees/phase3-completion-sprint-20261102`, detached baseline `1193d5c7962b307117cb49e211eac52fc8051755` (main đã merge PR1/PR2). Không sửa workspace chính, các worktree cũ hoặc Phase 4. Không deploy, sign, broadcast, mua dịch vụ, gửi email, commit/push/merge hoặc phát hành.

## 1. Nguồn có thẩm quyền và thay đổi trạng thái theo thời gian

Frozen requirements vẫn trong [acceptance matrix](PHASE3_ACCEPTANCE_MATRIX.vi.md); các row lịch sử được giữ nguyên. Current evidence index là [PHASE3_EVIDENCE_INDEX.json](PHASE3_EVIDENCE_INDEX.json), state máy đọc là [PHASE3_ACCEPTANCE_STATUS.json](PHASE3_ACCEPTANCE_STATUS.json).

Không dùng summary 18/10 làm trạng thái hiện tại: hồ sơ 27/10 xác nhận fallback 5/5, Fixture B 15/15 FINALIZED, live settled/current1 và actual indexer parity đã PASS. Các gap deployment/finality/hosted integration của G7 cũng đã đóng kỹ thuật. Không cần lặp các giao dịch hoặc RPC profile đó.

Quan trọng hơn, source Owner approval lúc **27/10/2026 21:16:29 UTC** (28/10 04:16:29 ICT), được bind trong original Phase 4 authorization, đã duyệt đúng amendment **P3-OPTION-B-20261027-v1**, SHA256 **a6579d798ead94075815f0452abeaee7a02ed9d8358fd2a8fbd74fed4eac62b3**. Source ghi rõ chấp nhận scope điều chỉnh và procedure gaps, gồm STOP242/STEP14 gas drift. Vì vậy các báo cáo cũ ghi “chưa duyệt revised scope” đã được supersede trong đúng phạm vi đó; không xin Owner duyệt lại. Bản proposal cũ vẫn giữ `approvalGranted=false` như snapshot lịch sử, không được sửa.

Đây là acceptance phạm vi điều chỉnh, **không** phải original G1/full Phase 3 PASS hoặc quyền thực thi mới. Thời hạn execution 72 giờ không được renew bởi việc đọc lại approval; mọi authority/pointer Phase 4 giữ nguyên.

## 2. Gap analysis

|Loại|Kết quả hiện tại|Xử lý trong sprint|
|---|---|---|
|Bug ứng dụng/contract thực tế|Không xác lập được regression tái hiện cần sửa trong suites đã chạy. Không có code fix cục bộ nào có thể tạo provenance của operator.|Giữ nguyên logic ứng dụng và Solidity; không dựng một “bug” để thay blocker evidence.|
|Missing tests|Không còn test local bắt buộc đã được chứng minh thiếu cho technical G7. Các fixtures/code hiện tại được full-validation theo yêu cầu sprint.|Thêm 8 tests bảo vệ verifier: tamper/missing bytes, path/symlink escape, archive dư/link, approval sai kiểu/scope, không suy provenance từ parity.|
|Missing evidence|G1 vẫn thiếu authenticated acquisition-bound execution provenance độc lập với Infura. Source mới chưa qualified.|Giữ BLOCKED; đọc lại hồ sơ/receipt đã có và kiểm tra hai thread operator, không probe lại pool STOP.|
|Missing documentation/indexing|Matrix trong main vẫn dừng ở các status lịch sử 05/10; các summary 18/10 thiếu kết quả 27/10 và approval amendment sau đó.|Thêm current closure/status/index, cập nhật matrix mà không đổi frozen requirements hoặc sealed records.|
|External RPC dependencies|Cần operator attestation đủ điều kiện cho acquisition cũ, hoặc nguồn thay thế độc lập đã qualified rồi complete same-range acquisition.|Không chạy scan47windows, không thử URL/key mới, không yêu cầu lại node Owner vì Owner đã báo không có máy phù hợp.|
|Non-critical local operations|Host Foundry1.7.1 khác CI1.8.4; Chromium thiếu shared libraries; lịch sử evidence nằm ngoài checkout mới.|Dùng checksum-pinned1.8.4 và libs giải nén riêng; ghi rõ evidence root và commands; không cài hệ thống hoặc ảnh hưởng Phase 4.|

## 3. Thay đổi thực tế

- [Verifier offline](../scripts/verify_phase3_evidence.py) kiểm tra SHA256/length của 22 record/package; mở archive chỉ để đọc, đối chiếu **477 source files/79 assets** và embedded release manifest. Missing/modified/extra archive members hoặc đường dẫn thoát evidence root đều fail closed.
- Verifier tách `integrity`, `originalAcceptance` và `revisedScopeAcceptance`. Data parity, build PASS, generic provider claim hoặc approval string không tự đóng G1. Exact amended artifact phải khớp manifest/ZIP/hash/source Owner/decision package; build mới không thể thế vào artifact đã được Owner duyệt.
- [8 unit tests](../scripts/tests/test_phase3_evidence.py) và job `evidence-tools` trong CI chạy bằng fixtures stdlib, không RPC/credential hoặc historical archive ngoài checkout. `.gitignore` bổ sung Python cache.
- Acceptance matrix, JSON status/index và tài liệu portfolio được cập nhật theo chronology có nguồn. Không sửa receipt/provenance/signature/event, không tái tạo prebroadcast evidence, không cập nhật flags trong source cũ.

Không thay smart contract behavior, deployment config, quyền tài sản, ledger hoặc application runtime code. Không có tuyên bố rằng một immutable deployment cũ đã được “sửa” bằng local code.

## 4. Full local validation

[VALIDATION-SUMMARY.json](evidence/phase3-completion-sprint-2026-11-02/VALIDATION-SUMMARY.json) lưu từng argv/cwd/exit code/log; [tool versions](evidence/phase3-completion-sprint-2026-11-02/tool-versions.json) và provisioning hashes được giữ. Đây là **GitHub Actions-equivalent local checks**, không phải run GitHub mới.

|Kiểm tra|Kết quả thực tế|
|---|---|
|Foundry đúng CI1.8.4 + solc0.8.30|fmt/build PASS; **172 tests /14 suites PASS**, 0 failed/skipped|
|Fuzz / invariants|14 executed fuzz entries ×512 runs; invariant config256 runs/depth64. Coordinator và staking mỗi campaign16384 calls/0reverts; escrow conservation assertions PASS. Không cộng lặp inherited properties thành coverage độc lập.|
|Frontend Vitest|**1374 PASS /110 files**|
|Bun indexer|**198 PASS /7 files**,1192 assertions|
|Indexer HTTP/API|Audit/snapshot/errors/strict/lossless scripts PASS|
|Reviewer backend|**45 packaging/readiness/recovery/shutdown cases PASS**, local fixtures only|
|TypeScript/scripts|Lint và6 deployment/phase2/pinning/history/step2/step5 typechecks PASS|
|Frontend build/security boundaries|Build, check:public-runtime và check:public-assets PASS|
|Browser|**32 Chromium +5 final-UX PASS** trên local compiled build; fake providers/RPC, không real-wallet acceptance mới|
|Evidence tooling|**8 tests PASS**,22 retained records/packages và477/79 bytes được verify; original G1/G7 vẫn BLOCKED|
|CI syntax/policy|Checksum-pinned actionlint PASS; checkout/action pins và `persist-credentials:false` giữ nguyên|

Initial failures được giữ: format check bằng1.7.1 không khớp formatter đã pin; Chromium32+5 launch failures do thiếu `libnspr4`/NSS/ALSA, trước khi app load. Không sửa Solidity hoặc hạ test requirement để làm xanh. Sau khi dùng đúng tool/dependencies, các checks tương ứng PASS. Không cộng những lần chạy lại thành số test mới. Có warning cache signatures của Foundry do host cache readonly và stderr kết nối loopback trong một số unit fixtures; không dùng các log đó làm evidence availability RPC công khai.

### Lệnh tái lập

Từ worktree sprint, dùng đúng Node/Bun/Foundry/solc/Playwright versions trong metadata. `.verification/pinned-tools/forge` đã được tải từ URL/checksum CI giữ lại; host toolchain không đổi. Dependency frontend được copy độc lập rồi `bun install --frozen-lockfile --offline` xác nhận không thay lockfile.

```bash
cd contracts
FOUNDRY_SOLC=/home/tienm/.local/share/svm/0.8.30/solc-0.8.30 ../.verification/pinned-tools/forge fmt --check
FOUNDRY_SOLC=/home/tienm/.local/share/svm/0.8.30/solc-0.8.30 ../.verification/pinned-tools/forge build
FOUNDRY_SOLC=/home/tienm/.local/share/svm/0.8.30/solc-0.8.30 ../.verification/pinned-tools/forge test --fuzz-seed 0x20261102
```

```bash
cd frontend
bun run lint
bun run check:deployment-scripts
bun run check:phase2-scripts
bun run check:pinning-scripts
bun run check:reviewer-history-scripts
bun run check:review-step2-scripts
bun run check:review-step5-scripts
bun run test --maxWorkers=2
bun run test:indexer
bun run test:indexer-api
bun run test:reviewer-backend
bun run build
bun run check:public-runtime
bun run check:public-assets
```

Sau khi chuẩn bị dependencies Chromium, từ `frontend`; biến library path dưới đây chỉ cần trên host hiện tại, không thay môi trường hệ thống:

```bash
LD_LIBRARY_PATH=../.verification/browser-libs/usr/lib/x86_64-linux-gnu CI=1 bun run test:browser
LD_LIBRARY_PATH=../.verification/browser-libs/usr/lib/x86_64-linux-gnu CI=1 bunx --no-install playwright test --config final-ux.browser.config.ts
```

Từ worktree root:

```bash
python3 -m unittest discover -s scripts/tests -p test_phase3_evidence.py -v
python3 scripts/verify_phase3_evidence.py --evidence-root ../..
.verification/pinned-tools/actionlint .github/workflows/ci.yml
```

Verifier exit0 nghĩa là integrity check thành công; JSON vẫn báo original G1/G7 BLOCKED. Không dùng exit0 làm final acceptance. `--output` chỉ tạo tệp mới bằng exclusive create để không ghi đè evidence. Clean checkout chỉ chạy được fixture tests; full retained verification cần đúng external evidence root/indexed archives như đã công bố, không giả định các archive đó đã được Git publication.

## 5. G1 final evidence assessment

**G1 gốc BLOCKED bởi một criterion kỹ thuật bên ngoài, không phải bởi thiếu thêm code/tests.** Timeout/retry/slash/accounting và canonical receipt evidence có sẵn được tái sử dụng. Fixture B15/15 finalized, live settled/current1 và indexer **28/28 logs joined với15 receipts**, SQLite dedup/rebuild/reload và same-finalized-block getters tại12000265 đã PASS. M0 Released/M1 InProgress là scope evidence hiện có; không cần tự hoàn tất M1, claim, withdraw hoặc tạo thêm fixture để “đóng” provenance.

Criterion còn thiếu: authenticated identity của operator thực tế phục vụ acquisition Blockscout17/10/2026 13:08:06.209–13:08:17.817UTC, requests/timestamps/seven response-file hashes, execution primary/fallback/retry/hedge và index/cache origin độc lập với retained Infura; complete logs cho cả hai V1 emitters trong **11910840–11934089**, receipt joins, lower/event/upper canonical/finalized boundaries. Khác URL/key/company hoặc data parity không chứng minh independence. Sáu response đã được parse/reformat; không gọi hash của tệp giữ lại là original HTTP wire-body hash. Headers/requestIDs không được lưu thì không tạo lại.

Hai thread operator và một search mới có giới hạn đã được đọc: chỉ quan sát các thư SENT đã có, không thấy inbound attestation đủ điều kiện trong phạm vi đã kiểm. [Observation](evidence/phase3-completion-sprint-2026-11-02/operator-inquiry-readonly-observation.json) không khẳng định đã tìm mọi kênh liên lạc. Không gửi email mới.

Có hai đường gốc hợp lệ: operator attest đủ cho retained acquisition, hoặc qualify nguồn thay thế độc lập rồi thu lại **đúng range và các checks** theo workload/STOP policy cũ. Không tạo waiver, fake receipts/provenance hoặc quét lại khi source chưa qualified. Deferral theo OptionB không discharge criterion gốc hoặc yêu cầu authenticity/completeness còn thiếu.

## 6. G7 final evidence assessment

Technical §8.1–§8.6 giữ **PASS**: deployment/finality/runtime/bindings, exact package, compatibility, namespaces/coexistence, CLI/API và hosted/browser acceptance. Archived manifest SHA256 `523b9dfeaeb43100adf5a80030aabdbfa4936817cfaacca4fca8650598a9b40a`, ZIP `944a57d3d661ffea24299ca273c2adcd4d78cdc825c4170ddf507557663df254`. Đã verify lại bytes trong packages để lập index, không republish/rebuild artifact cũ hoặc gọi hosted availability hiện tại là mới.

Original §8.7 phụ thuộc full original G1 nên **G7 gốc BLOCKED**. Actual Owner approval của OptionB đã chấp nhận **đúng revised scope** gồm Preview V2/coexistence và các procedure gaps; ghi **PASS WITH DOCUMENTED DEVIATION** cho revised-scope acceptance, không cho original full G7. Không xin duyệt lại ngoại lệ đã được chấp nhận.

12 procedure-gap entries giữ nguyên; STEP14 gas705763 thay vì2000000 vẫn method FAIL; STOP242 và thiếu timestamp/gate/reservation/Confirm cũ không được tái tạo hoặc xóa. Failed nonce9/status0 và phí của incident vẫn giữ; recovery được duyệt không resend. Fixture A UNKNOWN, holds/liabilities và mọi quyền cũ vẫn nguyên trạng, không tuyên bố toàn bộ nghĩa vụ cũ đã được giải quyết.

## 7. Portfolio Release v1.0

[Portfolio readiness](PORTFOLIO_RELEASE_V1_0_READINESS.vi.md) tách rõ: **exact amended Phase 3 slice đã được Owner chấp nhận**; sprint source/tooling trên main là **local PASS**; original Phase 3 vẫn **PARTIAL**. Không chuyển scope approval sang một build khác chỉ vì tests PASS.

Phạm vi an toàn tối thiểu sử dụng artifact V2 đã được duyệt, mô tả testnet/mock-token và trust limitations, giữ G1 obligation OPEN, disclosures procedure gaps, các claims dựa actual verified receipts và fund/accounting/access-control safeguards. Không nêu independent-source completeness, production readiness hoặc original full Phase 3 PASS khi chưa có evidence. Đây là ghi nhận approval cũ, không waiver mới từ sprint.

**Portfolio Release v1.0 tổng thể chưa được công bố hoàn tất.** Candidate portfolio chỉ giới hạn Phase 3 có thể review ngay trong revised scope đã được duyệt, với original G1/Phase 3 và Phase 4 được ghi đúng trạng thái. Không tự thêm Phase 4 FULL PASS thành gate mới cho một portfolio Phase 3-only. Nếu v1.0 tuyên bố bao gồm hoàn tất Phase 4 hoặc toàn dự án, các LIVE/gate Phase 4 còn PARTIAL ở seal86 phải được đóng bằng evidence riêng. Sprint không đóng thay chúng hoặc thực hiện publication. Không yêu cầu thêm giao dịch Phase 3 để sửa gap provenance; đầu vào còn thiếu thuộc operator/qualified source. Khi evidence đó có thật mới đối chiếu và đánh giá original G1/G7; không hứa ngày PASS.

## 8. Files changed, diff và isolation

Code mới: `scripts/verify_phase3_evidence.py`, `scripts/tests/test_phase3_evidence.py`. CI bổ sung10 dòng job evidence-tools; `.gitignore` thêm Python cache. README tiếng Anh/Việt và docs index bổ sung trạng thái hiện tại, giữ checkpoint lịch sử. Docs thêm closure, portfolio readiness, evidence index/status; matrix chỉ thêm current-status section, không sửa expected behavior lịch sử. Logs/results nằm trong `docs/evidence/phase3-completion-sprint-2026-11-02/`; [final diff review](evidence/phase3-final-freeze-2026-11-02/REVIEW.json) liệt kê tracked/untracked và patch review.

[ISOLATION-RESULT.json](evidence/phase3-completion-sprint-2026-11-02/ISOLATION-RESULT.json) đối chiếu trước/sau Phase 4 execution files, ledger/audit/attempts/authority/gateway/checkpoint cùng Git HEAD/status, và root tracked diff. Không sửa Phase 4 contract/artifact/reservation/sealed evidence hoặc on-chain state. Canonical vẫn seal86. Không có authority/permit mới hoặc signing/broadcast trong sprint.

## Final review và freeze — 02/11/2026

Review cuối sửa một lỗi trong verifier mới: sau khi kiểm hash, archive được mở lại từ path và có thể quan sát bytes khác nếu tệp thay đổi giữa hai bước. Verifier nay đọc chính snapshot bytes đã hash; regression mới tái hiện lỗi trước sửa và cả 9 tests PASS sau sửa. Không thay tiêu chí nghiệm thu hoặc application/contract behavior. Full application/browser/contract validation của sprint được giữ và tái sử dụng vì các source đó không đổi.

Commit chỉ gồm source/docs/CI và curated proofs đã review. Raw local diagnostics, trace, full Phase 4 inventory và patch cũ giữ nguyên trên đĩa nhưng không đưa vào commit. [Commit plan](evidence/phase3-final-freeze-2026-11-02/COMMIT-PLAN.vi.md), [PR summary](evidence/phase3-final-freeze-2026-11-02/PR-SUMMARY.md) và [freeze index](evidence/phase3-final-freeze-2026-11-02/FROZEN-FILES.json) là hồ sơ hiện hành; chưa commit/push/merge.
