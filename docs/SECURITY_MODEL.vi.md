# Mô hình bảo mật TrustLaunch

**Trạng thái:** Bản làm việc cho Phase 1 và Phase 2; không phải báo cáo audit hay chứng nhận an toàn. Cập nhật khi contract, token, frontend, quyền hoặc mô hình vận hành thay đổi. Hiện chỉ dùng Sepolia MockUSDC; không nhận tài sản thật.

**Historical financial E2E preflight 2026-09-28:** [Read-only preflight](./PHASE2_FINANCIAL_E2E_PREFLIGHT_2026-09-28.vi.md) chọn B và ví reviewer làm contributor. Reviewer 0 mUSDC/allowance, cần faucet trước approve; chỉ ~0.00366 ETH trong contract wallet, chưa chứng minh đủ gas outer transaction cho cả flow. Không ký khi provider/account/gas quote, evidence input và state chưa được xác minh lại. Approve chỉ cấp quyền đúng 1.000 mUSDC cho escrow B; receipt approve không chứng minh tiền đã chuyển. Đối chiếu receipt+token/escrow log+balance/accounting+browser Reload và A isolation sau **mỗi** transaction.
Reviewer cũng là contributor trong kịch bản E2E này: contract cho phép, nhưng test cơ chế không chứng minh reviewer độc lập về lợi ích.
Whole-flow budget dùng [giả định 200k gas outer wallet mỗi tx, 50% margin và 5 gwei](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md), không được biến thành gas limit gửi ví. Reviewer dưới ngưỡng 0.020 ETH; dừng trước faucet. Hai CID report mới chỉ là local SHA-256 raw CID, chưa phải pin/public availability. Faucet tạo balance chứ không tạo allowance; hash evidence kiểm tra byte, không chứng minh report đúng sự thật hay mô tả hành vi tương lai.
**Cập nhật faucet gate:** reviewer nay có `0.053659573705840619 ETH`; hai report đã PASS exact public readback trên Pinata/Filebase. Điều kiện còn lại trước chữ ký là xác nhận `window.ethereum` trong đúng tab trả chain `11155111` và reviewer account; RPC không chứng minh provider. Xem [snapshot](./PHASE2_PROJECT_B_FAUCET_FINAL_GATE_2026-09-28.vi.md). Các câu “dưới ngưỡng/local CID” phía trên là trạng thái lịch sử trước cập nhật này.
**P2-WALLET-ACCOUNT-003:** browser thực tế đã FAIL vì escrow dApp đọc account khác reviewer dù chain đúng. Code sửa theo EIP-6963 provider selection nhất quán và pre-write account readback; browser recheck còn mở. Xem [case](./PHASE2_WALLET_ACCOUNT_MISMATCH_2026-09-28.vi.md). Không dùng balance/nonce reviewer từ RPC để hợp thức hóa signature của account khác.
**Creator Activate gate:** [Browser creator và final read-only snapshot](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) PASS: same selected EIP-6963 source trong ảnh, full Creator, Sepolia, B Funding at goal, nonce 19/19, enough ETH, simulation/gas. DApp cảnh báo “khác Reviewer” vì so chung reviewer, nhưng on-chain account đúng Creator; cảnh báo này cần chỉnh UX sau checkpoint, không được dùng để thay role getter hay làm lý do bỏ qua popup review. Chỉ một `activateProject()` B/value 0; verify event và no token movement sau mined.

**Contribution trước signing checkpoint:** [Receipt/event và accounting](./PHASE2_PROJECT_B_CONTRIBUTE_UNPLANNED_RECEIPT_2026-09-28.vi.md) chứng minh reviewer account qua executor đã chuyển 1.000 mUSDC vào B; không chứng minh người giữ ví chủ ý bấm nút nào. Frontend `execute(approve)` không tự gọi `contribute`, nhưng không thể loại trừ tương tác browser/extension khác chỉ bằng code. Áp dụng fail closed: không mở Activate khi chữ ký mới xuất hiện ngoài trình tự, cho tới khi xác nhận nguồn ký; user nay đã xác nhận tự ký và browser A isolation PASS tại block `11795694` so với RPC `11795701`. [Activate preflight](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) vẫn yêu cầu Creator browser provider/account trên B trước chữ ký. Goal đủ vẫn Funding vì activation là transaction riêng.

