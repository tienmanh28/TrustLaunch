# Nhật ký phát triển và học tập TrustLaunch

**Trạng thái:** đang duy trì. Đây là hồ sơ bằng chứng và bài học, không phải danh sách tính năng đã nghiệm thu. Mỗi milestone, bug đáng kể hoặc quyết định kiến trúc cần một mục mới; giữ lại lịch sử FAIL sau khi sửa. Mọi mục ghi ngày, Phase, trạng thái, thay đổi, bằng chứng theo loại, giới hạn, bài học và bước kế tiếp. Chi tiết quyết định ở `ARCHITECTURE_DECISIONS.vi.md`; đặc tả giáo trình cuối ở `FINAL_LEARNING_DELIVERABLE_SPEC.vi.md`.

## Các mốc đã ghi nhận

| Mốc | Trạng thái | Bằng chứng chính | Bài học / giới hạn |
| --- | --- | --- | --- |
| Phase 1 escrow đơn dự án trên Sepolia | VERIFIED / Phase 1 PASS | `76d95bf`; `PHASE1_ACCEPTANCE_2026-09-27.vi.md`: 11 criteria, 37 Foundry tests, receipts/events/state, runtime bytecode, browser Reload | Receipt/on-chain chứng minh giao dịch; browser Reload chứng minh UI dựng lại state. Không lặp transaction chỉ để lấy ảnh lịch sử. |
| Phase 2 Registry, local metadata và read model | IMPLEMENTED, một phần VERIFIED local | `ff50696`, `44456e3`, `26ee01f`; báo cáo indexer/read model/metadata/Anvil flow trong `docs/` | Replay và RPC check giúp phát hiện/khôi phục projection; local integration không chứng minh browser hay public deployment. |
| Phase 2 provider-chain gate với MetaMask thật | Browser wallet gate PASS | Browser diagnostic của người dùng và `PHASE2_WALLET_BROWSER_FAILURE_2026-09-27.vi.md`; fixes `17cbb58`, `b709e69` | Explicit switch + readback đưa provider từ chain `11155111` về `31337` với đúng account. Đây là bằng chứng riêng cho cổng ví trước chữ ký. |
| Phase 2 browser create một project Anvil | Browser transaction + on-chain verification PASS | Receipt block 3, `ProjectCreated`, Registry/escrow getters, HTTP metadata hash; xem `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md` | Một chữ ký tạo một escrow; Registry có `projectCount=1`. Trước replay indexer ở block 2, tạo điều kiện kiểm chứng RPC fallback. |
| Phase 2 direct link/Reload/fallback/catch-up | Browser direct link và RPC fallback PASS; CLI indexer catch-up PASS | Browser report của người dùng; replay block 2→3, API total 1/activity 1, replay lặp không duplicate, frontend `discoverProjects` live trả `indexer` hai lần; xem báo cáo create on-chain | Read model chậm không làm mất project. Cùng count chưa đủ chứng minh cùng identity, nên frontend nay xác minh ID/creator/escrow/metadata URI qua Registry. |
| Phase 2 chuẩn bị Registry Sepolia | Local deployment path VERIFIED; Sepolia deployment PENDING | Anvil riêng: wrong chain/EOA token rejected, dry-run/broadcast PASS, receipt/code/getter/manifest export PASS; 37 Foundry, 50 frontend, 2 indexer tests, lint/build PASS. Xem `PHASE2_REGISTRY_DEPLOY_LOCAL_2026-09-27.vi.md` | Script chạy local không chứng minh public deployment. Exporter phải so live receipt/bytecode/token và từ chối manifest cũ; metadata hash bảo vệ integrity, host public quyết định availability. |
| Phase 2 public Sepolia/IPFS preflight | Read-only Registry preflight + canonical bytes VERIFIED; IPFS pin/deploy PENDING | Phase 1 receipts suy ra cùng deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`; RPC chain `11155111`, token/escrow/code/balance/constructor estimate PASS tại block 11789160 và 11789188. Hai JSON 305/293 byte, hash cố định, local verifier PASS; script deploy chặn signer khác Phase 1; 51 frontend, 2 indexer, 38 Foundry tests, lint/build PASS. Xem `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md` | `eth_estimateGas` là mô phỏng chỉ đọc, không chứng minh ví đang nắm private key hay giao dịch đã deploy. CID/pin/public availability chưa có; hash không chứng minh nội dung là thật. |
| Phase 2 tiếp tục khi Pinata chưa xác minh tài khoản | Local integration hardening VERIFIED; IPFS/Sepolia PENDING | Frontend chặn private/local HTTPS URI trên Sepolia; fixture JSON đi qua cùng hash/fetch gate; indexer conflict/reorg/poll tests, manifest/token preflight. Anvil full-flow thật: 2 project/12 activity ở hai SQLite giống nhau, watch block 17→18 không duplicate. Xem `PHASE2_INDEXER_HARDENING_2026-09-27.vi.md`, ma trận acceptance và E2E procedure. | Không đánh dấu public metadata PASS vì chưa có CID. SQLite là read model; một API có row/event cùng count nhưng sai identity hay thời gian block vẫn phải fallback/reject. |

## Case study P2-WALLET-CHAIN-001 — MetaMask UI và provider trả chain khác nhau

**Trạng thái tại thời điểm case study:** trigger được xác minh; fix code và regression test PASS; **browser wallet gate PASS sau explicit switch/readback**. Không có create transaction nào được ký trong checkpoint ví này; create transaction và persistence đã được kiểm chứng ở checkpoint sau, xem `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`.

### Symptom

Tại `http://127.0.0.1:3002/sepolia/create`, metadata local đã lưu và đọc lại đúng. MetaMask UI hiện Anvil Local (RPC `127.0.0.1:18545`, chain `31337`), account `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` đã cấp quyền cho origin. Khi bấm kiểm tra/tạo, form chặn với thông báo cần chuyển sang Anvil.

