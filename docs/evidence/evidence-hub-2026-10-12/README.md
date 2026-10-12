# TrustLaunch — Editorial Evidence Hub

Ngày kiểm tra: 12/10/2026. Worktree: `.worktrees/homepage-storytelling-2026-10-12`.

## A. Source audit

Inventory gồm ba case: Evolved Apes, Baller Ape Club, AnubisDAO. Có 10 nguồn retained (9 HTML và 1 PDF). Không thêm case hoặc tự suy luận kết quả xét xử mới.

| Case | URL chính cũ | Bài đọc được chọn | Tính liên quan / kết quả kiểm tra |
| --- | --- | --- | --- |
| Evolved Apes | [DOJ SDNY](https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam) | [Decrypt — Jason Nelson, 07/06/2024](https://decrypt.co/234302/evolved-apes-nft-game-ethereum-crypto-rug-pull) | Nói trực tiếp về cáo buộc liên quan tới lời hứa làm game và tiền bán NFT. DOJ trả 403 Access Denied trong Chromium; Decrypt HTTP 200, nội dung bài và byline đọc được, không thấy hard paywall/login gate trong môi trường kiểm tra. |
| Baller Ape Club | [DOJ Criminal Division](https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan) | [VnExpress — Lưu Quý, 01/07/2022](https://vnexpress.net/mot-nguoi-viet-bi-cao-buoc-lua-dao-nft-tai-my-4482660.html) | Bài tiếng Việt trực tiếp về Baller Ape Club và khoản tiền bị cáo buộc khoảng 2,6 triệu USD; đối chiếu phần Baller Ape trong DOJ. Hai trang DOJ trả 403; VnExpress HTTP 200, đọc được bài và byline, không thấy hard paywall/login gate. |
| AnubisDAO | [Chainalysis](https://www.chainalysis.com/blog/2021-crypto-scam-revenues/) | [Decrypt — Tim Hakki, 31/10/2021](https://decrypt.co/84924/anubisdao-investors-lose-60-million-in-alleged-rug-pull) | Bài tập trung vào AnubisDAO, tiền rời liquidity pool khoảng 20 giờ sau khi bắt đầu bán token. Decrypt và Chainalysis HTTP 200, đọc được phần liên quan, không thấy hard paywall/login gate. Giữ Chainalysis để đối chiếu phân tích dòng tiền. |

### Metadata / classification

Tiêu đề bài đầy đủ và URL từng nguồn được lưu trong `frontend/src/pages/HomePage/evidenceSources.ts`. Tên nhà xuất bản không được dùng để giả lập logo. Author/date chỉ lấy từ nội dung/byline hoặc metadata đã đối chiếu, không suy luận từ URL.

| Source ID | Publisher / author | Ngày công bố | Classification | Trạng thái kiểm tra |
| --- | --- | --- | --- | --- |
| evolved-decrypt | Decrypt / Jason Nelson | 07/06/2024 | Báo chí, không phải hồ sơ tòa | Đọc được trong Chromium mobile viewport |
| evolved-art | The Art Newspaper / Riah Pryor | 14/06/2024 | Báo chí | Đọc được; hỗ trợ đối chiếu lời hứa game và cáo trạng |
| evolved-coindesk | CoinDesk / Sam Reynolds | 06/06/2024 | Báo chí | Đọc được; nguồn đối chiếu bổ sung |
| evolved-doj | DOJ SDNY | 06/06/2024 | Thông báo chính thức | Nội dung đối chiếu qua công cụ nghiên cứu, browser 403 |
| evolved-indictment | DOJ / hồ sơ tòa án | Chưa xác định | Cáo trạng PDF | Công cụ nghiên cứu nhận PDF 9 trang, liên kết từ DOJ; chưa xác minh đọc PDF bằng browser/iPhone. Không gắn nhãn đọc được |
| baller-vnexpress | VnExpress / Lưu Quý | 01/07/2022 | Báo chí | Đọc được; bản tiếng Việt được ưu tiên |
| baller-doj | DOJ Criminal Division | Chưa xác định | Trang thông tin vụ án | Browser 403; trang có nội dung nhiều vụ án, không dùng kết quả các vụ khác để kết luận Baller Ape Club |
| baller-opa | DOJ Office of Public Affairs | 30/06/2022 | Thông báo chính thức | Browser 403; công cụ nghiên cứu đọc được phần cáo buộc Baller Ape Club |
| anubis-decrypt | Decrypt / Tim Hakki | 31/10/2021 | Báo chí | Đọc được; bài tập trung vào case |
| anubis-chainalysis | Chainalysis / Chainalysis Team | 16/12/2021 | Phân tích blockchain | Đọc được; tiêu đề h1 khác tiêu đề rút gọn trước đây, đã sửa metadata |

Đối chiếu nội dung, title, author, date và URL cuối cùng; HTTP 200 đơn lẻ không được coi là xác minh. Browser audit lưu `finalUrl`, headline, case mentions, denial/subscription signals và metadata. Kết luận là kết quả nghiên cứu thủ công phối hợp browser và công cụ nghiên cứu, không tự gắn nhãn theo status code.

Không thấy redirect ở 9 URL HTML đã kiểm tra. Riêng Chainalysis đặt canonical metadata tới `/blog/2022-crypto-scam-revenue/` dù URL đang đọc là `/blog/2021-crypto-scam-revenues/`; không tự chuyển sang canonical chưa kiểm tra. Không có nguồn retained không liên quan hoặc trùng URL. Các nguồn DOJ bị giới hạn đã được chuyển khỏi CTA đọc chính. PDF được giữ như tài liệu tùy chọn với trạng thái chưa xác minh, không được coi là fallback đảm bảo hoạt động.

Tóm tắt lịch sử hai vụ NFT vẫn quy thuộc cáo buộc DOJ; không gọi các bị can là đã bị kết tội. AnubisDAO được trình bày là phân tích dòng tiền/báo chí, không tự xác định thủ phạm hoặc phán quyết. Không xác nhận tình trạng xét xử hiện tại.

## B. UX implementation

Files của task này:

- `frontend/src/pages/HomePage/evidenceSources.ts` (mới): sourceId/caseId, publisher, headline, author/date tùy chọn, URL, sourceType, summary, relevantClaims, accessStatus, checkedAt, verificationMethod, accessNote.
- `frontend/src/pages/HomePage/homepageCases.ts`: narrative tách khỏi nguồn, có primarySourceId, promise và claimIds; giữ story, lesson, evidenceSummary, legalContext.
- `frontend/src/pages/HomePage/SourceEvidenceModal.tsx`: reader với header/category/date, nội dung case, lời hứa/ghi nhận/bài học, disclaimer, bài đọc chính và các source cards bổ trợ; CTA cố định ở footer, safe external attributes; không còn URL thô oversized hoặc blanket “nguồn thay thế đã xác minh”.
- `frontend/src/pages/HomePage/evidence-hub.css` (mới): token-based editorial cards, typography, safe-area/dynamic viewport, body scrolling, sticky footer, responsive và reduced motion.
- `frontend/src/pages/HomePage/HomeProblemCases.tsx`: hiện publisher/date bài đọc chính trên case card; giữ nút “Xem nguồn” và luồng mở modal.
- `frontend/src/pages/HomePage/home-storytelling.css`: bỏ CSS reader cũ đã được thay thế; phần homepage còn lại giữ nguyên.
- `frontend/src/components/ui/Modal.tsx`: bổ sung portal mode tùy chọn, chỉ bật cho Evidence Hub; isolate background bằng inert và fixed body, lưu/khôi phục body styles, scroll và focus; ARIA description, header min-width, close button không co; data slots để style scoped. Các confirmation/transaction modal cũ vẫn dùng inline mode, không thay callbacks.
- `frontend/src/pages/HomePage/SourceEvidenceModal.test.tsx`: regression tests mở/đóng, CTA/source classification/metadata fallback, restricted-source fallback, external attributes, body/inert restoration và inline modal compatibility.
- `frontend/scripts/evidence-hub-browser.cjs` (mới): browser QA reproducible.
- `docs/evidence/evidence-hub-2026-10-12/`: nguồn audit, screenshots, validation logs và Git safety evidence.

## C. Design reasoning

Reader text-first để tập trung vào nội dung thật; không dùng ảnh bài báo giả, logo giả hoặc ảnh không liên quan. Hệ thống phân cấp rõ: câu chuyện → điều nguồn ghi nhận → phạm vi pháp lý → bài đọc chính → nguồn đối chiếu. Editorial summary là lời viết lại ngắn, không republish toàn văn.

CTA vẫn nhìn thấy khi đọc nội dung dài. Source cards dùng headline/nhà xuất bản/byline/date để người dùng biết sẽ mở gì, không hiển thị raw URL dài. Các trạng thái kiểm tra là thông tin có thời điểm, luôn có disclaimer thay đổi theo môi trường. Nếu sourceId chính bị giới hạn hoặc thiếu, chọn bài báo đọc được cùng case; nếu không có nguồn đọc được thì không tạo CTA giả. Không fetch URL ở runtime, không tạo monitoring backend hoặc thêm dependency.

Portal mode là opt-in để sửa stacking/scroll/focus cho reader mà vẫn giữ kiến trúc Modal hiện có và hạn chế ảnh hưởng tới confirmation flows khác. Scroll restoration dùng instant để không bị CSS smooth-scroll toàn trang kéo người dùng qua vị trí khác khi đóng.

## D. Validation

- Focused: **35/35 PASS**, 4 files (reader + homepage storytelling + pagination + header popovers).
- Full frontend: **969/969 PASS**, 87 files; historical baseline 963, thêm 6 tests.
- Typecheck: PASS. Lint: PASS (`npm run lint` trong repo là TypeScript check; không có ESLint riêng).
- Production build: PASS. `check:public-runtime`: PASS; static snapshot và canonical stack giữ nguyên, không local API/Anvil/server worker hoặc server pinning secrets trong bundle.
- `git diff --check`: PASS.
- Evidence Hub Chromium: **42 tổ hợp**, 3 case × 2 theme × 7 widths: 320/375/390/430/768/1024/1440px. Card/body không horizontal overflow; dài headline, CTA-safe attributes, legal text, source alternatives, close/Escape/backdrop tap, Enter/Tab focus loop, background inert/fixed, internal scrolling và scroll/focus restore đều được kiểm tra. CTA/footer touch target >=44px. Reduced-motion và viewport 390×500 được kiểm tra.
- Browser regression cũ: PASS ở bảy widths, ba header menus, pagination 0/1/20/21/41, asynchronous count shrinking, wallet actions/focus/touch/resize/navigation. Evidence lưu riêng trong `previous-fixes/`, không ghi đè evidence mobile UX cũ.
- Existing tracked UX diff của năm file được so sánh chính xác với `preexisting-ux.diff`: PASS. Không thay đổi code của hook/menu/pagination trước đó.

Evidence chính: `source-browser-audit.json`, `source-*.png`, `focused.txt`, `tests.txt`, `lint.txt`, `typecheck.txt`, `build.txt`, `public-runtime.txt`, `browser.json`, `browser.txt`, `<case>-<theme>-<width>-top.png`, `<case>-<theme>-<width>-sources.png`, `previous-fixes/browser.json`.

Chạy browser QA từ `frontend` với Playwright đã cài:

```bash
PLAYWRIGHT_MODULE=/path/to/playwright SMOKE_ORIGIN=http://localhost:4312 node scripts/evidence-hub-browser.cjs
```

Máy kiểm tra dùng Chromium/Playwright và browser libraries có sẵn ở sibling worktree `.sitewide-qa`; không thêm package vào project. External-source audit dùng Chromium thật với mobile viewport, không giả lập kết quả HTTP. UI QA không gửi blockchain transactions; các nguồn chỉ đọc, không mở ví/signature.

## E. Known limitations

- **Chưa kiểm tra iPhone Safari thật**. WebKit không được cài. Owner phải kiểm tra trên thiết bị thật trước khi chấp nhận UX đầy đủ.
- Browser/crawler thành công không chứng minh link hoạt động ở mọi khu vực, cookie profile hoặc trình duyệt. Chưa thấy hard paywall/login gate ở những bài được chọn trong lần kiểm tra này; trạng thái có thể thay đổi.
- DOJ browser 403 được xác nhận; PDF chưa browser-verified. Các limitations hiển thị rõ trong UI.
- Safe-area và fixed-body behavior chưa được kiểm chứng với notch/keyboard iOS thật.
- Build còn warning chunk size có sẵn. Test suite in một số expected network errors; không có failing tests. Không triển khai sửa warning navigation có sẵn ngoài scope.
- **Không deploy thay đổi Evidence Hub**. Preview `ca63e6dd.trustlaunch.pages.dev` tạo ở task trước không chứa reader mới; không được xem là preview của task này.

## F. Git safety

Branch: `ux/homepage-storytelling-2026-10-12`.
HEAD: `3dee01c7547d85494a6d08f14e54c217b662c46d`, không đổi.
Main SHA: `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8`, không đổi.

Working tree vẫn dirty có chủ đích: năm tracked UX files có sẵn được giữ nguyên; task này sửa sáu tracked files và thêm ba source/script files, cùng evidence directory. Hai untracked source/script files của task mobile UX và toàn bộ evidence trước đó giữ nguyên. Status trước/sau lưu trong evidence. Không reset/checkout/destructive Git operation.

Không sửa main hoặc contracts, escrow, staking, wallet callbacks, blockchain business logic hoặc secrets. Không merge, commit, push hoặc deploy trong task này; production giữ nguyên.

## G. Final verdict

- Source relevance / attribution: **PASS** trong phạm vi nguồn đã kiểm tra.
- Reader implementation / automated Chromium validation: **PASS**.
- Pagination / wallet regression: **PASS**.
- **OVERALL: PARTIAL**, chờ owner kiểm tra iPhone Safari thật và chấp nhận UX. Không tuyên bố universal URL accessibility hoặc real-device acceptance.
