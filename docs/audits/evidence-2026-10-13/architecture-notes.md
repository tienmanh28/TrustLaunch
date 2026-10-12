# Architecture / inventory audit — 13/10/2026

Phạm vi: static read-only frontend, route graph, CI/test architecture, content tài chính. Không sửa source hoặc chạy blockchain write. Không chạy full suite (agent chính thực hiện). Bằng chứng dòng dưới đây thuộc worktree `homepage-storytelling-2026-10-12`.

## Kiến trúc và inventory tự động

Nguồn router: `frontend/src/app/router.tsx:39-64`. 18 route hữu danh kể cả `/404`, 1 catch-all redirect; toàn bộ page dùng React.lazy + Suspense. Shell AppLayout dùng Header, Sidebar, Footer, GuidedMode, ContextualNavigation, RouteScrollReset, RouteTaskNavigation; App bao WalletProvider (mock), ProjectProvider (mock), ToastProvider ở trên router.

| Route | Persona / nhiệm vụ | Entry → exit | Nguồn / thành phần / actions |
|---|---|---|---|
| `/` | Người mới hiểu escrow và lựa chọn bước đầu | Brand/root → Journey, registry, sources | HomePage, HomeProblemCases, SourceEvidenceModal, HomeProjectDiscovery; nội dung tĩnh + RPC discovery / lịch sử fallback; không write |
| `/research` | Người mới / analyst chọn hồ sơ tham khảo | Sidebar → case detail hoặc demo | ResearchPage; caseStudies tĩnh, filter / source links |
| `/research/:caseId` | Analyst kiểm tra luận điểm và số liệu | research/deep link → research, external source / demo | ResearchDetailPage, SourceLinks, Classification; verifiedPeriod/coverage và source IDs tĩnh; missing case recovery |
| `/explore` | Người thực hành chọn demo | Sidebar Demo → mock project / create | ExplorePage, ProjectContext + MOCK_PROJECTS + localStorage; search/filter, giả lập load/error |
| `/projects/:projectId` | Contributor demo hiểu / góp / vote | Explore/activity/dashboard → founder/demo list | ProjectDetailPage, MilestoneTimeline, DemoEconomics; localStorage mock; contribute/vote simulated |
| `/create` | Creator thực hành tạo project | Sidebar Demo → founder/detail | CreateProjectPage, ProjectContext; mô phỏng field/form/preview/create |
| `/dashboard` | Contributor demo theo dõi / hoàn tiền | Sidebar Demo → mock project | DashboardPage, WalletContext + ProjectContext; votes/refunds/contribution mock |
| `/founder/projects/:projectId` | Creator demo quản lý milestone | mock detail → project/list | FounderDashboardPage; submit proof/open voting/release/terminate local only |
| `/demo/journey` | Người mới đọc lifecycle hoàn chỉnh | Homepage CTA → Project B / Evidence / legacy activity | DemoJourneyPage + journey.ts; receipt historical Project B 03/10/2026, 300/700 Mock USDC; links Etherscan, disclosure giả định refund; read only |
| `/activity` | Người dùng demo đọc nhật ký | Sidebar / journey → mock project | ActivityPage; mock/globalActivities localStorage, URL filters, badge Mô phỏng và Demo Tx |
| `/sepolia` | Developer/legacy user vận hành escrow cấu hình | Header tools / fallback → evidence / registry | SepoliaEscrowPage; SepoliaGateway/RPC/config, wallet session; allowance, contribute, activate, submit/finalize/withdraw/refund hợp lệ theo snapshot |
| `/sepolia/projects` | Contributor tìm project thực | Homepage/sidebar → registry detail | SepoliaProjectsPage, RegistryProjectCard; registry discovery live RPC / historical snapshot, pagination 20, reading state |
| `/sepolia/projects/:projectId` | Contributor/creator/reviewer thực hiện đúng quyền | registry/portfolio/reviewer/deep link → evidence / originating task | SepoliaProjectPage, GuidedProject, lifecycle/reviewer cards, ProjectContextHeader; registry + escrow + coordinator + metadata, guarded wallet writes |
| `/sepolia/reviewer` | Reviewer nhận lời mời, stake, đánh giá | Sidebar → project/evidence | SepoliaReviewerPage, invitations/ReviewLifecycle/ReviewerStakingCards/history; RPC / reviewer discovery + indexer/history config; stake/unstake/accept/decision đúng quyền |
| `/sepolia/dashboard` | Contributor/creator theo dõi ví | Sidebar → project/create | SepoliaDashboardPage; portfolio gateway, configured wallet and historical data fallback; đọc account-based activity |
| `/sepolia/create` | Creator tạo escrow thật trên testnet | Sidebar/portfolio → created project | SepoliaCreateProjectPage, PublicMetadataUpload, WalletDiagnostics, createDraft; metadata HTTPS/IPFS + public pinning backend, registry create write sau validation |
| `/sepolia/evidence` | Reviewer/developer đọc và so hash | project/journey → native Back/fallback project/external | EvidencePage, evidenceViewer, RawEvidenceLink, IPFS retrieval; query metadata chỉ là hints, byte/hash verified riêng; không authorize transaction |
| `/404` | Mọi persona phục hồi URL không tồn tại | catchall/deep link → home/list | NotFoundPage; tĩnh |

