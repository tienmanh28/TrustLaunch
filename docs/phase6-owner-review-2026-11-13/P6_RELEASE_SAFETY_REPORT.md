# P6 — Release safety report (CI/CD & Cloudflare Pages)

Ngày: 2026-11-13. Chỉ đọc: `.github/workflows/ci.yml`, cấu hình trong repo, tài liệu deploy, GitHub API (`gh api`, `git ls-remote`) và `wrangler pages deployment list`. Không push, không tạo PR, không đổi cấu hình GitHub hay Cloudflare.

Nhãn dùng trong báo cáo: **VERIFIED** (đã đọc hoặc quan sát trực tiếp), **OBSERVED** (suy ra từ lịch sử deployment hoặc check-run, không đọc được cấu hình), **UNKNOWN** (không có quyền đọc).

## 1. Hai hệ thống độc lập

| Hệ thống | Kích hoạt bởi | Có publish không? | Cấu hình nằm ở đâu |
|---|---|---|---|
| GitHub Actions `CI` | Workflow `ci.yml` | **Không.** Workflow chỉ build và test, không có bước deploy, không dùng secret, `permissions: contents: read` | `.github/workflows/ci.yml` — VERIFIED |
| Cloudflare Pages project `trustlaunch` | GitHub App của Cloudflare (Git integration), **không** qua GitHub Actions | **Có**: build và host `frontend/dist` | Dashboard Cloudflare (UNKNOWN); trong repo chỉ có `frontend/wrangler.portfolio.json` (`pages_build_output_dir: ./dist`) và tài liệu ý định `docs/CLOUDFLARE_PAGES_DEPLOYMENT_PREPARATION_2026-10-03.vi.md` |

Tắt hoặc bật CI không ảnh hưởng tới Cloudflare, và ngược lại.

## 2. Trả lời bảy câu hỏi

**1. Workflow nào chạy khi push?** `CI` (ba job `evidence-tools`, `frontend`, `contracts`) chạy trên **mọi push, mọi branch, mọi đường dẫn** (`on: push:` không có bộ lọc). VERIFIED.

**2. Workflow nào chạy khi PR?** Cũng `CI`, qua `on: pull_request:`. Một PR từ branch cùng repo nên chạy CI **hai lần** (push + pull_request). OBSERVED: các commit `106822ef`, `b4a7be03`, `a8801fdd` đều có hai bộ check-run.

**3. Push branch có tạo public preview không?** **Có, nếu head commit không có `[CF-Pages-Skip]`.** OBSERVED: Cloudflare liệt kê 21 preview deployment trên 9 branch khác `main`, mỗi deployment có URL `https://<id>.trustlaunch.pages.dev` và URL theo alias branch. Cài đặt "preview branch control" trong dashboard là UNKNOWN.

**4. Merge vào `main` có deploy production không?** **Có, tự động**, trừ khi tiêu đề merge commit chứa `[CF-Pages-Skip]`. OBSERVED: 4 production deployment từ `main`; deployment mới nhất `b9b12227…` từ `d09e0d1` (1 ngày trước).

**5. `[CF-Pages-Skip]` có được workflow hỗ trợ không?** **Không phải trong GitHub workflow.** `ci.yml` không tham chiếu chuỗi này, nên CI vẫn chạy trên commit có tag. Đây là tính năng của Cloudflare Pages, áp dụng cho **head commit** của mỗi lần push. OBSERVED: `106822ef` và `b4a7be03` (có tag) có check CI nhưng không có check `Cloudflare Pages`; `a8801fdd` (không tag) có "Cloudflare Pages — Deployed successfully". 57 commit trên `main` dùng tag này.

**6. Deployment guard nào cần giữ nguyên?**

- `bun run build` = `vite build --mode portfolio && check-portfolio-build` (chặn chunk Full DApp lọt vào public build).
- Build command Cloudflare có `check:public-runtime` (theo tài liệu deploy; dashboard UNKNOWN).
- `frontend/presentation.targets.json` + `wrangler.portfolio.json` trỏ đúng `dist`, không phải `dist-full`.
- Các check CI: `check:public-runtime`, `check:public-assets`, `check:portfolio-build`, `test:portfolio-browser` (assert 0 wallet request trên mọi route public).
- Quy ước `[CF-Pages-Skip]` và quy ước merge bằng merge commit (CLAUDE.md).

Branch này không sửa guard nào. Thay đổi build duy nhất kể từ `main` là `worker: {format: 'es'}` trong `vite.config.ts`, cần cho module Worker.

**7. Có cách chạy CI mà không vô tình publish không?** **Có.** Push branch sao cho **head commit chứa `[CF-Pages-Skip]`**. CI vẫn chạy (câu 5), Cloudflare bỏ qua build. Commit docs local mới nhất của branch này đã mang tag ở đầu subject, nên một lần push nguyên trạng branch sẽ không tạo preview. Lưu ý: mọi push **sau đó** mà head không có tag sẽ tạo preview.

## 3. Trạng thái hiện tại

