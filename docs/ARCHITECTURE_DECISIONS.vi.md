# Decision log kiến trúc TrustLaunch

**Trạng thái:** đang duy trì. Mỗi quyết định ghi vấn đề, phương án, lựa chọn, lý do, trade-off/hậu quả, bằng chứng và điều kiện xem xét lại. Một lựa chọn có code không mặc nhiên đã nghiệm thu browser/deployment.

**Current closure 2026-10-05:** PHASE 2 = PASS; PROJECT C ACCEPTANCE = PASS; PHASE 3 = NOT STARTED. [Final acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md) closed the gate mentioned in historical reconciliation below.

**Historical reconciliation 2026-10-04:** [Quyết định acceptance architecture Phase 2](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md) là source of truth hiện hành. Live Registry/escrow RPC authoritative cho current discovery/identity/state/balances/financial state/permissions; static independently replay-verified snapshot cung cấp indexed history tới finalized cutoff; Bun/SQLite indexer là local rebuildable replay/persistence, verification và snapshot-generation subsystem. Không có/không claim hosted continuous production indexer trong Phase 2. Những hosted-indexer gates/status `PENDING` trong ADR-002/006/007 và checkpoint cũ được giữ làm lịch sử nhưng đã **superseded/reconciled**. Hosted indexer chỉ là future production-hardening/scaling option; gate còn lại là real-wallet/public-origin Project C acceptance.

**Phase 2 financial E2E historical preflight 2026-09-28:** Project B được chọn vì deadline muộn hơn A; reviewer được user chọn làm contributor. `MockUSDC.faucet` là prerequisite riêng khi contributor 0 token, `approve` tạo allowance cho escrow B, `contribute` chuyển token vào escrow, `finalizeMilestone` tạo creator credit, và `withdrawReleasedFunds` mới chuyển token ra. Registry không đi qua đường tiền. [Preflight](./PHASE2_FINANCIAL_E2E_PREFLIGHT_2026-09-28.vi.md) dừng trước chữ ký vì chưa xác nhận gas budget của contract wallet và evidence reports. Quyết định vận hành là một giao dịch rồi một bộ receipt/state/indexer/browser/isolation check, không batch.
Budget whole-flow và hai report exact bytes đã được chuẩn bị ở [gate kế tiếp](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md). Gas từng bước sau state transition vẫn cần simulate/quote lại; report có CID tính local nhưng chưa pin/public readback. Đây là ranh giới giữa kế hoạch và evidence thực thi.
**Cập nhật:** [final faucet gate](./PHASE2_PROJECT_B_FAUCET_FINAL_GATE_2026-09-28.vi.md) đã xác nhận reviewer balance và public readback của hai report. Sepolia escrow transaction gateway dùng `window.ethereum`; vì lịch sử provider từng lệch với UI ví, browser phải xác nhận chính provider đó trước chữ ký. Receipt faucet sau này là token event, không phải Registry/escrow activity; indexer không thêm event giả.
**Đính chính sau browser FAIL:** escrow gateway trước fix dùng `window.ethereum`; nay dùng cùng EIP-6963 MetaMask selection như create và giữ cùng provider cho read/simulate/write, dừng nếu provider/account đổi. [P2-WALLET-ACCOUNT-003](./PHASE2_WALLET_ACCOUNT_MISMATCH_2026-09-28.vi.md) là evidence cho quyết định này. Không suy đoán extension nào đang giữ account khác khi chưa có browser diagnostic sau fix.
**Creator browser gate sau contribution:** [Final Activate gate](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) dùng ảnh account/provider chain thực cùng RPC fixed-block, không dựa riêng vào simulation. UI warning “khác Reviewer” hiện cả khi ví Creator đúng; đó là message scope chưa phù hợp với action permissionless/creator và nên sửa trong UX follow-up, còn contract role getter và pre-write provider check là nguồn để quyết định ký. Sau Activate phải verify cả A/B trước evidence.

**Contribution ngoài trình tự:** [Project B receipt report](./PHASE2_PROJECT_B_CONTRIBUTE_UNPLANNED_RECEIPT_2026-09-28.vi.md) phân biệt hiệu ứng chain với ý định browser: token Transfer, escrow ContributionReceived và accounting chứng minh đã fund; không chứng minh ai thực hiện thao tác UI. Code chỉ gọi `contribute` qua action riêng, không chain tự động sau approve, nhưng đó chưa phải browser trace. Quyết định vận hành: dừng gate Activate, user nay đã xác nhận chủ ý ký; Project A browser Reload đã PASS sau contribution; nếu không nhận ra, điều tra signer/provider trước mọi chữ ký mới. Registry/indexer chỉ là projection, không thể trả lời ý định người ký.