Shared: Faucet/TestnetTools thuộc HeaderPopovers; wallet mock khác OnchainWalletControl; toast và Modal; EmptyState/Input/Select/Button; guided beginner/advanced; breadcrumbs/ContextualBack; no separate public docs route. Milestone/contributor/creator/reviewer/staking được đặt trong các page trên, không tạo page giả trong inventory.

## Findings xác nhận từ source

### ARCH-01 — P1 — Global mock storage có thể làm app không render
- Evidence: `frontend/src/App.tsx:12-14`; `features/projects/ProjectContext.tsx:29-75,81-94`; `features/wallet/WalletContext.tsx:31-34,49-50`.
- getItem nằm ngoài try/catch; setItem không được bảo vệ; JSON.parse chỉ kiểm tra syntax, không shape. Provider bọc mọi route kể cả Sepolia và Home.
- Preconditions: browser policy từ chối storage, quota hết hoặc persisted JSON đúng syntax nhưng sai kiểu (`null`, `{}`). Threat: dữ liệu cũ/hỏng hoặc storage unavailable khiến initialization/useProjects consumer throw; đây là lỗi availability, không chứng cứ mất tiền.
- Impact: crash cả sản phẩm vì tính năng mô phỏng; confidence cao từ control-flow, runtime cần agent chính xác nhận.
- Root cause: persistence mock chưa có schema/fallback và đặt global.
- Proposed SIMPLIFY: guarded safe storage read/write + validate minimal schema, fallback in-memory; chỉ mount mock provider khi cần nếu đáng chi phí. Không đổi financial logic.
- Effort M, regression M, dependency wallet/project context; verify security-denied/quota/corrupt/null/wrong shape + reload + Sepolia pages không bị mock hỏng chặn.

### ARCH-02 — P2 — Nội dung tài chính demo mâu thuẫn với nguồn dữ liệu
- Evidence: `ProjectDetailPage.tsx:303-304` “Refund tự động”, 3 lần từ chối; `:394` “trực tiếp on-chain Sepolia”; `FounderDashboardPage.tsx:122,307,476` contract chuyển vào ví; `DashboardPage.tsx:65,361` tiền chuyển về ví. Actions thực tế dùng ProjectContext localStorage (methods từ :104), fake Math.random tx :95-102. AppLayout:23 đã có banner nói không tạo giao dịch; banner không làm các khẳng định ngược trở thành đúng.
- Impact: người mới tưởng vote và release demo là cơ chế deployed, trái Journey hai lần reject / creator withdrawal riêng. Chưa có fund loss: mock không gọi chain.
- Root cause: legacy consumer-vote mock copy tồn tại bên cạnh reviewer-based escrow hiện tại.
- Proposed SIMPLIFY: nhãn mô phỏng tại action/confirmation; thay “on-chain”, “contract đã chuyển” bằng “mô phỏng đã cập nhật”; nói rõ demo legacy không tái tạo deployed rules, giữ disclaimer và Journey chính xác.
- Effort S-M, regression thấp nếu copy-only; verify all demo tabs/modals/toasts và mixed journeys với real Sepolia. Không sửa mô hình mock để ép giống deployed trong Phase 1.

### ARCH-03 — P2 — Browser/a11y/Safari không là CI quality gate
- Evidence `.github/workflows/ci.yml:22-34`: typecheck/scripts/forge build/unit+indexer/build/runtime checks; không có browser job. `frontend/package.json:18` lint chỉ `tsc --noEmit`. Existing browser scripts evidence-hub-browser.cjs / demo-navigation-browser.cjs / mobile-ux-regression.cjs không có CI invocation.
- Impact: 963 tests pass không ngăn CSS overflow/history/focus regressions; local screenshots chưa được automation runner tái lập độc lập.
- Proposed ADD minimal read-only built-app smoke (journey Back/scroll, dialogs, wallet widths, pagination fixtures) + axe critical routes; browser Chromium trước, WebKit khi environment đáp ứng. Không thêm live-chain write CI.
- Effort M; regression thấp, CI flakiness M; prerequisite consistent Playwright installation/mock RPC fixtures; acceptance fail CI on verified key UX regression, separate real-device Safari manual signoff.

