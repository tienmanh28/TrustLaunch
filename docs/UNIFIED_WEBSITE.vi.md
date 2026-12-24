# Website TrustLaunch thống nhất — kiến trúc và route map

**Ngày:** 2026-11-13. **Quyết định Owner:** giao diện Interactive Demo (trước đây ở `/owner/`) là thiết kế chính thức của toàn bộ website. Website công khai `https://trustlaunch.pages.dev` nay là **một ứng dụng, một shell, một hệ thống điều hướng**. Không thay đổi smart contract, deployment Sepolia hay trạng thái nghiệm thu Phase 1–6 (xem [STATUS_REGISTER](./STATUS_REGISTER.md)).

> **Cập nhật 24/12/2026 (PR #25, chưa merge):** trang chủ là màn hình chọn vai; demo cũ được gộp vào ba luồng mô phỏng dùng chung component với bản đầy đủ. Dữ liệu demo cũ lưu trong trình duyệt không còn hiện trên website công khai. Thiết kế: [BEGINNER_FLOW_V2.vi.md](./BEGINNER_FLOW_V2.vi.md).

## Trước và sau

| | Trước (đến deployment `daf71f6c`) | Sau (website thống nhất) |
|---|---|---|
| `/` | Build `portfolio-public` riêng: header/footer/sidebar khác, không ví, route allowlist hẹp | Trang **Khám phá và thử các tính năng** của giao diện Demo |
| `/owner/*` | Build `owner-review` thứ hai (base `/owner/`), copy vào `dist/owner` + `_redirects` | Cùng ứng dụng ở `/`; link cũ được đưa về đường dẫn gốc (giữ query/hash) |
| Artifact | 2 ứng dụng ghép, 157 file | 1 ứng dụng, 127 file, không `_redirects` |
| Marketing | Trang chủ Portfolio Public | `/about` (Giới thiệu TrustLaunch), cùng shell |

## Build targets

| Target (`--mode`) | Policy id | Artifact | Công bố |
|---|---|---|---|
| `owner` (`bun run build`) | `owner-review` | `dist`, base `/` | **Có**: website duy nhất trên Cloudflare Pages |
| `full` (`bun run build:full`) | `full-dapp` | `dist-full` | Không. Regression local, nơi Owner tự ký giao dịch |

Target `portfolio` và presentation `portfolio-public` đã bị gỡ. Mọi giá trị presentation khác `owner-review`/`full-dapp` (kể cả `portfolio-public` cũ) đều là `blocked`: `PresentationGate` dừng ứng dụng trước khi mount, wallet transport và provider discovery bị từ chối. Tên policy nội bộ `owner-review` được giữ để không đụng các guard bảo mật đã nghiệm thu; giao diện không hiển thị "Owner Review".

## Shell dùng chung

- `AppLayout` + `Header` + `Sidebar` + `Footer` là một bộ duy nhất. Không còn `PortfolioHeader`/`PortfolioFooter`/`PortfolioBlockedPage`.
- Route metadata dùng chung: `frontend/src/features/publication/featureCatalog.ts` sinh ra **cả** sidebar nhóm (`SiteNavigation`) **và** các card ở trang chủ. Không có danh sách menu thứ hai để lệch nhau.
- Header hiển thị nhãn chế độ (Thử bằng mô phỏng / Dữ liệu Sepolia (chỉ đọc) / Phòng thí nghiệm); mỗi trang có notice `Chế độ trải nghiệm` ghi nhãn nguồn dữ liệu.
- Nút ví ở trang Demo ghi rõ **Kết nối ví Demo** (ví mô phỏng, không chạm `window.ethereum`).

## Route map

| Nhóm sidebar | Mục | Route | Phân loại |
|---|---|---|---|
| — | Trang chủ: "Hôm nay bạn muốn làm gì?" | `/` (alias `/bat-dau`) | DEMO / SIMULATION |
| — | Khám phá và thử các tính năng | `/features` | — |
| Thử bằng mô phỏng | Thử tạo dự án | `/bat-dau/tao-du-an` (link cũ `/create`, `/founder/projects/:id`) | DEMO / SIMULATION |
| | Thử góp vốn | `/bat-dau/gop-von` (link cũ `/explore`, `/projects/:id`, `/dashboard`) | DEMO / SIMULATION |
| | Thử thẩm định dự án | `/bat-dau/tham-dinh` | DEMO / SIMULATION |
| | Challenge / Reputation | `/challenges` | DEMO / SIMULATION |
| | Token Vesting Demo | `/vesting` | DEMO / SIMULATION |
| | Governance Demo | `/governance`, `/governance/proposals[/:governor/:id]` | DEMO / SIMULATION |
| Dữ liệu Sepolia (chỉ đọc) | Sepolia Explorer | `/sepolia/projects`, `/sepolia/projects/:id`, `/sepolia/evidence` | SEPOLIA READ-ONLY |
| | Creator Dashboard | `/sepolia/dashboard` | SEPOLIA READ-ONLY |
| | Reviewer Dashboard | `/sepolia/reviewer` | SEPOLIA READ-ONLY |
| | CredentialNFT | `/credentials` | SEPOLIA READ-ONLY |
| | (card) Milestone escrow Sepolia | `/sepolia` | SEPOLIA READ-ONLY |
| | (card) Hành trình Project B | `/demo/journey` | SEPOLIA READ-ONLY (lịch sử) |
| | (card) Bằng chứng token và governance | `/phase5` | SEPOLIA READ-ONLY (lịch sử) |
| Phòng thí nghiệm | Hash / Merkle / EIP-712 / EVM / PoW / PoS Lab | `/lab`, `/lab?tool=merkle\|signature\|evm\|pow\|pos` | DEMO / SIMULATION |
| | Nghiên cứu kinh doanh | `/research`, `/research/:caseId` | DEMO / SIMULATION |
| Tìm hiểu TrustLaunch | Giới thiệu TrustLaunch | `/about` | Nội dung |
| | Tài liệu kỹ thuật | `/docs` | Nội dung |
| — | Tạo dự án on-chain | `/sepolia/create` | **RESTRICTED** (trang giải thích, dẫn sang Demo) |

`LIVE ON-CHAIN` không được gán cho chức năng nào của website: giao dịch thật chỉ có trong Full DApp local khi Owner tự ký. Danh sách RESTRICTED hiển thị ngay trên trang chủ.

## Link cũ `/owner/*`

Không có thư mục `owner/` và không có `404.html` trong artifact, nên Cloudflare Pages (SPA mode) trả `index.html` với HTTP 200 cho mọi đường dẫn không phải file, kể cả `/owner/...`. Trước khi router đọc URL, `canonicalizeLegacyOwnerLocation()` (`frontend/src/app/legacyOwnerPath.ts`) thay `/owner/x?q#h` bằng `/x?q#h` qua `history.replaceState`. Đây chỉ là điều hướng, không cấp quyền ví hay giao dịch. Không có HTTP redirect, nên tránh được bài học 308 của PR #18.

## Ranh giới bảo mật (không đổi)

- Không tự tìm/kết nối ví khi mở trang hoặc chuyển route; provider đã cấp quyền từ trước cũng không được hỏi.
- Sau khi người dùng bấm Kết nối: transport chỉ cho `eth_chainId`, `eth_accounts`, `eth_requestAccounts` tại thời điểm dispatch (`requireOwnerWalletMethod`).
- `runTransaction()` từ chối trước khi đọc ví, simulation hay ký (`requireTransactionAccess`).
- Bản build không chứa `SepoliaCreateProjectPage`, `VestingPage`, `GovernancePage` (wallet), `fullRoutes`, API local, Anvil RPC, pinning upload hay secret; `check:portfolio-build`, `check:public-runtime`, `check:public-assets`, `check:publication` kiểm trên artifact.
- Evidence viewer chỉ tự tải IPFS và đối chiếu hash.

## Kiểm thử

- Unit: `src/app/presentation.test.tsx` (build policy, canonicalisation `/owner`, wallet fail-closed, shell chung không có link chết, mọi feature href tới route thật, nhãn nguồn dữ liệu), `ownerWalletPolicy.test.ts`, `HomePage.storytelling.test.tsx`.
- Browser: `browser/website-public.e2e.ts` (shell chung trên mọi route, 0 request ví kể cả với provider đã cấp quyền, sidebar giữa các nhóm + refresh ở 390/1440px, `/owner` cũ, nhãn từng card) và `browser/publication.browser.ts` (mọi route + `/owner` tương ứng, Demo funding→refund, vesting, governance, credential, ví read-only).
- Hosted: `bun run verify:deeplinks-live <origin>` kiểm route gốc và `/owner/*` (raw HTTP 200; chỉ chấp nhận một redirect: Pages bỏ dấu `/` cuối của trang có file HTML riêng và giữ nguyên query; link demo cũ mở đúng trang `/bat-dau/…` thay thế; trình duyệt đúng đường dẫn đích, có header + sidebar, reload).