**Approve mined:** [Receipt và hậu kiểm](./PHASE2_PROJECT_B_APPROVE_RECEIPT_2026-09-28.vi.md) xác nhận một direct reviewer→MockUSDC `approve` và log `Approval` cho spender B đúng 1.000 mUSDC; A allowance vẫn 0. Token balance và escrow accounting không đổi. Trường hợp này cũng cho thấy không nên giả định outer executor giống faucet transaction: phải đọc transaction `to`/calldata/log của từng receipt. Local indexer không chiếu token Approval thành project activity. Browser Reload sau giao dịch vẫn là checkpoint riêng.

**Post-faucet approval boundary:** [A+B browser và final RPC gate](./PHASE2_PROJECT_B_APPROVE_SIGNING_GATE_2026-09-28.vi.md) cho thấy token balance ở ví chung, nhưng allowance độc lập theo cặp owner–spender: cả A/B vẫn 0. DApp phải định tuyến `approve` tới MockUSDC với spender là `config.escrowAddress` của **trang B** và đúng raw amount `1,000,000,000`; form mặc định 100 mUSDC là một rủi ro thao tác. Selected provider được kiểm tra lại trước write, và người dùng phải nhìn popup inner call vì outer smart-account có thể tới executor. Chưa có approve receipt; browser/indexer/RPC chỉ là gate trước chữ ký.

**Faucet observation:** smart-account outer `to` là executor, nhưng token calldata/logs chứng minh inner `MockUSDC.faucet`; [receipt](./PHASE2_PROJECT_B_FAUCET_RECEIPT_2026-09-28.vi.md) cho thấy balance tăng còn escrow/allowance/accounting không đổi. Indexer domain Registry/escrow không chứa token faucet event. Không gắn một indexer row giả để làm UI có activity; hiển thị token balance từ chain.

## ADR-001 — Escrow giữ token; Registry chỉ tạo và tra cứu dự án

- **Vấn đề:** nhiều project cần định danh/discovery mà không trộn tiền và quyền của từng project.
- **Phương án:** một contract giữ tiền cho mọi project; hoặc Registry/factory tạo escrow riêng mỗi project.
- **Chọn:** escrow riêng giữ tài sản/trạng thái tiền; Registry tạo và ghi nhận project/địa chỉ.
- **Lý do:** quyền, deadline, hạch toán và lỗi của một project được tách khỏi project khác. Phase 1 chứng minh luật một escrow trước khi Phase 2 thêm Registry.
- **Trade-off/hậu quả:** nhiều contract và event cần indexer/lookup; phải test uniqueness, địa chỉ canonical và isolation.
- **Bằng chứng/trạng thái:** Phase 1 Sepolia PASS; Phase 2 Registry/isolation VERIFIED local và Registry Sepolia deploy PASS; public Project A/B create vẫn PENDING. Xem `PHASE1_ACCEPTANCE_2026-09-27.vi.md`, `PHASE2_ANVIL_FULL_FLOW_2026-09-27.vi.md` và `PHASE2_SEPOLIA_REGISTRY_DEPLOY_CHECKPOINT.vi.md`.
- **Xem xét lại khi:** chi phí triển khai hoặc yêu cầu nâng cấp đa project khiến kiến trúc hiện tại không phù hợp; mọi thay đổi phải giữ invariant tiền/quyền.

## ADR-002 — Event indexer và SQLite là read model có thể dựng lại

- **Vấn đề:** discovery/activity nhiều project khó truy vấn trực tiếp từ RPC trong UI.
- **Phương án:** UI quét RPC toàn bộ; hoặc indexer chiếu event vào database phục vụ API.
- **Chọn:** indexer/SQLite cho danh sách và lịch sử; state tài chính, identity và commitment quan trọng vẫn đối chiếu qua Registry/escrow RPC.
- **Lý do:** truy vấn nhanh và có replay; database có thể stale/hỏng, nên không là nguồn sự thật về tiền.
- **Trade-off/hậu quả:** cần cursor, idempotency, xử lý RPC lag/reorg, API identity check và fallback; list có thể chưa cập nhật kịp.
- **Bằng chứng/trạng thái:** replay local, browser Registry fallback khi projection chậm, CLI catch-up/idempotency và frontend live source selection PASS. Trong checkpoint browser create, count-only verification bị phát hiện thiếu: cùng count vẫn có thể sai ID/escrow/metadata. Frontend nay đối chiếu ID và immutable Registry record gồm creator/escrow/metadata hash/URI trước khi gắn nhãn `Indexer + Registry`; regression test kiểm tra dữ liệu giả cùng count. Public continuous indexer chưa nghiệm thu. Xem `PHASE2_INDEXER_CHECKPOINT_2026-09-27.vi.md`, `PHASE2_READ_MODEL_INTEGRATION_2026-09-27.vi.md` và `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`.
- **Xem xét lại khi:** khối lượng sự kiện, reorg hoặc SLA đòi hỏi hạ tầng lưu trữ/đồng bộ khác.

