# Preview Demo Journey / Contextual Navigation — 2026-10-12

URL mới: https://5438bd33.trustlaunch.pages.dev

Journey: https://5438bd33.trustlaunch.pages.dev/demo/journey

Projects: https://5438bd33.trustlaunch.pages.dev/sepolia/projects

Deployment 5438bd33-24a2-4602-8b5b-3a7acc050c54; environment preview; branch ux/homepage-storytelling-2026-10-12; commit_dirty true; status success.

## Trước deploy

HEAD 3dee01c7547d85494a6d08f14e54c217b662c46d. Full suite 963/963, 87 files. Delta 969−10+3+1=963 được audit bằng SHA256 baseline và nguồn Git HEAD; chi tiết test-count-audit.md. Không sửa/xóa/skip test trong lượt deploy này. Build, tsc/lint, public runtime, git diff --check PASS.

Bundle markers xác nhận Evidence Hub, pagination, wallet dropdown, journey/navigation. Không có VITE env inject; chỉ có .env.example. Signature/secret env scan PASS; các giá trị OAuth/refresh Cloudflare được đối chiếu kín và không xuất hiện trong public JS. Không lưu/in secrets. Static scan không phải chứng minh tuyệt đối với secrets chưa biết.

Preview chỉ có biến build. Sau Wrangler tự refresh OAuth, API project đọc thành công. Không sửa env/config. Build từ current dirty worktree trực tiếp, không qua Git commit.

## Sau deploy

- HTTPS 200; index và 8 entry assets khớp byte-for-byte dist hiện tại (assets.json).
- Browser trên HTTPS mới: 14 combinations light/dark và 7 widths, bao gồm390px. Homepage→Journey→Project B ?registry=legacy→Evidence→Back Project B→Journey→Homepage PASS. Browser Back/Forward, branching, reload, scroll/disclosure/filter restoration, modal close/Back, keyboard, reduced motion PASS (browser.json).
- Project B source/date/Mock USDC/withdrawal Etherscan reference/hypothetical refund PASS (source-labels.json). Là archived verified Sepolia records đến03/10/2026, không thực hiện live RPC verification mới hoặc gửi transaction.
- Evidence Hub ba cases: 42 combinations PASS (evidence-hub/browser.json).
- Dropdown tools390 và demo wallet390/320 nằm trong viewport. Route projects trả200, hiển thị2 dự án, pagination ẩn đúng (mobile-browser.json). Multipage behavior và page restoration được kiểm tra bằng fixtures ở lượt implementation, không giả định dữ liệu live có nhiều trang.
- Browser journey/Evidence Hub chặn RPC/IPFS bên ngoài để kiểm tra UI/history ổn định. Không xác nhận gateway IPFS luôn đọc được trên thiết bị chủ dự án.

## Git / production

Source/scripts hash trước/sau không đổi; toàn bộ uncommitted work được giữ nguyên. git-status.txt ghi working tree dirty. Không commit, push, merge, sửa contracts hoặc transaction business logic. Chỉ thêm tài liệu QA local.

main vẫn bcad25f9241cdc6f30d6a6a329a0eaf855937ff8. Production canonical deployment bfc89bf8-64b1-4c1e-8b69-1d187733da5a và cấu hình env giữ nguyên (project-before/after.json, safety.json).

## Giới hạn

Chromium, không có WebKit/iPhone Safari thật. Chủ dự án cần mở URL mới trên iPhone. Các ảnh journey-{light,dark}-390-top.png và legacy-project-390.png / nested-evidence-390.png nằm cùng thư mục này.

Verdict: Preview deployment và Chromium QA PASS; iPhone Safari acceptance pending.
