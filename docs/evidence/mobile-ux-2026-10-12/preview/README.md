# Cloudflare Pages Preview — 12/10/2026

URL: https://ca63e6dd.trustlaunch.pages.dev

Project: trustlaunch. Deployment ID: ca63e6dd-0fd4-4af2-8f47-e26a50c5968e.
Cloudflare API xác nhận environment=preview, status=success, branch=ux/homepage-storytelling-2026-10-12, commit_dirty=true.
Upload trực tiếp frontend/dist bằng Wrangler; không commit/push/merge.

Build mới và check:public-runtime PASS. Local production environment không có VITE_* hoặc secret variables; chỉ có .env.example. Remote preview config chỉ có BUN_VERSION, NODE_VERSION (tên hiện tại có trailing spaces), SKIP_DEPENDENCY_INSTALL; không đổi cấu hình remote. Không bundle OAuth token hoặc config Wrangler. Các public contract addresses/snapshot pins giữ nguyên.

Production canonical deployment ID trước/sau đều bfc89bf8-64b1-4c1e-8b69-1d187733da5a. Production branch vẫn main. Git main SHA bcad25f9241cdc6f30d6a6a329a0eaf855937ff8; task HEAD vẫn 3dee01c7547d85494a6d08f14e54c217b662c46d. Uncommitted source changes giữ nguyên.

HTTPS browser smoke PASS trên deployment thật: homepage HTTP 200, menu tools tại 390px bounds 16–251px; wallet 390px bounds 48–336px; wallet 320px bounds 16–304px; không horizontal overflow. /sepolia/projects HTTP 200, hiển thị 2 project cards từ read-only discovery, pagination ẩn. Không gửi blockchain transactions. Chưa kiểm tra iPhone/Safari thật.

Evidence: project-before.json, project-after.json, browser.json, tools-390.png, wallet-390.png, projects-320.png.
