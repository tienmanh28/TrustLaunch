# TrustLaunch — R1: kế hoạch phục hồi storage và render failure

**Planning/approval checkpoint · 13/10/2026 · chưa triển khai.** Chỉ TL-01/R1; R2–R10 chưa được cho phép. Đọc [audit](TRUSTLAUNCH_FULL_PRODUCT_AUDIT.md), [roadmap](TRUSTLAUNCH_OPTIMIZATION_ROADMAP.md) và bằng chứng storage; kiểm lại source/worktree hiện tại. Tài liệu này là đề xuất để duyệt, không phải implementation authorization.

## A. Baseline và root cause đã xác minh

Worktree `/home/tienm/blockchain/TrustLaunch/.worktrees/homepage-storytelling-2026-10-12`; branch `ux/homepage-storytelling-2026-10-12`; HEAD `3dee01c7547d85494a6d08f14e54c217b662c46d`; main `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8`. Có28trackedfiles modified cùng các untracked features/scripts/evidence/audits từ trước. Không checkout/stash/reset và không chỉnh chúng.396files source/public/scripts/contracts/test/config được hash cho checkpoint này;389sourcefiles của audit trước vẫn khớp. Không có AGENTS.md trong target worktree qua file search.

Cấu trúc hiện tại:

`main.tsx StrictMode → App → ToastProvider → WalletProvider → ProjectProvider → RouterProvider → AppLayout → lazy page`.

- `ProjectContext.tsx:28,40,52,64`: getItem ở ngoài try. Chỉ JSON.parse được catch; trả parsed value thẳng vào state, không kiểm shape/nested entries.
- `WalletContext.tsx:31`: cùng lỗi; state `null` hoặc sai kiểu vẫn được nhận.
- `ProjectContext.tsx:75–89` và `WalletContext.tsx:49–51`: effects setItem không catch. JSON parse lỗi trả defaults rồi effect ghi lại defaults, có thể **ghi đè raw bị lỗi**; JSON sai shape còn có thể gây lỗi ở consumer.
- `App.tsx:10–15`: providers mock bao quanh mọi route; synchronous read exception xảy ra trước RouterProvider, router boundary không thể cứu provider.
- `router.tsx:28–32`: Suspense chỉ có loading fallback; không errorElement của ứng dụng. Router mặc định hiện error tiếng Anh khi page throw; provider failure bên ngoài router có thể trắng trang.
- Evidence [storage-recovery.json](evidence-2026-10-13/storage-recovery.json): denied read → body rỗng/h1=0; projects=`null` → `Cannot read properties of null (reading 'slice')`, default technical error. Đây là lần tái hiện ở audit trước; checkpoint hiện tại xác nhận source vẫn nguyên byte, không tuyên bố đã chạy lại browser hay suite mới.
- React đang cài giữ lazy rejection trong payload (`react.development.js`, lazyInitializer, status2/throw result). Reset boundary không tự gọi lại import đã reject. R1 không thêm automatic chunk retry/reload.

### Inventory toàn bộ localStorage paths của ứng dụng

| Key | Read | Write | Quyết định R1 |
|---|---|---|---|
| `trustlaunch_projects` | ProjectContext:28 | :76, effect projects | Safe persistence + validator Project[] |
| `trustlaunch_votes` | :40 | :80, effect userVotes | Safe persistence + validator UserVoteRecord[] |
| `trustlaunch_refunds` | :52 | :84, effect userRefunds | Safe persistence + validator UserRefundRecord[] |
| `trustlaunch_activities` | :64 | :88, effect globalActivities | Safe persistence + validator GlobalActivityItem[] |
| `trustlaunch_wallet` | WalletContext:31 | :50, effect wallet | Safe persistence + validator WalletState |
| `trustlaunch-theme` | public/theme-init.js:4 và theme.ts:10; đọc lại khi storage event | theme.ts:30, explicit toggle | Đã guarded read/write, memory preference; giữ nguyên |
| `trustlaunch.presentation` | GuidedMode.tsx:5 | :6, explicit mode change | Đã guarded; giữ nguyên |
| `trustlaunch.onboarding` | GuidedMode.tsx:30 | :32, explicit dismiss | Đã guarded; giữ nguyên |

