# Mô hình bảo mật TrustLaunch

**Trạng thái:** Bản làm việc cho Phase 1 và Phase 2; không phải báo cáo audit hay chứng nhận an toàn. Cập nhật khi contract, token, frontend, quyền hoặc mô hình vận hành thay đổi. Hiện chỉ dùng Sepolia MockUSDC; không nhận tài sản thật.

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

**Bổ sung ở gate deployment Phase 2:** Discovery cũng đối chiếu `metadata_hash` của read model với Registry; cùng ID/count nhưng hash sai phải fallback. Export manifest Registry từ broadcast cũ có thể khiến frontend/indexer đọc nhầm contract dù script deploy đúng, nên exporter kiểm tra chain, receipt, code byte theo artifact, immutable token và từ chối overwrite deployment khác. Các kiểm soát này đã thử trên Anvil riêng; **chưa** là bằng chứng Sepolia. Metadata hash chỉ kiểm tra byte nhận được, không sửa được việc host mất file hoặc nội dung mô tả sai; xem `PHASE2_PUBLIC_METADATA_DESIGN.vi.md`.

**IPFS và preflight Sepolia:** Hai file JSON Phase 2 được cố định byte/hash trước khi upload. Pinning status và gateway readback phải được xác minh trước chữ ký create; frontend chỉ chuyển gateway khi lỗi retrieval, không bỏ qua hash sai. CID/hash bảo vệ content integrity, không xác thực content truth; một lần pin/readback cũng không bảo đảm availability dài hạn. Preflight Registry Sepolia chỉ dùng public RPC và receipt Phase 1 để suy ra deployer, kiểm tra chain/token/balance/gas, không cần private key và không broadcast. Gas/ETH là snapshot, phải đọc lại ngay trước chữ ký. Xem `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`.

**Audit integration không cần CID:** Sepolia metadata gate trước chữ ký giờ từ chối HTTPS localhost/loopback/private IPv4, tên `.local`, IPv6 literal và credential trong URL; chỉ Anvil local được dùng HTTP loopback. Đây là guard frontend, **không phải** luật on-chain hoặc phép chứng minh DNS public: caller trực tiếp vẫn có thể tạo project với URI không công khai, nên public E2E phải kiểm tra URI/byte/pin riêng. Indexer nay từ chối replay cùng event key nhưng đổi payload, log ngoài phạm vi cursor, block hash lệch, và Sepolia config khác manifest/token thật. Watch mode kiểm tra reorg rồi dừng; chưa tự rewind hay host API công khai. Read model activity vẫn là projection được gắn nhãn; event history có thể thiếu khi lag, còn state/tiền đọc escrow RPC. Xem `PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md` và ADR-006.

**Vận hành API:** metadata upload local chia cùng process với read-only indexer API nhưng `serve:indexer` từ chối bật `METADATA_DIR` khi chain khác Anvil `31337`. Sepolia API cũng từ chối khởi động nếu chưa có Registry manifest khớp. Nếu sau này proxy API ra Internet, chỉ expose đường đọc `/api/indexer/*`; upload local không có authentication/rate limit để phục vụ public. Đây là negative config gate đã test bằng CLI, chưa là bằng chứng deployment production.

## 3. Bằng chứng hiện có và giới hạn

- Code nguồn: `contracts/src/MilestoneEscrow.sol`, `contracts/src/libraries/SafeTransferLib.sol`, `contracts/src/libraries/ReentrancyGuard.sol`, `contracts/src/mocks/MockUSDC.sol`, và frontend `src/pages/SepoliaEscrowPage/`.
- Test: `contracts/test/MilestoneEscrow.t.sol`, `contracts/test/mocks/ReentrantFundingToken.sol`, `contracts/test/MilestoneEscrow.fuzz.t.sol`, `contracts/test/invariant/MilestoneEscrow.invariant.t.sol`. Các test kiểm tra quyền, deadline, hoàn tiền lặp, giới hạn giải ngân, callback đối kháng và bất biến tiền. Test pass không loại trừ mọi lỗi hoặc rủi ro kinh tế.
- Bằng chứng Sepolia ở `docs/SEPOLIA_SMOKE_REPORT_2026-09-25.md`: nhánh thành công đã có 12 receipt xác minh; nhánh hoàn tiền đã góp rồi nhận lại đủ 100 mUSDC, với 6 receipt và hạch toán cuối được xác minh. Phép gọi chỉ-đọc từ cùng contributor xác nhận claim lần hai bị từ chối; bằng chứng trình duyệt sau claim vẫn cần bổ sung. Trạng thái nghiệm thu cuối phải cập nhật từ báo cáo này.
- Chưa có audit độc lập, bug bounty, kiểm chứng hình thức, cơ chế ứng cứu on-chain, hoặc xác nhận tương thích với token có giá trị thật. Không diễn giải các bài test hiện tại thành các bằng chứng đó.

## 4. Cổng bảo mật trước từng bước mở rộng

1. **Mỗi thay đổi contract:** nêu tài sản/quyền mới, đường tấn công mới, bất biến và test âm tính trước khi merge. Đối chiếu bytecode/constructor/deployment manifest với source commit; chạy unit, fuzz, invariant và smoke flow.
2. **Phase 2 nhiều dự án:** chứng minh registry không giữ tiền hay có quyền thay quyết định của escrow; project ID duy nhất; metadata có hash/URI rõ; indexer có thể replay và không được coi là nguồn số dư tài chính cuối cùng.
3. **Trước tài sản thật:** chốt token và hành vi chuyển; rà mô hình reviewer/dispute; kiểm tra bảo mật độc lập, source verification, quản lý khóa, frontend/domain/dependency, giám sát và quy trình ứng cứu; đánh giá pháp lý theo nơi vận hành. Không triển khai chỉ vì Sepolia smoke test pass.
4. **Khi có sự cố:** ngừng hướng người dùng vào hành động gây rủi ro, lưu log/receipt và công bố địa chỉ chính xác; xác định quyền còn khả dụng của contract cũ; hướng dẫn người dùng kiểm tra/thu hồi allowance không cần thiết; chỉ đề xuất migration sau khi đã chứng minh đường đi của tài sản. Phase 1 không có admin pause, upgrade hay emergency withdrawal, nên không được hứa rằng có thể thu hồi tài sản đã mất.

## Nguồn tham chiếu

- [OWASP Smart Contract Top 10](https://scs.owasp.org/sctop10/): nhóm lỗi quyền, logic, đầu vào, tương tác ngoài và reentrancy.
- [Ethereum Foundation — Trillion Dollar Security](https://ethereum.org/reports/trillion-dollar-security/): rủi ro ví, approval, website, hạ tầng và vận hành.
- [OpenZeppelin — Preparing for mainnet](https://docs.openzeppelin.com/contracts/5.x/learn/preparing-for-mainnet): audit, xác minh mã nguồn, khóa triển khai và vận hành; audit không bảo đảm hết lỗi.