| Mục | Giá trị | Nhãn |
|---|---|---|
| `main` trên GitHub | `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39`; CI run #125 xanh 3/3 job + check Cloudflare Pages xanh | VERIFIED |
| Branch protection / rulesets của `main` | API trả 403 (repo private, không có gói Pro); trường `protected` = `false` | UNKNOWN / không được bảo vệ |
| Phương thức merge repo cho phép | merge commit, squash, rebase (cả ba) | VERIFIED |
| `feature/phase6-labs` trên GitHub | Không tồn tại; 0 workflow run | VERIFIED |
| Production Cloudflare | Deployment `b9b12227-0ce2-49e7-9cdc-7f170c0df17b` từ `d09e0d1` | VERIFIED (wrangler, chỉ đọc) |
| GitHub CI trên 10 commit local của branch này | **Chưa có** | VERIFIED |
| Thời lượng job `frontend` trên `main` | 14,4 phút / giới hạn 25 phút. Branch này thêm 56 browser case vào `test:portfolio-browser` (local ≈ 3 phút) | VERIFIED / ước tính |

Kết quả CI local tương đương (`P6_VERIFICATION_REPORT.md`) **không** phải là kết quả GitHub CI.

## 4. Hành động an toàn và không an toàn

| Hành động | Phân loại | Side effect dự kiến | Cần Owner duyệt? |
|---|---|---|---|
| Chạy test, build, đọc API ở local | An toàn | Không có (file tạm trong `frontend/test-results`, `contracts/out` đều gitignore) | Không |
| Tạo commit local | An toàn | Chỉ đổi ref local | Đã được duyệt cho commit docs này |
| `git push origin feature/phase6-labs` với head có tag | Có side effect, rủi ro thấp | Branch xuất hiện trên GitHub; CI chạy; **không** có preview | **Có** |
| Push mà head **không** có tag | **Không an toàn nếu chưa muốn công khai** | Preview công khai `*.trustlaunch.pages.dev` chứa 5 lab chưa nghiệm thu | **Có** |
| Mở PR | Side effect thấp | CI chạy thêm một lần (pull_request); không build Pages nếu không push mới | **Có** |
| Merge với tiêu đề có `[CF-Pages-Skip]` | Side effect vừa | `main` đổi; **không** deploy production | **Có** |
| Merge với tiêu đề mặc định ("Merge pull request #N …") | **Không an toàn nếu chưa sẵn sàng** | **Production deploy tự động**; `/lab` công khai đổi sang 6 tab | **Có** |
| Squash/rebase merge | **Không nên** | Mất SHA của 10 commit mà tài liệu trích dẫn | Trái quy ước dự án |
| Đổi cấu hình Cloudflare/GitHub (preview control, branch protection) | Đổi cấu hình production | Ảnh hưởng mọi branch | **Có**, ngoài phạm vi nhiệm vụ này |

## 5. Trình tự release có kiểm soát (đề xuất)

1. **Owner review** hồ sơ `docs/phase6-owner-review-2026-11-13/` và commit docs local.
2. **Owner duyệt push.** Kiểm tra `git log -1 --format=%s` có `[CF-Pages-Skip]`, rồi push đúng branch. Kỳ vọng: CI chạy, Cloudflare không build.
3. **Theo dõi CI** trên đúng head SHA: 3/3 job xanh, job `frontend` dưới 25 phút. Nếu đỏ, sửa trên branch; mỗi commit sửa cũng nên mang tag.
4. **Mở PR** (Owner duyệt) và code review. Ghi lại SHA head và run ID.
5. **(Tuỳ chọn) Hosted pre-check:** nếu Owner muốn kiểm trên hạ tầng Cloudflare trước khi merge, Owner chủ động cho phép **một** preview (push một commit không có tag), rồi kiểm URL preview. Bỏ qua bước này thì giữ preview tắt.
6. **Merge bằng merge commit**, tiêu đề bắt đầu bằng `[CF-Pages-Skip]` (theo tiền lệ 9 merge trên `main`). Production chưa đổi.
7. **Owner duyệt deploy production**, sau đó cho phép một push lên `main` không có tag (hoặc thao tác deploy trong dashboard). Ghi lại deployment ID.
8. **Hosted acceptance** trên đúng deployment: 6 lab, 0 wallet/RPC request, mobile/desktop, refresh/deep link.
9. **Owner nghiệm thu Phase 6** và cập nhật nhãn trạng thái cuối.

## 6. Rủi ro còn lại

- **HIGH** — `main` không được bảo vệ: GitHub không chặn merge khi CI đỏ. Cần kỷ luật quy trình ở bước 3–6.
- **HIGH** — Merge với tiêu đề mặc định sẽ deploy production ngay.
- **MEDIUM** — Các test Worker phụ thuộc thời gian (watchdog 4 s, hard-cancel 500 ms) chưa từng chạy trên runner GitHub.
- **MEDIUM** — Cấu hình thực của dashboard Cloudflare là UNKNOWN; mọi kết luận về preview dựa trên hành vi quan sát.
- **LOW** — CI chỉ chạy suite lab trên Public build; bộ chạy trên Full build là gate local.