Không có localStorage writer khác trong production source qua search. `DemoEconomics`/Journey/README chỉ nhắc localStorage trong copy/comments. Các tests/browser scripts có fixture keys và clear/remove phục vụ QA, không là application persistence paths; không chạy các script blockchain-writing trong R1.

`sessionStorage` riêng: RouteScrollReset reading metadata; ContextualBack entry-state; Sepolia createDraft; blockchain/readCache display hints. Không chuyển chúng sang localStorage, không sửa transaction/session/cache logic trong R1. localStorage bị denied không được ảnh hưởng những miền này. Denial của cả sessionStorage là test/coverage riêng: đặc biệt readCache có `typeof sessionStorage` trước try; không hứa mọi sessionStorage failure đã được R1 xử lý. Nếu kiểm thử tìm blocker ngoài5mockkeys, báo cáo trước mở rộng phạm vi.

## B. Thiết kế kỹ thuật tối thiểu

### 1. Helper persistence dùng chung, giữ state/mutators hiện tại

Thêm helper/hook nhỏ cho5mockkeys, không thêm thư viện schema, không state-management rewrite, không đổi provider placement hoặc API của mutators.

- Pure loader trả `initialValue`, mode/reason và raw baseline riêng trong memory. Toàn bộ access tới `window.localStorage` getter/getItem nằm trong try; không probe bằng set/remove dummy key.
- Một hook dùng React useState cho value như hiện tại; setter giữ đúng `Dispatch<SetStateAction<T>>`. Mutators contribute/vote/release/refund/create và wallet setters không thay đổi thân hàm, sequencing hoặc financial calculations. Effects persistence là phần duy nhất thay đổi.
- Ref giữ baseline/last-success value, mode và write lock; không setItem trong render, initializer, functional state updater hoặc cleanup. Effects có dependencies ổn định; StrictMode không làm lặp failed write hoặc toast.
- Status đưa ra qua context metadata riêng, **không chèn vào WalletState/Project JSON**. Các consumers cũ và providers dùng độc lập trong tests vẫn hoạt động; không bắt buộc thêm parent provider mới.

### 2. Chính sách đọc/ghi theo từng key

| Trạng thái đọc | State hiển thị | Cho phép ghi |
|---|---|---|
| getItem trả `null` — key thực sự chưa có | Defaults hiện hữu | Được initialize một lần sau mount nếu vẫn chưa có key; giữ first-run persistence |
| JSON + shape hợp lệ, fields được nhận biết | Parsed state nguyên giá trị | Không rewrite khi mount; ghi khi value thay đổi |
| Read getter/getItem throw | Defaults trong memory | Khóa ghi key cho hết lifetime provider; chưa biết raw nên tuyệt đối không overwrite |
| Raw là chuỗi rỗng, malformed JSON, JSON `null`, primitive hoặc wrong shape | Defaults trong memory | Khóa ghi; giữ raw nguyên byte |
| Schema/enum/extra-field chưa nhận biết hoặc nested entry sai | Defaults trong memory | Khóa ghi; không lọc bỏ entries, không tự migrate/normalize |

Mỗi key có write lock độc lập: lỗi activities không xóa projects/wallet hợp lệ. Những dữ liệu fallback cần hiển thị rõ là dữ liệu mẫu tạm, không coi là khôi phục dữ liệu của người dùng. Không kiểm/sửa cross-key financial consistency trong R1; hạn chế này được nêu tại D. Defaults được tạo mới cho mỗi mount để không mutate checked-in mock fixtures.

**Trước một write hợp lệ:** serialize trong try; đọc lại key và so raw với baseline của lần đọc/write thành công trước. Nếu raw thay đổi bởi tab khác hoặc schema lạ được chèn sau mount, ngừng ghi key với reason `external-change`, giữ state hiện tại trong memory; không ghi đè dữ liệu mới. Nếu raw bằng baseline, gọi setItem một lần rồi cập nhật baseline sau success. Đây là guard chống overwrite thông thường, không atomic compare-and-swap.

**Nếu serialize/read/setItem thất bại:** giữ state hiện tại, khóa ghi key bằng ref ngay trong attempt đó, phát status một lần; những renders/actions sau không thử ghi lại key. Không timers, retries, storage-change auto-resume hoặc rollback writes. QuotaExceeded và SecurityError đều chuyển memory-only. Không log raw values hoặc error.stack có thể chứa dữ liệu.

