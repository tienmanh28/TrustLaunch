# TRUSTLAUNCH — OPTIMIZATION ROADMAP

**13/10/2026 · Phase 1: kế hoạch, chưa triển khai.** Áp dụng worktree `ux/homepage-storytelling-2026-10-12`, HEAD `3dee01c7547d85494a6d08f14e54c217b662c46d`. [Audit đầy đủ](TRUSTLAUNCH_FULL_PRODUCT_AUDIT.md) và [register máy đọc](evidence-2026-10-13/findings.json) là baseline. Không commit/push/merge/deploy hay sửa source/contracts trong lượt này.

Ưu tiên theo impact, reach, confidence rồi effort/risk; không tối ưu theo số test. Complexity S: phạm vi nhỏ; M: nhiều state/fixtures; L: thiết kế protocol/infrastructure rộng. Ước lượng tương đối, không cam kết thời gian khi chưa thống nhất scope.

## R1 — Phục hồi storage và render failure (TL-01)

- **Mục tiêu:** Home và Sepolia đọc được khi persistence mô phỏng không khả dụng; lỗi có đường phục hồi tiếng Việt.
- **Scope:** safe read/write, validation shape/version tối thiểu, fallback memory; provider và route recovery; không tự clear dữ liệu cũ, không thay mock amounts/financial rules.
- **Files có thể ảnh hưởng:** `frontend/src/features/projects/ProjectContext.tsx`, `features/wallet/WalletContext.tsx`, `App.tsx`, `app/router.tsx`, common recovery UI và tests mới.
- **Prerequisites:** chủ dự án duyệt batch; xác định fallback behavior, tránh dùng error boundary làm thay thế input validation.
- **Risks:** migration sai schema mất demo state; provider placement làm state reset; retry loop khi chunk offline.
- **Tests:** SecurityError read, QuotaExceeded write, JSON malformed/null/object/wrong-array-entry, reload, route render throw và rejected lazy import; Home/Sepolia/Research; existing mock operations unchanged.
- **Acceptance:** không blank/unhandled technical page trong fixtures; thông báo rõ dữ liệu chỉ tạm trong memory; dữ liệu persisted không tự xóa; mọi suite cũ vẫn chạy.
- **Complexity:** M. **Độc lập:** có thể ship riêng; làm trước các batch khác.

## R2 — Copy mô phỏng, nhãn reviewer và contract CTA (TL-02, TL-07, TL-12)

- **Mục tiêu:** người dùng biết mô phỏng/historical/live và không hiểu reviewer staking là identity/quality guarantee.
- **Scope:** sửa labels, intro/dialog/toast; glossary first-use; href hoặc label Etherscan đúng contract được minh họa; không sửa contract address/manifest, models, transfer/claim behavior.
- **Files:** `ProjectDetailPage`, `FounderDashboardPage`, `DashboardPage`, `HomePage`, `features/guided/model.ts`, `GuidedMode.tsx`, `SepoliaCreateProjectPage`; copy tests.
- **Prerequisites:** đối chiếu lifecycle deployed và legacy mock; chốt Creator/Người tạo, Reviewer/Người đánh giá, Mock USDC/mUSDC. TL-07 protocol improvement không nằm trong batch.
- **Risks:** copy che mất quyền/điều kiện/rủi ro; nhầm release entitlement với withdrawal; đổi href tới sai loại contract.
- **Tests:** render all affected states/tab/dialog/toast; source-defined exact CTA URL; Journey classification, two-reject historical vs legacy simulation; đọc với persona A/B/C/D/E.
- **Acceptance:** không còn mock confirmation hứa on-chain/chuyển ví thật; risk disclosure nói đúng ai xác minh chất lượng và giới hạn Sybil; “xem hợp đồng” có address đúng hoặc label đổi thành explorer; không action/call/accounting diff.
- **Complexity:** S–M. **Độc lập:** copy batch sau duyệt, không phụ thuộc R1.

## R3 — Contrast và semantic page containers (TL-03, TL-10)