### Initial assumption

Lúc đầu nghi app đọc nhầm `window.ethereum` khi có nhiều injected wallets hoặc giữ React state cũ sau đổi mạng. Giả thuyết này giải thích được lỗi trước diagnostic, nhưng không đủ để kết luận nguyên nhân bên trong MetaMask.

### Evidence

Sau bản sửa diagnostic đầu tiên, người dùng bấm **Đọc lại ví**: expected `31337`; `eth_chainId` của `MetaMask (eip6963)` trả `11155111` (Sepolia); account trả đúng `0xf39F...2266`; `isConnected()` là true. MetaMask popup vẫn hiển thị Anvil. Đây là bằng chứng rằng **provider được ứng dụng chọn** sai chain ở thời điểm đo, không phải bằng chứng MetaMask popup sai. `isConnected()` chỉ cho biết provider còn kết nối, không bảo đảm chain đúng. Chưa có receipt tạo project vì không gửi transaction. Xem báo cáo browser failure và commit `17cbb58`.

**Browser recheck sau fix:** người dùng bấm **Yêu cầu MetaMask chuyển sang Anvil local**, rồi **Đọc lại ví**. Diagnostic: expected `31337`, detected `31337`, account `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266`, provider `MetaMask (eip6963)`, 1 candidate, EIP-6963 UUID `e4c1e446-8da9-462a-af3c-9ac84645d28c`, kết nối thành công; UI báo “Chain khớp cấu hình; chưa có giao dịch nào được gửi.” Đây là browser evidence cho thao tác explicit switch và kiểm tra lại provider thực, không phải receipt hay bằng chứng project đã được tạo.

### Root cause — ranh giới điều đã biết

**Nguyên nhân trực tiếp đã xác minh:** guard tạo project so `eth_chainId` đọc từ provider với expected `31337`; provider ấy trả `11155111`, nên chặn là đúng và an toàn. **Điểm yếu implementation ban đầu:** chỉ dựa vào provider mặc định/global, thiếu quan sát nhiều provider và cập nhật context; diagnostic chưa đủ để tách wallet UI, provider instance và app mode. **Chưa xác minh nguyên nhân sâu của MetaMask:** vì sao instance EIP-6963 của tab/origin trả Sepolia trong khi popup hiện Anvil (context tab, nhiều instance, event sau switch hay vấn đề extension); không gán nhãn một giả thuyết này là root cause cuối cùng khi chưa có browser evidence.

### Fix

Commit `17cbb58`: khám phá EIP-6963 và legacy providers, ưu tiên MetaMask; form và transaction gateway dùng cùng provider; hiển thị chain/account/source/connection; đọc lại khi event/focus/nút và ngay trước submit. Commit `b709e69`: khám phá lại candidate, chọn MetaMask instance đúng chain nếu có; nút gọi `wallet_switchEthereumChain` trên provider đã chọn, chỉ dùng `wallet_addEthereumChain` khi mã lỗi `4902` và local loopback RPC đã được xác minh chain `31337`; sau switch đọc lại **chính provider đó**. Nếu vẫn sai chain, chặn giao dịch. Không dựa vào nhãn ứng dụng “Anvil local” hay popup MetaMask để mở gateway.

### Regression test

