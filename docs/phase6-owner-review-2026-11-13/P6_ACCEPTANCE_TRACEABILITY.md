# P6 — Acceptance traceability matrix

Ngày: 2026-11-13. Nguồn tiêu chí: [Phase 6 acceptance matrix](../PHASE6_ACCEPTANCE_MATRIX.vi.md) (mục 3–4, nhãn **PROPOSED**) và mục Phase 6 của [roadmap](../ROADMAP.md). Matrix không tự đổi tiêu chí nào thành APPROVED.

**Viết tắt đường dẫn evidence** (ngoài Git, đã sao lưu và kiểm SHA-256 — xem `P6_EVIDENCE_PRESERVATION_REPORT.md`):

- `EV/` = `~/trustlaunch-evidence/phase6-20261112/`
- `RG/` = `~/trustlaunch-evidence/phase6-readiness-20261113/` (final regression 2026-11-13)
- `FINAL/` = `.verification/p6-codex-takeover-20261113/regression/` tại worktree Phase 6. Tóm tắt không nhạy cảm được giữ trong `docs/evidence/phase6-final-2026-11-13/`; source final `4971d1b1bcdec33ebea95d1a52b149076af4e65d`.

**Kết quả local** trong bảng là của final regression 2026-11-13 trên cây source `51f311fa` (`P6_VERIFICATION_REPORT.md`), trừ khi ghi khác.

**Verification mới:** [gói nghiệm thu cuối](./P6_FINAL_ACCEPTANCE_PACKAGE.vi.md) và `FINAL/REGRESSION-SUMMARY.json` kiểm lại cùng các tiêu chí trên source có badge và sửa lỗi context. Các đường dẫn model/component chỉ ghi tên file bên dưới đều nằm trong `frontend/src/features/lab/`, riêng credential ở `frontend/src/features/credential/` và `frontend/src/blockchain/`. Commit của từng lab ở tiêu đề bảng là implementation revision; kết quả final được gắn với source revision ở trên. Không lấy run #126 làm bằng chứng badge mới.

**Owner status:** không có tiêu chí nào có bản ghi Owner nghiệm thu, nên mọi dòng là **OWNER_ACCEPTANCE_PENDING**. Lưu ý: header của `merkleLab.ts` ghi "Approved matrix convention (Owner approval 2026-11-12)" cho quy ước encoding Merkle. Đó là duyệt quy ước kỹ thuật cho một task, không phải nghiệm thu lab.

## 1. Sáu cấp trạng thái theo deliverable

