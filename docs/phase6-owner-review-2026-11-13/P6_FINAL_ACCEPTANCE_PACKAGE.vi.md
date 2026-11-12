# Phase 6 — Gói nghiệm thu kỹ thuật cuối (13/11/2026)

**TECHNICAL ACCEPTANCE READY** cho source đã kiểm tại `4971d1b1`, GitHub CI tại `3c241eeb`. Local pipeline 37/37, technical/security review và CI 3/3 PASS. Commit chốt hồ sơ sau đó chỉ sửa tài liệu/evidence; checks trên head cuối được ghi trong Draft PR và báo cáo Owner. **HOSTED ACCEPTANCE PENDING · OWNER APPROVAL PENDING. Phase 6 vẫn IN PROGRESS.**

## A. Bàn giao và phạm vi

Codex tiếp quản đúng worktree `.worktrees/phase6-labs-20261112`, branch `feature/phase6-labs`; worktree UI ở thư mục gốc giữ nguyên. [Checkpoint bàn giao](./P6_CODEX_HANDOFF_CHECKPOINT.vi.md) ghi nguyên trạng HEAD, 14 file tài liệu chưa commit, patch bảo toàn và phân loại từng phần việc.

Claude đã hoàn thành badge dashboard và trạng thái không đủ điều kiện (`aa251f486450b471d79b5827411337f8b5c2485f`), thêm unit/component/integration và 4 browser cases (`443edbccbb7c18568e741766f0f2fdbb577ee396`). Lượt regression trên HEAD đó còn dở, remote vẫn ở `928f033498185d1289b79784aef82b551855f16e`; không có PR.

Codex giữ toàn bộ implementation hợp lệ, sửa một lỗi stale credential context, thêm 5 regression cases và đưa E2E credential vào CI: `4971d1b1bcdec33ebea95d1a52b149076af4e65d`.

Nguồn requirement: [acceptance matrix §3–4](../PHASE6_ACCEPTANCE_MATRIX.vi.md), [CredentialNFT v1 §12 bước 5](../PHASE6_CREDENTIAL_NFT_SPEC.vi.md), roadmap Phase 6 và chỉ thị Final Completion/Takeover của Owner. Các tiêu chí matrix vẫn PROPOSED về mặt Owner acceptance; quyền triển khai/verification trong nhiệm vụ này không tự nghiệm thu tiêu chí.

## B. Implementation và CredentialNFT

Thay đổi từ baseline remote `928f0334`:

- Thêm `frontend/src/features/credential/CreatorCredentialBadge.tsx`, test cùng tên và `credentialText.ts`; tích hợp vào `SepoliaDashboardPage` cho danh sách dự án do account hiện tại tạo.
- `readCredentialStatus` nhận snapshot block và creator trong Registry; mọi read ghim cùng block. Kiểm binding Registry/Coordinator, project/escrow/creator của credential; mismatch không được hiển thị là verified.
- Badge có loading, issued, eligible-not-minted, ineligible và read-error/unknown; wallet disconnected/unsupported chain được dashboard chặn trước khi đọc portfolio. Không có credential mock fallback trong dashboard.
- Khóa kết quả theo chain, CredentialNFT, Registry, Coordinator, RPC client, project, escrow, creator và block; kết quả nguồn cũ bị loại ngay khi render.
- `CredentialPanel` bổ sung lý do không đủ điều kiện và liên kết tới lịch sử `MilestoneFinalized` có block/transaction provenance. `issuedAtBlock` được gọi đúng là block cấp, chỉ là upper bound của thời điểm hoàn tất.
- Thêm `frontend/browser/credential-dashboard.browser.ts`, `frontend/playwright.credential.config.ts`, `frontend/scripts/serve-credential-fixture.ts`; bổ sung gas headroom 25% cho fixture Anvil hiện hữu. Workflow CI frontend chạy suite credential sau governance.

**Giới hạn giữ nguyên:** credential UI chỉ bật ở development Full DApp với cấu hình explicit; production wiring và badge Portfolio Public chưa bật. Không đổi contract/bindings, không thêm revocation hoặc contract mới, không tạo giao dịch trên Sepolia. Deploy/mint D2 là evidence finalized được giữ từ 10/11, đã đọc lại các file `FINALIZED.json`, không phải RPC observation mới.