Khi reload, loader kiểm lại dữ liệu hiện có. Raw vẫn lỗi → fallback memory/lock lại; nếu browser/user đã sửa bên ngoài thành hợp lệ → đọc dữ liệu đã sửa. Không tự merge memory chưa lưu với storage được sửa. Không có “reset dữ liệu”, restore-defaults, import/export/migration hoặc “bật lưu lại” trong R1.

### 3. Validation chính xác nhưng không thay financial rules

Giữ bare JSON format và key names hiện tại; không thêm version envelope khiến dữ liệu cũ mất tương thích. Validators nhận `unknown`, trả guard/result, không type-cast rồi dùng methods trên dữ liệu chưa kiểm. Không `Object.assign`/spread raw chưa validate; unknown/`__proto__` properties bị coi unsupported và khóa ghi.

| Dataset | Shape cần kiểm |
|---|---|
| WalletState | Object khác null/array; booleans isConnected/isCorrectNetwork; strings address/network; finite numbers balanceUSDC/balanceETH |
| Project[] | Array, mọi entry là object; mọi required string/number/enum của `types/index.ts`; milestones/documents/activities là arrays được kiểm recursive; optional strings và amounts kiểm nếu có |
| Milestone/proof/voting | Required id/order/title/description/deadline/releasePercentage/amountUSDC/status; proof object có summary,deliverables[{label,url}],submittedAt, optional notes; voting có votesFor/votesAgainst/totalVoters/quorumPercentage/endsAt, optional FOR/AGAINST |
| Documents | id/title/fileSize/updatedAt/url strings; type WHITEPAPER/AUDIT/SPEC/LEGAL |
| ProjectActivityEvent[] | id/type/titleVi/description/timestamp/txHash/actorAddress; optional finite amountUSDC; CONFIRMED/PENDING/REVERTED; GlobalActivity thêm projectId/projectTitle |
| Votes/refunds | Tất cả required fields trong UserVoteRecord/UserRefundRecord; choice/status enums đúng; weights/eligibleRefund finite; optional claimTxHash string |

Enums lấy đúng existing union: project FUNDING/IN_PROGRESS/VOTING/COMPLETED/TERMINATED; milestone NOT_STARTED/IN_PROGRESS/VOTING/APPROVED/REJECTED/RELEASED; activity type từ ActivityEventType; vote status ACTIVE/PASSED/REJECTED; refund AVAILABLE/CLAIMED; category union6giá trị hiện tại.

Không coercion `Number`/`String`, không rounding/clamp, không cân lại amounts/totals, không kiểm sum percentages/quorum logic hay sửa trạng thái. Các numeric fields kiểm `typeof number && Number.isFinite`; không áp thêm financial bounds trong batch này. `daysRemaining` có thể âm nếu legacy state như vậy; timestamp là string, không bắt ISO vì mock dùng “Vừa xong”. Mock address/hash/URL fields kiểm shape string theo model, không áp on-chain authorization hoặc viem address checks mới. Empty arrays hợp lệ; optional field absent hợp lệ; optional field `null`/sai type không hợp lệ. Một nested entry hỏng thì **khóa cả key**, không salvage một phần rồi ghi đè raw.

Unknown fields dù required shape còn đọc được cũng khóa ghi và fallback để không mất schema tương lai khi mutator spread/rebuild. Đây là lựa chọn bảo thủ: dữ liệu vẫn tồn tại, nhưng UI có thể dùng mẫu thay dữ liệu cũ chưa hỗ trợ. Compatibility fixtures phải chứng minh toàn bộ checked-in mocks và output của mutators hiện tại được nhận đúng.

### 4. UI tiếng Việt cho memory-only

Thêm `DemoPersistenceNotice` trong AppLayout, bên trong main, không modal/focus trap, không thay route/history. Component tổng hợp metadata từ Wallet/Project contexts; một notice, không spam toast. Healthy state không render notice. Status text dùng live polite khi failure mới phát sinh; không auto focus/scroll hoặc remount providers.

