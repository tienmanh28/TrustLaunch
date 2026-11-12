# P6 — Release safety report (CI/CD & Cloudflare Pages)

**Bản sửa đổi 2026-11-13 (sau lần push đầu).** Bản trước (commit `bd8df71e`) ghi cấu hình dashboard Cloudflare là UNKNOWN. Bản này thay thế các kết luận đó bằng cấu hình thật, đọc qua Cloudflare API (chỉ GET) và GitHub API, cùng kết quả quan sát sau lần push đầu của branch. Không có cấu hình GitHub hay Cloudflare nào bị thay đổi.

Nhãn: **VERIFIED** (đọc hoặc quan sát trực tiếp), **OBSERVED** (suy ra từ lịch sử deployment), **UNKNOWN** (không có quyền đọc).

**Kiểm tra lại bởi Codex, 13/11/2026 02:05 (+07):** GET Cloudflare project config và toàn bộ 131 bản ghi deployment, đọc GitHub workflow/repo/hooks. Cấu hình dưới đây không đổi; 36/36 preview có head bắt đầu bằng `[CF-Pages-Skip]` đều skipped với mọi stage idle. Production vẫn `b9b12227` từ `d09e0d12`. Phiên OAuth cũ trả 401; `wrangler whoami` làm mới phiên hiện có và GET sau đó thành công. Không thay đổi project/account/repository settings. Evidence mới (đã loại credential và environment variables): `.verification/p6-codex-takeover-20261113/cloudflare-before.json`.

**Đính chính hành vi PR:** tài liệu Cloudflare hiện hành mô tả việc mở PR tạo preview URL và hỗ trợ skip deployment bằng prefix commit. Vì vậy không dùng khẳng định cũ "PR không tự build Pages" làm bằng chứng an toàn. Gate áp dụng cho cả push và Draft PR: head đúng prefix, cấu hình hiện tại phù hợp, history skip đã kiểm chứng, rồi quan sát API/deployment sau thao tác. [Cloudflare GitHub integration — Preview URLs và skipping builds](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).

Evidence thô, ngoài Git: `~/trustlaunch-evidence/phase6-release-gate-20261113/` — gồm `cloudflare-project-config.json`, `cloudflare-deployments-stages.json`, `cloudflare-after-push.json`, `cloudflare-after-ci.json`, các file `gh-*.json`, `ci-run.json`, `ci-jobs.json`, và `SHA256SUMS`.

## 1. Hai hệ thống độc lập

| Hệ thống | Kích hoạt bởi | Có publish không? | Cấu hình |
|---|---|---|---|
| GitHub Actions `CI` | `.github/workflows/ci.yml` (`on: push`, `on: pull_request`, không lọc branch/path) | **Không.** Không có bước deploy, không dùng secret, `permissions: contents: read` | VERIFIED |
| Cloudflare Pages `trustlaunch` | Cloudflare GitHub App (Git integration), không qua Actions | **Có**: build `frontend/` → `dist` | VERIFIED qua API |

Cấu hình Pages thật (VERIFIED, 2026-11-13):

| Thiết lập | Giá trị |
|---|---|
| Nguồn | GitHub `tienmanh28/TrustLaunch` |
| `production_branch` | `main`; `production_deployments_enabled: true`; `deployments_enabled: true` |
| `preview_deployment_setting` | `custom`, `preview_branch_includes: ["*"]`; chỉ loại trừ `ci/phase3-combined-publication-review-20261016` và `ci/phase3-g2-successor-b0d6efd4-20261016` |
| `path_includes` | `["*"]` |
| Build | `bun install --frozen-lockfile && bun run build && bun run check:public-runtime`; root `frontend`; output `dist` |
| `pr_comments_enabled` | `true` |

Repo GitHub: không có webhook, không có environment, không có GitHub deployment. `merge_commit_title = MERGE_MESSAGE`, `merge_commit_message = PR_TITLE`. Cho phép merge commit, squash và rebase; `allow_auto_merge: false`. `main` có `protected: false`; protection/rulesets trả 403 (repo private, không có gói Pro).

## 2. Trả lời các câu hỏi release

1. **Push chạy gì?** `CI` (3 job) trên mọi branch. Cloudflare tạo một bản ghi preview cho head commit của lần push.
2. **PR chạy gì?** `CI` thêm một lần với event `pull_request`. Pages có tích hợp PR/preview URL; phải giữ head có prefix skip và kiểm tra sau khi mở Draft PR. Bot Pages có thể comment.
3. **Push branch có tạo public preview không?** **Có, với mọi branch**, trừ khi message của head commit **bắt đầu bằng** `[CF-Pages-Skip]`. VERIFIED (`preview_branch_includes: ["*"]`).
4. **Merge vào `main` có deploy production không?** **Có, tự động.** Tiêu đề merge mặc định là "Merge pull request #N from …" (`MERGE_MESSAGE`), **không chứa tag** nên sẽ deploy. Phải sửa tay tiêu đề merge để bắt đầu bằng `[CF-Pages-Skip]`.
5. **`[CF-Pages-Skip]` hoạt động thế nào?** Đây là tính năng của Cloudflare, không phải của workflow (CI vẫn chạy). Codex kiểm lại trên toàn bộ 131 bản ghi deployment:
   - **36/36** lần push lên preview có tag ở head đều mang `is_skipped: true`, mọi stage `idle`.
   - Kể cả trường hợp branch mới push một lần nhiều commit mà commit dưới không có tag (`v2/m1-deadline-regression`).
   - URL của bản ghi skip trả **404**.
   - Production có 5/6 lần skip; lần còn lại là một lần deploy chủ động sau đó trên cùng commit.
