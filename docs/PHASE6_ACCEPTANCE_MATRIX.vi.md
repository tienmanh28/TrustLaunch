# Phase 6 — Acceptance Matrix

**Ngày:** 12/11/2026. **Baseline:** `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39` (remote `main` khi tạo worktree chuẩn bị).

**Cập nhật riêng P6-SIG-02:** Owner đã giao Interactive Signature/EIP-712 Lab sau Technical PASS của P6-SIG-01. Nhiệm vụ UI đạt **Technical PASS / DONE trong phạm vi kỹ thuật local**, chờ Owner review; xem [báo cáo P6-SIG-02](./PHASE6_SIG02_REPORT_2026-11-12.vi.md). Các bảng PROPOSED/NOT STARTED bên dưới giữ bản ghi preparation ban đầu, không mô tả trạng thái hiện tại của Signature UI. Không nghiệm thu toàn bộ matrix hoặc đánh dấu Phase 6 DONE.

**Cập nhật trạng thái 13/11/2026 (local readiness):** năm lab mới đã được triển khai qua các nhiệm vụ riêng (P6-MERKLE, P6-SIG, P6-EVM, P6-POW, P6-POS) và nằm trong chín local commits trên `feature/phase6-labs` (`6c120a67`…`51f311fa`, 9 ahead / 0 behind `main` `d09e0d12`). Trạng thái từng lab: **IMPLEMENTED → LOCAL_VERIFIED → CI_VERIFIED trên branch** (GitHub CI run #126, head `928f0334`; các head sau ghi trong gói nghiệm thu cuối) **→ OWNER_ACCEPTANCE_PENDING**. Chưa merge, chưa publish, chưa hosted acceptance. Bảng mục 1 đã cập nhật cột "Trạng thái kỹ thuật hiện tại"; các tiêu chí ở mục 3–4 giữ nguyên văn và vẫn **PROPOSED**. Bằng chứng theo từng tiêu chí: [P6_ACCEPTANCE_TRACEABILITY.md](./phase6-owner-review-2026-11-13/P6_ACCEPTANCE_TRACEABILITY.md); tổng hợp cho Owner: [P6_DOC_OWNER_REVIEW.vi.md](./phase6-owner-review-2026-11-13/P6_DOC_OWNER_REVIEW.vi.md).

**Final Completion / Codex takeover:** số "9 ahead" trên là snapshot trước hai commit tài liệu và các commit credential, không phải Git status hiện tại. Source được review tiếp tại `4971d1b1`: badge không giữ kết quả cũ khi đổi chain/contract/Registry/Coordinator/RPC client; 5 regression cases mới; E2E CredentialNFT được thêm vào CI. Kết quả trên exact source revision và head cuối nằm trong [gói nghiệm thu cuối](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md). Không đổi Owner acceptance hoặc acceptance các phase trước.

**Trạng thái tiêu chí MVP mới: PROPOSED — chưa được Owner nghiệm thu.** Owner đã đồng ý về nguyên tắc với năm lab và cho phép chuẩn bị tài liệu/workspace. Đây không phải nhiệm vụ bắt đầu implementation. Trạng thái này không tự chuyển thành APPROVED hoặc DONE khi có code/tests.

Nguồn phạm vi: [roadmap Phase 6](./ROADMAP.md), [quyết định CredentialNFT v1](./PHASE6_CREDENTIAL_NFT_SPEC.vi.md), [status register](./STATUS_REGISTER.md) và [reconciliation](./STATUS_RECONCILIATION_2026-11-12.vi.md). Matrix không sửa các original criteria, historical acceptance hoặc sealed evidence.

## 1. Phạm vi và trạng thái

| Deliverable / quyết định | Phân loại | Trạng thái kỹ thuật hiện tại | Trạng thái trong matrix |
|---|---|---|---|
| CredentialNFT v1 | Deliverable đã được Owner chọn cho Phase 6 | Contract/tests/merge và deploy/mint D2 đã giao; no-revocation giữ nguyên | Map bằng chứng v1; không tự nghiệm thu cả Phase 6 hoặc coi mọi UI/browser case đã PASS |
| Hash Commitment Lab | Chủ đề lab bắt buộc theo roadmap | Engineering/tests/merge đã giao; có recorded public deployment | Giữ acceptance/evidence hiện có; không mở lại hoặc rewrite lịch sử bằng tiêu chí mới |
| Merkle Tree Lab | Chủ đề lab trong roadmap, Owner đồng ý về nguyên tắc | LOCAL_VERIFIED + CI_VERIFIED trên branch (`093ef381`); chưa merge/publish | MVP **PROPOSED**; OWNER_ACCEPTANCE_PENDING |
| Signature / EIP-712 Lab | Chủ đề lab trong roadmap, Owner đồng ý về nguyên tắc | LOCAL_VERIFIED + CI_VERIFIED trên branch (`4f0a14a7`); chưa merge/publish | MVP **PROPOSED**; OWNER_ACCEPTANCE_PENDING |
| EVM Transaction Lab | Chủ đề lab trong roadmap, Owner đồng ý về nguyên tắc | LOCAL_VERIFIED + CI_VERIFIED trên branch (`adebe63b`, `c7f9ca49`); chưa merge/publish | MVP **PROPOSED**; OWNER_ACCEPTANCE_PENDING |
| PoW Simulation | Chủ đề lab trong roadmap, Owner đồng ý về nguyên tắc | LOCAL_VERIFIED + CI_VERIFIED trên branch (`9a15e0f5`, `ac474c69`); chưa merge/publish | MVP **PROPOSED**; OWNER_ACCEPTANCE_PENDING |
| PoS Simulation | Chủ đề lab trong roadmap, Owner đồng ý về nguyên tắc | LOCAL_VERIFIED + CI_VERIFIED trên branch (`2a400c2f`, `51f311fa`); chưa merge/publish | MVP **PROPOSED**; OWNER_ACCEPTANCE_PENDING |
| Marketplace / advanced UX ngoài phần cần cho lab | Tùy chọn, không thuộc kế hoạch chuẩn bị này | Không có acceptance được xác lập ở đây | Không tự bổ sung |
| ERC-4337 / paymaster / gas sponsorship | Đã loại khỏi phạm vi theo quyết định Owner | Không cần triển khai cho Phase 6 hiện hành | Giữ OUT OF SCOPE |
| Revocation/admin/reviewer-score credential trong NFT v1 | Ngoài v1 đã duyệt | Không có trong contract đã deploy | Không bổ sung hoặc redeploy |

Phase 6 tổng thể vẫn **IN PROGRESS**. Hai deliverables đã merge không thay thế năm lab; năm lab đã có code, local tests và GitHub CI trên branch nhưng chưa merge, publish hay Owner acceptance. FSA-M03, original Phase 3 G1/G7 và Phase 4 recovery giữ backlog/scope riêng; các lab không dùng ví không tự phụ thuộc việc mở lại chúng.

## 2. Chức năng, kiến thức và kiến trúc

| Công cụ | Chức năng cần có trong phạm vi đề xuất | Kiến thức blockchain | Frontend / backend | Smart contract / blockchain deployment |
|---|---|---|---|---|
| CredentialNFT v1 | Đọc eligibility/bindings; issue cho creator; một credential/project; metadata và locked state; hiển thị đã cấp/chưa cấp/lỗi theo workflow hiện hữu | Registry trust root, Completed lifecycle, permissionless caller khác recipient, ERC-721/ERC-5192 | Frontend Full DApp/local workflow và reads hiện có; không thêm backend | Đã có contract và Sepolia deployment/mint. Không có deployment hoặc mint mới trong kế hoạch lab |
| Hash Commitment Lab | Hash text/file; Keccak-256/SHA-256; avalanche; tính lại project ID/token ID từ dữ liệu công khai | Integrity commitment, encoding và tính xác định; hash không chứng minh nội dung đúng | Frontend thuần; không backend/RPC | Không cần contract/deployment |
| Signature / EIP-712 Lab | Typed data/domain/digest; kiểm chữ ký mẫu và signer kỳ vọng; sửa message/domain; minh họa nonce/deadline ở lớp ứng dụng | Structured signing, domain separation, verification và replay policy | Frontend thuần; không backend, ví hoặc private key | Không cần contract/deployment; không tích hợp signature authorization vào escrow |
| Merkle Tree Lab | Tạo cây/root, tạo proof cho leaf theo index, kiểm proof và thay dữ liệu để quan sát | Membership proof, commitment root, encoding/order | Frontend thuần; tái dùng hash helper; không backend/RPC | Không cần contract/deployment hoặc airdrop integration |
| PoW Simulation | Hash dữ liệu/header + nonce, tìm lời giải dưới target trong giới hạn; progress/cancel/reset | Hash search, difficulty, kiểm chứng lời giải | Frontend và Web Worker; không backend/mining service | Không có consensus contract/deployment |
| PoS Simulation | Validator/stake input, proposer selection theo trọng số bằng seed có thể tái lập, giải thích ảnh hưởng stake | Stake weighting và xác suất trong mô hình giáo dục | Frontend thuần; worker chỉ khi batch workload cần; không backend | Không tạo staking token/contract, không deployment |
| EVM Transaction Lab | Giải phẫu transaction type-2 mẫu; ABI calldata encode/decode; fee ceiling và phí thực tế từ receipt mẫu | Nonce/chain ID/to/value/data, ABI, transaction khác receipt, fee caps | Frontend thuần và fixtures công khai; không backend/RPC | Không cần contract/deployment, không sign/send |

Năm lab được đề xuất dùng URL `/lab` hiện có và chọn chủ đề bên trong. Không mở public wallet/transaction routes hoặc thay allowlist trong nhiệm vụ chuẩn bị. NFT mint vẫn ở workflow riêng; không đưa nút mint vào Portfolio Public.

## 3. Tiêu chí dùng chung cho năm lab — PROPOSED

| ID | Tiêu chí đề xuất | Bằng chứng cần có trước khi kết luận đạt |
|---|---|---|
| P6-COMMON-01 | Tính toán tại local, không ví/private key/RPC/backend hoặc blockchain write | Unit/integration và browser assertions không có provider request, RPC/API call hoặc transaction attempt từ lab. Tải HTML/assets và mở explorer link theo thao tác người dùng vẫn được phép |
| P6-COMMON-02 | Kết quả chính xác, có thể tái lập; không tự viết crypto primitives | Vectors cố định có expected values độc lập; dùng helpers/dependencies hiện có; số lớn không mất precision |
| P6-COMMON-03 | Input/workload có giới hạn và lỗi rõ ràng | Tests input rỗng, sai format, biên và vượt giới hạn được ghi trong task spec; không crash/freeze UI |
| P6-COMMON-04 | UI giải thích đúng mô hình và không claim protocol security | Nội dung educational, labels planned chỉ đổi khi feature thực sự được giao; không dùng simulation làm live-chain evidence |
| P6-COMMON-05 | Giữ Portfolio Public / Full DApp boundary và Hash Lab hiện có | Presentation/component tests; Public/Full build/runtime guards; compiled browser trên `/lab`, refresh, keyboard và mobile/desktop |
| P6-COMMON-06 | Phân biệt các bước giao hàng | Ghi riêng code/local tests/merge/deployment/hosted verification/Owner acceptance, exact commit và artifact khi có. Không dùng CI của baseline để nhận code tương lai |

Với mỗi lab mới, mức DONE chỉ được kết luận trong phạm vi Owner đã nghiệm thu và có đủ bằng chứng tương ứng. Model thuần TypeScript có thể hoàn thành một task riêng; điều đó chưa làm cả lab/UI DONE. Tiêu chí matrix vẫn PROPOSED đến khi Owner nghiệm thu; không áp dụng hồi tố các tiêu chí mới để sửa acceptance lịch sử.

## 4. Acceptance theo từng deliverable

### 4.1 CredentialNFT v1 — map bằng chứng đã có

Phạm vi v1 giữ nguyên: coordinator/registry immutable; project thuộc Registry Phase 3, reviewer là Coordinator và state Completed; recipient luôn là creator; token ID domain-bound; cấp trùng và mọi đường transfer/approval bị chặn. Metadata ghi `issuedAtBlock`, không gọi đó là block hoàn tất. No admin/revocation. Credential chứng minh lifecycle, không chứng minh chất lượng.

| Loại | Bằng chứng cần map |
|---|---|
| Unit | [Contract tests](../contracts/test/CredentialNFT.t.sol), [security tests](../contracts/test/CredentialNFT.security.t.sol), [deploy tests](../contracts/test/DeployCredentialNFT.t.sol): eligibility/binding, duplicate, recipient, metadata, interfaces và non-transferability |
| Integration | Completed/Refundable fixtures; token ID/UI/read consistency; preflight binding checks; retained deploy/mint receipts/finality |
| UI / browser | [CredentialPanel component tests](../frontend/src/features/credential/CredentialPanel.test.tsx) và workflow evidence hiện hữu. Component tests không tự chứng minh browser E2E; phần browser nào chưa map được phải ghi UNKNOWN/MISSING EVIDENCE, không tự gán PASS |
| Điều kiện đóng hàng | Có source/test/merge/deploy/mint identities v1 và coverage mapping rõ ràng cho phạm vi được nhận. Giữ technical delivery đã có; UI/browser gaps nếu có được ghi riêng để Owner đánh giá, không yêu cầu giao dịch mới hoặc tự mở lại acceptance lịch sử |

Deployment `0x297906ba…67fa`, block 12103401; mint D2 `0x108e7d0e…9aa6`, block 12103562; địa chỉ và full hashes ở [status register](./STATUS_REGISTER.md). Không sửa contract/bindings hoặc tạo credential mới trong chuẩn bị này.

**Cập nhật 13/11/2026:** trên `feature/phase6-labs` (commit `aa251f48`, `443edbcc`, chưa merge):

- Đã bổ sung badge dashboard cho creator và trạng thái "Không đủ điều kiện" trên trang dự án (spec §12 bước 5).
- **Browser:** suite Playwright `credential-dashboard.browser.ts`, 4 case trên fixture Anvil, chạy dev build. Từ `4971d1b1`, suite có trong CI và chạy local.
- **Revocation:** OUT OF SCOPE theo quyết định Owner (b).
- Contract và bindings không đổi.

Bằng chứng: [traceability](./phase6-owner-review-2026-11-13/P6_ACCEPTANCE_TRACEABILITY.md), [gói nghiệm thu cuối](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md).

### 4.2 Hash Commitment Lab — giữ deliverable kỹ thuật hiện có

Phạm vi: hash text/file; so sánh Keccak-256/SHA-256; avalanche; tính đúng hai commitment IDs D2 từ public inputs. Expected chain values là retained records có explorer links, không phải live RPC read. Evidence commitment phải giải thích đúng policy byte-length hiện hữu.

| Loại | Bằng chứng cần map |
|---|---|
| Unit | [hashLab.test.ts](../frontend/src/features/lab/hashLab.test.ts): published hash vectors, byte/string consistency, avalanche và D2 IDs |
| Integration | [hashLab.ts](../frontend/src/features/lab/hashLab.ts) dùng đúng helpers của DApp; [component tests](../frontend/src/features/lab/HashLabPage.test.tsx) đối chiếu model/output và không truy cập ví |
| Browser | Portfolio browser suite (`frontend/browser/portfolio-public.e2e.ts`; removed by the 2026-11-13 website unification, last present at `7806edda`) đã gồm `/lab` và no-wallet boundary. Cần phân biệt route smoke với tương tác lab chuyên biệt; chỉ ghi đúng những cases đã có bằng chứng |
| Điều kiện đóng hàng | Technical code/tests/merge evidence hiện có được giữ. Record Pages deployment ngày 11/11 không được gọi là fresh hosted verification của preparation này; thiếu evidence tương tác cụ thể phải được ghi minh bạch |

Không refactor/reimplement Hash Lab chỉ để bắt đầu các lab mới.

### 4.3 Signature / EIP-712 Lab — PROPOSED

- **P6-SIG-01:** đọc typed data, domain và chữ ký mẫu công khai; hiển thị digest và signer kỳ vọng; kiểm chứng bằng viem hiện có. Không yêu cầu hoặc bundle private key, không gọi `eth_signTypedData` hay ví thật.
- **P6-SIG-02:** thay message/chain ID/verifying contract cho thấy chữ ký không còn khớp signer kỳ vọng của thông điệp đó; xử lý malformed input rõ ràng.
- **P6-SIG-03:** minh họa rằng xác minh mật mã lại cùng chữ ký vẫn có thể thành công; nonce/deadline/replay rejection là lớp policy ứng dụng minh họa, không phải tính năng tự động của EIP-712 hay quyền trên escrow thật. [EIP-712](https://eips.ethereum.org/EIPS/eip-712)

| Loại | Tests cần có |
|---|---|
| Unit | Published EIP-712 vector/digest/signer với expected values cố định; sai signer/domain/message; malformed signature; replay/deadline policy examples |
| Integration | Model ↔ UI/input/error/reset; policy example được tách khỏi cryptographic verification |
| Browser | Chọn/sửa mẫu, kiểm chữ ký, đọc lỗi và reset; không provider/RPC request hoặc secret input |
| DONE | Các tiêu chí được Owner nhận và common criteria đạt; vectors khớp, giải thích domain/replay chính xác; engineering/merge/publish ghi riêng |

### 4.4 Merkle Tree Lab — PROPOSED

- **P6-MERKLE-01:** model thuần TypeScript tạo root, tạo proof theo leaf index và verify proof; tái dùng hash helper.
- **P6-MERKLE-02:** quy ước MVP dự kiến để review: leaf `keccak256(0x00 || UTF8(text))`; node `keccak256(0x01 || left || right)`; giữ thứ tự input, không trim/normalize ngầm; lá lẻ được duplicate ở mỗi level; cây rỗng bị từ chối; cây một leaf có root bằng leaf hash. Proof ghi hướng sibling. Đây là quy ước giáo dục đề xuất, không claim tương thích mọi Merkle scheme/OZ/airdrop.
- **P6-MERKLE-03:** UI xem cây/root, chọn leaf/index, xem proof và kiểm chứng; sửa dữ liệu/proof để quan sát thất bại. Không tự deduplicate leaves; không claim proof chứng minh dữ liệu duy nhất khi có duplicates.

| Loại | Tests cần có |
|---|---|
| Unit | Golden roots/proofs tính độc lập; UTF-8/exact bytes; cây một leaf và số lẻ; duplicates theo quy ước; invalid index/format; tamper leaf/sibling/direction với fixture không đối xứng |
| Integration | Generate → verify → tamper; model và UI thống nhất encoding/index |
| Browser | Tạo cây, chọn leaf, kiểm/sửa proof, reset và lỗi input; no-wallet/no-RPC |
| DONE | Model và UI/browser đủ tiêu chí được Owner nhận; quy ước được ghi rõ, kết quả tái lập và expected vectors không lấy từ chính implementation đang kiểm thử |

### 4.5 PoW Simulation — PROPOSED

- **P6-POW-01:** hash dữ liệu/header và nonce theo encoding được ghi rõ, kiểm `hash < target`; có target/difficulty và giới hạn workload, không tạo service đào coin.
- **P6-POW-02:** vòng tìm kiếm tốn CPU ở Web Worker; progress/cancel/reset; đổi input hoặc đổi topic không nhận kết quả job cũ; dọn worker khi unmount.
- **P6-POW-03:** ghi rõ educational hash-search model; không claim bảo vệ TrustLaunch hoặc mô phỏng đầy đủ một consensus mạng thật.

| Loại | Tests cần có |
|---|---|
| Unit | Header/nonce/hash vectors và target boundaries; invalid difficulty/encoding; kiểm lời giải độc lập |
| Integration | Worker lifecycle, progress/result/cancel/reset, stale messages và cleanup |
| Browser | UI vẫn phản hồi khi chạy; cancel/reset/đổi input hoạt động; workload giới hạn, không RPC |
| DONE | Tìm/kiểm lời giải đúng trong workload có giới hạn; lifecycle/response tests đạt trên điều kiện được ghi rõ, không dùng tốc độ máy ngẫu nhiên làm tiêu chí flaky |

### 4.6 PoS Simulation — PROPOSED

- **P6-POS-01:** nhập danh sách validator và stake; chọn proposer theo trọng số bằng mô hình seeded xác định được; hiển thị seed và ảnh hưởng khi thay stake.
- **P6-POS-02:** validate identity, số stake và tổng stake; xử lý tổng bằng 0, số âm/sai format và giới hạn batch. Cùng inputs/seed phải tái lập kết quả.
- **P6-POS-03:** giải thích mô hình weighted selection. Không thêm economics/APY, slashing system, staking contract hoặc claim đây là Ethereum consensus đầy đủ; seeded randomness chỉ phục vụ mô phỏng local.

| Loại | Tests cần có |
|---|---|
| Unit | Deterministic seed replay; cumulative-weight boundaries; zero/invalid stake và identity; không dùng một phép đo tần suất ngẫu nhiên làm oracle duy nhất |
| Integration | Inputs → selection → explanation; chạy/reset/đổi seed; worker nếu batch thực sự cần |
| Browser | Thay validator/stake/seed, replay, reset, input errors; không block UI hoặc gọi ví/RPC |
| DONE | Model/giới hạn được mô tả, selection đúng quy tắc đã được Owner nhận, deterministic và có đủ common/local evidence |

### 4.7 EVM Transaction Lab — PROPOSED

- **P6-TX-01:** transaction type-2 và receipt mẫu công khai; giải thích nonce, chain ID, `to`, `value`, calldata, gas limit và fee fields. Không tạo transaction để gửi hoặc full EVM interpreter.
- **P6-TX-02:** encode/decode calldata bằng ABI mẫu đã ghim, xử lý invalid hex/ABI; số raw units dùng BigInt/string chính xác.
- **P6-TX-03:** phân biệt ceiling `gasLimit × maxFeePerGas` với phí thực tế từ `gasUsed × effectiveGasPrice` của receipt mẫu; value chuyển đi là field riêng. Không dùng fee cap để khẳng định phí đã trả. [EIP-1559](https://eips.ethereum.org/EIPS/eip-1559)

| Loại | Tests cần có |
|---|---|
| Unit | Fixed public fixtures, encode/decode expected values độc lập; số lớn/đơn vị, fee calculations; malformed hex/ABI, missing receipt data |
| Integration | Transaction/calldata/receipt fixture identity thống nhất; UI phân biệt dữ liệu nhập và record có nguồn |
| Browser | Chọn/nhập mẫu, xem fields, decode và lỗi; không ví/RPC/send hoặc sign |
| DONE | Transaction/calldata/fee explanations chính xác, validation đầy đủ theo MVP được nhận và workflow offline đạt common criteria |

## 5. Trình tự và vị trí dự kiến

Bảng dưới là kế hoạch lúc preparation (12/11/2026), giữ nguyên làm lịch sử; tên module thực tế có thể khác (ví dụ `powLab.worker.ts`, `posLab.worker.ts`). Vị trí thực tế xem traceability matrix 13/11/2026.

| Thứ tự | Nhiệm vụ | Module dự kiến | Dependency và rủi ro chính |
|---|---|---|---|
| 1 | P6-MERKLE-01: model + unit vectors | `frontend/src/features/lab/merkleLab.ts`, `merkleLab.test.ts` | Hash helper; encoding/order/odd-leaf errors. Chỉ hoàn thành subtask model |
| 2 | Merkle UI và lab navigation | `LabPage.tsx`, `MerkleLabPage.tsx`, component tests; existing route/presentation/browser modules | Model; giữ `/lab`, Hash Lab và public/full boundary |
| 3 | Signature / EIP-712 | `signatureLab.ts`, `SignatureLabPage.tsx`, tests/fixtures | viem và shell; replay/domain misunderstanding |
| 4 | EVM Transaction | `evmTransactionLab.ts`, `EvmTransactionLabPage.tsx`, tests/fixtures | Encoding/helpers; precision, units và receipt/fee confusion |
| 5 | PoW | `powModel.ts`, `pow.worker.ts`, `PowLabPage.tsx`, tests | Hash helper; CPU/worker lifecycle |
| 6 | PoS | `posModel.ts`, `PosLabPage.tsx`, tests | MVP model; deterministic weighting và giới hạn claims |
| 7 | Integration và acceptance mapping | Matrix/status/demo guide và tests liên quan | Required rows/evidence đủ; publication cần quyền riêng |

P6-MERKLE-01 chỉ được bắt đầu khi Owner giao nhiệm vụ tiếp theo. Không thay contracts, frontend logic, backend, CI configuration hoặc dependencies trong lượt chuẩn bị tài liệu này.

## 6. Kiểm tra dự kiến khi có implementation

Chạy targeted unit/component tests của phần thay đổi trước, rồi lint/build/public-runtime/public-assets và compiled browser cho workflow mới. Giữ Public/Full build checks và required CI jobs. Regression tests cũ có thể cần artifacts từ build contracts hiện hữu trong worktree mới; không sửa source để thay bytecode deployed.

Các lệnh tham chiếu, **chưa chạy trong preparation**:

```bash
# frontend/, sau khi Owner giao implementation
bunx --no-install vitest run src/features/lab --maxWorkers=2
bun run lint
bun run build
bun run check:public-runtime
bun run check:public-assets
bun run check:portfolio-build
bun run test:portfolio-browser
bun run build:full
bun run check:full-runtime
```

Browser evidence phải ghi đúng cases đã chạy; không lấy route smoke để chứng minh toàn bộ tương tác của lab. Hosted acceptance/merge/publication chỉ ghi khi thực sự được thực hiện trên exact artifact với quyền phù hợp.
