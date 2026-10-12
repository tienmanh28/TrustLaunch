# TRUSTLAUNCH — FULL PRODUCT QUALITY AUDIT

**Phase 1, audit-only · 13/10/2026, Asia/Saigon.** Không sửa source, không commit/push/merge/deploy, không truy cập private keys, không giao dịch blockchain. Hai nhánh review source chuyên biệt (security/contracts và architecture/QA) được tổng hợp cùng kiểm tra browser thực tế; không phải chứng nhận bảo mật độc lập hay WCAG compliance.

## A. Kết luận điều hành

TrustLaunch đã có nền tảng tốt: Storytelling giải thích milestone, Evidence Hub tách bài báo với tài liệu pháp lý, Journey gắn receipt lịch sử và navigation dùng history thật. Tuy nhiên chưa đủ bằng chứng để coi sản phẩm sẵn sàng phát hành chuyên nghiệp. Ưu tiên là phục hồi khi storage lỗi, nội dung tài chính demo, contrast, layout stability trên máy chậm và regression gate browser; không cần rewrite.

**12 phát hiện xác nhận: P0 0 · P1 1 · P2 10 · P3 1.** “Xác nhận” gồm lỗi runtime đã tái hiện, vấn đề source chứng minh và khoảng trống kiểm soát đã quan sát; không có nghĩa mọi security finding là exploit đang hoạt động. Không xác nhận fund loss. Hypotheses, ý tưởng sản phẩm và hardening tùy chọn ở phần riêng, không cộng vào số này.

Ưu tiên theo impact × reach × confidence, sau đó cân nhắc effort và regression risk. P1 storage trước; nhóm copy/contrast nhỏ, lợi ích lớn tiếp theo; performance/CI cần baseline; deadline legacy cần review protocol riêng, không chen vào UI batch. Không dùng số test hay độ mới framework để xếp hạng.

## B. Mốc Git, kiến trúc và provenance