## C. Verification và provenance

Source implementation được kiểm: **`4971d1b1bcdec33ebea95d1a52b149076af4e65d`**. Pipeline: [run_regression.py](../evidence/phase6-final-2026-11-13/run_regression.py), đi theo các job/steps chính thức rồi thêm năm lab trên Full build, credential E2E và PoS vectors độc lập. Đây là lượt mới, không lấy PASS của báo cáo cũ thay cho kiểm chứng source mới.

Kết quả máy và SHA-256 từng log: [REGRESSION-SUMMARY.json](../evidence/phase6-final-2026-11-13/REGRESSION-SUMMARY.json). Raw logs/machine results/source manifest ở `.verification/p6-codex-takeover-20261113/regression/` (gitignore). Các tài liệu sau source commit được kiểm riêng về link/status; tests và fixtures không tham chiếu những file trạng thái đang sửa.

| Suite / guard | Kết quả final |
|---|---|
| Evidence tools, vendor pins | 9 + 12 Python tests; 59 vendored files khớp pin |
| Forge fmt/build/test | PASS; **329/329**, 26 suites, 0 failed/skipped |
| Frozen lockfile, lint/typechecks, binding guards | PASS; 7 typechecks và 3 binding guards |
| Vitest | **3317/3317**, 160 files, 0 failed/skipped |
| Indexer governance / core / API / reviewer backend | **20/20 + 198/198**; 5 API scripts + 45 backend cases PASS |
| Public + Full build và runtime/assets/portfolio guards | PASS; public asset scan 40 files, 0 findings |
| Browser Public / Phase 5 readiness | **61/61 · 10/10** |
| Browser Full DApp / Final UX / Vesting / Governance | **32/32 · 5/5 · 8/8 · 7/7** |
| Browser CredentialNFT | **4/4** trên owned loopback Anvil; wallet chỉ identity reads |
| Năm lab trên Full build | **56/56** |
| PoS independent golden checks | **736/736**, 0 failures |

**37/37 bước exit 0; 0 final FAIL/SKIPPED/FLAKY.** Tổng browser cases thực thi: 183 (Public/Full/artifact-specific suites). Node/Bun/Foundry khớp CI pins; Python local được ghi riêng trong evidence.

Tests tăng từ baseline 3286 lên **3317**: Claude thêm 26, Codex thêm 5. Năm tests mới đều FAIL trước sửa context, PASS sau sửa; không giảm coverage, không đổi assertion cũ để che lỗi. Lần chạy browser ban đầu bị sandbox chặn bind loopback; rerun được cấp quyền với fixture localhost đã PASS 4/4. Đây là lỗi môi trường của lần thử, không phải kết quả final.

## D. Security và technical review

| Mức | Phát hiện | Xử lý |
|---|---|---|
| Critical | 0 | — |
| High | 0 trong phần code review | — |
| Medium | 1: badge giữ kết quả đã cấp khi đổi nguồn credential/RPC ở cùng project/block | Đã sửa tại `4971d1b1`, 5 regression cases |
| Low | Ba ghi nhận từ baseline: validation toàn form PoS; kiểm history mỗi progress (tối đa 1024 round); cảnh báo chunk >500 kB | Giữ scope đã nhận; không mở thêm tính năng |

Review cả source Claude lẫn bản sửa Codex: credential binding/creator/block, wallet/chain và async cancellation; errors fail closed; React escape text, không chèn HTML; labels/status/links accessible. Đã xem screenshot dashboard 390 px từ Anvil: hai trạng thái issued/Refundable hiển thị vừa khung; evidence `.verification/p6-codex-takeover-20261113/credential-dashboard-issued-390.png`. Model lab dùng bigint, giới hạn input/workload, viem cho crypto, Worker có cleanup/cancel/stale-result guards; PoS rejection sampling không modulo fallback. `performance.now()` chỉ điều phối time budget trong Worker, không tham gia seed/model. Browser suites kiểm tương tác thật và ranh giới no-wallet/no-RPC của lab.

