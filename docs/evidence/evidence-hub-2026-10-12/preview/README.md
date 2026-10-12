# Cloudflare Pages Preview — 2026-10-12

- URL mới: https://f494c16b.trustlaunch.pages.dev
- Projects: https://f494c16b.trustlaunch.pages.dev/sepolia/projects
- Deployment: f494c16b-a504-4e91-8365-b3db69e26136
- Environment: preview; branch: ux/homepage-storytelling-2026-10-12; commit_dirty: true.
- HEAD: 3dee01c7547d85494a6d08f14e54c217b662c46d.
- Build trực tiếp từ frontend trong worktree hiện tại, gồm source chưa commit/untracked. Không commit, push, merge, thay đổi source hoặc contracts trong lượt deploy.
- Build và check:public-runtime PASS. Không có .env local chứa secrets; không có biến VITE được inject. Preview chỉ có biến build; OAuth chỉ dùng trong CLI/API bên ngoài dist.
- HTTPS 200; index và 8 entry assets khớp byte-for-byte bản build (assets.json).
- Evidence Hub: PASS 42 tổ hợp ba case / hai theme / bảy viewport 320–1440px. CTA Đọc bài viết gốc khớp chính xác URL Decrypt (Evolved Apes), VnExpress (Baller Ape Club), Decrypt (AnubisDAO). Modal focus trap, đóng/restore scroll, footer CTA, nguồn hỗ trợ và reduced motion PASS (browser.json).
- Mobile dropdown: tools 390px; wallet 390/320px nằm trong viewport, không overflow. Route projects HTTPS 200, đọc được hai dự án; pagination ẩn đúng khi dưới 20 (mobile-browser.json). Regression nhiều trang đã kiểm tra bằng fixture ở lượt sửa trước; dữ liệu deployment thực tế chỉ có hai dự án.
- Production canonical deployment bfc89bf8-64b1-4c1e-8b69-1d187733da5a không đổi; main vẫn bcad25f9241cdc6f30d6a6a329a0eaf855937ff8.
- Giới hạn: QA browser dùng Chromium; iPhone Safari thực tế cần chủ dự án kiểm tra. Không xác nhận mọi nguồn bên ngoài luôn truy cập được; kiểm tra deployment xác minh URL CTA, không bypass giới hạn truy cập của nguồn.