- Denied read: “Không thể đọc dữ liệu mô phỏng đã lưu. Ứng dụng đang dùng dữ liệu mẫu trong bộ nhớ; các thay đổi ở phần này sẽ không được lưu sau khi tải lại.”
- Invalid/unknown: “Một phần dữ liệu mô phỏng đã lưu chưa thể đọc an toàn. Dữ liệu gốc được giữ nguyên; phần bị ảnh hưởng đang dùng dữ liệu mẫu tạm thời.”
- Write/quota: “Không thể lưu một phần thay đổi mô phỏng. Thay đổi ở phần này chỉ còn trong bộ nhớ và có thể mất khi tải lại trang.”
- External change: “Dữ liệu mô phỏng đã thay đổi ở một tab khác. Trang này tạm ngừng lưu phần bị ảnh hưởng để giữ dữ liệu mới.”
- Chi tiết có thể chỉ liệt kê “Dự án / Ví mô phỏng / Lịch sử biểu quyết / Hoàn tiền / Hoạt động”, không raw key data. Trên Sepolia thêm “Giới hạn lưu dữ liệu mô phỏng không thay đổi kết nối ví hoặc thao tác Sepolia.” Không hứa Sepolia/RPC luôn online.

Notice không tự reload, không có nút reset/clear hoặc re-enable-save. Người dùng vẫn thao tác mock bình thường trong memory; nhãn chỉ giải thích durability, không thay action success/amount logic.

### 5. Render/lazy failure recovery theo hai tầng

**App boundary:** class ErrorBoundary tĩnh ở App bọc cả Toast/Wallet/Project/Router. Không dùng wallet/project/router hooks để render fallback. Catches descendants render/lifecycle errors; không coi boundary là thay thế safe read/write. App initialization/source import hoặc event-handler/promise errors ngoài render không được boundary này bao phủ.

**Router errorElement:** root route cho layout errors và mỗi child route cho page render/lazy rejection. Child fallback nằm trong Outlet để layout/providers còn mounted, normal route navigation không đổi identity. Dùng errorElement có sẵn của router thay viết custom navigation stack hoặc page retry framework. Giữ lazy declarations/Suspense/history initialization hiện hữu. Fallback tĩnh import từ recovery module, không lazy.

**UI:** “Không thể mở nội dung này. Kết nối có thể đang gián đoạn hoặc trang gặp lỗi. Bạn có thể chuyển sang trang khác hoặc tải lại khi sẵn sàng.” Các đích nội bộ cố định: Trang chủ `/`, Nghiên cứu `/research`, Dự án Sepolia `/sepolia/projects`. Child fallback dùng router links để giữ healthy providers; outer-app fallback dùng ordinary anchors vì RouterProvider có thể chưa mount. Không redirect tự động, không dùng error URL/query để tạo link.

“Tải lại trang” là thao tác explicit `window.location.reload()`. Trước khi người dùng chọn luôn nói: “Thay đổi chưa lưu trong bộ nhớ có thể mất khi tải lại. Thao tác này không xóa dữ liệu đã lưu.” Không nút “Thử lại” chỉ reset same rejected React.lazy, không reload loop hay cache-busting imports. Không reset actual wallet session, clear draft/sessionStorage hoặc resend giao dịch. Reload tự nó có thể mất unsent in-memory fields; UI không hứa giữ được memory sau reload.

## C. Exact file plan và phân loại

Tất cả đường dẫn dưới `frontend/`. Danh sách là allowlist triển khai sau duyệt; nếu cần file ngoài danh sách, giải thích trước mở rộng. Không sửa files chỉ để formatting.

