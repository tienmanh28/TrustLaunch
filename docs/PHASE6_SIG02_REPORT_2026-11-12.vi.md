# P6-SIG-02 — Interactive Signature / EIP-712 Lab

Ngày 12/11/2026 · **Technical PASS; DONE trong phạm vi kỹ thuật local đã được giao. Chờ Project Owner review.** Phase 6 tổng thể vẫn IN PROGRESS. Không commit, push, merge, deploy hoặc publish.

## A. Workspace trước và sau nhiệm vụ

- Worktree: `/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112`.
- Branch trước/sau: `feature/phase6-labs`.
- HEAD trước/sau: `d09e0d12a01162882c2a7b87ab881fd4c5ffdb39`.
- Preflight có **10 tracked files đã sửa và 22 untracked files**, bao gồm tài liệu preparation, Merkle implementation và cả bản nháp Signature UI/tests. Không coi các file có sẵn này là file mới tạo trong lượt thực hiện này.
- Đã đọc matrix, toàn bộ `signatureLab.ts`/tests, fixtures, adapter/Worker, kiến trúc Hash/Merkle, routes và build/browser configuration. Không tìm thấy AGENTS.md áp dụng; không có unmerged index entries hoặc conflict markers trong phạm vi triển khai.
- Lưu inventory/checksum tất cả 32 file trước khi sửa, cùng binary diff của tracked changes. Không reset, clean, stage, xóa hoặc thay thế hàng loạt nội dung cũ. Sau nhiệm vụ, mọi đường dẫn cũ vẫn tồn tại; sáu file thay đổi có kiểm soát được liệt kê ở B. Các file còn lại khớp checksum preflight, bao gồm model/golden vectors, Hash, Merkle và toàn bộ tracked changes cũ.
- Final inventory và đối chiếu trước/sau: [preflight.json](./evidence/phase6-signature-ui-2026-11-12/preflight.json), [before.json](./evidence/phase6-signature-ui-2026-11-12/before.json), [integrity-after.json](./evidence/phase6-signature-ui-2026-11-12/integrity-after.json), [git-status-after.txt](./evidence/phase6-signature-ui-2026-11-12/git-status-after.txt).

## B. Files tạo/sửa

Các file có sẵn được hoàn thiện trong lượt này:

| File | Thay đổi |
|---|---|
| `frontend/src/features/lab/SignatureLabPage.tsx` | Làm rõ nguồn hai fixtures; sao chép signature/signer fixture gốc; liên kết lỗi JSON với editor; tách summary application policy khỏi kết luận tổng thể; bổ sung giải thích EIP-712, typed data, domain và digest |
| `frontend/src/features/lab/signature-lab.css` | Bố cục policy và bốn khối kiến thức phù hợp desktop/mobile, dùng design tokens hiện hữu |
| `frontend/src/features/lab/SignatureLabPage.test.tsx` | Bổ sung policy summary, nhiều lý do từ chối đồng thời, response cũ đến sau response mới, sai job ID, lỗi Worker cũ, Worker/system errors và retry, unmount cleanup, liên kết lỗi editor |
| `frontend/src/features/lab/signatureLabUi.test.ts` | Kiểm tra uint256 maximum giữ chính xác qua form/model và overflow bị từ chối |
| `frontend/browser/signature-lab.browser.ts` | Bổ sung copy signature, policy summary, uint256 maximum, unsafe JSON number và Hash hashing/avalanche regression |
| `docs/PHASE6_ACCEPTANCE_MATRIX.vi.md` | Thêm ghi chú trạng thái nhiệm vụ; giữ nguyên nội dung preparation/historical acceptance phía dưới |

Mới tạo: báo cáo này và thư mục evidence mới `docs/evidence/phase6-signature-ui-2026-11-12/` chứa logs, browser JSON, hai screenshots, checksum manifests, preflight/final inventory và config local Full browser đã dùng. Không sửa evidence cũ.

Các modules có sẵn được rà soát và tái sử dụng nguyên vẹn: `signatureFixtures.ts`, `signatureLab.ts`, `signatureLab.test.ts`, `signatureLabUi.ts`, `signatureLab.worker.ts`, `LabPage.tsx`, Public/Full route wiring và Playwright/Vite config. Không thêm dependency hoặc sửa lockfile.

## C. Signature UI functionality

Route `/lab?tool=signature` hoạt động trong cả Portfolio Public và Full DApp. `/lab` vẫn mặc định là Hash Lab; Merkle vẫn ở `/lab?tool=merkle`.

UI chọn Ether Mail hoặc Authorization, xem schema/primary type, domain, message JSON, signature, expected signer và fixture gốc. Có chỉnh sửa tất cả domain fields được duyệt, message, signature, expected signer; copy ba hashes và địa chỉ, copy signature/signer gốc; reset toàn bộ fixture/policy. Không có input private key, không yêu cầu kết nối ví và không tự tạo chữ ký.