[Quét secret có phạm vi](../evidence/phase6-final-2026-11-13/secret-scan.json) kiểm các commit mới so với `928f0334`, không có finding; kết hợp review diff thủ công. Đây là pattern scan, không phải cam kết phát hiện mọi loại secret. Raw Cloudflare OAuth, environment variables, key material và raw API logs không nằm trong Git.

Rủi ro release còn giữ: `main` không được bảo vệ; merge title mặc định không có skip prefix có thể deploy production. Đây là gate Owner, được mô tả tại [release safety report](./P6_RELEASE_SAFETY_REPORT.md); nhiệm vụ này không merge hoặc thay đổi cài đặt.

## E. Traceability và bảy deliverable

[Acceptance traceability](./P6_ACCEPTANCE_TRACEABILITY.md) map từng requirement ID với source specification, implementation, implementation SHA, test ID, evidence và verdict. Verification chung trên source `4971d1b1`; CI trên từng head được ghi ở mục F. N/A revocation có quyết định Owner trong spec v1, không tự đổi thành PASS.

| Deliverable | Requirement IDs | Implementation revision | Evidence / verdict kỹ thuật |
|---|---|---|---|
| CredentialNFT v1 | P6-CRED-01…04 | `1ca09d1c`, `f3dc05cb`, `aa251f48`, `443edbcc`, `4971d1b1` | Forge credential + frontend model/component/dashboard + Anvil browser; finalized deploy/mint lưu từ 10/11. TECHNICAL PASS; hosted/Owner pending |
| Hash Commitment Lab | P6-HASH-01 | `bed96c6f` (đã trên main) | Hash model/component; browser workflow giữ nguyên. TECHNICAL PASS; hosted/Owner pending |
| Merkle Tree Lab | P6-MERKLE-01…03 | `093ef38101ff6dc1796a6e08d5b2e8e7761b02ee` | Golden root/proof, tamper/index/odd/duplicate cases; browser Public + Full. TECHNICAL PASS; hosted/Owner pending |
| Signature/EIP-712 | P6-SIG-01…03 | `4f0a14a7d961120d30be4e2c6409a91162787d57` | Published vector, signer/domain tamper, separate policy; browser Public + Full. TECHNICAL PASS; hosted/Owner pending |
| EVM Transaction | P6-TX-01…03 | `adebe63b7c21405656e693a51f619d7e6ec65465`, `c7f9ca490b10ffe5ecca9fa1b6c42625cc1011ae` | ABI/bigint/receipt identity/fees; browser Public + Full. TECHNICAL PASS; hosted/Owner pending |
| PoW Simulation | P6-POW-01…03 | `9a15e0f564696f3449e56f8efd9e7c0028207bab`, `ac474c691c39809bb274c084f46b2dfb7ff02ff2` | Independent SHA-256/header/target vectors; Worker lifecycle + browser. TECHNICAL PASS; hosted/Owner pending |
| PoS Simulation | P6-POS-01…03 | `2a400c2fd0d6999f4d389e4f0031ea579ecf2024`, `51f311fa60bc328314495eac11bfcabff7003585` | Independent 736 checks + interval/determinism/bigint/Worker/browser. TECHNICAL PASS; hosted/Owner pending |

P6-COMMON-01…06 áp dụng cho năm lab mới: offline boundaries, reproducibility, bounded inputs/work, educational scope, Public/Full routing và tách technical/hosted/Owner status. [Preservation audit](../evidence/phase6-final-2026-11-13/preservation-audit.json) xác nhận bảy checkpoint và hai commit PoS còn nguyên; lab sources không đổi từ `51f311fa`, contracts/deployment records không đổi so với main.

Tài liệu cập nhật: acceptance matrix, status register, roadmap, `PROJECT_STATUS.md`, CredentialNFT spec, README/index, ADR và Owner review reports. Các report baseline/verification lúc 00:40 được giữ như snapshot lịch sử và nối tới package này.

## F. GitHub và controlled push