- **Mục tiêu:** đọc status dễ và landmark/heading định hướng rõ.
- **Scope:** semantic color tokens light/dark; một main ở layout; page heading legacy Việt, technical badge riêng. Không toàn bộ redesign.
- **Files:** FounderDashboard status classes, guided/theme CSS, AppLayout và Sepolia page roots, `LegacyRegistryView.tsx`.
- **Prerequisites:** giữ screenshots và axe baseline; xác định styles/tests phụ thuộc tag main.
- **Risks:** CSS selectors mất style sau đổi tag, pending/disabled state giảm contrast, h1 đổi ảnh hưởng nav smoke selectors.
- **Tests:** axe20URLs×2themes, các status mở; ratio thường≥4,5/large≥3; keyboard/AT landmark check;7widths; legacy Back/Evidence.
- **Acceptance:**mọi status nodes đã ghi (5initial+6canonical) đạt contrast, không thêm lỗi light/dark; một main; legacy title mô tả task; không auto declare WCAG compliance khi manual coverage còn thiếu.
- **Complexity:** S. **Độc lập:** không cần R2, nhưng coordinate selectors/title.

## R4 — Mobile cold load và layout stability (TL-04)

- **Mục tiêu:** giảm slow LCP/CLS bằng nguyên nhân được đo.
- **Scope:** profile lazy loader→page, onboarding portal, font timing, eager imports và request waterfall. Chọn một thay đổi nhỏ mỗi iteration; có thể chia R4a stable loading shell, R4b fonts/assets, R4c targeted chunking khi evidence đủ.
- **Files:** `app/router.tsx`, `AppLayout.tsx`, `features/guided/GuidedMode.tsx`, HomePage/CSS, `index.html`, styles/font imports, Vite config chỉ nếu trace yêu cầu.
- **Prerequisites:** lặp baseline với3+ cold runs, cùng390×844/CPU4×/150ms/1,6Mbps, fixed observation window; attribution hiện footer và home-workspace shifts, portal/font cause chưa chứng minh.
- **Risks:** skeleton chiếm chỗ sai, khó đọc khi async loading; chunk split tăng waterfall; subset font mất dấu Việt; trì hoãn discovery gây stale-data expectation.
- **Tests:** before/after LCP/CLS + transfer + request counts, slow/failing fonts/RPC/IPFS, back/reload/scroll, first-visit onboarding và returning user, light/dark. Interaction profiling để thu INP thực trước tối ưu event handlers.
- **Acceptance:** mục tiêu lab median LCP≤2,5s và CLS≤0,1 trên cấu hình cố định; nếu chưa đạt phải ghi delta và remaining cause, không gọi PASS bằng tăng chunk threshold. Không giảm correctness hoặc che error loading.
- **Complexity:** M. **Độc lập:** đo/profile trước, chưa gắn vào UI refactor lớn.

## R5 — CI browser và a11y regression gate (TL-05)

- **Mục tiêu:** kiểm task thực tế mỗi change, giữ unit/Foundry guarantees.
- **Scope:** built-app server, deterministic RPC/IPFS fixtures, Playwright runner/scripts, axe; reproducible Chromium; WebKit thêm khi môi trường hỗ trợ. Không dùng real wallet writes.
- **Files:** `.github/workflows/ci.yml`, frontend browser scripts/package tooling và fixtures, artifact upload config; giữ tests/exclusions hiện hữu nếu còn phù hợp.
- **Prerequisites:** dependency/browser install pinned; tránh source-interception fixtures phụ thuộc transform strings; CI timeout/flake policy; thống nhất build fixture env public-only.
- **Risks:** flaky live RPC/external article, runner resource cost, fake fixture tạo false confidence.
- **Tests:** Home→Journey→ProjectB→Evidence→Back từng bước; Activity filter/search/reset→Project→Founder; Forward/reload/branch/modal/back/focus/inert; pagination0/1/20/21/41, page2 return;3header menus×7widths light/dark; denied/corrupt storage; axe key states.
- **Acceptance:** defect cố ý trong temp test fixture làm gate fail; CI không broadcast/upload; scripts chạy từ clean checkout với documented fixture data. Safari manual signoff tách rõ; không tự xóa case cũ để đạt số PASS.
- **Complexity:** M. **Độc lập:** bắt đầu sau hoặc song song R1–R3; tăng coverage cho R4.