Có trạng thái chưa tính, đang tính, hủy, lỗi input và lỗi Worker. Input thay đổi xóa kết quả hiện tại và hủy worker. Tính toán crypto chạy trong module Web Worker; JSON giới hạn 16.384 ký tự trước parse và model tiếp tục áp dụng workload bounds.

Desktop/mobile, theme sáng/tối, native keyboard controls, focus styles và aria-invalid/describedby được kiểm tra. Hashes/địa chỉ xuống dòng; ô chỉnh sửa dài cuộn nội bộ. Copy failure có hướng dẫn sao chép thủ công.

## D. Cryptographic verification workflow

1. Adapter ghép document từ domain hiện tại, schema fixture và message JSON, giữ số lớn dưới dạng chuỗi thập phân.
2. Gọi model P6-SIG-01 để validate/hash: domain separator, message struct hash và signing digest. Không triển khai lại crypto primitives trong UI.
3. Model dùng viem recovery từ digest + signature 65 byte; so recovered address với expected signer đã validate/checksum.
4. UI phân biệt **VALID**, **SIGNER MISMATCH**, **INVALID SIGNATURE**, **INPUT ERROR**. Recovery thành công cho địa chỉ khác không được coi là hợp lệ đối với expected signer.

UI hiển thị `Keccak256(0x1901 || domainSeparator || messageHash)` và giải thích digest, chữ ký ECDSA, recovered address là các giá trị khác nhau. Công thức và nội dung được đối chiếu với [chuẩn EIP-712](https://eips.ethereum.org/EIPS/eip-712). Không phát hiện lỗi nghiêm trọng cần dừng trong P6-SIG-01; source và golden vectors của model giữ checksum ban đầu.

Published Ether Mail vẫn khớp các literals độc lập:

```text
domainSeparator = 0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f
messageHash     = 0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e
signingDigest   = 0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2
expected signer = 0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826
```

## E. Application policy workflow

Authorization ký sẵn `nonce = 7`, `deadline = 2000000000`; context mẫu `expectedNonce = 7`, `now = 1999999999` là dữ liệu local cố định.

| Thay đổi context, giữ nguyên signed message/signature | Cryptographic verification | Application policy | Tổng thể |
|---|---|---|---|
| Context mẫu | VALID | ACCEPTED | ACCEPTED |
| Expected nonce = 8 | VALID | NONCE USED | REJECTED |
| Expected nonce = 6 | VALID | UNEXPECTED NONCE | REJECTED |
| Now = 2000000001 | VALID | DEADLINE EXPIRED | REJECTED |
| Expected nonce = 8 và now = 2000000001 | VALID | NONCE USED · DEADLINE EXPIRED | REJECTED |
| Now = deadline | VALID | ACCEPTED | ACCEPTED |

Kết quả crypto, application policy, nonce, deadline và kết luận tổng thể hiển thị riêng. Policy-only summary lấy từ kết quả nonce/deadline của model. Khi đổi signed deadline/nonce hoặc dùng sai signer, policy-only có thể đạt nhưng **tổng thể vẫn REJECTED** vì crypto không hợp lệ. Input policy lỗi có thể giữ crypto VALID, song không có kết luận ACCEPTED.

Không lưu/tiêu thụ nonce, không đọc thời gian thực, không tuyên bố có replay protection và không cấp quyền trên escrow. NONCE USED chỉ diễn giải mô hình sequential nonce: message nonce thấp hơn expected nonce do người học cung cấp.

## F. Tampering demonstrations

- Sửa message: message hash và digest đổi, domain separator giữ nguyên; signature gốc còn nguyên và expected signer không khớp.
- Sửa name/version/chainId/verifyingContract: domain separator và digest đổi; message hash giữ nguyên, không tạo signature mới.
- Sửa expected signer: digest/signature giữ nguyên; recovery có thể thành công nhưng kết quả SIGNER MISMATCH.
- Signature đúng độ dài nhưng scalar không hợp lệ: INVALID SIGNATURE. Hex/độ dài/recovery byte hoặc địa chỉ/input sai: INPUT ERROR.
- Sửa signed nonce/deadline: digest đổi; khác với chỉ sửa expected nonce/now để chứng minh chữ ký vẫn VALID nhưng policy từ chối.
- Reset/đổi fixture khôi phục document, signature, signer và context mẫu; xóa mọi kết quả cũ.

## G. Unit/component/integration test results

**368/368 tests, 11/11 files PASS**, gồm toàn bộ lab tests và presentation/portfolio boundary tests. Preflight baseline trước chỉnh sửa: 305/305 lab tests PASS, typecheck PASS.

Bao phủ fixture loading, ba golden hashes, recovery đúng, sai signer, message/domain tampering, invalid signature/input, nonce/deadline, reset, số lớn `9007199254740993` và uint256 maximum `2^256 − 1`, overflow và unsafe JSON numbers. Không sửa expected vectors để làm tests PASS.

Component tests sử dụng model thật phía sau Worker có thể điều khiển thứ tự phản hồi: rapid changes, reset, fixture switch, job ID cũ, response cũ đến sau response mới, stale error, cancel, unmount, lỗi Worker/message deserialization/system error và retry. Không có đồng bộ crypto fallback làm chặn UI. Test spies xác nhận không gọi fetch/provider.

Lệnh đã chạy từ `frontend/`:

```bash
bunx --no-install vitest run src/features/lab src/app/presentation.test.tsx src/utils/presentation.test.ts src/blockchain/portfolio.test.ts --maxWorkers=2
```

Bằng chứng: [lab-tests.txt](./evidence/phase6-signature-ui-2026-11-12/lab-tests.txt).

## H. Playwright results

**Portfolio Public: 22/22 PASS** — 8 Merkle, 5 Portfolio boundary, 9 Signature. **Full DApp: 9/9 Signature PASS**, tái sử dụng đúng suite Signature với preview Full và config local riêng. Không skipped/flaky cases.

Kiểm tra fixture/golden hashes/recovery/copy, message/domain/chain/contract/signer tampering, invalid signature/input, nonce/deadline, uint256 lớn/max, unsafe JSON number, rapid edit/reset/reload, Hash/Merkle/Signature navigation/back/deep-link refresh. Hash browser regression tính `abc` ra Keccak/SHA-256 chuẩn và chạy avalanche; Merkle regression tạo/xác minh proof.

Responsive 360/390/768/1440 px, sáng/tối theo cases trong suite; Tab, ArrowDown, Enter; không overflow ngang. Axe chạy trên vùng Signature Lab tại 390px dark và 1440px light trong cả Public và Full: không violations. Axe không phải chứng nhận accessibility toàn site hoặc mọi trạng thái.

Từng workflow Signature và Merkle cài provider spy, chặn và ghi nhận mọi request ngoài local static asset loading: **0 wallet requests, 0 RPC/fetch/XHR/external requests, 0 page errors**. Không thực hiện sign/send/broadcast. Hai screenshots Public đã xem trực tiếp: [desktop 1440](./evidence/phase6-signature-ui-2026-11-12/signature-public-1440.png), [mobile 390 dark](./evidence/phase6-signature-ui-2026-11-12/signature-public-390.png).

Lần đầu môi trường chặn loopback (`EPERM`), sau đó Chromium thiếu thư viện hệ thống trước khi vào application assertions. Đã giải quyết bằng quyền chạy browser local và tái sử dụng thư viện có sẵn, sao chép vào `/tmp`; không cài đặt hệ thống hoặc tải dependency. Chi tiết: [browser-environment.txt](./evidence/phase6-signature-ui-2026-11-12/browser-environment.txt).

```bash
# frontend/, với Chromium/system libraries sẵn có
LD_LIBRARY_PATH=/tmp/trustlaunch-p6-sig02/browser-libs bun run test:portfolio-browser
LD_LIBRARY_PATH=/tmp/trustlaunch-p6-sig02/browser-libs bunx --no-install playwright test --config ../docs/evidence/phase6-signature-ui-2026-11-12/full-browser.config.mts
```

Logs/JSON: [Public log](./evidence/phase6-signature-ui-2026-11-12/browser.txt), [Public JSON](./evidence/phase6-signature-ui-2026-11-12/browser-public.json), [Full log](./evidence/phase6-signature-ui-2026-11-12/browser-full.txt), [Full JSON](./evidence/phase6-signature-ui-2026-11-12/browser-full.json).

## I. Typecheck/build/guards

| Quality gate | Kết quả |
|---|---|
| `bun run lint` / TypeScript `tsc --noEmit` | PASS |
| `bun run build` / Portfolio Public, gồm `check-portfolio-build.ts` | PASS |
| `bun run build:full` | PASS |
| `bun run check:public-runtime` | PASS |
| `bun run check:public-assets` | PASS, 37 files, 0 findings |
| `bun run check:full-runtime` | PASS |
| `git diff --check` + whitespace checks cho untracked text | PASS |

Public build có advisory chunk-size warning >500 kB ở entry chung; không phải build failure. LabPage chunk Public khoảng 48,38 kB (gzip 15,14 kB); không thêm dependency. Full/public crypto Worker được emit thành ES module hợp lệ và chạy thật trong browser.

Artifact/source identity của worktree chưa commit được ghi bằng [source-and-artifact-sha256.json](./evidence/phase6-signature-ui-2026-11-12/source-and-artifact-sha256.json), gồm source labs, route/config và toàn bộ Public/Full artifacts. Không lấy baseline commit làm bằng chứng rằng các thay đổi chưa commit đã merge hoặc deploy.

## J. Hash/Merkle regression

Toàn bộ Hash/Merkle model, UI, tests và Worker có sẵn giữ checksum trước nhiệm vụ. Targeted Vitest bao gồm cả hai labs, cùng 8 browser cases Merkle trên Public. Signature navigation test chạy Hash hashing/avalanche và Merkle proof workflow trên cả Public và Full. `/lab` default, `/lab?tool=merkle`, back/forward/refresh hoạt động. Không sửa Hash/Merkle implementations.

## K. Git diff và thay đổi chưa commit

Tracked diff cuối nhiệm vụ khớp byte-for-byte [before.diff](./evidence/phase6-signature-ui-2026-11-12/before.diff); mọi thay đổi mới của nhiệm vụ đều nằm trong những file vốn untracked hoặc các file evidence/report mới. Vì vậy `git diff --stat` thông thường không mô tả toàn bộ phần Signature; phải xem thêm inventory untracked/checksums và source.

Không có file cũ bị mất hoặc xung đột. Các file có sẵn chỉ đổi đúng sáu đường dẫn ở B; 26/32 file còn lại nguyên checksum. Tất cả vẫn chưa commit/stage. Không chạm contracts, backend, Phase 3/4/5 implementation, tokenomics hoặc sealed evidence. Sau nhiệm vụ có 10 tracked files đã sửa và 47 untracked files (57 đường dẫn hiển thị); 24 evidence files và báo cáo được thêm mới. Final inventory và whitespace checks nằm trong evidence. Logs dùng đuôi `.txt` để được kiểm kê bởi Git, vì repo bỏ qua `*.log`.

## L. Known limitations

- Chỉ EOA và signature 65 byte `r || s || v` (`v`: 0/1/27/28); không ERC-1271/4337, compact signature hoặc arbitrary EIP-712 importer.
- UI dùng hai schemas fixtures cố định; model chỉ chấp nhận domain name/version/chainId/verifyingContract và giới hạn schema/workload đã duyệt. Không recursive schema/domain salt; đây là giới hạn MVP, không phải giới hạn chung của chuẩn.
- Message uint256 lớn phải dùng chuỗi thập phân; unsafe JSON number bị từ chối, không tự đoán giá trị đã làm tròn.
- Cần Web Worker và JavaScript; thiếu Worker báo lỗi rõ ràng, không fallback crypto trên main thread. Copy phụ thuộc clipboard API/quyền trình duyệt và có hướng dẫn thủ công khi lỗi.
- Policy là stateless illustration, không có nonce persistence/consumption, actual replay protection hoặc quyền trên TrustLaunch.
- Browser xác minh Chromium local builds; chưa kiểm Firefox/WebKit, hosted artifact hoặc nghiệm thu Owner. Không có transaction ký/gửi, RPC hay blockchain deployment.

## M. PASS/PARTIAL/BLOCKED

**P6-SIG-02: PASS — DONE trong phạm vi kỹ thuật local được duyệt.** Chức năng A–F, UI/UX, tests và quality gates đã đạt. Không có blocker kỹ thuật còn lại trong phạm vi này. Owner review/acceptance, commit/merge/publication là các bước chưa thực hiện; không tự suy ra chúng từ Technical PASS. Không đánh dấu toàn bộ Phase 6 DONE.

## N. Checkpoint commits đề xuất và nhiệm vụ tiếp theo

Chỉ đề xuất; **không tạo commit trong nhiệm vụ này**:

1. **Documentation checkpoint:** preparation/reconciliation/status docs, acceptance matrix và báo cáo; review kỹ vì các docs này đã thay đổi trước nhiệm vụ. Tách rõ record lịch sử và cập nhật technical local.
2. **Merkle checkpoint:** Merkle model/UI/tests/browser, shell `LabPage`, Public/Full route wiring, Worker ES format và browser configuration dùng chung. Khi thực hiện sau, kiểm tra lại dependency giữa shell và Signature để từng checkpoint không import file chưa có; giữ Signature slot ở trạng thái tương ứng nếu cần tách commit độc lập.
3. **Signature checkpoint:** P6-SIG-01 model/golden vectors, public fixtures, adapter/Worker, UI/CSS/unit/component/browser và evidence P6-SIG-02. Xác minh lại trạng thái Owner review trước mọi commit/push/merge/publish riêng.

Nhiệm vụ Phase 6 tiếp theo đề xuất: sau Owner review P6-SIG-02, giao **EVM Transaction Lab model + independent fixtures** theo acceptance matrix: transaction type-2/receipt mẫu, ABI calldata decode/encode, fee ceiling so với actual receipt fee, BigInt và no-wallet/no-RPC. Chưa bắt đầu nhiệm vụ đó. Dừng tại báo cáo này để Project Owner review.