**Approve receipt post-check:** [Raw tx/receipt, Approval và fixed-block RPC](./PHASE2_PROJECT_B_APPROVE_RECEIPT_2026-09-28.vi.md) khớp owner reviewer, spender B và lượng raw 1,000,000,000. A allowance vẫn 0, token reviewer 1.000 và hai escrow 0; chỉ quyền `transferFrom` được cấp. Tx gọi trực tiếp token (khác faucet outer executor); không mặc định mọi MetaMask smart-account interaction đều có cùng hình dạng. Direct contribution simulation PASS nhưng chưa có token Transfer hay contribution. Browser A+B Reload sau Approve còn là gate riêng.

**Approve gate sau faucet:** [A+B browser isolation và RPC snapshot](./PHASE2_PROJECT_B_APPROVE_SIGNING_GATE_2026-09-28.vi.md) PASS. Reviewer wallet dùng chung trên cả trang A/B, nhưng mỗi escrow có allowance riêng; ví 1.000 mUSDC không có nghĩa A/B đã funded. Trang A cũng hiện nút Approve: nếu nhấn tại đó sẽ cấp quyền cho **escrow A**. Khi quay lại B, kiểm tra B ID/escrow rồi nhập `1000` thay cho giá trị mặc định `100`; wallet phải cho thấy token MockUSDC, spender escrow B, raw allowance `1,000,000,000`, value 0. Browser UUID có thể đổi giữa Reload, nên pre-write check của gateway và popup review là điều kiện thực thi. Direct `eth_call`/gas estimate không chứng minh outer smart-account calldata/fee hay allowance sau mined; receipt và getter kiểm chứng sau ký.

**Faucet receipt:** [token event/accounting](./PHASE2_PROJECT_B_FAUCET_RECEIPT_2026-09-28.vi.md) xác nhận mint 1.000 mUSDC cho reviewer; allowance với escrow B vẫn 0, nên không có quyền `transferFrom` chỉ vì ví có token. Outer smart-wallet transaction khác địa chỉ token; kiểm tra inner-call calldata cùng token logs. Local indexer không ghi token faucet thành project activity. Browser Reload A/B vẫn là gate riêng trước approve.

## 1. Tài sản, mục tiêu và ranh giới

Tài sản cần bảo vệ là token trong từng `MilestoneEscrow`, quyền đòi hoàn tiền của contributor, quyền rút khoản đã giải ngân của creator, khóa ví của từng vai trò, nội dung bằng chứng và tính chính xác của địa chỉ contract mà giao diện hiển thị. Mục tiêu là: không ai lấy được quá quyền của mình; tiền không được giải ngân hai lần hoặc vừa giải ngân vừa hoàn hai lần; và một vai trò im lặng không khóa tiền vĩnh viễn khi luật đã cho phép thoát.

Contract thực thi quyền và hạch toán. Frontend, RPC, event history, website, ví và nơi lưu evidence là các lớp riêng có thể lỗi hoặc bị thay thế. Nội dung evidence và quyết định của reviewer có yếu tố con người: blockchain chỉ chứng minh giao dịch, người ký và hash đã ghi, không chứng minh chất lượng công việc. Phase 1 tin vào **một reviewer cố định**. Đây là giả định quan trọng nhất chưa được giải quyết bằng cơ chế tranh chấp.

## 2. Các đường tấn công ưu tiên