## ADR-003 — Metadata ngoài chain được ràng buộc bằng hash

- **Vấn đề:** mô tả/criteria dài không phù hợp lưu toàn bộ trên chain nhưng URI có thể đổi nội dung hoặc biến mất.
- **Phương án:** lưu JSON trên chain; lưu URI không cam kết; hoặc lưu URI cùng hash nội dung.
- **Chọn:** metadata off-chain với hash commitment on-chain; local Anvil path lưu theo nội dung và đọc lại để xác minh trước chữ ký.
- **Lý do:** phát hiện sửa nội dung; giảm chi phí chain.
- **Trade-off/hậu quả:** hash không bảo đảm file luôn truy cập được hoặc mô tả là đúng; public availability chỉ được đo tại thời điểm fetch.
- **Bằng chứng/trạng thái:** local store/readback/hash tests PASS; hai CID public exact-byte verification PASS qua Pinata và Filebase; browser create PENDING. Xem `PHASE2_METADATA_LOCAL_CHECKPOINT_2026-09-27.vi.md` và `PHASE2_IPFS_PUBLIC_CHECK_2026-09-27.vi.md`.
- **Xem xét lại khi:** yêu cầu availability lâu dài hoặc versioning metadata đòi hỏi cơ chế pinning/lưu trữ khác.

## ADR-004 — Giao dịch fail closed khi provider trả sai chain

- **Vấn đề:** MetaMask popup hiện Anvil nhưng EIP-6963 provider của dApp trả chain Sepolia; cùng account không chứng minh cùng chain.
- **Phương án:** tin nhãn app/popup, tin React state/event, hoặc đọc chain/account trên chính provider dùng để ký ngay trước giao dịch.
- **Chọn:** phương án cuối; khám phá lại provider, switch có điều kiện, verify sau switch, chặn khi `eth_chainId` khác expected.
- **Lý do:** sai chain có thể dẫn tới giao dịch trên deployment khác; chỉ câu trả lời của provider thực dùng mới phù hợp với transaction gateway.
- **Trade-off/hậu quả:** UI có thể chặn dù popup trông đúng; cần diagnostic và checkpoint browser để xác định context thực tế.
- **Bằng chứng/trạng thái:** browser Anvil đã chứng minh mismatch và sau explicit switch/readback đã thấy đúng chain. Browser Project A Sepolia tái hiện chiều ngược lại (popup Sepolia, provider `31337`); explicit Sepolia switch + same-provider readback và pre-write chain check có automated regression PASS. Browser recheck sau fix thấy đúng chain/account; Project A receipt và Reload functional PASS. Xem P2-WALLET-CHAIN-001/002 trong `DEVELOPMENT_JOURNAL.vi.md`.
- **Xem xét lại khi:** chuẩn provider/wallet thay đổi, hoặc browser evidence cho thấy flow hiện tại vẫn chọn sai context; vẫn giữ yêu cầu kiểm tra chain trước chữ ký.

## ADR-005 — Metadata Sepolia qua IPFS có pin, kiểm tra exact bytes

- **Vấn đề:** URI localhost phục vụ checkpoint Anvil không truy cập được từ người dùng khác; mở local upload service vô danh ra Internet sẽ thêm bề mặt tấn công/vận hành.
- **Phương án:** deploy upload API công khai ngay; dùng static HTTPS có URL ghim phiên bản/commit; hoặc IPFS với pinning/gateway.
- **Chọn cho checkpoint Sepolia:** hai file JSON v1 cố định trong repo được upload dạng raw file trên Pinata Public; Registry lưu `ipfs://<file CID>`. Trước khi ký, agent tải lại từ hai gateway không cần đăng nhập và so exact bytes/Keccak-256. Frontend làm cùng phép hash check; nếu gateway đầu lỗi thì thử gateway thứ hai, còn byte sai hash thì chặn. Hai CID đã **VERIFIED** về exact bytes/hash trên Pinata và Filebase; Pinata Public list không hiển thị trường `Pinned` riêng và không chứng minh retention dài hạn.
- **Lý do:** dùng được kiểm soát integrity hiện có mà không biến API local chưa harden thành dịch vụ Internet.
- **Trade-off/hậu quả:** IPFS vẫn phụ thuộc pinning và gateway để phục vụ byte. Hash bảo vệ integrity của byte đã tải, không chứng minh truth của mô tả hay availability dài hạn. Cần giữ file nguồn, CID và kiểm tra lại công khai; không gọi dữ liệu là permanent/decentralized chỉ vì có CID.
- **Xem xét lại khi:** yêu cầu availability/SLA dài hạn, versioning hoặc quyền upload đòi storage service có authentication, backup và monitoring.