`frontend/src/blockchain/walletProvider.test.ts` kiểm tra legacy/EIP-6963 selection, đọc lại sau đổi chain/account, account đúng nhưng provider sai chain, nhiều MetaMask instance, switch trên đúng instance, nhánh `4902` với RPC đúng/sai, và switch trả lời thành công nhưng `eth_chainId` vẫn là Sepolia thì vẫn chặn. Kết quả tại `b709e69`: **49/49 frontend tests và typecheck/build PASS**. Đây là automated evidence cho logic code, **không thay browser verification** của MetaMask thật.

### Security implication

Nếu UI ví hoặc app mode được coi là nguồn chain authoritative, dApp có thể chuẩn bị/gửi giao dịch trên mạng khác với cấu hình contract, hoặc đọc một provider nhưng ký qua provider khác. Guard `eth_chainId` trên **cùng instance sẽ gửi transaction**, kiểm tra lại ngay trước chữ ký và fail closed khi lệch là ranh giới bảo vệ. Sự kiện `chainChanged` chỉ là tín hiệu cần đọc lại; không thay cho phép kiểm tra cuối.

### General lesson / checkpoint còn mở

Wallet UI, React state và `isConnected()` không phải bằng chứng chain. Đọc `eth_chainId` và account từ provider thực dùng; sau switch phải xác minh lại, vì lời đáp switch không tự chứng minh context đã đổi. Một suite automated PASS vẫn có thể bỏ sót khác biệt browser extension thật. **Cổng ví giờ đã đạt trong browser.** Bước tiếp theo là kiểm tra nội dung form và màn xác nhận trước một giao dịch tạo project Anvil; không Reload để giữ form. Browser chưa chứng minh receipt, Registry event, escrow mới hoặc persistence.

## Bài học P2-READ-MODEL-002 — Replay cần kiểm tra nội dung, không chỉ khóa duy nhất

**Triệu chứng khi audit code:** `INSERT OR IGNORE` của bảng activity từng bỏ qua event trùng `(tx_hash, log_index)` mà không so `project_id`, event name hoặc args. Registry project trùng ID chỉ so một phần field. Database bình thường từ một chain ổn định khó gặp trường hợp này, nhưng replay từ dữ liệu sai/fork hay database hỏng có thể âm thầm giữ projection cũ. Nếu chỉ nhìn số row hoặc project count, UI có thể tưởng đã đồng bộ.

**Sửa:** `IndexStore` so toàn bộ payload bất biến trước khi coi replay là idempotent; log ngoài page và hash của log tại end block sai bị từ chối trước transaction. `syncIndex` kiểm tra cursor hash ở mỗi vòng poll, đối chiếu block hash của log với RPC, rồi ghi event+cursor atomic. Frontend chỉ dùng indexer list sau khi so ID và Registry record; index activity từ chối event lạ/ngoài khoảng block. Khi reorg, process dừng để replay vào database mới; chưa có tự rewind.

**Bằng chứng:** Bun tests cho duplicate hợp lệ, payload conflict, out-of-range, poll catch-up và reorg; frontend tests cho cùng project count nhưng khác record, block nằm ngoài khoảng và event lạ. Đây là automated/local evidence; hosted Sepolia replay vẫn PENDING. Luồng dữ liệu cần nhớ: `ProjectCreated` và escrow events → indexer → SQLite/API → danh sách; Registry/escrow RPC xác minh project và số tiền. Nếu SQLite bị xóa, event on-chain cho phép dựng lại projection; xóa SQLite không xóa project hoặc token.

**Bài học bảo mật:** khóa duy nhất chỉ ngăn thêm hai hàng trùng, không chứng minh hai bản ghi cùng khóa có cùng ý nghĩa. Hash cursor giúp phát hiện chain đã đổi lịch sử, còn hash metadata bảo vệ byte tài liệu; cả hai là kiểm tra khác nhau và không thay thế quyền/state của smart contract. Local metadata upload từng chia cùng process với API indexer; nếu proxy API ra Internet mà bật `METADATA_DIR`, endpoint ghi có thể bị lộ. `serve:indexer` nay từ chối local upload trên Sepolia và thiếu Registry manifest; negative CLI tests PASS. Hosted API vẫn chưa được triển khai.

## Quy tắc ghi các mục tiếp theo

Thêm mục mới khi có acceptance criterion được chứng minh, milestone hoàn thành, browser/manual FAIL hoặc PASS, deployment, assumption sai, thay đổi trust boundary, regression test quan trọng hay quyết định kiến trúc. Ghi **test nào chạy**, **bằng chứng on-chain/browser nào có**, **điều chưa chứng minh**, và cập nhật `ROADMAP.md` chỉ khi mức bằng chứng đủ. Không xóa case lỗi đã sửa và không tự nâng IMPLEMENTED thành VERIFIED.