| Đường tấn công | Hậu quả cần ngăn | Kiểm soát hiện có | Kiểm chứng / việc còn mở |
|---|---|---|---|
| Gọi hàm sai quyền hoặc sai trạng thái | Ví lạ rút tiền, tự review, claim trước khi được phép | So sánh `msg.sender` với creator/reviewer; custom error; trạng thái và deadline kiểm tra trong contract, không tin nút UI | Unit test role/state; cần ma trận đầy đủ mọi hàm và thử gọi trực tiếp ngoài frontend |
| Lỗi hạch toán, làm tròn, claim/rút lặp | Tổng tiền trả lớn hơn tiền nhận hoặc một khoản bị trả hai lần | Đếm token thực nhận; giới hạn mục tiêu; credit tách khỏi withdrawal; claim đánh dấu trước khi chuyển; người claim cuối nhận phần dư làm tròn | Unit/fuzz/invariant test; tiếp tục kiểm thử nhiều contributor, thứ tự claim và token khác thường |
| Reentrancy hoặc token ERC-20 có hành vi bất thường | Token gọi lại lúc chuyển, trả `false`, thu phí, rebasing hoặc thay đổi số dư ngoài dự kiến | `nonReentrant` ở các điểm chuyển token; safe transfer; đo balance delta khi contribute | Test token callback đã xác nhận `ReentrantCall` và chỉ một lần ghi contribution; giả định triển khai Phase 1 vẫn là token không rebasing và không thu phí ở chiều chuyển ra; phải kiểm thử token production được chọn |
| Reviewer gian lận, thông đồng hoặc mất khóa | Evidence sai vẫn được duyệt và creator nhận tiền; hoặc tiến trình bị trì hoãn | Chỉ reviewer đã định được quyết định; deadline/timeout cho đường thoát khi im lặng | Chưa có challenge, thay reviewer hay multi-reviewer. Cần thiết kế quyền, thời gian phản biện và chính sách xử lý trước tiền thật |
| Website, RPC, dependency hoặc ví bị chiếm | Người dùng ký cho contract/token/amount sai dù escrow đúng | Sepolia Mode dùng chain ID, địa chỉ cấu hình và đọc lại state; UI phê duyệt lượng nhập thay vì mặc định vô hạn | Cần bảo vệ domain/build/dependency, đối chiếu chain/địa chỉ trong ví, nguồn RPC dự phòng và quy trình xác minh triển khai |
| Khóa ví bị lộ, phishing hoặc `approve` sai | Kẻ tấn công ký thay vai trò hoặc tiêu token từ ví người dùng | Quyền contract giới hạn theo địa chỉ; không lưu private key trong frontend/repo | Cần quản lý khóa, ví cứng/multisig khi phù hợp, cảnh báo chữ ký rõ ràng, kiểm tra và thu hồi allowance dư |
| Dữ liệu evidence mất hoặc bị thay | Reviewer không xem được nội dung, hoặc URI phục vụ nội dung khác | Contract lưu URI và hash của nội dung đã ký | Cần lưu trữ có dự phòng, kiểm tra hash của byte tải về và chính sách lưu giữ; hash không chứng minh nội dung là thật |
| Cạn gas, vòng lặp lớn, vai trò không hành động | Claim/settlement bị kẹt | Không duyệt danh sách contributor để trả hàng loạt; mỗi người tự claim; timeout có thể được gọi bởi bất kỳ ai | Test gas với số milestone tối đa thực tế và sự cố RPC/website; định nghĩa vận hành khi UI ngừng hoạt động |

Giá oracle, flash loan, DAO vote và upgrade proxy **không nằm trong Phase 1**. Không ghi chúng là đã được bảo vệ. Nếu thêm những thành phần này, phải mở rộng mô hình tấn công và test trước khi triển khai.

**Bài học Phase 2 từ browser create/indexer catch-up:** Registry/escrow là nguồn xác minh project ID, creator, escrow, metadata commitment và tiền. Event là đầu vào dựng lại lịch sử; SQLite/API là read model có thể chậm hoặc sai. Trong checkpoint block 2→3, browser vẫn thấy project qua Registry RPC khi indexer còn `total=0`, rồi API bắt kịp đúng một project/event. Khi rà code phát hiện so `projectCount` đơn thuần chưa đủ: indexer có thể trả một ID/escrow/URI sai mà cùng số lượng. Discovery nay đối chiếu từng ID và creator/escrow/URI với Registry trước khi gắn nhãn đã xác minh; regression test bao gồm read model giả cùng count. Đây là kiểm soát cho **identity hiển thị**, không làm SQLite thành nguồn tài chính authoritative. Xem `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`.

