# TrustLaunch — đối chiếu trạng thái và chuẩn bị Phase 6

**Ngày:** 12/11/2026, ICT. **Phạm vi:** cập nhật tài liệu hiện hành theo bằng chứng đã có; không phải execution, deployment hoặc nghiệm thu tính năng mới.

Owner đã phê duyệt tạo branch/worktree riêng, reconciliation và acceptance matrix. Baseline là exact remote `main` được đọc qua GitHub API ngay trước khi tạo: `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39`. Branch `feature/phase6-labs`, worktree `.worktrees/phase6-labs-20261112`; trước khi sửa, HEAD khớp baseline và Git status sạch. Workspace ban đầu vẫn ở `ui/ambient-motion-background-2026-10-11` / `9dd17424`, giữ nguyên thay đổi chưa commit.

Nguồn đọc hiện hành: [PROJECT_STATUS.md](../PROJECT_STATUS.md), [STATUS_REGISTER.md](./STATUS_REGISTER.md), [ROADMAP.md](./ROADMAP.md). Chi tiết lab nằm trong [acceptance matrix](./PHASE6_ACCEPTANCE_MATRIX.vi.md), với các tiêu chí MVP mới vẫn **PROPOSED**. Chưa bắt đầu lập trình năm lab.

## 1. Kết quả đối chiếu theo phase

| Hạng mục | Trạng thái hiện hành | Giới hạn diễn giải |
|---|---|---|
| Phase 3 revised scope | **DONE / PASS WITH DOCUMENTED DEVIATION** theo Option B đã được Owner duyệt | Chỉ đúng artifact và các ngoại lệ đã bind; không mở rộng acceptance sang build khác |
| Phase 3 original scope | **PARTIAL**, G1/G7 **BLOCKED**, ngoài portfolio scope theo quyết định Owner | Không đổi các gate gốc thành PASS hoặc coi provenance độc lập đã có |
| Phase 4 | **PARTIAL**, Objective-timeout là một trong sáu LIVE scenarios đã FINAL PASS; năm scenario còn lại và recovery Owner-deferred | Receipt thành công hoặc local tests không thay FULL scenario acceptance |
| Phase 4 Primary-overturn | **SubmitEvidence thành công; scenario chưa hoàn tất** | Chưa thể ghi scenario DONE; recovery vẫn dừng ở checkpoint seal 94 |
| Phase 5 | **DONE trong Sepolia sandbox được Owner nhận: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP** | Không phải production token/treasury acceptance; step 13 không có transaction |
| Phase 6 CredentialNFT v1 | Contract/tests/merge, deployment và mint D2 đã hoàn thành phần kỹ thuật tương ứng | Không suy toàn Phase 6 đã nghiệm thu; không yêu cầu deploy hoặc mint lại |
| Phase 6 Hash Lab | Engineering/tests/merge đã hoàn thành; có record deploy public từ `main` ngày 11/11 | Không suy các lab khác đã xây hoặc có fresh hosted verification trong lượt chuẩn bị |
| Năm lab còn lại | **NOT STARTED**, tiêu chí chi tiết **PROPOSED** | Owner đồng ý hướng phát triển và cho chuẩn bị; implementation cần nhiệm vụ tiếp theo |

Phase 3 dựa trên [closure ngày 02/11](./PHASE3_CLOSURE_2026-11-02.vi.md) và [status snapshot có ngày](./PHASE3_ACCEPTANCE_STATUS.json). Snapshot original/revised và [frozen evidence index](./PHASE3_EVIDENCE_INDEX.json) giữ nguyên. Amendment được ghi là `P3-OPTION-B-20261027-v1`, SHA-256 `a6579d798ead94075815f0452abeaee7a02ed9d8358fd2a8fbd74fed4eac62b3`.

## 2. Phase 4 — SubmitEvidence và bốn deviations