### ARCH-04 — P2 — Không có route/app error boundary hữu ích
- Evidence `frontend/src/app/router.tsx:39-64` không errorElement; toàn src không ErrorBoundary/componentDidCatch. Suspense xử lý loading, không chunk rejection hoặc render exceptions.
- Impact: failed lazy chunk sau deployment/offline, malformed state khiến default router error hoặc blank app, không có tiếng Việt / recover reload / user data-preserving escape.
- Proposed ADD common route recovery boundary và top-level provider guard/boundary; không tự clear storage.
- Effort S-M, regression thấp; test rejected dynamic import, render throw, retry/reload, keep uncommitted/source state unaffected. ARCH-01 prevention trước; boundary chỉ là recovery.

### ARCH-05 — P3 — Mã mới nén dày, giảm reviewability của navigation
- Evidence RouteScrollReset.tsx:5-38, ContextualBack.tsx:7-36, DemoJourneyPage.tsx toàn file 12 dòng; nhiều expression/catch/observer/state mutation trên cùng dòng.
- Impact: reviewers khó audit history/session state/cleanup; không xác nhận runtime defect chỉ vì formatting.
- Proposed SIMPLIFY format có tên hàm/biến rõ, tách các phần thuần khi cần; không rewrite router/state framework. Effort S, regression thấp, existing tests unchanged.

## Hypotheses / test gaps (không đếm confirmed defect)
- RouteScrollReset restore details theo ordinal index (`:26`), có thể mở sai disclosure nếu async insertion/reorder; observer seek tối đa 10s gây jumping khi slow RPC/metadata loading. Cần fixture reordered details/delayed content và manual viewport before recommending code change.
- useReadingState lưu theo entry key nhưng useState initializer không re-run khi key đổi mà component còn mounted (ContextualBack:28-36). Cần cùng component transition query PUSH → POP để xác định state bleed; không kết luận chỉ từ source.
- Component quá lớn: SepoliaEscrowPage 772 dòng, CreateProjectPage 726, FounderDashboard 497, ProjectContext 465. Tách transaction/controller và presentation khi maintenance chứng minh lợi ích; kích thước alone không là defect.
- Default connected mock wallet (`WalletContext:40-45`) có vẻ số dư Sepolia nhưng Header labels cần browser xác minh trước khi flag.
- Full test count và test removal historical cần báo cáo agent chính; không xóa/weaken tests. Indexer tests cố ý chạy riêng `test:indexer` trong CI, không phải excluded rồi bỏ quên.

## KEEP / giảm cognitive load
- KEEP browser native history (ContextualBack), allowlisted origins/return destinations và direct-link fallback; không custom stack.
- KEEP route-level lazy loading; không framework rewrite.
- KEEP Journey phân biệt historical snapshot, live state, mock token, hypothetical refund; receipt-backed tests đọc chứng cứ, không pretend verified outcome từ fixture alone.
- KEEP Evidence Viewer byte/hash verification riêng với quality/auth claims; metadata do URL chỉ context hints, không authorize role.
- KEEP Evidence Hub article primary vs official-supporting hierarchy và legal allegation disclaimer.
- KEEP indexer tests riêng vì Bun SQLite, Foundry/financial tests; không nhập thành một giả pass count.
- SIMPLIFY lời giải thích trùng ở breadcrumb objective + page hero + shared demo banner nhưng chỉ sau browser xác định repeated screen height; giữ cảnh báo rủi ro quan trọng.
- MERGE vocabulary Mock USDC/mUSDC, Creator/Founder và “demo” vs historical Sepolia thành glossary/first-use labels; không đổi method/contract names.
- REMOVE khẳng định demo gây hiểu sai (ARCH-02), không tự remove chức năng justified.

## Validation / limits
Static source và CI được đọc, 18 routes inventory; không chạy full frontend suite, không browser access bởi sub-agent, không claim WCAG compliance/security formal audit. Runtime hypotheses chuyển agent chính kiểm chứng. Không sửa contracts/business logic hoặc production, không deploy/commit/push/merge. Chỉ tạo document này.