| File | Loại | Thay đổi dự kiến |
|---|---|---|
| `src/features/persistence/safePersistence.ts` (mới) | Required fix + defensive guard | Loader, per-key state machine, baseline/write guard, reason/status types; không delete API |
| `src/features/persistence/useSafePersistedState.ts` (mới) | Required fix | Value hook + effect persistence/ref lock, setter semantics nguyên vẹn |
| `src/features/projects/persistedProjectState.ts` (mới) | Required fix | Validators4datasets và nested models, compatibility với fixtures/mutators |
| `src/features/wallet/WalletContext.tsx` | Required fix | Wallet guard và safe persistence; context status ngoài WalletState; giữ mọi wallet method |
| `src/features/projects/ProjectContext.tsx` | Required fix | Thay4 init/effect pairs bằng hook; aggregate statuses; giữ toàn bộ mutator bodies |
| `src/features/persistence/DemoPersistenceNotice.tsx` (mới) | Required recovery UI | Summary tiếng Việt, không toast loop/delete/retry |
| `src/components/layout/AppLayout.tsx` | Required recovery UI | Render notice; không đổi route/sidebar/disclosure/scroll logic |
| `src/components/feedback/Recovery.tsx` (mới) | Defensive guard | AppErrorBoundary, shared fallback và RouteErrorRecovery; không log raw exception |
| `src/App.tsx` | Defensive guard | Bọc provider tree bằng AppErrorBoundary, giữ order/placement hiện tại |
| `src/app/router.tsx` | Defensive guard | Root/child errorElement; không đổi paths/lazy/native history |
| `src/features/persistence/safePersistence.test.ts` (mới) | Test | Loader/write/lock/raw preservation, concurrency check và getter denial |
| `src/features/projects/persistedProjectState.test.ts` (mới) | Test | Full shape matrix/nested/unknown và mutation-output compatibility |
| `src/features/persistence/MockPersistence.test.tsx` (mới) | Test | Real Wallet/Project providers, normal/memory states/StrictMode/notice |
| `src/components/feedback/Recovery.test.tsx` (mới) | Test | Outer provider throw, root/child recovery, lazy rejection, fixed links/manual reload |
| `scripts/r1-recovery-browser.cjs` (mới) | Test | Built-app storage faults, chunk failure/restore/navigation; no chain writes |

**15files planned:10sourcefiles +4unit/integration testfiles +1browser testscript.** `persistedProjectState.ts` có pure validators; wallet guard nhỏ ở WalletContext hoặc private helper trong hook config, không thêm standalone wallet-model refactor.

**Optional refactors: không chấp nhận trong R1.** Không chuyển mock providers xuống một route subtree (sẽ làm state reset/navigation phức tạp); không Redux/Zod migration, format tất cả navigation/Journey, thay storage schema/key hoặc consolidate financial models. Không sửa `types/index.ts`, mocks, Home/Research page content, CSS/theme, package/lock, CI, contracts/blockchain modules. Có thể dùng existing UI classes cho notices/fallback; nếu cần CSS riêng mới phải nêu trước, không gộp R3.

## D. Bảo toàn dữ liệu: cam kết và giới hạn

**Cam kết ứng dụng:** không removeItem/clear/migration, không copy raw sang backup key, không ghi defaults vào key đọc lỗi/invalid/unknown. Không rewrite valid JSON khi mount. Raw lỗi vẫn nguyên byte sau actions/navigation/remount/reload. Khi read denied không biết raw thì không thử write. Invalid nested entry khóa whole key. External raw khác baseline thì khóa key trước write. Quota failed attempt không được retry tự động trong lifetime instance.

**Giới hạn phải nói đúng:**

1. Memory state không sống qua reload/close/tab discard; recovery UI báo trước. Reload một action đang chờ không được hiểu là safe resend.
2. localStorage không transaction nhiều key. Một mock action có thể write thành công keyA rồi quota ởkeyB; R1 ngừng keyB, không rollbackA hoặc đổi calculations. Không hứa all-or-nothing mock snapshot/durable accounting; là behavior limitation có sẵn, không sửa thành financial redesign trong batch này.
3. Fallback từng key có thể đi cùng datasets hợp lệ của key khác. Không tự tái xây cross-key references/refund balances; UI chỉ mô phỏng và notice liệt kê phần tạm. Nếu cần snapshot/cohort persistence atomic hơn, đó là scope riêng sau review.
4. Read-before-write chỉ phát hiện thay đổi trước check; tab khác có thể ghi giữa check và setItem. Không hứa khóa liên tab tuyệt đối. Không overwrite khi thay đổi đã quan sát được.
5. Site code không thể bảo đảm browser eviction, user/devtools/external-tab deletion không xảy ra. Khi browser getter denied, không thể chứng minh raw hiện có là gì; code cam kết không write/delete nó.
6. Validators có thể từ chối schema legacy/future hợp lệ ngoài model nhận biết; giữ raw, không salvage. Không tự thêm nhận biết schema bằng đoán/coercion.
7. sessionStorage corruption/denial, RPC/IPFS outages, wallet-extension faults và initial JS entry download failure là miền riêng; không kết luận R1 xử lý mọi lỗi sản phẩm.