Primary-overturn đã có [transaction SubmitEvidence](https://sepolia.etherscan.io/tx/0x4b9e3169ed58e63b2b2913996159cc8a42fb20589a8c77accd677ac0d6b5816e), block **12048442**, hash block `0xf1f808b971575d919c358e52d1250154181e77ed85714547f1fcc88d80398694`. Record acceptance ghi `SUBMIT_STRICT_AND_LEARNING_FINAL_PASS`, `policyConformant=true` và `PASS_BOTH_CANONICAL_RPCS`. Điều đó đóng bước Submit của lần thử đó, không đóng scenario Primary-overturn. Hồ sơ sau Submit ghi lỡ admission window và recovery chưa bắt đầu clock retry/review mới.

Ledger được giữ có SHA-256 `1a587289ac26c6335a03a2c8e91c4aea496115efd298d26ffb75405d5f9bd6d6`: **33 entries**, trong đó 29 `FINALIZED_SUCCESS` và bốn `FINALIZED_SUCCESS_POLICY_MISMATCH_STOP`.

| Entry | Transaction | `policyConformant` | Acceptance/disposition được giữ nguyên |
|---|---|---|---|
| Transfer / nonce 72 | [`0xbf4f1ff9…60c7a`](https://sepolia.etherscan.io/tx/0xbf4f1ff9c86927c663632be7a66b7a37ff3107e79dff03db6851fc812ed60c7a) | `false` | `BLOCKED_OWNER_DISPOSITION_AND_DIRECT_WALLET_PATH_REQUIRED` |
| Transfer / nonce 73 | [`0x6cb61db9…83067`](https://sepolia.etherscan.io/tx/0x6cb61db9fb7a00facc6f01f73c263ecd57ad16c4215c00ab76ad22f35c283067) | `false` | `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| Stake / nonce 13 | [`0x646cd906…bb87`](https://sepolia.etherscan.io/tx/0x646cd906624ad85cb6cd6118503a19ec921717da2662f5f2b98abc8ade48bb87) | `false` | `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| FundBudget / nonce 76 | [`0xd601e73f…9df03`](https://sepolia.etherscan.io/tx/0xd601e73fec4ed3cc7fd6aef7178e059b2c84f4ab4aaaefe28354d4ce6989df03) | `false` | `FUNDBUDGET40_LEARNING_FINAL_PASS_STRICT_DEVIATION` |

Không đổi bất kỳ entry nào thành strict PASS. Những nhãn này là bằng chứng về disposition trong ledger được giữ; lượt chuẩn bị không xác lập một quyết định Owner mới để đóng chúng.

Checkpoint seal 94 ghi `activePermitId=null`, reservation `0`, `signingAllowedNow=false`, `nextSigningAuthorized=false`; authority hết hạn `2026-11-05T07:33:20Z`. Giới hạn tối đa 11 future transactions trong recovery authorization cũ không phải một phép đếm công việc hiện còn phải chạy. Không renew authority hoặc tiếp tục recovery trong nhiệm vụ này.

## 3. Phase 5 — kết quả cuối thay checkpoint giữa phiên

[Public acceptance evidence](./PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md) và journal revision **73** thống nhất: bước 1–12 và 14–18 là **17 entries VERIFIED**; bước 13 là `SKIPPED_BY_OWNER_APPROVAL`, reference `P5-10B-OPTIONB-20261109`. Không có transaction cho bước 13 và không còn bước bắt buộc chờ execution trong package đã được Owner nhận.

| Record | Identity được đối chiếu |
|---|---|
| Manifest | SHA-256 `7ef8f78d4e2575a7f3cf369ff06aec19398fd809dc7f014499b982f9dccfad40` |
| Approval v8, thêm skip 13 | SHA-256 `8ee62d518c63081d82983ecf7001ee286ff6167814a279a423418898e5a3140a` |
| Approval v9 tại completion | SHA-256 `487bb57afff187813c3472fa267e89131f0f0e3cb7582b2a458a4325fb1b36aa`; hết hạn `2026-11-09T16:00:00Z` |
| Acceptance snapshot | SHA-256 `c49d9025bf6cfd428f27107de685e6c78ea29a4968f72a1dd17111ca7e19c38a`; as-of block 12098317 |
| Owner decision record | SHA-256 `60b79aaeab01696874c231f0a304fbf651bb900fb83bdfb4272ff67526f47a46`; acceptance ngày 09/11, có addendum xác nhận sau CI xanh |

Snapshot giữ `phase5PASS=false` và `CANONICAL_CHECKS_COMPLETE_OWNER_ACCEPTANCE_REVIEW_REQUIRED` vì code không tự quyết định nghiệm thu thay Owner. Quyết định con người được ghi riêng. Chuỗi cũ "18 exact reviewed intents" trong snapshot không được sửa lại; implementation sau đó đã sửa cách đếm ở `14dd3da5`. Endpoint deadline đã có remediation `07aa8c3e`. Các descendant CI runs được ghi trong addendum; không tuyên bố candidate `387b5ff0` có CI run riêng.

Production policy P5-01/P509-04 vẫn deferred; P509-03 vẫn là accepted LOW residual. Approval thực thi đã hết hạn; tài liệu này không tạo quyền giao dịch mới.

## 4. Phase 6 — kỹ thuật đã giao và phạm vi chưa làm

CredentialNFT tại [`0xF4AC81A27e1112130D11d332b80D065742deC9a5`](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5):

- [Deploy transaction](https://sepolia.etherscan.io/tx/0x297906ba55287eb4256f76b93cd5da36a33859591141679f13a1515bb6f767fa), block **12103401**.
- [Mint D2 transaction](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6), block **12103562**; recipient là creator D2 `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`.
- Hai finalized records giữ nhãn `FINALIZED_VERIFIED`. v1 không có admin/revocation; credential chứng minh lifecycle Completed theo binding, không chứng minh chất lượng dự án.

Hash Lab có source/test tại [module lab](../frontend/src/features/lab/hashLab.ts) và [vectors](../frontend/src/features/lab/hashLab.test.ts); feature commit `bed96c6f`, được consolidation vào `main` qua PR #8, merge `df53b298`. Record deployment public ngày 11/11 từ `main` được giữ trong current status. Đây là **1/6 chủ đề learning tools**, ngoài deliverable CredentialNFT.

Merkle, Signature/EIP-712, EVM Transaction, PoW và PoS vẫn NOT STARTED. No-revocation của NFT v1 và ERC-4337/paymaster ngoài scope là các quyết định đã có; không mở lại trong chuẩn bị này. Các optional features khác không được thêm vào kế hoạch.

## 5. Checkpoint và đường dẫn lịch sử

| Nguồn giữ nguyên | Cách đọc từ trạng thái hiện hành |
|---|---|
| [Phase 3 closure/status ngày 02/11](./PHASE3_CLOSURE_2026-11-02.vi.md) | Giữ original PARTIAL và revised acceptance đúng artifact; current portfolio labels đọc ở register |
| [Phase 4 offline candidate ngày 02/11](./PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md), README tiếng Việt checkpoint 02/11 | Seal 90/32 entries và "Submit chưa làm" là snapshot cũ; current record đã đến seal 94/33 và Submit success |
| `CHECKPOINT_PARTIAL_RESULT.md` của P5 | 12 VERIFIED / bước 13–18 chưa thử là trạng thái trước approved skip và các bước 14–18 |
| [P5-09 report](./PHASE5_P509_SECURITY_INTEGRATION.vi.md) | "CI chưa chạy / P5-10 chưa ready" thuộc thời điểm report; dùng public acceptance và addendum cho diễn biến sau |
| [CredentialNFT spec](./PHASE6_CREDENTIAL_NFT_SPEC.vi.md), deploy-readiness README cũ | Header "chưa deploy" là pre-deployment; deploy/mint records ở trên xảy ra sau đó |
| [Portfolio closure ngày 05/11](./PORTFOLIO_V1_CLOSURE_AND_PHASE5.vi.md) | Link `./PROJECT_STATUS.json` trong closure không có đích ở baseline. Dùng [PROJECT_STATUS.md](../PROJECT_STATUS.md) và [STATUS_REGISTER.md](./STATUS_REGISTER.md); giữ closure nguyên văn, không tạo JSON giả để lấp lịch sử |
| [EVIDENCE_INDEX.md](../EVIDENCE_INDEX.md) | Giữ các số liệu và artifact identity của release/candidate có ngày; không thay chúng bằng số test hiện tại |
| [Known limitations](./KNOWN_LIMITATIONS.md) | Mô tả UI trước guard là bối cảnh nguyên nhân; current register ghi UI guard đã merge, contract fix vẫn chưa deploy |

Kiểm tra trước chỉnh sửa đã đọc 197 local inline Markdown links trong 12 tài liệu đầu mối, tìm một missing-file target nêu trên. Không coi kiểm tra đường dẫn tệp là xác minh mọi anchor hoặc URL ngoài. Tài liệu điều hướng hiện hành dẫn tới đích thay thế; hồ sơ lịch sử không bị chỉnh sửa.

## 6. Nguồn operational và mức xác minh

Các đường dẫn dưới đây tính từ workspace TrustLaunch gốc, chỉ là định danh để review local; raw operational records không được sao chép vào Git hoặc public assets:

- Phase 4: `.worktrees/phase4-completion-20261027/phase4/sepolia-preparation/v2/execution/GAS-LEDGER.json`; trong `owner-bound-20261028/execution/`: `CHECKPOINT.latest.json` và `primary-overturn-submit-reconciliation-20261102/ACCEPTANCE.json`.
- Phase 5: `.worktrees/phase5-sepolia-preflight-20261105/.verification/p5-10-live-session/P510-7ef8f78d4e2575a7f3cf369ff06aec19398fd809dc7f014499b982f9dccfad40.public.json`; approvals/snapshot/decision trong `.verification/p5-10-readiness-20261108/` của worktree đó.
- Phase 6: `.worktrees/phase6-credential-nft/.verification/phase6-credential-nft-deploy/FINALIZED.json` và `phase6-credential-nft-issue-d2/FINALIZED.json`.

Lượt chuẩn bị chỉ đọc lại các records trên và đối chiếu hashes. Không có RPC observation mới, blockchain write, CI run hoặc hosted acceptance mới. Audit trước đã đọc 52 known receipts qua Tenderly; 20 được đọc thêm qua PublicNode, không phải dual-RPC verification toàn bộ 52. Không suy số receipts đã biết thành toàn bộ chain history hoặc trạng thái mempool.

Baseline CI [run 42874785947](https://github.com/tienmanh28/TrustLaunch/actions/runs/42874785947) được audit trước xác minh tại `d09e0d12`: contracts/frontend/evidence-tools PASS, 329 Solidity tests, 2.082 frontend tests và 198 + 20 indexer tests. Những kết quả đó thuộc baseline, không phải một CI run cho tài liệu chưa commit này. Hosted assets/browser hiện tại chưa được xác minh lại; HTTP 403 từ môi trường audit trước không đủ kết luận site bị hỏng.

## 7. Bước tiếp theo và quyền thực hiện

Nhiệm vụ lập trình đề xuất đầu tiên là **P6-MERKLE-01**, model thuần TypeScript và test vectors theo matrix. Chưa có `merkleLab.ts`, chưa có UI mới. Owner cần giao nhiệm vụ tiếp theo trước khi bắt đầu; tiêu chí MVP mới giữ PROPOSED đến khi Owner nghiệm thu.

Thứ tự đề xuất: Merkle model → Merkle UI/lab navigation → Signature/EIP-712 → EVM Transaction → PoW → PoS → integration/acceptance. Mỗi deliverable giữ riêng trạng thái code, tests, merge, publish và Owner acceptance. Không commit/push/merge/publish, thay smart contracts/frontend/backend hoặc giao dịch trong phạm vi chuẩn bị này.