## ADR-006 — Indexer liên tục là projection có thể dựng lại

**Status 2026-10-04: reconciled.** Cơ chế poll/replay bên dưới vẫn đúng cho subsystem local, nhưng yêu cầu hosted process/API production đã bị supersede khỏi Phase 2 acceptance scope.

- **Vấn đề:** lệnh replay một lần không theo kịp project/event mới; SQLite có thể giữ event cũ hoặc event trùng khóa nhưng khác nội dung nếu replay bỏ qua xung đột.
- **Chọn:** cùng hàm `syncIndex` chạy một lần hoặc poll tuần tự; mỗi vòng xác minh hash cursor, các block chứa log và ghi log+cursor trong một transaction. Event trùng khóa phải có cùng dữ liệu bất biến; khác dữ liệu thì dừng. Sau reorg phải dựng database mới, chưa tự rewind.
- **Lý do:** cho phép catch-up mà không biến projection thành source of truth. Frontend so từng ID/record/hash với Registry trước khi tin danh sách; tiền và state vẫn đọc escrow RPC.
- **Trade-off/hậu quả:** nhiều RPC call hơn để xác minh block log. API local `127.0.0.1` và Vite proxy không phải public service. Nếu tương lai cần freshness SLA/public API thì hosted process, monitoring/restart và production hardening là scope mới, không phải Phase 2 gate.
- **Bằng chứng/trạng thái:** Bun tests replay/conflict/poll/reorg, Sepolia/Anvil replay, snapshot generation và independent verification PASS. Production public read model không dùng SQLite runtime/API; hosted indexer không được deploy hay claim. Xem reconciliation và `PUBLIC_FOUNDATION_2026-10-03.vi.md`.

## ADR-007 — Phân biệt lịch sử Registry và escrow, hiển thị độ trễ indexer

**Status 2026-10-04: reconciled.** Phân loại event và cảnh báo stale vẫn đúng với local indexer evidence. Public Phase 2 dùng static verified snapshot có explicit cutoff thay cho hosted live-indexer freshness.

- **Vấn đề:** Project A browser sau F5 thấy indexed `ProjectCreated`, nhưng lịch sử RPC của escrow trống; indexer ở block `11793972` trong khi snapshot RPC là `11794047`.
- **Chọn:** `ProjectCreated` thuộc Registry/indexed activity; escrow history chỉ truy vấn event do escrow phát. Public UI tiếp tục đọc discovery/identity/state/tiền/permissions hiện tại từ live Registry/escrow RPC. Static historical feed ghi rõ finalized cutoff; events mới hơn có thể partial tới lần regenerate + re-verify, nhưng fresh project vẫn discover qua Registry. Local watch có thể dùng cho tooling; hosted continuous indexer không còn là Phase 2 checkpoint.
- **Bằng chứng:** RPC tại đúng snapshot block trả 0 escrow log, state Funding/0, 2 milestone Pending. Record-level discovery so ID/creator/escrow/hash/URI với Registry và trả `source=indexer` sau catch-up; count bằng nhau riêng lẻ không đủ.
- **Trade-off:** static history không có freshness SLA; local watch và browser Reload không chứng minh event completeness sau cutoff. Đây là giới hạn được công khai, không phải claim hosted availability. Xem `PHASE2_PROJECT_A_BROWSER_RELOAD_2026-09-27.vi.md` và reconciliation 2026-10-04.

## ADR-008 — Tách Portfolio scope closure khỏi FULL protocol acceptance

**Status 2026-11-05: accepted theo quyết định Owner, chỉ cập nhật tài liệu.**