**Bổ sung ở gate deployment Phase 2:** Discovery cũng đối chiếu `metadata_hash` của read model với Registry; cùng ID/count nhưng hash sai phải fallback. Export manifest Registry từ broadcast cũ có thể khiến frontend/indexer đọc nhầm contract dù script deploy đúng, nên exporter kiểm tra chain, receipt, code byte theo artifact, immutable token và từ chối overwrite deployment khác. Các kiểm soát này đã thử trên Anvil và Registry Sepolia deployment được xác minh bằng receipt/runtime/ABI/manifest thật; **hai project Sepolia và hosted indexer chưa được chứng minh**. Metadata hash chỉ kiểm tra byte nhận được, không sửa được việc host mất file hoặc nội dung mô tả sai; xem `PHASE2_PUBLIC_METADATA_DESIGN.vi.md`.

**IPFS và preflight Sepolia:** Hai file JSON Phase 2 được cố định byte/hash trước khi upload. Pinning status và gateway readback phải được xác minh trước chữ ký create; frontend chỉ chuyển gateway khi lỗi retrieval, không bỏ qua hash sai. CID/hash bảo vệ content integrity, không xác thực content truth; một lần pin/readback cũng không bảo đảm availability dài hạn. Preflight Registry Sepolia chỉ dùng public RPC và receipt Phase 1 để suy ra deployer, kiểm tra chain/token/balance/gas, không cần private key và không broadcast. Gas/ETH là snapshot, phải đọc lại ngay trước chữ ký. Xem `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`.