- Branch duy nhất được phép push: `feature/phase6-labs` → `origin/feature/phase6-labs`.
- Baseline remote: `928f033498185d1289b79784aef82b551855f16e`; CI [run 43272914131](https://github.com/tienmanh28/TrustLaunch/actions/runs/43272914131) đã PASS 3/3, chưa chứng minh badge mới.
- Source mới: `4971d1b1bcdec33ebea95d1a52b149076af4e65d`. GitHub CI trên **`3c241eeb93d4f67de5672c6fe4c13b1b6c8cc424`**: [run 43289612103](https://github.com/tienmanh28/TrustLaunch/actions/runs/43289612103), `contracts`, `evidence-tools`, `frontend` đều **success**, gồm credential browser 4/4. Full CI logs được giữ ngoài Git; [remote observation](../evidence/phase6-final-2026-11-13/REMOTE-OBSERVATION.json) giữ run/job/commit identities.
- Draft PR: **[#16](https://github.com/tienmanh28/TrustLaunch/pull/16)**, `feature/phase6-labs` → `main`. Không merge. Commit chốt tài liệu tiếp theo giữ source nguyên vẹn; head và CI push/pull_request hiện hành được ghi tại [PR checks](https://github.com/tienmanh28/TrustLaunch/pull/16/checks) và body PR sau khi hoàn tất. Đây là ledger bên ngoài Git để tránh vòng tự tham chiếu commit chứa chính trạng thái CI của nó.
- Head của mỗi push phải có message bắt đầu bằng `[CF-Pages-Skip]`, local/security/doc/release gates PASS, remote không đổi ngoài dự kiến. Không force push, tag, merge hay amend commit Claude.

## G. Cloudflare

GET API kiểm lại 13/11/2026 02:05 (+07): production branch `main`; preview custom include `*`, build watch paths `*`. 36/36 historical tagged preview records skipped, stage idle. Production hiện tại là `b9b12227-0ce2-49e7-9cdc-7f170c0df17b`, commit `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39`. Feature branch baseline `928f0334` skipped.

Cloudflare hỗ trợ PR preview URLs; skip prefix ở head là gate đã kiểm chứng với cấu hình thật. Phải đọc deployment API sau push và sau mở Draft PR; không suy ra an toàn chỉ từ PR title hoặc absence của workflow deploy. Tham chiếu: [Cloudflare GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).

## H. Phần còn chờ nghiệm thu

- Hosted acceptance trên exact deployment: **PENDING**; năm lab mới chưa publish. Hash Lab có deployment lịch sử nhưng chưa có hosted acceptance mới trong lượt này.
- Production credential wiring / Portfolio Public badge: chưa bật; giữ gate hiện hành, Owner quyết định release riêng.
- Cross-browser ngoài Chromium: chưa kiểm chứng trong nhiệm vụ này.
- Owner review/acceptance của từng tiêu chí và bảy deliverable: **PENDING**; revocation v1 giữ N/A theo quyết định đã ghi.
- Merge, production deployment và giao dịch blockchain công khai: thuộc approval/action của Owner, chưa thực hiện.

Hosted checklist sau release: ghi deployment ID/commit/build; chạy sáu lab trên mobile/desktop, keyboard/reset/error/tamper/Worker cancellation; kiểm 0 wallet/RPC của lab; nếu credential UI được bật thì kiểm binding, wallet/network, creator badge và receipt trên cấu hình đó. Ghi evidence cho từng bước trước khi Owner đóng Phase 6.

## I. Khuyến nghị cuối

**TECHNICAL ACCEPTANCE READY.** Local pipeline **37/37 PASS**, source unchanged (764 tracked source files ghim SHA-256), CI trên `3c241eeb93d4f67de5672c6fe4c13b1b6c8cc424` **3/3 PASS**, security review không còn Critical/High/Medium code finding. Draft PR [#16](https://github.com/tienmanh28/TrustLaunch/pull/16) sẵn sàng cho Owner review; checks của commit chốt tài liệu được theo dõi trên đúng head qua PR. Hosted và Owner approval giữ PENDING; không dùng technical readiness để tự đánh dấu Phase 6 COMPLETE.


Kiểm tra cuối: bảy deliverable có implementation/test/evidence; badge hoàn thành trong build gate đã ghi; không thiếu requirement kỹ thuật trong scope; không có regression ở các suite đã chạy; local và CI source PASS; tài liệu nhất quán; Cloudflare skip/production unchanged; Draft PR giữ Draft. Hosted và Owner acceptance vẫn PENDING.