## R6 — Public configuration / distributable scanning (TL-08)

- **Mục tiêu:** kiểm public/private boundaries rộng hơn targeted runtime check.
- **Scope:** public env key allowlist, full asset scan với redacted output, test fixtures credential-canary; giữ address/hash public không false-positive secrets.
- **Files:** `scripts/check-public-runtime.ts` hoặc scanner riêng, CI, env schema/example/docs; không sửa/read deployed secrets.
- **Prerequisites:** liệt kê public variables thực sự cần; quy tắc scanner đã được review; không paste credential values vào logs.
- **Risks:** false positives từ tx hashes, opaque strings; false negatives của regex; scan không thay review.
- **Tests:** PEM/key/token canary trong temp fixture, JS/JSON/HTML/map/text coverage; legitimate public contract addresses; forbidden variable names; Worker server bundle riêng với public Pages.
- **Acceptance:** canary không vào deployable frontend; log chỉ file/pattern; public build clean trong phạm vi stated; báo cáo không hứa zero-secrets tuyệt đối.
- **Complexity:** S–M. **Độc lập:** không cần credential access hay infrastructure mutation.

## R7 — Dependency maintenance (TL-09)

- **Mục tiêu:** loại hai known high advisory matches khỏi toolchain mà không thay runtime không cần thiết.
- **Scope:** compatible parent/transitive version updates và lockfile; riêng sharp/librsvg và source-map-js; không framework migration.
- **Files:** `frontend/package.json`, `bun.lock`, CI install/build docs nếu cần.
- **Prerequisites:** kiểm lại primary advisories ngày triển khai; sharp≥0.35.5/source-map-js≥1.2.2 theo kết quả audit; trace parent constraints và runtime reachability.
- **Risks:** Wrangler/Miniflare/PostCSS incompatibility, ảnh hưởng CSS build hoặc preview packaging.
- **Tests:** frozen install, dependency audit, type/build/public-runtime, frontend/indexer và browser key routes; no secret changes.
- **Acceptance:** patched dependencies compatible, explain residual advisories/reachability; không bỏ scanner/override advisory chỉ để báo sạch.
- **Complexity:** S–M. **Độc lập:** maintenance PR/batch riêng sau duyệt, no push/commit permission inferred.

## R8 — Legacy deadline design review (TL-06, ngoài phạm vi UI fixes)

- **Mục tiêu:** thống nhất giới hạn term an toàn và đánh giá impact trên custom legacy configs.
- **Scope đầu tiên read-only:** kiểm deployed immutable review/retry periods trên own projects nếu được phép; design upper bound và epoch-add guards. **Không sửa contracts, staking/accounting hoặc migration trong authorization audit hiện tại.**
- **Files có thể ảnh hưởng nếu được duyệt riêng:** `MilestoneEscrow.sol`, `ProjectRegistry.sol`, term validator và related tests; canonical Coordinator phải giữ48h behavior.
- **Prerequisites:** explicit protocol approval; independent contract/security review; migration decision nếu deployed immutable contract không sửa được.
- **Risks:** từ chối configs trước đó valid, semantics thay đổi, deployed/source mismatch, financial regression; cao.
- **Tests đề xuất sau duyệt:** review/retry uint64 boundaries, canonical48h enforcement, access/state transitions, all Foundry invariants/adversarial token tests; no mainnet/real funds.
- **Acceptance:** unsupported terms reject trước funding; accepted deadlines biểu diễn đúng; no accounting/permission change ngoài scope; không claim affected deployed project nếu chưa đọc config.
- **Complexity:** M–L. **Độc lập:** tách khỏi R1–R7; Phase1 chỉ đề xuất.

## R9 — Readability và simplification thử nghiệm (TL-11, design candidates)