## E. Deterministic test design

Tests dùng isolated storage fake với raw map, method/getter spies và write-attempt counters; seed bằng adapter test trước fault injection. Không clear storage thật, không reads network thật, không eth_send*/wallet_send*/pin upload. Restore spies/globals giữa cases. Provider tests render StrictMode và unmount/remount; browser chạy built app local với fixed RPC/IPFS read fixtures.

| ID | Fixture / trigger | Assertions bắt buộc |
|---|---|---|
| R1-T01 | Getter localStorage throw SecurityError; riêng getItem throw, cho từng5key | Provider init không throw; defaults accessible; affected key zero writes/deletes; Home/Research/Sepolia headings available |
| R1-T02 | Valid saved JSON rồi setItem throw QuotaExceededError khi state change; thêm first-run missing key write quota | Memory state cập nhật đúng; failed key raw không đổi;1failed attempt dù nhiều action/render/StrictMode; notice stable; không retry khi navigate |
| R1-T03 | Raw `''`, `'{'`, `'not-json'` | Defaults memory; raw byte-identical;zero writes vào invalid key sau mount/action/reload;empty raw không bị coi missing |
| R1-T04 | JSON `'null'` từng key; primitive bool/number/string | Guard fail, không `.slice/.map/.find` crash; raw giữ nguyên |
| R1-T05 | Wallet array/object thiếu bool; datasets{} thay[]; array[null]/[1]/[{}] | Fail toàn key; no salvage/write;unknown top fields/version envelope freeze |
| R1-T06 | Project milestones=null; milestone thiếu amount; proof.deliverables=[null]; voting weight string; document wrong enum; activities missing actor; nested extra fields | Recursive validator reject;homepage/detail/dashboard không crash; raw preserved |
| R1-T07 | Vote/refund/activity wrong enum/optional null; number1e400; hợp lệ empty[]/optional absent | Invalid freeze; hợp lệ không bị thay defaults; no coercion/rounding |
| R1-T08 | Valid legacy fixtures đúng bytes có whitespace; mount không action | Values deep-equal persisted; no initial rewrite; all checked-in mocks accepted |
| R1-T09 | Missing key rồi tab khác chèn JSON trước first write; valid key rồi raw đổi sau mount | Baseline mismatch khóa write; không clobber external bytes, notice đúng; không auto-resume |
| R1-T10 | Invalid/denied persists qua remount/reload; sau đó fixture sửa storage và fault gỡ ởnew mount | Trước raw unchanged/fallback; sau đọc repaired data; không tự merge memory cũ/writedefaults |
| R1-T11 | Normal mock connect/disconnect/network/faucet/deduct/refund; contribute/vote/proof/open/release/terminate/claim/create | Public method behavior/amounts/status/returns như baseline; changes persist rồi reload đúng; seeded Date/random; không sửa arithmetic/state updater sequencing |
| R1-T12 | Child `React.lazy` rejected controlled promise + page render throw; actual built chunk abort | Vietnamese error, no developerstack; AppLayout/providers giữ; link sang healthy route hoạt động;manualreload only; không cached-lazy retry loop |
| R1-T13 | Provider descendant throw + layout/root route throw | App/root fallback không cần failed hooks; destinations cố định;reload warning/no storage clear;boundary không send transaction |
| R1-T14 | Home/Research/Sepolia under denied/corrupt/quota | Main content readable; Sepolia wallet/RPCread boundary nguyên; mock wallet default không cấp ví thật; `eth_send*` count0 |
| R1-T15 | Journey→B→Evidence Back; Activity→Project→Founder; Back/Forward/reload, filter/disclosure/scroll | Native order/entry keys nguyên; healthy and memory-only; existing tolerance≤3px với deterministic content;notice không remount providers |
| R1-T16 |390px light/dark notice/fallback, keyboard/tab/status/reduced motion | Không overflow/clipping; accessible text/links;no focus hijack; existing wallet/popover/pagination regression smoke vẫnPASS |