- **Vấn đề:** Portfolio Public đã release nhưng các snapshot Phase3/4 còn PARTIAL; ghi một trạng thái PASS chung sẽ che G1/G7, recovery và security limits.
- **Chọn:** Phase1/2 PASS; Phase3/4 **PORTFOLIO SCOPE PASS / FULL PARTIAL**; Portfolio v1.0 **RELEASED**; Phase5 **NEXT**, planning/chưa triển khai. [PROJECT_STATUS.json](./PROJECT_STATUS.json) ghi trạng thái hiện hành; acceptance/evidence có ngày giữ nguyên, không rewrite thành FULL PASS.
- **Ranh giới:** Public no-wallet Demo, approved legacy Sepolia read-only và technical evidence tách khỏi Full DApp. G1/G7 giữ BLOCKED; advanced recovery chưa hoàn tất/STOPPED; `PROD-REPUTATION-001` OPEN. Giữ seal94, 33 finalized records, A/B/C-r2 và tag v1.0.0 tại `4f451b64569ed055a878a10e2124e6a27ae70d0c`.
- **Hệ quả:** backlog FULL vẫn mở; Phase5 cần scope, dependency/threat review và acceptance/test plan để Owner review. Scoped closure không tạo LIVE evidence, waive original criteria, cấp execution authority hoặc cho phép merge/deploy/sign.
- **Nguồn:** [Closure và backlog](./PORTFOLIO_V1_CLOSURE_AND_PHASE5.vi.md), [roadmap](./ROADMAP.md), [release evidence](../EVIDENCE_INDEX.md).

## ADR-009 — Phase5 tách token distribution và limited governance khỏi escrow

**Status 2026-11-05: PROPOSED — chờ review P5-01, chưa phê duyệt implementation.**

- **Đầu vào:** Owner đưa chuỗi P5-01 architecture → token → vesting → claim → governance → timelock → backend/indexer → frontend → testing → Sepolia acceptance.
- **Đề xuất:** optional fixed-supply ProjectToken, immutable funded vaults và isolated opt-in research treasury được quản trị bằng checkpoint votes + timelock. Legacy escrow/Registry/staking/review contracts không có quyền governance mới; indexer chỉ đọc, UI giao dịch chỉ ở Full DApp development, Portfolio Public v1.0 giữ nguyên.
- **Trade-off cần review:** cliff catch-up; unclaimed vesting tokens không có beneficiary voting power; total-supply quorum phải có distribution liveness proof; no-rescue vault có thể giữ unsolicited surplus. Treasury use case/caps, tokenomics, numeric governance timings và exact dependency pin chưa được chốt.
- **Acceptance:** [P5-01 draft](./PHASE5_ARCHITECTURE.vi.md) ghi interfaces, invariants, threats và từng gate; chưa có Phase5 contract/test/LIVE PASS. Security requirements áp dụng từ đầu, không đợi P5-09. P5-10 cần deployment/signing/origin approval riêng; không dùng recovery authority.

## ADR-010 — Phase 6 learning labs: tính toán local trong module Worker, dưới route `/lab` hiện có

**Status 2026-11-13: IMPLEMENTED_LOCAL / LOCAL_VERIFIED trên `feature/phase6-labs`; CI_PENDING; chờ Owner review. Chưa merge, chưa publish.**

- **Vấn đề:** roadmap Phase 6 cần các công cụ học Merkle, Signature/EIP-712, EVM Transaction, PoW và PoS mà không mở ranh giới ví/RPC của Portfolio Public và không cần contract hay backend mới.
- **Chọn:** một route `/lab` duy nhất với tab chọn bằng `?tool=`; Hash Lab vẫn là mặc định và là fallback cho giá trị lạ. Mỗi lab có model TypeScript thuần (bigint, không I/O, không clock/RNG), golden vector độc lập sinh bằng Python/stdlib, và chạy tính toán trong module Worker (`vite.config.ts`: `worker.format = 'es'`). Lab chạy dài (PoW, PoS) có Pause/Resume/Cancel, ACK, hard-cancel sau 500 ms và chặn kết quả cũ bằng job ID. Không có fallback chạy trên main thread.
- **Ranh giới:** không thêm route public, không đổi allowlist `isPortfolioLocation`, không gọi ví/RPC/fetch; contract, backend và indexer không đổi. PoW/PoS là mô hình giáo dục, không phải Bitcoin/Ethash hay Ethereum Beacon consensus; seed PoS công khai, dự đoán được.
- **Hệ quả:** public bundle có thêm năm Worker chunk và `/lab` đổi giao diện khi merge, nên cần hosted acceptance mới. Bộ test browser `test:portfolio-browser` tăng từ 5 lên 61 case trong CI.
- **Nguồn:** [acceptance matrix](./PHASE6_ACCEPTANCE_MATRIX.vi.md), [traceability](./phase6-owner-review-2026-11-13/P6_ACCEPTANCE_TRACEABILITY.md), [release safety](./phase6-owner-review-2026-11-13/P6_RELEASE_SAFETY_REPORT.md).
