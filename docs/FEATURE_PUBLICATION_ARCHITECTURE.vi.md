# Công bố chức năng hiện có — phạm vi và kiến trúc

Owner directive `FFP-OWNER-20261113-c4310a13`, ngày 2026-11-13, cho phép implementation, PR, merge khi Claude independent review và CI PASS, cùng một controlled manual release trên project/domain hiện tại. Không cấp quyền blockchain transaction hoặc tự bật automatic production deployment.

> **Cập nhật 2026-11-13 — website thống nhất:** `/` và `/owner/` nay là một ứng dụng duy nhất (giao diện Demo). Build `portfolio`/`portfolio-public` và bản sao `dist/owner` đã bị gỡ; link `/owner/*` mở cùng ứng dụng và được đưa về đường dẫn gốc. Xem [UNIFIED_WEBSITE.vi.md](./UNIFIED_WEBSITE.vi.md). Các mục dưới đây là lịch sử của đợt publication trước.

## Ba target rõ ràng (lịch sử)

| Target | Artifact | Mục đích |
|---|---|---|
| `portfolio` | `dist` | Trang công khai hiện có, không truy cập ví; thêm `/features` để tìm chức năng. |
| `owner` | `dist-owner`, base `/owner/` | Các route được allowlist; UI Demo hiện có và Sepolia chỉ đọc. Ví cần thao tác kết nối chủ động; transport chỉ cho phép chain/accounts/requestAccounts. |
| `full` | `dist-full` | Full DApp regression/development như trước; không dùng làm artifact Pages. Gate Anvil/local API của vesting/governance và gate mint development được giữ. |

`bun run build:publication` build và guard riêng hai target đầu, copy owner artifact vào `dist/owner`, tạo `_redirects` cho đúng các page route trong `publication.paths.json`, rồi scan đệ quy toàn artifact. Không dùng rewrite wildcard cho assets, không worker/server API. Quy tắc status200 và placeholder tuân theo [Cloudflare Pages redirects](https://developers.cloudflare.com/pages/configuration/redirects/); server test chỉ phục vụ loopback và mô phỏng đúng các page rule này. Public bundle guard gốc tiếp tục kiểm tra root. Các công cụ deploy, pinning server, preflight, governance local API và private endpoint không được import vào owner route graph.

`runTransaction()` từ chối owner-review trước cả đọc ví hoặc simulation. `sessionWalletTransport()` có allowlist độc lập tại thời điểm dispatch. UI escrow/reviewer khóa write controls. Cho phép kết nối không cấp quyền sign/send/mint; không tự chuyển mạng. Các luồng tạo dự án, góp vốn, proof, vote, release/refund Demo tiếp tục dùng state trình duyệt và được ghi rõ nhãn.

Vesting/Governance dùng lại renderer cũ, tách khỏi development gateway. Các scenario ngoại tuyến chỉ phục vụ thử UI. Governance dùng chung unsigned payload planner đã có, giữ validation single action, zero ETH value và sandbox allowlist. Không có API local hoặc simulation on-chain trong preview. Trang Phase5 riêng trình bày đúng dữ liệu lịch sử đã nghiệm thu (17 tx + 1 Owner skip), không nhận là dữ liệu hiện tại.

## CredentialNFT production read-only

Profile kiểm chứng: `frontend/src/features/publication/credentialPublication.json`. Chain11155111; NFT `0xF4AC81A27e1112130D11d332b80D065742deC9a5`. Hai RPC PublicNode/Tenderly thống nhất finalized block12124734/hash `0xc8bc3eda286675abe1980a5b7e8d45629c4bf38ffe75681b18301272074491f7`. Full runtime của NFT/Registry/Coordinator/Staking khớp source/compiler, kể cả metadata; immutable slots đối chiếu đúng giá trị, không bỏ qua metadata mismatch. Tám address bindings và coordinator policyHash được kiểm tra.

CredentialNFT dùng Foundry profile mặc định solc0.8.30/prague/optimizer200. Ba contract Phase3 dùng reproduction không `remappings.txt` theo `KNOWN_LIMITATIONS.md` §6; source Solidity không thay đổi. Có thể tái tạo scratch từ `contracts/src` + `foundry.toml` tại tag `v1-sepolia-final`, không copy remappings, build ba entrypoint với `FOUNDRY_AUTO_DETECT_REMAPPINGS=false`. Sau đó chạy `bun scripts/verify-credential-publication.ts --evidence-dir <folder> --phase3-artifacts <scratch/out>`; chỉ thêm `--write-profile` khi muốn cập nhật source pin sau một review mới. Script chỉ đọc RPC, không có ví/sign/broadcast.

Mỗi lần tra cứu trong UI xác minh RPC chain, finalized block/hash, runtime hash cả bốn contract, bindings, Registry/escrow/creator và credential tại cùng block. Credential đã cấp phải có owner=Creator, locked=true và metadata inline UTF-8 JSON khớp snapshot. Metadata là văn bản; không fetch URL hoặc render HTML. Cuối lần đọc phải còn canonical cùng block/hash và chain. Edit project ID xóa kết quả ngay, epoch loại phản hồi muộn kể cả khi nhập lại ID cũ. Dashboard badge pin theo account/provider/portfolio block và kiểm tra code/bindings. RPC lỗi hoặc sai dữ liệu không trở thành eligibility/credential đã xác minh.

## Release và giới hạn

Baseline main `909882489c55b9c92339f17a859a7472a5198ebf`; rollback deployment `9429be7d-2682-457d-a979-df1ba7eafef8`. Merge commit giữ đầy đủ parent; subject `[CF-Pages-Skip]`. Trước merge/release phải đọc lại main, PR HEAD, CI và Cloudflare project `trustlaunch`, production branch/main, automatic production=false. Release duy nhất là upload `dist` đã guard, gắn merge SHA; kiểm chứng artifact hash và hosted browser trên canonical URL và deployment URL. Không đổi domain/project/config hoặc phát hành scope chưa review.

Các nghiệm thu Phase1–6 giữ nguyên phạm vi lịch sử. Phase3 revised scope không giải phóng original G1/G7. Phase4 vẫn PARTIAL1/6LIVE, năm LIVE + advanced recovery Owner-deferred. Không có tuyên bố 6/6 COMPLETE hoặc ALL FEATURES PUBLIC. Mint, write thực, privileged tooling và production configuration chưa đủ điều kiện tiếp tục bị giới hạn; xem matrix và báo cáo website để biết chính xác các URL đã được kiểm chứng sau release.

## Kết quả release và hotfix routing (2026-11-13)

Đã phát hành: PR #17 (`60fb8666`), hotfix PR #18 (`32723fef519099549e7e1230de139e25c90aadab`), deployment `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` (rollback baseline trước #17: `9429be7d-2682-457d-a979-df1ba7eafef8`; production trước #18: `3d0d8109-6d15-4b79-9993-8596dfb876b6`).

Bài học routing: rule `<route> /owner/index.html 200` khiến Cloudflare Pages trả `308 -> /owner/` và mất deep link; rule đúng là `<route> /owner/ 200`. Server mô phỏng local không tái hiện được hành vi canonicalisation này, nên `verify:deeplinks-live` kiểm trực tiếp trên `pages.dev` (raw HTTP không redirect, trình duyệt giữ pathname/query, reload). Phần "Release và giới hạn" ở trên mô tả kế hoạch trước release; trạng thái thực tế là mục này và [RELEASE_NOTES.md](../RELEASE_NOTES.md) (gồm hướng dẫn deploy/rollback). Production auto-deploy tắt (`production_deployments_enabled: false`), nên merge không tự phát hành.