R1-T11 là characterization, không giả vờ sửa business bugs: nếu baseline mutator return có existing async-state caveat, test trước/sau phải ghi đúng và giữ nguyên, không chỉnh calculation cho test PASS. Tests focused đặc biệt khẳng định **raw byte preservation** và **failed attempt count**, không chỉ “không throw”.

Gates sau implementation được duyệt: focused new tests → full `npm test` (baseline963/87files, count tăng theo cases thực, không ép số) → `npm run test:indexer` → `npm run lint` → build + `check:public-runtime` → built-app browser R1 và existing navigation regression. Foundry không đổi source;175/175 audit trước là baseline, rerun nếu có reason/new concern, không broadcast. Không đổi CI/browser dependencies trong R1; dùng runner hiện có, báo WebKit/iPhone availability thật. Không deploy để chạy QA.

## F. Regression risk và trước/sau

| Before | After được mong đợi | Risk/guard |
|---|---|---|
| Denied read chặn toàn app | Safe fallback, normal routes đọc được | Guard cả getter/getItem;root boundary không thay safe persistence |
| Bad JSON trảdefault rồi autosave overwrite | Raw giữ nguyên, affected key memory-only | Lock trước mount effect;StrictMode/raw-preservation tests |
| null/wrong nested entry làm consumer crash | Reject whole key trước consumer, dùng sample state | Validators compatibility + no financial transformations |
| Quota effect throw/crash | Value còn memory, affected key stop writes | Ref-lock đặt ngay; không timer/effect retry cycle |
| Lazy rejection technical error | Scoped Vietnamese fallback và explicit exits/reload | Child/root errorElement;cached rejection không reset-only retry |
| Normal persistence/mutators | Normal behavior/persisted format giữ | No mutator-body diff;characterization tests |

Risk tổng thể **M**: chủ yếu validator false rejection, effect/state scheduling, route error boundary scope và notice ảnh hưởng scroll. Giảm bằng hooks stable, exact native setter semantics, không sửa handlers/router stack, và failure/navigation fixtures. Không bắt đầu các refactor/UX copy khác để “tiện sửa”.

## G. Acceptance criteria trước kết thúc R1

1. Tất cả fault fixtures localStorage không làm Home/Research/Sepolia crash;5key errors có notice đúng và memory fallback.
2. Invalid/unknown/unreadable key không bao giờ write defaults/delete; raw tồn tại giữ byte sau interactions/reload. Valid key không rewrite mount; missing key initialize safely.
3. Failed write có tối đa1attempt per affected instance; subsequent effects/actions không retry; healthy keys giữ normal behavior.
4. Recursive validators nhận toàn bộ mock schemas/output hiện tại; reject null/wrongshape/nonfinite/unknown, không cast/coerce hoặc sửa số.
5. Root và page errors có Vietnamese recovery và fixed safe destinations;manualreload báo mất unsaved memory, không clear/resend/auto-loop.
6. Actual Sepolia connection/session/permissions/financial logic, contracts/manifests/addresses không đổi; no chainwrites trongQA.
7. Navigation/scroll/disclosure/filter/wallet dropdown/pagination regressions không xuất hiện trong relevant read-only checks; healthy providers không remount do notice/route recovery.
8. No source/test deletions đểPASS; focused/full/type/build/runtime và browser results ghi rõ limits. WebKit/realdevice chưa có thì không claim tested.
9. Diff chỉ allowlist R1, preserve existing dirtychanges; nếu scope ngoài list cần chủ dự án duyệt trước. No commit/push/merge/deploy tự động.

## H. Git safety status và điểm dừng

Checkpoint này chỉ tạo `docs/audits/TRUSTLAUNCH_R1_IMPLEMENTATION_PLAN.md`; không thay audit/roadmap cũ hoặc application source. Branch/HEAD/main giữ nguyên như A; git diff --check sạch. Không chạy lại suites/build/browser hôm nay vì nhiệm vụ là planning, không lấy historical PASS làm current rerun.

Sau kế hoạch chi tiết này, **chờ explicit approval triển khai R1**. Approval nếu có chỉ áp dụng R1/files/tests được mô tả, không tự cho phép R2–R10, commit/push/merge/deploy hay contract/transaction changes.