6. **Có workflow nào deploy không?** Không. Chỉ có `ci.yml`.
7. **Có chạy CI mà không publish được không?** Có: giữ head commit của **mỗi** lần push luôn bắt đầu bằng `[CF-Pages-Skip]`.

Deployment guard giữ nguyên, branch không sửa:

- `bun run build` gồm `check-portfolio-build`.
- Build Cloudflare gồm `check:public-runtime`.
- `presentation.targets.json` và `wrangler.portfolio.json` trỏ đúng `dist`.
- Các check CI public: runtime, assets, portfolio build, 0 wallet request.

## 3. Kết quả đã quan sát

| Sự kiện | Kết quả | Nhãn |
|---|---|---|
| Push `feature/phase6-labs` @ `928f0334` (2026-11-13 00:46, branch mới, 11 commit, head có tag) | Bản ghi preview `is_skipped: true`; `feature-phase6-labs.trustlaunch.pages.dev` trả 404; production không đổi | VERIFIED |
| GitHub CI run #126 (`43272914131`) trên `928f0334` | `contracts`, `evidence-tools`, `frontend` đều success; `frontend` 19,4 phút / 25 | VERIFIED |
| Production | Deployment `b9b12227-0ce2-49e7-9cdc-7f170c0df17b` từ `d09e0d12` | VERIFIED |

Kết quả CI cho các lần push sau được ghi trong gói nghiệm thu cuối và trong phần checks của PR.

## 4. Hành động an toàn và không an toàn

| Hành động | Side effect | Cần Owner duyệt? |
|---|---|---|
| Push feature branch với head có tag | CI chạy; bản ghi preview bị skip | Đã được duyệt cho Phase 6 |
| Push mà head **không** có tag | **Preview công khai** chứa nội dung chưa nghiệm thu | **Có** |
| Tạo Draft PR với head có prefix skip và release gate đã PASS | CI `pull_request` chạy; kiểm API Pages sau thao tác để xác nhận không build/publish; bot có thể comment | Đã được duyệt (Draft) |
| Merge với tiêu đề **mặc định** | **Deploy production ngay** | **Có**, và không nên dùng tiêu đề mặc định |
| Merge với tiêu đề sửa tay `[CF-Pages-Skip] Merge pull request #N …` | `main` đổi, production không đổi | **Có** |
| Squash/rebase merge | Mất SHA mà tài liệu trích dẫn | Trái quy ước |
| Đổi cấu hình Cloudflare/GitHub | Ảnh hưởng mọi branch | **Có**, ngoài phạm vi |

## 5. Trình tự release có kiểm soát

1. Owner review Draft PR và gói nghiệm thu cuối.
2. CI xanh trên đúng head của PR, gồm cả run `pull_request`.
3. Owner chuyển PR sang Ready, rồi review.
4. **Merge commit**, sửa tiêu đề thành `[CF-Pages-Skip] Merge pull request #N from tienmanh28/feature/phase6-labs`. Kiểm tra Cloudflare chỉ có bản ghi skip.
5. Owner quyết định deploy production: một push lên `main` không có tag, hoặc deploy trong dashboard. Ghi lại deployment ID.
6. Hosted acceptance trên đúng deployment đó (mục L của gói nghiệm thu cuối).
7. Owner nghiệm thu Phase 6.

## 6. Rủi ro còn lại

- **HIGH** — Merge với tiêu đề mặc định sẽ deploy production ngay.
- **HIGH** — `main` không được bảo vệ; GitHub không chặn merge khi CI đỏ.
- **MEDIUM** — Mọi push sau này mà head không có tag sẽ tạo preview công khai.
- **MEDIUM** — Job `frontend` mất 19,4 phút ở baseline run #126, giới hạn 25 phút; suite CredentialNFT thêm khoảng 14 giây local. Final CI `43289612103`: frontend 16 phút 32 giây / 25 phút, PASS; xem head cuối tại PR checks.
- **LOW** — Suite năm lab trên Full build chạy local; cùng workflow lab có chạy trong CI trên Portfolio Public. E2E CredentialNFT đã được thêm vào CI ở `4971d1b1`.


## 7. Controlled push và Draft PR — Codex Final Completion

Push fast-forward từ `928f0334` lên `3c241eeb93d4f67de5672c6fe4c13b1b6c8cc424`; remote history đúng bốn commit mới, 4 ahead / 0 behind baseline, mọi checkpoint được giữ. CI [run 43289612103](https://github.com/tienmanh28/TrustLaunch/actions/runs/43289612103) PASS cả ba job. Preview record `770c1f25-38b9-44c2-8245-57c89ed09e21` skipped, mọi stage idle, không alias; URL deployment và branch alias trả 404 với browser user agent (Python default bị Browser Integrity Check 1010, không dùng phản hồi đó để suy ra publish).

Draft PR [#16](https://github.com/tienmanh28/TrustLaunch/pull/16) được tạo sau CI và release gate. GET API sau PR xác nhận production vẫn `b9b12227`, các record tại head này vẫn skipped/idle. Cấu hình không đổi. Head chốt tài liệu tiếp theo vẫn bắt đầu `[CF-Pages-Skip]`; quan sát sau push cuối và CI đúng head được giữ trong body PR/báo cáo Owner, không tự coi snapshot này là chứng minh một head chưa chạy.