**Audit integration không cần CID:** Sepolia metadata gate trước chữ ký giờ từ chối HTTPS localhost/loopback/private IPv4, tên `.local`, IPv6 literal và credential trong URL; chỉ Anvil local được dùng HTTP loopback. Đây là guard frontend, **không phải** luật on-chain hoặc phép chứng minh DNS public: caller trực tiếp vẫn có thể tạo project với URI không công khai, nên public E2E phải kiểm tra URI/byte/pin riêng. Indexer nay từ chối replay cùng event key nhưng đổi payload, log ngoài phạm vi cursor, block hash lệch, và Sepolia config khác manifest/token thật. Watch mode kiểm tra reorg rồi dừng; chưa tự rewind hay host API công khai. Read model activity vẫn là projection được gắn nhãn; event history có thể thiếu khi lag, còn state/tiền đọc escrow RPC. Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md` và ADR-006.

**Vận hành API:** metadata upload local chia cùng process với read-only indexer API nhưng `serve:indexer` từ chối bật `METADATA_DIR` khi chain khác Anvil `31337`. Sepolia API cũng từ chối khởi động nếu chưa có Registry manifest khớp. Nếu sau này proxy API ra Internet, chỉ expose đường đọc `/api/indexer/*`; upload local không có authentication/rate limit để phục vụ public. Đây là negative config gate đã test bằng CLI, chưa là bằng chứng deployment production.

**Project A create gate đã qua:** read-only `eth_call` trước ký chỉ chứng minh calldata có thể chạy ở snapshot. Receipt `0xf18bf797…e74845`, `ProjectCreated`, Registry record và escrow state sau ký mới chứng minh tạo thành công. Browser direct-link/F5 theo user report và RPC ở đúng snapshot block khớp. Trước Project B phải lặp lại chain/account trên selected provider, Registry/token/count, balance/gas, metadata byte/hash và simulation; không tái sử dụng snapshot cũ. Xem `PHASE2_PROJECT_A_SEPOLIA_RECEIPT_2026-09-27.vi.md` và `PHASE2_PROJECT_A_BROWSER_RELOAD_2026-09-27.vi.md`.

**Browser wallet bug Project A đã được xử lý:** MetaMask UI từng ghi Sepolia trong khi selected EIP-6963 provider trả Anvil `31337`; explicit switch/readback sau đó cho đúng chain/account và Project A receipt thành công. Gateway kiểm tra lại chain/account ngay trước write. `isConnected()=false` vẫn là tín hiệu phụ chưa giải thích, không thay `eth_chainId`/account. Browser wallet gate phải lặp lại cho Project B. Xem P2-WALLET-CHAIN-002 trong `DEVELOPMENT_JOURNAL.vi.md`.

**Project B gas quote:** MetaMask Advanced trước ký hiển thị limit `2,770,817`, nhưng transaction ngoài mined với limit `2,279,245` và dùng `2,204,040` gas. Receipt success, song UI quote không đủ để chứng minh tham số transaction cuối. Khi review một giao dịch đã gửi, dùng tx/receipt on-chain cho gas limit, effective fee và status; không suy diễn lý do ví thay đổi tham số khi chưa có trace bằng chứng. Xem `PHASE2_PROJECT_B_SEPOLIA_RECEIPT_2026-09-27.vi.md`.

## 3. Bằng chứng hiện có và giới hạn

- Code nguồn: `contracts/src/MilestoneEscrow.sol`, `contracts/src/libraries/SafeTransferLib.sol`, `contracts/src/libraries/ReentrancyGuard.sol`, `contracts/src/mocks/MockUSDC.sol`, và frontend `src/pages/SepoliaEscrowPage/`.
- Test: `contracts/test/MilestoneEscrow.t.sol`, `contracts/test/mocks/ReentrantFundingToken.sol`, `contracts/test/MilestoneEscrow.fuzz.t.sol`, `contracts/test/invariant/MilestoneEscrow.invariant.t.sol`. Các test kiểm tra quyền, deadline, hoàn tiền lặp, giới hạn giải ngân, callback đối kháng và bất biến tiền. Test pass không loại trừ mọi lỗi hoặc rủi ro kinh tế.
- Bằng chứng Sepolia ở `docs/SEPOLIA_SMOKE_REPORT_2026-09-25.md`: nhánh thành công đã có 12 receipt xác minh; nhánh hoàn tiền đã góp rồi nhận lại đủ 100 mUSDC, với 6 receipt và hạch toán cuối được xác minh. Phép gọi chỉ-đọc từ cùng contributor xác nhận claim lần hai bị từ chối; bằng chứng trình duyệt sau claim vẫn cần bổ sung. Trạng thái nghiệm thu cuối phải cập nhật từ báo cáo này.
- Chưa có audit độc lập, bug bounty, kiểm chứng hình thức cho toàn hệ thống (Halmos mới phủ các mốc thời gian của escrow v2, chạy trên máy, không nằm trong CI), cơ chế ứng cứu on-chain, hoặc xác nhận tương thích với token có giá trị thật. Không diễn giải các bài test hiện tại thành các bằng chứng đó.

## 4. Cổng bảo mật trước từng bước mở rộng

1. **Mỗi thay đổi contract:** nêu tài sản/quyền mới, đường tấn công mới, bất biến và test âm tính trước khi merge. Đối chiếu bytecode/constructor/deployment manifest với source commit; chạy unit, fuzz, invariant và smoke flow.
2. **Phase 2 nhiều dự án:** chứng minh registry không giữ tiền hay có quyền thay quyết định của escrow; project ID duy nhất; metadata có hash/URI rõ; indexer có thể replay và không được coi là nguồn số dư tài chính cuối cùng.
3. **Trước tài sản thật:** chốt token và hành vi chuyển; rà mô hình reviewer/dispute; kiểm tra bảo mật độc lập, source verification, quản lý khóa, frontend/domain/dependency, giám sát và quy trình ứng cứu; đánh giá pháp lý theo nơi vận hành. Không triển khai chỉ vì Sepolia smoke test pass.
4. **Khi có sự cố:** ngừng hướng người dùng vào hành động gây rủi ro, lưu log/receipt và công bố địa chỉ chính xác; xác định quyền còn khả dụng của contract cũ; hướng dẫn người dùng kiểm tra/thu hồi allowance không cần thiết; chỉ đề xuất migration sau khi đã chứng minh đường đi của tài sản. Phase 1 không có admin pause, upgrade hay emergency withdrawal, nên không được hứa rằng có thể thu hồi tài sản đã mất.

## Nguồn tham chiếu

- [OWASP Smart Contract Top 10](https://scs.owasp.org/sctop10/): nhóm lỗi quyền, logic, đầu vào, tương tác ngoài và reentrancy.
- [Ethereum Foundation — Trillion Dollar Security](https://ethereum.org/reports/trillion-dollar-security/): rủi ro ví, approval, website, hạ tầng và vận hành.
- [OpenZeppelin — Preparing for mainnet](https://docs.openzeppelin.com/contracts/5.x/learn/preparing-for-mainnet): audit, xác minh mã nguồn, khóa triển khai và vận hành; audit không bảo đảm hết lỗi.

## Phase 2 portfolio/public pinning — 2026-10-04

Portfolio dùng provider-selected account và Registry/escrow/balances cùng block; incomplete read chặn aggregate, account/chain/disconnect bỏ response cũ. Snapshot activity pagination chỉ là lịch sử đã verify, không cấp quyền hoặc thay live accounting.

Pinata credential chỉ server, token upload riêng, exact-origin CORS + authentication, body bound 64 KiB, rate cap 10 attempts/phút/instance, schema/hash validation trước upstream và public byte/hash readback trước dùng URI. Cache/dedup chỉ process; đa replica cần shared quotas/edge controls. Token mất có thể cho phép upload dưới quota; revoke/rotate ở server. Timeout không chứng minh upload thất bại: kiểm tra provider, không retry tự động. Hash chứng minh integrity, không truth/permanent availability. [Chi tiết implementation/checkpoint lịch sử](./PHASE2_PINATA_INTEGRATION_2026-10-04.vi.md). Không thao tác ví thật/transaction.

## Phase 2 closure / domain reputation — 2026-10-05

Project C public pin/readback và real-wallet/public-origin acceptance PASS; xem `PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md`. Outer MetaMask DelegationManager và verified inner Registry call phải được ghi riêng, không dùng outer target để diễn giải sai contract effect. User đã chấp nhận inner-call acceptance.

**PROD-REPUTATION-001 — OPEN:** user báo MetaMask cảnh báo unsafe/malicious cho `https://trustlaunch.pages.dev`. Đây là production readiness/UX/domain reputation issue, không làm mất Phase 2 protocol acceptance đã xác minh. Nguồn cảnh báo và giả thuyết false-positive MetaMask/Blockaid chưa được điều tra xác nhận. Phải xác định nguồn/reason và xử lý theo quy trình chính thức trước khi mời external users kết nối ví; không tắt hoặc bypass wallet protection. Theo dõi tại final summary và Phase 3 handoff, không gửi report cho bên ngoài trong closure task.

## Báo cáo bảo mật release công bố — 2026-11-13

Phạm vi: artifact `dist` (public + `/owner/`) tại `32723fef519099549e7e1230de139e25c90aadab`, deployment `daf71f6c-df99-4a89-a6f6-2c79e55eb29c`. Đây là tự đánh giá, **không phải audit độc lập**; contract không đổi và chưa audit.

| Kiểm soát | Bằng chứng |
|---|---|
| Owner site không ký/gửi/mint: `runTransaction()` từ chối owner-review trước khi đọc ví; `sessionWalletTransport()` allowlist chain/accounts/requestAccounts tại thời điểm dispatch | Unit tests + `publication.browser` (ví read-only, sai chain, từ chối truy cập, đổi account/network) 9/9 trên production; `verify-publication-live`: 0 request ví/ký |
| Wallet discovery chỉ sau hành động Connect; không bật quyền gửi qua URL/localStorage | `portfolio-public.e2e` (0 request ví mọi route), publication.browser |
| Artifact không chứa Full DApp chunk, API local/Anvil RPC, worker/server, secrets; rewrite chỉ cho page route tường minh (không wildcard cho assets) | `check:public-runtime`, `check:publication` (157 file, 28 route, transactions disabled) trong build từ SHA đã merge |
| Deep link giữ pathname và query (không 308), reload hoạt động | `verify:deeplinks-live` trên production: 31 route, 91 request, desktop+mobile |
| CredentialNFT read-only: hai RPC, finalized block, bytecode/immutable đối chiếu, metadata inline không fetch URL | `credentialPublication.test`, hosted credential run PASS |
| Evidence viewer từ chối fetch tự động tới nguồn HTTPS tùy ý/nội bộ | `publication.browser` |
| Không secret/private key trong source archive hoặc evidence | Quét archive trước khi đóng gói (xem handoff) |
| Triển khai: từ 2026-12-17 Owner bật lại tự động deploy production cho `main`; merge vào `main` là deploy production, trừ khi tiêu đề merge commit bắt đầu bằng `[CF-Pages-Skip]`; không dùng deploy hook để phát hành; project/domain/secrets không đổi | Dòng thời gian: 2026-11-10 merge PR #15 (`d09e0d12`) tự build production; 2026-11-13 13:26Z Cloudflare API đọc `production_deployments_enabled: false` (lúc 2026-11-12 19:42Z là `true`); 2026-12-17 Owner bật lại trong dashboard. Domain `trustlaunch.pages.dev`. Xem KNOWN_LIMITATIONS §7 |

Rủi ro/giới hạn còn lại: PROD-REPUTATION-001 OPEN (cảnh báo MetaMask chưa xác minh); contract chưa audit độc lập; M1 deadline spacing chỉ có UI guard; Phase 3 G1/G7 BLOCKED, Phase 4 PARTIAL; phụ thuộc RPC công cộng; PR #18 merge commit thiếu `[CF-Pages-Skip]`. Không phát hiện security blocker trong phạm vi publication read-only/Demo.


## Website thống nhất — 2026-11-13

Phạm vi: gộp `/` và `/owner/` thành một ứng dụng dùng policy `owner-review`. Đây là tự đánh giá, **không phải audit độc lập**; contract không đổi.

| Thay đổi | Kiểm soát giữ nguyên / bổ sung | Bằng chứng |
|---|---|---|
| Gỡ build `portfolio-public` (root không dùng ví) | Giá trị presentation lạ, thiếu hoặc `portfolio-public` cũ → `blocked`: `PresentationGate` dừng trước khi mount; provider discovery/transport bị từ chối | `presentation.test.tsx` (5 giá trị fail-closed, gate) |
| Root dùng policy read-only đã công bố ở `/owner/` | Không hỏi ví trước khi bấm Connect, kể cả provider đã cấp quyền; transport chỉ cho `eth_chainId`/`eth_accounts`/`eth_requestAccounts`; `runTransaction()` từ chối trước khi đọc ví | `ownerWalletPolicy.test.ts`; `website-public.e2e.ts` (0 request ví mọi route, provider có/không cấp quyền); `publication.browser.ts` (ví read-only, sai chain, từ chối, đổi account) |
| `/owner/*` → đường dẫn gốc | Chỉ `history.replaceState` trên path; không đọc query để quyết định quyền; không HTTP redirect | Unit canonicalisation; browser `/owner` giữ query và refresh |
| Một artifact | Không `owner/`, `_redirects`, `404.html`, Full DApp write chunk, API local, Anvil RPC, pinning upload, secret | `check:portfolio-build`, `check:public-runtime`, `check:public-assets`, `check:publication` |
| URL phát triển/ghi | `/sepolia/vesting`, `/deploy`, `/admin` → 404; `/sepolia/create` là trang RESTRICTED; `?presentation=full-dapp`/localStorage không đổi chế độ | `website-public.e2e.ts` |

Rủi ro còn lại: PROD-REPUTATION-001 OPEN; contract chưa audit; ranh giới root đổi từ "không có đường code ví" sang "chỉ đọc identity sau đồng ý" (xem `KNOWN_LIMITATIONS.md` §8).