| Deliverable | Code exists | Feature works (local browser) | Tests pass (local) | CI passes | Production ready (merged + published + hosted) | Owner accepted |
|---|---|---|---|---|---|---|
| CredentialNFT v1 | Contract trên `main`; dashboard badge + trạng thái không đủ điều kiện trên branch (`aa251f48`) | PASS ở browser **local** (4 case, fixture Anvil, dev build); deploy/mint `FINALIZED_VERIFIED` (hồ sơ lưu) | PASS | Contract PASS trên `main`; badge: xem gói nghiệm thu cuối | Contract trên Sepolia; UI credential chỉ có ở dev build | Chưa ghi nhận |
| Hash Commitment Lab | Có — trên `main` | PASS | PASS | PASS trên `main` | Có trên production từ 2026-11-11; hosted check mới: NOT VERIFIED | Chưa ghi nhận |
| Merkle Tree Lab | Có — local `093ef381` | PASS (Public + Full) | PASS | **PASS** (run #126 trên `928f0334`) | Không | Chưa ghi nhận |
| Signature / EIP-712 Lab | Có — local `4f0a14a7` | PASS (Public + Full) | PASS | **PASS** (run #126 trên `928f0334`) | Không | Chưa ghi nhận |
| EVM Transaction Lab | Có — local `adebe63b`, `c7f9ca49` | PASS (Public + Full) | PASS | **PASS** (run #126 trên `928f0334`) | Không | Chưa ghi nhận |
| PoW Simulation | Có — local `9a15e0f5`, `ac474c69` | PASS (Public + Full) | PASS | **PASS** (run #126 trên `928f0334`) | Không | Chưa ghi nhận |
| PoS Simulation | Có — local `2a400c2f`, `51f311fa` | PASS (Public + Full) | PASS | **PASS** (run #126 trên `928f0334`) | Không | Chưa ghi nhận |

## 2. Tiêu chí dùng chung cho năm lab

| ID | Yêu cầu | Implementation | Commit | Test | Evidence | Kết quả local | Blocker còn lại | Owner |
|---|---|---|---|---|---|---|---|---|
| P6-COMMON-01 | Tính local; không ví/private key/RPC/backend/write | 5 module Worker `frontend/src/features/lab/*.worker.ts`; không có `fetch`/provider trong code production lab (rà tĩnh 29 file) | 5 commit lab | Fixture tự động trong cả 5 `frontend/browser/*-lab.browser.ts`: chặn mọi request ngoài GET tĩnh same-origin, ghi mọi lệnh gọi `window.ethereum`, assert rỗng; component tests stub `fetch`/`ethereum` và assert không gọi | `RG/regression-browser-portfolio.json`, `RG/regression-browser-full-labs.json` | PASS | CI PASS (run #126) | PENDING |
| P6-COMMON-02 | Kết quả chính xác, tái lập; không tự viết crypto primitive | Dùng `viem` (keccak, SHA-256 qua `hashLab.sha256Hex`, ABI, RLP, secp256k1); bigint cho mọi giá trị lớn | 5 commit lab | Golden vector độc lập: `merkleLab.test.ts` (Python + `cast`), `signatureLab.test.ts` (vector EIP-712 công bố + độc lập), `evmTransactionLab.test.ts`, `powModel.test.ts`, `posModel.test.ts` (Python hashlib/struct) | `docs/evidence/phase6-pos-vectors-2026-11-12/` (PoS 736/736 kiểm lại); `EV/trustlaunch-p6-pow01/`, `EV/trustlaunch-p6-evm01/` | PASS | CI PASS (run #126) | PENDING |
| P6-COMMON-03 | Input/workload có giới hạn, lỗi rõ ràng, không treo UI | Hằng số giới hạn trong mỗi model (Merkle 1024 lá/1024 byte; PoW budget; PoS 128 validator/1024 round/128 draw); Worker yield + active-time budget | 5 commit lab | Các case "rejects invalid…", "enforces the byte limit…", "invalid range/budget, exact uint64 boundary…"; browser kiểm 2 `requestAnimationFrame` khi đang chạy (PoW/PoS) | như trên | PASS | CI PASS (run #126) | PENDING |
| P6-COMMON-04 | UI giải thích đúng, không claim bảo mật protocol | Mục "Hiểu đúng mô hình"/phạm vi trong từng `*LabPage.tsx` | 5 commit lab | Component test assert nội dung giới hạn (ví dụ PoS: "Không triển khai proposer selection chính xác", "không đáp ứng yêu cầu chống thao túng production") | Review nội dung (P6_DOC_OWNER_REVIEW mục G) | PASS (review + test) | — | PENDING |
| P6-COMMON-05 | Giữ ranh giới Public/Full và Hash Lab mặc định | `LabPage.tsx` (fallback Hash), route `/lab` không đổi, `isPortfolioLocation` không đổi | `093ef381` (route), các commit sau | `src/app/presentation.test.tsx`; `portfolio-public.e2e.ts`; "six labs retain their real workflows…"; `check:portfolio-build`, `check:public-runtime`, `check:public-assets`, `check:full-runtime` | `RG/regression-*.log` | PASS | CI PASS (run #126); hosted NOT VERIFIED | PENDING |
| P6-COMMON-06 | Ghi riêng code/test/merge/deploy/hosted/Owner | Tài liệu này + status register/matrix cập nhật 13/11 | commit docs 13/11 | — | `docs/phase6-owner-review-2026-11-13/` | PASS (tài liệu) | — | PENDING |

## 3. Tiêu chí theo lab

Nguồn riêng từng bảng: Merkle = acceptance matrix §4.4; Signature = §4.3; EVM = §4.7; PoW = §4.5; PoS = §4.6. Tiêu chí common = §3. Credential = §4.1 và CredentialNFT spec §12; Hash = §4.2. Quy ước và scope các tiêu chí không đổi trong Final Completion.

### 3.1 Merkle Tree Lab — commit `093ef38101ff6dc1796a6e08d5b2e8e7761b02ee`

| ID | Yêu cầu | Implementation | Test | Evidence | Kết quả | Blocker |
|---|---|---|---|---|---|---|
| P6-MERKLE-01 | Model tạo root/proof/verify, tái dùng hash helper | `frontend/src/features/lab/merkleLab.ts` | `merkleLab.test.ts` (91) | `EV/trustlaunch-phase6-checkpoint-20261112/merkle-*` | PASS | CI PASS (run #126) |
| P6-MERKLE-02 | Leaf `keccak(0x00‖UTF8)`, node `keccak(0x01‖L‖R)`, giữ thứ tự, duplicate lá lẻ mỗi level, từ chối cây rỗng, cây 1 lá | Header + code `merkleLab.ts` | "matches the ordered, domain-separated three-leaf root", "duplicates the last hash at multiple odd levels", "supports a single leaf…", "keeps pair order instead of using sorted-pair hashing" | như trên | PASS | CI PASS (run #126) |
| P6-MERKLE-03 | UI xem cây/proof, sửa dữ liệu/proof để thấy thất bại, không dedupe | `MerkleLabPage.tsx`, `merkleLabUi.ts`, `merkleLab.worker.ts` | `MerkleLabPage.test.tsx` (19), `merkleLabUi.test.ts` (22); browser `merkle-lab.browser.ts` (8 case: "build, copy, verify, all four tamper controls…", "empty list, singleton…duplicate indexes", "byte validation…reject stale results", responsive 4 viewport) | `RG/regression-browser-portfolio.json`, `RG/regression-browser-full-labs.json` | PASS (Public + Full) | CI PASS (run #126) |

### 3.2 Signature / EIP-712 Lab — commit `4f0a14a7d961120d30be4e2c6409a91162787d57`

| ID | Yêu cầu | Implementation | Test | Evidence | Kết quả | Blocker |
|---|---|---|---|---|---|---|
| P6-SIG-01 | Typed data/domain/chữ ký mẫu công khai, digest, signer; không private key, không `eth_signTypedData` | `signatureLab.ts`; fixture công khai trong `signatureLabUi.ts` | "matches the published Ether Mail domain separator…", "recovers the known public fixture signer" | `docs/evidence/phase6-signature-ui-2026-11-12/`, `EV/trustlaunch-p6-sig02/` | PASS | CI PASS (run #126) |
| P6-SIG-02 | Sửa message/chainId/verifyingContract → không khớp signer; lỗi malformed rõ | `signatureLabUi.ts`, `SignatureLabPage.tsx` | "reports signer mismatch for edits …" (6 case), "reports malformed/invalid JSON message" ; browser "message/domain/chain/contract/signer tampering never creates a matching new signature" | như trên + `RG/` | PASS | CI PASS (run #126) |
| P6-SIG-03 | Verify mật mã tách khỏi policy nonce/deadline của ứng dụng | `signatureLab.ts` (policy riêng, stateless) | "shows ACCEPTED only when both crypto and…", browser "signed-message validity and nonce/deadline acceptance remain independent" | như trên | PASS | CI PASS (run #126) |

### 3.3 EVM Transaction Lab — commits `adebe63b7c21405656e693a51f619d7e6ec65465` (model), `c7f9ca490b10ffe5ecca9fa1b6c42625cc1011ae` (UI)

| ID | Yêu cầu | Implementation | Test | Evidence | Kết quả | Blocker |
|---|---|---|---|---|---|---|
| P6-TX-01 | Type-2 + receipt mẫu công khai; giải thích các field; không gửi | `evmTransactionLab.ts`, `evmTransactionLab.fixtures.ts` | "retains the exact public record approve-transaction-2026-09…", "parses the real Type-2 fields and independently verified id…" | `EV/trustlaunch-p6-evm01/`, `EV/trustlaunch-p6-evm02/` | PASS | CI PASS (run #126) |
| P6-TX-02 | ABI calldata encode/decode, lỗi hex/ABI, bigint chính xác | `evmTransactionLab.ts`, `evmTransactionLabUi.ts` | "encodes/decodes the transfer selector…", "keeps maximum uint256 exact…", "shows ABI DECODE ERROR…"; browser "ABI encode/decode, selector, exact uint256, malformed calldata and reset" | như trên + `RG/` | PASS | CI PASS (run #126) |
| P6-TX-03 | Phân biệt fee cap với phí thực từ receipt; value tách riêng | `evmTransactionLab.ts` (header nêu rõ phạm vi) | "shows independent budget, actual f…", "separates historical receipt fees…"; browser "fee budget versus actual usage…", "historical SUCCESS, hypothetical REVERTED…" | như trên | PASS | CI PASS (run #126) |

### 3.4 PoW Simulation — commits `9a15e0f564696f3449e56f8efd9e7c0028207bab` (model), `ac474c691c39809bb274c084f46b2dfb7ff02ff2` (UI)

| ID | Yêu cầu | Implementation | Test | Evidence | Kết quả | Blocker |
|---|---|---|---|---|---|---|
| P6-POW-01 | Header + nonce theo encoding ghi rõ, `hash < target`, workload giới hạn | `powModel.ts` (header 131 byte, SHA-256 một lần) | `powModel.test.ts` (208): "independent Python hashlib/struct serialization and SHA-256 literals…" | `EV/trustlaunch-p6-pow01/` | PASS | CI PASS (run #126) |
| P6-POW-02 | Tìm kiếm trong Web Worker; progress/cancel/reset; chặn kết quả cũ; dọn Worker | `powLab.worker.ts`, `powLabWorkerRuntime.ts`, `usePowSimulation.ts` | `powLabWorkerRuntime.test.ts` (16), `PowLabPage.test.tsx` (33); browser "Pause/Resume keep one Worker…", "Cancel, restart and Reset never let an old job overwrite…", "Hard Cancel terminates the native Worker…" | `EV/trustlaunch-p6-pow02/`, `RG/` | PASS | CI PASS (run #126) |
| P6-POW-03 | Ghi rõ mô hình giáo dục, không claim bảo vệ hay consensus thật | `PowLabPage.tsx`, header `powModel.ts` ("NOT Bitcoin/Ethash/consensus") | Component test nội dung | review | PASS | — |

### 3.5 PoS Simulation — commits `2a400c2fd0d6999f4d389e4f0031ea579ecf2024` (model), `51f311fa60bc328314495eac11bfcabff7003585` (UI)

| ID | Yêu cầu | Implementation | Test | Evidence | Kết quả | Blocker |
|---|---|---|---|---|---|---|
| P6-POS-01 | Validator/stake, chọn proposer theo trọng số bằng seed tái lập; hiển thị seed và ảnh hưởng của stake | `posModel.ts`, `PosLabPage.tsx` | `posModel.test.ts` (300): golden vector độc lập, "enumerates all 100 tickets with exactly 10/30/60…", "matches every round…1024-round simulation"; browser "exact snapshot, actual module Worker, lossless bigint…" | `docs/evidence/phase6-pos-vectors-2026-11-12/` (736/736), `EV/trustlaunch-p6-pos01-20261112/` | PASS | CI PASS (run #126) |
| P6-POS-02 | Validate ID/stake/tổng; tổng 0, số âm/sai format, giới hạn batch; cùng input/seed → cùng kết quả | `posModel.ts` (`normalize`, `NO_ELIGIBLE_STAKE`), `posLabUi.ts` | "rejects zero total eligible stake…", "rejects invalid or imprecise stake…", "produces identical rounds across batch sizes…"; browser "validator CRUD…duplicate IDs and negative input errors", "zero eligible total blocks selection…", "1024-round … replay" | `EV/trustlaunch-p6-pos02-20261112/`, `RG/` | PASS | CI PASS (run #126) |
| P6-POS-03 | Giải thích weighted selection; không economics/APY/slashing/staking contract; seed chỉ phục vụ mô phỏng | Mục 05 "Hiểu đúng mô hình" + aside phạm vi trong `PosLabPage.tsx` | "renders exact snapshot/weights, intervals and education…" | review (P6_DOC_OWNER_REVIEW mục G) | PASS | — |
| (Worker) | Không chặn UI; Pause/Resume/Cancel/Hard Cancel; chặn kết quả cũ | `usePosSimulation.ts`, `posLabWorkerRuntime.ts`, `posLab.worker.ts` | `posLabWorkerRuntime.test.ts` (19), `PosLabPage.test.tsx` (32); browser 16 case | `RG/` | PASS | CI PASS (run #126) |

Reward accounting, penalty và slashing **không thuộc phạm vi** P6-POS (P6-POS-03 loại trừ rõ); model không triển khai các phần này và UI nói rõ điều đó.

## 4. CredentialNFT v1 và Hash Lab (đã trên `main`)

| ID | Yêu cầu | Implementation | Commit | Test | Evidence | Kết quả | Blocker / ghi chú |
|---|---|---|---|---|---|---|---|
| P6-CRED-01 | Credential kiểm chứng độc lập; xác định issuer/mục đích | `contracts/src/CredentialNFT.sol` (tokenId domain-bound, metadata `issuedAtBlock`) | `1ca09d1c` (trên `main`) | `contracts/test/CredentialNFT.t.sol`, `DeployCredentialNFT.t.sol`; `frontend/src/blockchain/credential.test.ts`, `src/preflight/credentialDeploy.test.ts` (ghim initcode) | Hồ sơ `FINALIZED_VERIFIED` deploy (block 12103401) và mint D2 (block 12103562) trong `.worktrees/phase6-credential-nft/.verification/` | PASS (Forge 30/30 + frontend 55) | Không có RPC observation mới trong lượt này |
| P6-CRED-02 | Không bán/chuyển nhượng được | ERC-5192 locked; mọi transfer/approval revert | `1ca09d1c` | `CredentialNFT.t.sol` ("testTransfersAndApprovalsRevertForOwnerStrangerAndDeployer"); `CredentialNFT.security.t.sol` (8 test về binding giả, reentrancy, fail-closed) | như trên | PASS | — |
| P6-CRED-03 | "Revoked credentials are clearly reported" (roadmap gốc) | Không có — v1 **không có revocation** theo quyết định Owner | — | — | `docs/PHASE6_CREDENTIAL_NFT_SPEC.vi.md` | **N/A theo quyết định Owner** | Cần Owner ghi nhận khi đóng phase |
| P6-CRED-04 | Spec §12 bước 5: trang dự án (Đã cấp / Đủ điều kiện, chưa mint / Không đủ điều kiện + scale + block hoàn tất) và badge dashboard cho creator | `CredentialPanel.tsx`, `CreatorCredentialBadge.tsx`, `SepoliaDashboardPage.tsx`, `credential.ts` | `f3dc05cb`, `aa251f48`, `443edbcc`, `4971d1b1` | `credential.test.ts` (12), `CredentialPanel.test.tsx` (13), `CreatorCredentialBadge.test.tsx` (17), `SepoliaDashboardPage.test.tsx` (11); browser `credential-dashboard.browser.ts` (4) | `FINAL/vitest.json`, `FINAL/browser-credential.log` | PASS (53 unit/component/integration + 4 browser cases) | Block hoàn tất qua liên kết tới lịch sử event trên cùng trang; UI chỉ ở dev build; browser suite có trong CI từ `4971d1b1` |
| P6-HASH-01 | Hash text/file, Keccak/SHA-256, avalanche, tính lại project ID/token ID D2 | `frontend/src/features/lab/hashLab.ts`, `HashLabPage.tsx` | `bed96c6f` (trên `main`) | `hashLab.test.ts` (12), `HashLabPage.test.tsx` (2); tương tác hash trong case "six labs…" | — | PASS | Hosted check mới: NOT VERIFIED; giao diện `/lab` đổi khi merge |

## 5. Tổng hợp MISSING / NOT VERIFIED

| Mục | Nhãn |
|---|---|
| GitHub CI cho các head đã push | PASS trên `928f0334` (run #126); head cuối: xem gói nghiệm thu cuối |
| Merge, publish, hosted acceptance năm lab | Chưa thực hiện |
| Browser E2E cho CredentialNFT | Có ở local và CI (4 case); chạy trên dev build vì UI credential chỉ bật ở dev |
| Tiêu chí revocation của roadmap | N/A theo quyết định Owner, chưa ghi nhận chính thức khi đóng phase |
| Hosted check mới cho Hash Lab | NOT VERIFIED |
| Owner acceptance từng tiêu chí và từng lab | PENDING |
| Kiểm thử đa trình duyệt (chỉ Chromium) | NOT VERIFIED |