- **Mục tiêu:** giảm review cost/cognitive load mà không bỏ functional safety.
- **Scope:** formatting/helper pure cho navigation/Journey; thử gộp duplicate Home fallback/breadcrumb/context links và intro/banner; chọn một màn hình trước, không refactor toàn app.
- **Files:** `RouteScrollReset.tsx`, `ContextualBack.tsx`, DemoJourneyPage; TaskContext/ProjectContextHeader và affected page headers.
- **Prerequisites:** R5 critical navigation gate; ảnh trước/sau; xác định direct-link exit vẫn có. Hypotheses disclosure reorder/entry-state cần fixture tái hiện trước behavior fix.
- **Risks:** mất return context, scroll/disclosure restoration, che risk notice; formatting biến thành unrelated rewrite.
- **Tests:** Back/Forward/reload/branch, direct unknown origin, modifiers mở tab mới, dynamic-content restoration; readability diff; beginner task walkthrough.
- **Acceptance:** fewer repeated controls/intro words với đường thoát/task rõ, all history semantics preserved; source-only formatting diff không đổi logic; không đo claimed UX improvement nếu chưa user test.
- **Complexity:** S formatting, M simplification. **Độc lập:** không bắt buộc ship candidates nếu evidence không cho lợi ích.

## R10 — Manual release coverage và compatible headers (hardening, không counted exploit)

- **Mục tiêu:** đóng khoảng trống môi trường trước public release.
- **Scope:** Safari/WebKit và iPhone owner check; screen-reader/keyboard/zoom; CSP report-only proposal trước enforce, worker operational limits chỉ document/review.
- **Files dự kiến:** QA evidence/checklist; `_headers` chỉ nếu hosting change được duyệt; CSP bootstrap configuration có thể cần hash, không inline bypass tùy tiện.
- **Prerequisites:** actual devices; authorization hosting riêng; inventory RPC/IPFS/wallet/connect/frame/font needs. Không suy từ Preview header sang production config.
- **Risks:** CSP chặn theme/wallet/IPFS/RPC; rate-limit thay đổi chặn creator; manual PASS thiếu nhánh error.
- **Tests:** iPhone390 light/dark Home→Journey→B→Evidence→Back và scroll; wallet popup/pagination; VoiceOver headings/status/dialog; text200% và reflow400%; reduced motion; offline/slow/error states; CSP reports với normal tasks không credential logs.
- **Acceptance:** evidence ghi engine/device/version và actual results; không gọi Chromium là Safari; enforcement chỉ sau reports sạch và owner review. Không real blockchain writes nếu scope vẫn audit/read-only.
- **Complexity:** M; hosting review riêng.

## WHAT SHOULD BE REMOVED OR SIMPLIFIED?

1. **REMOVE** lời mô phỏng khẳng định token đã chuyển thật/on-chain/refund tự động (R2).
2. **SIMPLIFY** vocabulary và technical legacy page, giữ addresses/hashes trong disclosure (R2/R3).
3. **MERGE thử nghiệm** duplicate Home fallback/breadcrumb và repeated intro/banner; giữ một contextual Back hoặc fallback rõ, native browser stack nguyên vẹn (R9).
4. **SIMPLIFY** card chrome và nhiều statements trên một dòng khi không mang nghĩa trạng thái (R9); không bỏ milestone/evidence/amount criteria.
5. **KEEP** Evidence Hub khác Evidence Viewer; Journey historical khác Activity mock; mocked vs real directory/create/dashboard riêng vì nguồn và quyền khác.
6. **KEEP** staking/reward/accounting rules, network/session guards, receipts/hash verification, approval scope và disclosures. Không bỏ confirmation để giảm click, không rewrite framework.
7. **Không xóa** CSS/dependency/tests theo cảm giác unused; cần usage graph, coverage, source search và regression evidence trước đề xuất.

## Trình tự và approval checkpoints

Phase2: owner review findings/batches, chọn phạm vi. Phase3 chỉ sau explicit approval: R1→R2/R3→R5 và các batch độc lập R6/R7; R4 dựa profiling, R9 tùy evidence. R8 và hosting/protocol phần R10 cần approval riêng, không được gộp vào “UI optimization”. Phase4 rerun required gates + manual limitations. Phase5 owner xem **Preview mới chứa batch approved** trước production; commit/push/merge/deploy vẫn phải theo authorization riêng trong phiên triển khai.

Audit hiện tại đã kết thúc ở documents/evidence; không tự chuyển Phase3.