- Worktree: `.worktrees/homepage-storytelling-2026-10-12`; branch `ux/homepage-storytelling-2026-10-12`.
- HEAD: `3dee01c7547d85494a6d08f14e54c217b662c46d`; main: `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8`.
- Ban đầu 28 tracked files modified, nhiều untracked features/browser scripts/evidence. Audit không checkout/reset/stash và giữ chúng nguyên byte.
- Preview đọc: [5438bd33](https://5438bd33.trustlaunch.pages.dev). Không tạo deployment mới. Production chỉ là context, không được mutate/audit tấn công.
- Build mới từ worktree hiện tại ra `/tmp/trustlaunch-audit-build-2026-10-13`, không ghi frontend/dist. 80 files khớp byte với dist hiện hữu; đối chiếu public entry/Home/Journey/Evidence assets trong `preview-build-comparison.json`.
- SPA React19 + TypeScript + React Router7 + Vite8, route lazy loading; App global Toast/Wallet/Project providers; layout Header/Sidebar/Footer + GuidedMode + TaskContext/ContextualBack + scroll restoration.
- Hai miền: mock localStorage (`/explore`, `/projects`, `/create`, `/dashboard`, `/activity`, founder) và Sepolia RPC/receipt/snapshot (`/sepolia/*`). Mock wallet không phải wallet provider thực; green connected mock không chứng minh ví thật đã kết nối.
- Canonical Phase3 và legacy Registry riêng; Journey Project B dùng receipt Phase2/historical snapshot, không suy ra current live state. Evidence hash xác minh bytes, không xác minh chất lượng hay tính đúng mọi nội dung.
- Worker pinning tách static Pages: bearer authorization, exact origin, bounded metadata và server-only Pinata credentials. Indexer SQLite chạy riêng, public frontend dùng dữ liệu đóng gói/RPC; không cần public indexer server.

## C. Inventory route và shared components

Route tự phát hiện từ `frontend/src/app/router.tsx`: **18 named routes + catch-all**. Browser kiểm 20 URL cụ thể ×2 themes ở390px (ba research cases và legacy variant), sau đó đọc thêm canonical project từ directory. Inventory audience/task/entry/exit/data/components/actions đầy đủ trong [architecture-notes.md](evidence-2026-10-13/architecture-notes.md); bảng dưới bổ sung vấn đề và cơ hội từng trang, không tạo route giả cho staking/faucet.

| Route | Mục tiêu, persona và nguồn | Entry → exit / action chính | Vấn đề và cơ hội |
|---|---|---|---|
| `/` | A/F hiểu milestone; source editorial + mock preview + live discovery | Direct/brand → cases, Journey, directory, create/research | KEEP thứ tự problem→mechanism; TL-04 load/shift, TL-12 contract CTA; làm rõ giả định reviewer |
| `/research` | A/E học mô hình; cases tĩnh | Home/sidebar → case | KEEP riêng cho bài dài; link ngắn có thể nhỏ nhưng chưa kết luận touch failure vì inline exception |
| `/research/:caseId` | A/E đọc OpenAI/GoldenGate/Vinhomes, nguồn tham chiếu | Research/deep link → list/external | KEEP article dài có heading/sources; cần editorial freshness và screen-reader review, không audit thực tế kinh doanh như tài chính tư vấn |
| `/explore` | B thử tìm mock project | Sidebar/home → detail/create | KEEP demo có nhãn; không nhập chung live directory khi dữ liệu/permissions khác |
| `/projects/:projectId` | B đọc/contribute/vote giả lập | Explore/activity → founder/Back | TL-02 copy on-chain/refund; không nhầm mock voting với deployed reviewer |
| `/create` | C thử tạo project; local mock | Demo links → mock detail/dashboard | KEEP luyện form; cần error announcements và zoom/manual stage validation; không submit trong audit |
| `/dashboard` | B xem contribution/refund giả lập | Sidebar → mock detail | TL-02 transfer confirmation; merge từ vựng Contributor/Người ủng hộ |
| `/founder/projects/:projectId` | C quản lý milestone giả lập | Detail → detail/Back; submit/release/terminate mock | TL-02, TL-03; nhiều wrapper cards có thể gộp sau UX test |
| `/demo/journey` | A/E học lifecycle Project B đã ghi nhận | Home → legacy B/evidence/activity; Back | KEEP 9 stages/disclosures; không gọi snapshot là live; TL-11 readability |
| `/activity` | A/B đọc event local giả lập | Sidebar/Journey → mock detail | KEEP search/type URL filters và Demo Tx; không giả confirmed blockchain |
| `/sepolia` | B/C/E vận hành escrow cấu hình | Tools/direct → evidence/registry | TL-03/TL-10; `Trang chủ` fallback lặp breadcrumb là simplification candidate |
| `/sepolia/projects` | B tìm dự án thật | Home/sidebar → canonical detail | KEEP conditional pagination; TL-10 landmark; live-read loading cần stable placeholders |
| `/sepolia/projects/:projectId` | B/C/D đọc state và hành động theo quyền | Directory/portfolio/reviewer → Evidence/Back | Canonical gateway guards KEEP; legacy read-only variant thiếu h1/English kỹ thuật TL-10 |
| `/sepolia/reviewer` | D nhận nhiệm vụ/stake/decision | Sidebar/invitation → detail/evidence | KEEP stake/actions/unknown receipt recovery; TL-10; giải thích giới hạn độc lập TL-07 |
| `/sepolia/dashboard` | B/C xem portfolio ví thật | Sidebar → project/create | KEEP phân quyền từ snapshot; TL-10; audit không giả ví thật |
| `/sepolia/create` | C tạo escrow testnet | Roles/portfolio → created project | TL-07/TL-10; multi-step justified vì metadata, reviewer, terms và confirmation; legacy deadline TL-06 |
| `/sepolia/evidence` | D/E xem bytes/hash | Project/Journey → originating context/source | KEEP URI bounded, hash, metadata hints; query thiếu URI có empty/error state, không auto-chain write |
| `/404` + catchall | Mọi persona recover invalid URL | Direct/unknown → Home | KEEP static fallback; TL-01 common render/chunk failure recovery vẫn thiếu |

Shared components cần review một lần: Header actual/mock wallet controls, tools/faucet, bounded popovers; Sidebar task entries; Footer testnet note; ModeToggle/Onboarding; RouteTaskNavigation/breadcrumb/ContextualBack; Modal/ConfirmationDialog, Toast, EmptyState, Input/Select; RegistryProjectCard/pagination; GuidedProject/lifecycle/reviewer/staking panels; PublicMetadataUpload/EvidenceAction/RawEvidenceLink. Không có docs public route riêng. Milestone, contributor và staking là panel trong các route ở trên.

## D. Persona và các user journeys

| Persona | Kết quả quan sát | Friction / giới hạn |
|---|---|---|
| A, mới blockchain | Home→Journey→ProjectB→Evidence→Back đúng thứ tự; cases có bài gốc và pháp lý tách biệt | TL-02 làm demo tạo kỳ vọng sai; technical legacy text không thân thiện; không có user interview nên không tuyên bố comprehension rate |
| B, contributor | Directory→detail đọc không cần ví; mock khác live được banner nói rõ | Trust reviewer cần TL-07; không xác minh complete contribute vì cấm giao dịch thật |
| C, creator | Hai create routes phân biệt thử và Sepolia; real flow giải thích phí mạng/approval riêng | Demo confirmation TL-02; multi-step form keyboard/errors chưa kiểm mọi nhánh submit |
| D, reviewer | Reviewer/evidence/stake nằm đúng task; stake và decision guards được source/tests kiểm | Không wallet ký thật; không chứng minh reviewer độc lập con người hay evidence quality |
| E, developer | Receipt/hash/network/source dễ đối chiếu; historical vs canonical riêng | TL-12 contract CTA generic; thiếu h1 legacy; bytecode deployed-source matching chưa rerun |
| F, mobile/mạng chậm | 7 widths light/dark representative không overflow; mock wallet bounds đúng | TL-04 slow load/CLS; TL-03 contrast; Chromium không thay thế Safari/VoiceOver |

Fresh browser navigation smoke: 14 Journey theme/width combinations; Home→Journey→Activity→OpenTrace→Founder rồi Back từng bước; branching sang project khác; Forward; reload với scroll/disclosure; filter/reset; modal không thêm history; browser Back đóng modal và gỡ inert; reduced-motion keyboard disclosure. Luồng riêng Home→Journey→legacyB→Evidence rồi Back→B→Journey→Home cũng PASS. Run này chặn external RPC/IPFS để kiểm navigation deterministically: **không chứng minh tải evidence live thành công**.

## E. UI/visual review và F. Content

Ảnh 390px đã được xem, không chỉ lấy axe output. Heading hierarchy/primary CTA và surfaces nhìn nhất quán; không đề xuất redesign chỉ vì rounded cards. Founder có status xanh/cam khó đọc (TL-03), nhiều hierarchy wrapper tạo trang dài; Home hiệu quả kể chuyện nhưng onboarding/roles/research/project blocks cần đo task time trước khi cắt.

VI naming còn lẫn Founder/Creator, Milestone/cột mốc, mUSDC/Mock USDC, “Mode”, LEGACY/REMEDIATED. Đề xuất glossary-first-use và technical disclosure; tránh thay contract function names hoặc bỏ disclosures quan trọng. “Đã giải ngân” phải phân biệt entitlement/release với creator đã withdraw; refund là thao tác theo state/quỹ còn lại, không bảo đảm 100% hay chuyển tự động. Journey hiện có phân biệt historical, giả định refund và Mock USDC: KEEP.

Evidence Hub: fresh kiểm cả Evolved Apes, Baller Ape Club, AnubisDAO ở light/dark390; đúng primary href hostname Decrypt/VnExpress/Decrypt, `_blank` + rel an toàn, Escape focus restore; axe không có violation trong các trạng thái modal đã mở. URLs đầy đủ lưu `interactions.json`. Đây là kiểm link mapping, **không xác minh lại bài bên ngoài hôm nay**. Metadata access đã kiểm ngày12/10 và DOJ restricted không bị gắn readable. Không khẳng định link ngoài luôn truy cập được/Safari đã đọc được. KEEP distinction cáo buộc vs phán quyết và sources supporting vs primary.

## G. Navigation

KEEP browser native stack, entry-keyed scroll metadata, deep-link fallback và allowlist return context. Fresh browser PASS cho Back/Forward/reload/branch/filter/disclosure/modal. Scroll restore tolerance kiểm <3px trong script, không giả custom stack.

Mock wallet mở ở7 widths×2themes: panel288px, x≥16px, hoàn toàn trong viewport; Escape/outside/navigation được smoke riêng kiểm. Page nhỏ không xuất hiện pagination rỗng theo unit interactions và Preview directory hiện có ít project. Pagination 0/1/20/21/41 fixture coverage từ lượt trước **chưa chạy lại đầy đủ bộ fixture trong lượt audit này**; không coi source-unit PASS là real 41 on-chain projects.

Hypotheses chưa xác nhận: disclosure restore theo ordinal có thể sai khi nội dung reorder; reading state có thể bleed khi same component đổi entry key; observer10s với async content có thể jump. Cần delayed/reordered fixtures trước sửa. Duplicate fallback Home + breadcrumb Home và page “Dự án demo” link lặp là simplification preference, không counted broken navigation.

## H. Accessibility

Target [WCAG2.2AA](https://www.w3.org/TR/WCAG22/). Axe-core4.14.0 với tags2A/2AA/21AA/22AA,40 route/theme scenarios +6 opened-modal states. 38/40 route scenarios không có AA-tag violations;2 light scenarios có color-contrast nodes;2canonical project samples light bổ sung cũng có cùng low-contrast guided labels, không suy ra full compliance. Nested main/legacy heading từ DOM/source là structural finding TL-10, không được che bởi axe filter bỏ best-practice rules.

Contrast normal text≥4,5:1, large text≥3:1 theo [W3C contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). Touch minimum WCAG2.2AA24px có exceptions;44px là ergonomic target, không tự flag mọi inline link nhỏ là AA fail. Script ghi smallTargets để review, chưa đếm lỗi touch nếu chưa kiểm spacing/exception.

Modal focus-in/Escape/return và native summary Enter/reduced-motion được kiểm bằng keyboard. Form labels/headings được scan nhưng chưa thử mọi invalid submit, screen reader, focus order sau mỗi SPA route change, text200%/400% zoom, Windows high contrast hoặc tất cả transaction status announcements. Không có WebKit installed, không có real iPhone/VoiceOver. Đây là manual coverage cần thêm, không claim PASS cho phần chưa kiểm.

## I. Security defensive source review

Không private-key read, broadcast, malicious external requests, credential extraction hay live chain writes. Chi tiết anchors/preconditions trong [security-notes.md](evidence-2026-10-13/security-notes.md).

- XSS/URL: mẫu source không có executable HTML evidence rendering; URI bounded text/json/markdown, unsafe protocols rejected, bytes hashed; links context chỉ hints, không authorize role. Không kết luận không còn mọi XSS.
- Wallet/transactions: sampled gateway kiểm provider/account/chain/session trước/sau fresh read và simulation, receipt canonical; confirmation_unknown giữ hash, không tự resend. Precision six decimals/BigInt và allowance/action permission covered existing tests. Không chạy mọi UI write với wallet thật.
- Escrow/staking: nonReentrant, cập nhật liabilities trước payout; refund/release/withdraw ledgers; last claimant dust; stake locked slots/pending withdrawal/delta checks; Coordinator snapshot identity/reward settlement guards và timeout reconciliation. Static +175 Foundry PASS không là formal verification.
- TL-06 extreme legacy period truncation xác nhận static, **không có affected live immutable configuration đã xác minh**. Canonical48h path excluded. Đây là liveness/config integrity issue P2, không nâng thành fund-loss P0.
- TL-07 address exclusion không chống Sybil; stake phạt timeout không chứng minh dishonest approval. Copy mitigation nhỏ; governance/identity protocol change cần approval riêng.
- Worker source: exact allowed origin + bearer;64KiB streaming bound, schema/hash verify, dedup cache128, rate10/min per isolate, timeout20s, redacted diagnostics. CORS không phải authorization. In-memory rate-limit không bảo đảm global quota; shared bearer cần operational governance, chưa test credential/live upload và không đổi config. Điều này là residual architecture limitation, không confirmed auth bypass.
- Public bundle limited scan80files:0pattern hits,0source maps; check:public-runtime PASS. Không đọc env secrets; compile config/source separation và public artifacts là phạm vi. TL-08 gap tồn tại dù scan sạch; không hứa “bảo đảm không có mọi secret”.
- Live Preview document có nosniff, strict-origin-when-cross-origin, noindex, nhưng không thấy CSP/HSTS/frame policy trong response mẫu. Không chứng minh XSS hay production header absence. ADD compatible report-only CSP là hardening proposal riêng, kiểm wallet/RPC/IPFS/theme inline script trước enforce; không mutate infrastructure.
- Dependencies: upstream high [sharp GHSA-wq5f-xc86-pv6w](https://github.com/advisories/GHSA-wq5f-xc86-pv6w), [source-map-js GHSA-68fv-2mgg-jv7q](https://github.com/advisories/GHSA-68fv-2mgg-jv7q). Toolchain reachability→project P2; không gọi visitor remote exploit. No exploit payload run.

Security preconditions/threat/impact/confidence:

| ID | Preconditions/threat | Impact và confidence |
|---|---|---|
| TL-01 | Browser denies storage/quota, hoặc local state bị sai kiểu | Availability toàn app trong denied read, Home crash với null; runtime cao, không mất on-chain funds |
| TL-06 | Creator dùng cực lớn custom legacy periods, contributor fund project đó | Deadline liveness sai; static cao/live reach chưa verify; outsider không đổi immutable terms |
| TL-07 | Creator/reviewer cùng chủ, contributors tin reviewer là identity độc lập | Trust/economic assumptions; source cao, không permission bypass |
| TL-08 | Secret tương lai được nhúng loại asset/VITE ngoài checker | Potential exposure; gap confirmed, leak hiện tại không phát hiện; false negatives vẫn có |
| TL-09 | CI/dev parse crafted SVG/source-map bằng affected tooling | DoS/tool processing risk; lock match cao, visitor reachability chưa established |

## J. Hiệu năng đo thực tế

Chromium headless Linux,390×844, fresh context/cache-disabled;3 cold runs bình thường và3 với CPU4×, latency150ms/down1,6Mbps/up750Kbps. Normal observation3s, slow10s sau navigation. Không Lighthouse score, không đo fieldp75 hay true INP.

| Chỉ số Home | Bình thường | CPU/network chậm |
|---|---:|---:|
| LCP,ms (3runs) |1232 /1196 /860 |3140 /3180 /3052 |
| Median LCP |1196ms |3140ms |
| Sum non-input shifts |0,0545 mỗi run |0,2970 mỗi run |
| Requests trong cửa sổ |53 mỗi run |57 /56 /56 |
| RPC requests |17 |21 /20 /20 |
| Resource transfer có Timing entries |~491,5KB |~491,5KB |

CLS observer ghi tổng non-input shifts; attribution slow chỉ2shifts cách53ms nên cùng session window,0,297 là hợp lệ cho window đó. Không suy rộng thành field CLS của mọi người dùng. Slow LCP element là đoạn giải thích hero. Shift sources footer và home workspace; portal/onboarding/font timing vẫn là root-cause hypothesis, chưa fix theo suy đoán.

Bundle toàn dist1.954.158bytes/80files; entry JS594.838bytes, gzip audit179.675bytes (zlib defaults khác Vite báo182,21KB), CSS182.181bytes/gzip34.045bytes; logo85.830bytes/fav108.030bytes. Browser entry encoded Brotli~174,8KB. Các số raw/gzip/br không được cộng lẫn. 34same-originrequests +2Pinata gateway metadatarequests và17RPC reads normal; không có eth_sendTransaction. Retry/network có thể giải thích số eth_call tăng khi slow; **chưa chứng minh RPC duplicate defect**. readModel nói no polling; ReviewerInvitations recovery60s; không áp dụng số Homepage RPC cho reviewer page.

Ngưỡng good tham chiếu [web.dev CWV](https://web.dev/articles/defining-core-web-vitals-thresholds/) là LCP≤2,5s, CLS≤0,1 và [INP≤200ms](https://web.dev/articles/inp) ở fieldp75. **INP và client route-navigation latency chưa có số đo đáng tin cậy trong lượt này**; task smoke PASS không là INP measurement. Đề nghị profiler + event timing/field telemetry trước optimization interaction. KEEP route splitting; không tăng warning500KB để giả “đã tối ưu”.

## K. Kiến trúc và L. Tests

No rewrite. Global mock storage coupling là lỗi cụ thể TL-01; dense source TL-11 là maintenance. SepoliaEscrow772lines/Create726/Founder497/ProjectContext465 chỉ là refactor candidates, kích thước không tự chứng minh deadcode/performance defect. CSS nhiều lớp cần coverage/profiling trước xóa; unused dependency cần import/build-graph analysis, không suy luận package name rồi remove.

| Check fresh | Kết quả | Phạm vi |
|---|---|---|
| Full frontend Vitest |963/963,87files |Không thêm/xóa/skip tests |
| Bun indexer riêng |25/25,3files |SQLite runtime khác Vitest, CI chạy riêng |
| Foundry |175/175,14suites,0failed/skip |Fuzz512; invariants256×depth64; local simulation, không broadcast |
| tsc lint |PASS |Tên lint là typecheck, không ESLint |
| Build vào /tmp |PASS,80files khớp dist |Vite warning entry>500KB còn hiện |
| Public runtime |PASS |Targeted localAPI/pin/snapshot/canonical stack checks |
| Navigation smoke |PASS |Chromium, externalRPC/IPFS blocked |
| Browser routes +axe |40scenarios+2canonical samples; contrast ở4light page samples |Không full compliance |
| Responsive representative |56checks,0overflow |4routes×7widths×2themes |
| Modal/wallet |6modal states,14wallet bounds |Không actual wallet signature |

969→963 không do lượt audit này xóa test. Historical arithmetic:969−10 HomeActivityReturn old cases +3 rewritten +1 evidence legacy allowlist=963;87files unchanged. Không giữ mọi case unit equivalent: homepageReturn custompush đã bỏ; native history, filter/reload/scroll chuyển browser script; modified-click dựa Link chuẩn chưa có case mới tương đương. Chi tiết [test-count-audit.md](../evidence/demo-navigation-2026-10-12/preview/test-count-audit.md). Đây là coverage tradeoff cần review, không chỉ đổi tên. TL-05 đưa behavior quan trọng vào CI thay vì chạy “đạt số test”.

Test logs có background ECONNREFUSED127.0.0.1:3000 nhưng suite exit0; cần triage fixture noise để không che error quan trọng. Foundry warning không ghi signaturecache ngoài writable root, suites vẫnPASS. Không silently dismiss warnings như evidence protocol an toàn.

Missing high-risk coverage: storage denied/quota/wrongshape; lazy chunk failure; same-route entry/query POP state; delayed content/reordered disclosures; pending wallet account/chain switch/confirmation-unknown UX ởSafari; all invalid form statuses/announcements; axe opened real reviewer/tx panels; metadata/IPFS timeout/inconsistent hash fixtures; throttled CLS regression. Existing contracts test safety rất giá trị, KEEP invariants/adversarial token/receipt/session tests.

## M. Prioritized issue register

Mỗi issue dưới đây giữ đầy đủ current/expected/evidence/impact/root cause/solution/effort/risk/dependencies/verification. Evidence paths tương đối từ `docs/audits/evidence-2026-10-13/`. Severity độc lập upstream advisory ranking.

### TL-01 — P1 — Availability / phục hồi

- **Route/component:** App.tsx; ProjectContext.tsx:29–94; WalletContext.tsx:31–50
- **Current behavior:** Storage bị từ chối làm trang trắng; persisted projects=null làm Home hiện stack trace tiếng Anh.
- **Expected behavior:** Storage không dùng được vẫn đọc được sản phẩm; dữ liệu sai kiểu có fallback an toàn, không tự xóa dữ liệu người dùng.
- **Evidence:** storage-recovery.json; storage-denied.png; storage-null.png
- **Root-cause hypothesis:** Provider global đọc ngoài try, parse không kiểm schema; write effect không guard.
- **Proposed solution:** ADD safe persistence read/write, schema tối thiểu và in-memory fallback; common recovery boundary cho provider và route.
- **Expected benefit:** Phục hồi toàn sản phẩm, không để mock data chặn Sepolia.
- **Implementation effort:** M
- **Regression risk:** M
- **Dependencies:** Wallet/Project providers; không đổi business rules.
- **Verification plan:** Denied read, quota write, JSON lỗi/null/object, reload, Home và Sepolia, lazy import rejection; không auto-clear storage.
- **User impact:** Phục hồi toàn sản phẩm, không để mock data chặn Sepolia.
- **Status/confidence:** xác nhận runtime; cao.

### TL-02 — P2 — Nội dung / tài chính mô phỏng

- **Route/component:** ProjectDetailPage.tsx:303–304,394; FounderDashboardPage.tsx:122,307,476; DashboardPage.tsx:65,361
- **Current behavior:** Demo nói vote trực tiếp on-chain Sepolia, refund tự động sau 3 lần từ chối và contract đã chuyển token; actions thực tế cập nhật localStorage.
- **Expected behavior:** Mỗi action/confirmation nói đúng mô phỏng; không dùng demo legacy làm mô tả deployed protocol.
- **Evidence:** architecture-notes.md; route--founder-projects-opentrace-light.png; ProjectContext.tsx:95+
- **Root-cause hypothesis:** Copy legacy consumer-vote giữ nguyên khi thêm Journey reviewer-based.
- **Proposed solution:** REMOVE khẳng định sai; SIMPLIFY labels thành mô phỏng; giải thích khác biệt với Journey hai reject và withdrawal riêng.
- **Expected benefit:** Người mới hiểu đúng token, nguồn dữ liệu và kết quả thao tác.
- **Implementation effort:** S–M
- **Regression risk:** Thấp nếu copy-only
- **Dependencies:** Chốt glossary và đối chiếu contract; không sửa mock accounting.
- **Verification plan:** Đọc mọi tab/dialog/toast demo; xác minh không đổi call, amounts hoặc trạng thái.
- **User impact:** Người mới hiểu đúng token, nguồn dữ liệu và kết quả thao tác.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-03 — P2 — Accessibility / visual

- **Route/component:** FounderDashboard light status; SepoliaEscrow/canonical project guided status small labels
- **Current behavior:** Chữ 12px xanh ratio 3,65 và cam 3,19; label 12,8px Sepolia ratio 4,35, dưới 4,5.
- **Expected behavior:** Chữ thường đạt WCAG contrast minimum 4,5:1 trong mọi state/theme.
- **Evidence:** browser-routes.json; ảnh founder và sepolia light; axe color-contrast5nodes trong40scenarios, thêm6nodes ở2canonicalprojects
- **Root-cause hypothesis:** Utility colors và card nền được phối mà chưa kiểm ratio của status nhỏ.
- **Proposed solution:** REDESIGN sắc độ status qua token semantic; giữ màu + text/icon, không chỉ màu.
- **Expected benefit:** Đọc trạng thái tài chính trên mobile và low vision rõ hơn.
- **Implementation effort:** S
- **Regression risk:** Thấp
- **Dependencies:** Theme/status CSS; kiểm cả pending/disabled/hover.
- **Verification plan:** Axe light/dark, manual calculated contrast, screenshots 390px; không sửa chỉ để che checker.
- **User impact:** Đọc trạng thái tài chính trên mobile và low vision rõ hơn.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-04 — P2 — Performance / layout stability

- **Route/component:** HomePage, router withPageLoader, AppLayout/Onboarding, initial chunks/fonts
- **Current behavior:** Slow lab LCP 3.052–3.180s; tổng non-input layout shifts 0,297; main JS 594.838 bytes.
- **Expected behavior:** Giảm layout jump và cold load trên cấu hình kiểm thử cố định; hướng tới LCP≤2,5s, CLS≤0,1.
- **Evidence:** performance.json; performance-attribution.json; bundle-audit.json; build.txt
- **Root-cause hypothesis:** Đã đo footer dịch khi lazy page thay loader; shift lớn sau đó của home workspace. Onboarding insertion/font/layout là giả thuyết cần profiler, chưa chốt.
- **Proposed solution:** SIMPLIFY initial rendering cost; giữ shell/loader có kích thước ổn định; điều tra portal/fonts; chỉ split eager dependencies khi trace chứng minh lợi ích.
- **Expected benefit:** Giảm nhảy trang và thời gian người mới thấy nội dung chính.
- **Implementation effort:** M
- **Regression risk:** M
- **Dependencies:** Profile baseline; không bỏ route lazy loading hoặc cảnh báo rủi ro.
- **Verification plan:** 3+ cold runs cùng CPU/network; waterfall/shift source, navigate, font failure, giảm motion; không dùng tăng warning limit làm tối ưu.
- **User impact:** Giảm nhảy trang và thời gian người mới thấy nội dung chính.
- **Status/confidence:** xác nhận lab measurement; cao trong cấu hình đã ghi, root cause chưa chốt.

### TL-05 — P2 — QA / CI

- **Route/component:**  .github/workflows/ci.yml:22–34; frontend/package.json
- **Current behavior:** CI unit/type/build mạnh nhưng không chạy browser history/focus/axe; lint là tsc.
- **Expected behavior:** Critical user journeys và accessibility có regression gate reproducible; kiểm Safari riêng.
- **Evidence:** architecture-notes.md; navigation/browser.json; browser-routes.json
- **Root-cause hypothesis:** Browser scripts tồn tại nhưng chưa tích hợp CI/install/browser fixtures.
- **Proposed solution:** ADD built-app read-only smoke + axe với fixtures deterministic; Chromium trước, WebKit khi có.
- **Expected benefit:** Chặn regression thực tế mà 963 assertions không thấy.
- **Implementation effort:** M
- **Regression risk:** Thấp cho product; M cho flaky CI
- **Dependencies:** Playwright runner; controlled RPC/IPFS fixtures; tách artifact/manual Safari.
- **Verification plan:** CI fail khi Back/scroll/modal/overflow/pagination fixture sai; no on-chain writes; giữ mọi test có giá trị.
- **User impact:** Chặn regression thực tế mà 963 assertions không thấy.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-06 — P2 — Security / deadline legacy

- **Route/component:** MilestoneEscrow.sol:139,273,389; ProjectRegistry.sol:98; registry.ts:69
- **Current behavior:** uint64 timestamp+period bị truncation với period cực lớn; canonical fixed 48h path không bị ảnh hưởng theo source.
- **Expected behavior:** Mọi term được chấp nhận phải có deadline biểu diễn được và đúng thời hạn công bố.
- **Evidence:** security-notes.md SEC-01: với T>1, period=2^64−1 thì deadline=T−1
- **Root-cause hypothesis:** Constructor chỉ kiểm nonzero uint64; explicit downcast bỏ high bits.
- **Proposed solution:** ADD bounds/checks ở frontend và thiết kế contract tương lai SAU phê duyệt riêng; không sửa deployed logic trong batch UI.
- **Expected benefit:** Ngăn legacy custom configuration mất liveness/timeout sớm.
- **Implementation effort:** M cho đề xuất; cao nếu migration
- **Regression risk:** Cao khi đổi contract semantics
- **Dependencies:** Phê duyệt protocol riêng; xác minh deployed immutable config trước đánh giá live risk.
- **Verification plan:** Boundary review/retry max−T và max−T+1; canonical path unchanged; conservation/transition suite.
- **User impact:** Ngăn legacy custom configuration mất liveness/timeout sớm.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-07 — P2 — Security / trust communication

- **Route/component:** guided/model.ts:38; SepoliaCreateProjectPage.tsx:242–264; ReviewCoordinator.sol:467
- **Current behavior:** Nhãn đánh giá độc lập dễ được hiểu là độc lập danh tính; contract chỉ loại creator address, collateral slash timeout.
- **Expected behavior:** Giải thích độc lập quyền/address và giới hạn Sybil/collusion; không hứa staking chứng minh chất lượng.
- **Evidence:** security-notes.md SEC-02; source labels đánh giá độc lập
- **Root-cause hypothesis:** Product vocabulary mạnh hơn đảm bảo có thể kiểm chứng của protocol.
- **Proposed solution:** SIMPLIFY copy bằng một giới hạn tin cậy ngắn, chi tiết theo disclosure; KEEP staking; governance/identity là đề xuất protocol riêng.
- **Expected benefit:** Contributor đánh giá rủi ro đúng trước đóng góp.
- **Implementation effort:** S cho copy; L cho protocol idea
- **Regression risk:** Thấp copy; cao protocol
- **Dependencies:** Đối chiếu contract và disclosure hiện hữu.
- **Verification plan:** Persona contributor/reviewer đọc rõ ai chọn reviewer, stake phạt gì, chất lượng ai xác minh.
- **User impact:** Contributor đánh giá rủi ro đúng trước đóng góp.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-08 — P2 — Security / verification scope

- **Route/component:** scripts/check-public-runtime.ts:8; public build policy
- **Current behavior:** Runtime checker PASS được dùng như no-secrets assurance, nhưng chỉ kiểm một số binding/endpoints và JS assets. Không phát hiện secret leak trong lượt scan này.
- **Expected behavior:** Gate có public-key allowlist và scan toàn distributable; kết luận luôn nói đúng phạm vi.
- **Evidence:** security-notes.md SEC-03; bundle-audit.json:80 files,0 maps,0 limited pattern hits
- **Root-cause hypothesis:** Không có kiểm tra tổng quát các asset formats/VITE credentials; regex luôn có false negatives.
- **Proposed solution:** ADD redacted scanner, public env allowlist và source/public-private boundary checks; không in credential values.
- **Expected benefit:** Giảm khả năng phát hành nhầm secrets và tránh assurance quá mức.
- **Implementation effort:** S–M
- **Regression risk:** Thấp; false positives cần triage
- **Dependencies:** CI/build ownership; không đọc private keys để so sánh.
- **Verification plan:** Synthetic canary trong temp fixture bị chặn; public contract hashes không bị hiểu nhầm secret; báo cáo file/type không value.
- **User impact:** Giảm khả năng phát hành nhầm secrets và tránh assurance quá mức.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-09 — P2 — Dependency / toolchain

- **Route/component:** frontend/bun.lock:256,580,620,732
- **Current behavior:** Audit lock khớp hai high advisories ở sharp0.35.4/source-map-js1.2.1; chưa chứng minh visitor runtime exposure.
- **Expected behavior:** Toolchain phiên bản patched tương thích; tách upstream severity khỏi project reachability.
- **Evidence:** dependency-audit.json; security-notes.md SEC-05; GitHub advisories
- **Root-cause hypothesis:** Wrangler→Miniflare và PostCSS/@tailwindcss/node kéo dependency có advisory.
- **Proposed solution:** ADD maintenance update parent/transitive compatible sau duyệt, kiểm lock/build; không thay framework.
- **Expected benefit:** Giảm rủi ro khi CI/dev xử lý SVG/source map không tin cậy.
- **Implementation effort:** S–M
- **Regression risk:** M build tooling
- **Dependencies:** Fixed sharp≥0.35.5/source-map-js≥1.2.2; verify advisory tại ngày triển khai.
- **Verification plan:** Frozen install, build, type/tests/runtime; trace không thêm affected processing vào browser runtime.
- **User impact:** Giảm rủi ro khi CI/dev xử lý SVG/source map không tin cậy.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-10 — P2 — Accessibility / semantics

- **Route/component:** AppLayout.tsx:22 và năm Sepolia page roots, canonical GuidedProject; LegacyRegistryView.tsx:50
- **Current behavior:** Năm trang Sepolia và2canonical project samples có main lồng main; Legacy detail không có h1, bắt đầu h2 English engineering label.
- **Expected behavior:** Một main landmark; tiêu đề trang mô tả dự án/read-only, heading hierarchy giúp AT định hướng.
- **Evidence:** browser-routes.json main=2; canonical-projects.json nếu có; source <main>; Legacy h1=[]
- **Root-cause hypothesis:** Page containers dùng main dù layout đã sở hữu landmark; legacy technical tree bypass page heading.
- **Proposed solution:** SIMPLIFY inner main thành section/div có label; ADD h1 mô tả legacy project và technical badge riêng.
- **Expected benefit:** Screen reader và beginner xác định vị trí/nhiệm vụ rõ hơn.
- **Implementation effort:** S
- **Regression risk:** Thấp; selectors CSS/tests có thể phụ thuộc tag
- **Dependencies:** Không đổi data source hay read-only guard.
- **Verification plan:** Landmark/headings kiểm browser và screen reader; không tuyên bố WCAG fail chỉ từ thiếu h1; legacy Back/Evidence unchanged.
- **User impact:** Screen reader và beginner xác định vị trí/nhiệm vụ rõ hơn.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-11 — P3 — Maintainability

- **Route/component:** DemoJourneyPage.tsx; ContextualBack.tsx; RouteScrollReset.tsx
- **Current behavior:** Logic navigation/cleanup và markup lớn nén nhiều statements trên một dòng; Journey chỉ12 dòng source.
- **Expected behavior:** Review được lifecycle, state và cleanup bằng cấu trúc rõ; không rewrite framework.
- **Evidence:** architecture-notes.md ARCH-05; source files
- **Root-cause hypothesis:** Implementation gộp layout/control flow để viết nhanh; không có bằng chứng runtime defect từ formatting.
- **Proposed solution:** SIMPLIFY formatting, helper pure có tên; giữ behavior và tests.
- **Expected benefit:** Review bảo mật/navigation ít bỏ sót hơn, diff dễ đọc.
- **Implementation effort:** S
- **Regression risk:** Thấp nếu formatting; M nếu tách behavior
- **Dependencies:** Sau sửa lỗi ưu tiên; no unrelated refactor.
- **Verification plan:** Existing suite/browser unchanged; source diff không thay semantics.
- **User impact:** Review bảo mật/navigation ít bỏ sót hơn, diff dễ đọc.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

### TL-12 — P2 — Content / developer verification CTA

- **Route/component:** HomePage.tsx:70 home-detail-links
- **Current behavior:** Xem hợp đồng mẫu trên Sepolia Etherscan dẫn tới https://sepolia.etherscan.io, không phải trang contract.
- **Expected behavior:** Nút hứa xem hợp đồng dẫn đúng address; nếu chỉ mở explorer thì label nói đúng.
- **Evidence:** Source href và browser DOM CTA; build matches current worktree
- **Root-cause hypothesis:** Link generic placeholder không cập nhật cùng deployment metadata.
- **Proposed solution:** SIMPLIFY label hoặc bind contract URL từ canonical public config; kiểm contract được giải thích là registry/escrow/coordinator.
- **Expected benefit:** Developer và beginner có thể xác minh hành vi mà không tìm address thủ công.
- **Implementation effort:** S
- **Regression risk:** Thấp
- **Dependencies:** Không sửa address/manifests; chọn rõ contract muốn minh họa.
- **Verification plan:** Assert exact /address/{configuredAddress} URL nếu label nói hợp đồng; network Sepolia; external rel safety.
- **User impact:** Developer và beginner có thể xác minh hành vi mà không tìm address thủ công.
- **Status/confidence:** xác nhận source/DOM/control gap; xem giới hạn reachability, không tự suy ra exploit live.

## N. Risks, hypotheses và giới hạn

Không WebKit/real iPhone, VoiceOver, stakeholder/user interviews hoặc field metrics. Không thực hiện full transaction journeys, upload Worker, live governance/economic tests, bytecode-source verification cho mọi deployed instance. Không truy cập secrets để so với bundle. External articles availability không được kiểm lại hôm nay; nguồn restricted vẫn phải được trình bày restricted. State snapshot/date/chain và read-only có nhãn nhưng không được hiểu là live verification.

Hai navigation hypotheses ở G, RPC retry/duplication, portal/font root cause, dead CSS/dependencies và component decomposition là hypotheses/candidates, không số confirmed defects. Optional header hardening và duplicate UI ở O là đề xuất, không security compromise. Công bố chưa cóP0 không có nghĩa bảo đảm tiền an toàn.

## O. WHAT SHOULD BE REMOVED OR SIMPLIFIED?

| Quyết định | Thành phần | Lý do, lợi ích và cách kiểm |
|---|---|---|
| REMOVE | Khẳng định mock đã on-chain/chuyển token/refund tự động | TL-02 xác nhận sai; kiểm copy và action confirmation không đổi protocol |
| SIMPLIFY | Vocabulary Creator/Founder/Milestone/MockUSDC và legacy technical heading | Một nhãn Việt trước, technical alias dưới disclosure; kiểm beginner task và accuracy |
| MERGE, thử nghiệm | Fallback Home button + breadcrumb Home, page context link lặp | Ảnh Sepolia cho2Homecontrols liên tiếp; giữ một đường thoát rõ, không phá nativeBack/deeplink |
| MERGE, thử nghiệm | Demo banner + page intro nhắc mô phỏng nhiều lần | Giữ cảnh báo ngay action và banner concise; không xóa nguy cơ tiền/token chỉ để ngắn |
| REORDER, thử nghiệm | Role entry cho người đã hiểu khỏi Home story dài | Cung cấp shortcut nhỏ; giữ novice flow; đo clicks/time, không nhét thêm CTA cạnh primary |
| SIMPLIFY | Nested card wrappers ở Founder, dense source TL-11 | Giảm chrome/review cost; không bỏ state, milestone criteria, evidence, amounts |
| KEEP | EvidenceHub vs EvidenceViewer | Một cái journalism, một cái bytes/hash on-chain; nhập chung dễ sai trust semantics |
| KEEP | DemoJourney vs ActivityFeed | Historical receipt education khác fake local activity; title/badges không được đánh đồng |
| KEEP | Conditional pagination và bounded wallet menus | Fresh widths không clipping, unit interactions hữu ích; không luôn render disabled empty pagination |
| KEEP | Beginner/Advanced disclosures, legal/risk/testnet notes | Thông tin phức tạp hợp lý với financial task; rút gọn lặp, không che điều kiện |
| ADD sau duyệt | Error recovery, CI browser/axe, compatible header policy | Giải quyết gaps cụ thể; không add feature không có persona/task |

Không đề xuất bỏ reviewer staking, hash checks, receipts, simulator/preview boundaries, approvals hoặc permission confirmation để tiết kiệm click. Không xóa source/tests/styles trong Phase1.

## P. Những phần cần giữ và bước tiếp theo

Giữ native history và entry keys; source/current-vs-historical identity; contract/public config addresses; accounting/staking invariants; gateway session/network/receipt checks; bounded evidence/parser; public/private Worker boundary; lazy routes; original safe external links; risk/legal disclosures. Hướng triển khai nhỏ theo [TRUSTLAUNCH_OPTIMIZATION_ROADMAP.md](TRUSTLAUNCH_OPTIMIZATION_ROADMAP.md).

Phase1 dừng tại báo cáo. Owner review/approve roadmap trước Phase3; không coi báo cáo là authorization sửa contract, source hoặc deploy. Git preservation evidence trong `preservation.json`/`git-after.txt`: source hashes unchanged, HEAD/main unchanged; chỉ docs/audits mới do lượt audit này tạo.
