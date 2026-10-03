# P2-WALLET-ACCOUNT-004 — Review 0 provider/account synchronization

**Trạng thái:** browser recheck thứ hai **FAIL** tại snapshot `11800024`: reconnect bấm được, MetaMask không mở popup, dApp vẫn Creator. Bản bổ sung diagnostic request và hướng dẫn quyền site: **83/83 tests, typecheck, production build PASS**; browser recheck mới **PENDING**. **Review 0 signing gate CLOSED.** Không có transaction mới.

## Quan sát và nguồn tin

User đã chọn Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` trong MetaMask, nhưng Project B sau F5 và “Đọc lại từ chain” vẫn hiển thị Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Snapshot tăng từ `11797022` tới `11797038`, chứng minh RPC project reload chạy; không chứng minh provider/account đã đổi. UI cảnh báo khác Reviewer. Đây là **browser signing gate FAIL**. [Review 0 RPC/IPFS/simulation](./PHASE2_PROJECT_B_REVIEW_0_PREFLIGHT_2026-09-28.vi.md) vẫn là read-only, không vượt qua lỗi browser signer.

Kiểm tra source cho thấy `refresh()` đã gọi `authorizedAccount()` mỗi lần, nên không thể kết luận React giữ cached Creator mà không đọc ví. Vấn đề trong app là **chỉ dùng passive `eth_accounts`** trên candidate EIP-6963 được chọn; khi nó còn trả Creator, F5 và RPC reload không hỏi MetaMask cấp/đổi quyền cho account mới. UI trước sửa chỉ cho gọi `eth_requestAccounts` khi **chưa có** account, làm người dùng không thể reconnect khi account cũ vẫn được cấp quyền. Escrow cũng thiếu fallback refresh ở `focus`/`visibilitychange`, và account cũ có thể còn hiển thị khi refresh lỗi. Nhiều candidate cùng chain có thể thay thứ tự giữa các lần khám phá, nên cần giữ đúng provider instance đã dùng để đọc/ký trong tab.

Chưa có trace `eth_accounts`/`eth_requestAccounts` từ extension thật, vì vậy không kết luận nguyên nhân nội bộ MetaMask hoặc trạng thái quyền site. Lời user về account đang chọn trong popup là bằng chứng thao tác, còn `eth_accounts` của **provider sẽ ký** và account hiển thị trên dApp mới là signing evidence.

## Sửa tại source

- `selectWalletProvider(expectedChainId, previous)` giữ instance đã chọn nếu vẫn được EIP-6963/legacy công bố; tránh thay sang candidate cùng chain chỉ vì thứ tự announcement đổi. Gateway dùng selection nhất quán cho refresh, reconnect và kiểm tra trước write; nếu instance cũ biến mất, write vẫn chặn.
- Trang escrow luôn có nút **Kết nối lại MetaMask** khi đã có account. Nút gọi `eth_requestAccounts` trên selected provider (không đòi `window.ethereum` phải tồn tại), rồi poll `eth_accounts` trên **cùng instance** đến khi account khớp kết quả cấp quyền. Nếu vẫn khác, báo hai địa chỉ và dừng; không tự thay bằng Reviewer và không gửi transaction.
- `accountsChanged`, `chainChanged`, `disconnect`, window focus và tab visibility đều kích hoạt refresh; listener có cleanup. Refresh bỏ account/snapshot cũ trước khi đọc, so provider/account/chain thêm lần nữa sau RPC read, fail closed nếu thay đổi. Reconnect cũng xóa state cũ trước khi yêu cầu account.
- Existing pre-write checks vẫn xác minh chain/account từ selected provider trước và sau simulation. Reconnect chỉ xin quyền account; không gọi contract.

## Verification

Regression checks: EIP-6963-only provider khi `window.ethereum` vắng mặt, explicit reconnect Creator→account mới, mismatch giữa `eth_requestAccounts` và `eth_accounts` bị chặn, duplicate MetaMask announcements vẫn giữ instance đã chọn, `accountsChanged`/chain/disconnect event và cleanup. Focused wallet/gateway tests **20/20 PASS**; full frontend **67/67 PASS**, `tsc --noEmit` và production build PASS. Reconnect error cũng xóa account/snapshot và vô hiệu kết quả refresh chạy dở; typecheck/build recheck cuối sau chỉnh sửa này.

**Browser gate vẫn chờ:** trên Project B, selected MetaMask account Reviewer; F5 để nhận UI mới, bấm “Kết nối lại MetaMask” và cấp quyền account nếu được hỏi, rồi “Đọc lại từ chain”. dApp phải hiển thị full Reviewer, Sepolia `11155111`, B escrow, Reviewer role, milestone 0 Submitted và deadline/hash/URI đúng. Nếu provider tiếp tục trả Creator hoặc reconnect báo mismatch, kiểm tra quyền connected account của site trong MetaMask rồi reconnect; không bấm Reviewer approve. Sau ảnh/browser evidence, chạy fresh RPC/deadline/nonce/simulation trước khi mở một signing gate.

## Lần browser recheck thứ nhất: recovery bị khóa

User F5 Project B với MetaMask chọn Reviewer nhưng UI vẫn hiển thị Creator. Ảnh chụp cho thấy `Đọc lại từ chain` đang xoay spinner và cả nút này lẫn `Kết nối lại MetaMask` disabled. Source xác nhận cả hai bị ràng buộc vào `loading`: reconnect có `disabled={busy || loading}`; read truyền `isLoading={loading}` cho `Button`, mà `Button` tự disabled khi `isLoading`. Vì vậy đúng lúc passive wallet/RPC refresh chờ, người dùng không thể chủ động xin account trên provider. Đây là lỗi recovery trong app; chưa suy diễn nguyên nhân MetaMask trả Creator.

Fix thứ hai tách recovery controls khỏi cờ chain read: khi read đang chạy, spinner vẫn hiện nhưng reconnect/read vẫn bấm được; chỉ khóa trong lúc một yêu cầu wallet/transaction đã bắt đầu (`busy`). Reconnect hủy kết quả refresh cũ bằng request id, xóa account/snapshot cũ và reset `loading`, kể cả nhánh lỗi. `eth_chainId`/`eth_accounts` trên selected provider có timeout 8 giây; `eth_requestAccounts` có timeout 120 giây cho thời gian thao tác popup. Public RPC đã có timeout 8 giây trong gateway. Timeout hiện lỗi retryable thay vì spinner vô hạn. Không hardcode Reviewer và không gửi transaction.

Regression: stale Creator + read loading vẫn render hai recovery buttons enabled; busy wallet/transaction request mới disabled; request wallet không phản hồi sẽ hết timeout; gateway test dùng EIP-6963 MetaMask với `window.ethereum` vắng mặt, `eth_requestAccounts` chuyển Creator sang account mới và `eth_accounts` trên cùng provider xác nhận. Full frontend **70/70 tests PASS**, `tsc --noEmit` PASS, production build PASS. Cần người dùng kiểm chứng browser thật: sau F5, reconnect phải bấm được ngay cả khi read spinner còn chạy; click reconnect, cho phép account Reviewer nếu MetaMask hỏi; click read và đối chiếu account/role/chain/B state. **Review 0 signing gate tiếp tục CLOSED.**

## Lần browser recheck thứ hai: reconnect không hiện popup, vẫn Creator

User báo sau kiểm tra browser thật: Wallet `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, chain `11155111`, role Creator, đúng escrow B, snapshot `11800024`. Nút reconnect đã bấm được. Bấm nút không mở popup/chọn account; dApp vẫn Creator dù popup MetaMask đang chọn Reviewer. Đây là báo cáo bằng văn bản của người dùng; chưa có trace request từ extension trong lần này. Không suy ra request bị mất hoặc ví reject chỉ từ việc không có popup.

### Kiểm tra implementation và assumption đã sửa

Flow trước sửa: `WalletRecoveryControls.onReconnect` → `SepoliaEscrowPage.connect()` → `SepoliaGateway.connect()` → viem `wallet.requestAddresses()` → `eth_requestAccounts` trên `custom(selected.provider)`. Đã đọc implementation viem trong dependency: request dùng `retryCount: 0`, `dedupe: true`, rồi checksum các địa chỉ. Gateway chỉ so account đầu tiên với `eth_accounts`; nếu cả hai cùng Creator, connect resolve bình thường. Không có nhánh báo account không đổi, nên nhìn browser như không có phản hồi.

Lỗi connect trước đây đi vào `catch`, không bị bỏ qua ở gateway. Tuy nhiên UI dùng chung `error` với chain read; `refresh()` bắt đầu bằng `setError('')`, nên focus/accountsChanged hoặc read mới có thể xóa thông báo. Ngoài ra `readableError` cũ chỉ đọc `Error`, làm object RPC `{code,message}` mất thông tin. Hai điểm này được sửa riêng trong luồng reconnect.

[EIP-1102](https://eips.ethereum.org/EIPS/eip-1102) chỉ quy định UI **có thể** xuất hiện. [MetaMask RPC docs](https://docs.metamask.io/metamask-connect/evm/reference/json-rpc-api/eth_requestAccounts/) định nghĩa kết quả là các account user đã cho dApp truy cập. Trong [handler MetaMask](https://github.com/MetaMask/metamask-extension/blob/main/app/scripts/lib/rpc-method-middleware/handlers/request-accounts.ts) được kiểm tra ngày 28/09/2026, nếu `getAccounts(origin)` có account, handler trả chúng ngay; chỉ gọi `requestPermissionsForOrigin` khi chưa có account. Đây là nhánh hoàn toàn phù hợp với biểu hiện hiện tại, nhưng chưa chứng minh phiên bản extension của user đã chạy nhánh ấy; cần trace từ bản UI mới.

**Đính chính assumption:** reconnect bằng `eth_requestAccounts` không phải lệnh mở account selector. Chọn account ở màn ví tổng quát không đủ chứng minh quyền/account mà origin hiện tại được thấy. Không bắt buộc mọi trường hợp phải thao tác Connected sites: MetaMask cũng có API [wallet_requestPermissions](https://docs.metamask.io/metamask-connect/evm/reference/json-rpc-api/wallet_requestPermissions/) để yêu cầu quyền. Bản sửa này giữ nút reconnect chỉ gọi `eth_requestAccounts`; trường hợp cần sửa account đã cấp quyền dùng màn Manage permissions của MetaMask để người dùng kiểm soát rõ account và site.

### Diagnostic frontend mới

- `walletReconnect.ts` gọi trực tiếp `selected.provider.request({method:'eth_requestAccounts'})` đúng một lần, ghi trạng thái `not_sent → pending → resolved/rejected/timeout`, thời điểm gọi/kết thúc, origin, provider label/source/UUID/candidate count. Giữ thứ tự toàn bộ accounts request trả về, không tự chọn account thứ hai hoặc gán Reviewer.
- Sau resolve, đọc `eth_accounts`/`eth_chainId` trên cùng object và giữ các kiểm tra account mismatch. Panel hiển thị account trước khi bấm, danh sách trả về/readback, chain và thông báo account đổi/không đổi khi có địa chỉ trước để so.
- Error giữ message/code kể cả plain RPC object, tách request reject khỏi lỗi readback. Ví dụ request resolve nhưng `eth_accounts` timeout vẫn hiện request `resolved` và lỗi bước `verifying_accounts`; không đổi thành request rejected.
- State reconnect được giữ qua focus, wallet events và đọc lại chain; chỉ thay khi reconnect mới, đổi cấu hình project, F5/unmount. Trong lúc reconnect chạy, passive refresh không chen vào. Kết quả async cũ sau timeout/unmount không được cập nhật lại context.
- Timeout 120 giây kết thúc thời gian chờ của app, không chứng minh request đã bị hủy trong ví; UI nhắc kiểm tra pending request. `4001` được báo là từ chối kết nối, `-32002` nhắc xử lý request đang chờ. Không ghi reconnect rejection là giao dịch contract thất bại.

### Browser verification tiếp theo

1. F5 Project B, bấm **Kết nối lại MetaMask** một lần. Panel **Kết quả kết nối lại ví** phải xuất hiện kể cả không có popup. Ghi lại status, site/origin, provider/UUID, accounts request trả về và `eth_accounts` đọc lại. `resolved` + cả hai cùng Creator chứng minh request có phản hồi nhưng context vẫn Creator.
2. Nếu vẫn Creator: đang ở tab dApp, mở MetaMask → biểu tượng site → **Manage permissions** → **Edit** bên Accounts. Đối chiếu đúng origin trong panel (phân biệt `localhost`, `127.0.0.1`, port). Chọn Reviewer `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`; để bước này chỉ cấp Reviewer và bỏ Creator khỏi site nếu màn cho sửa; giữ Sepolia.
3. Có thể tìm site qua **All Permissions / Dapp connections** (phiên bản cũ có Connected sites). Nếu không chỉnh được danh sách, **Disconnect riêng site này**, trở lại trang, reconnect và chọn Reviewer khi ví hỏi. [Hướng dẫn chính thức về quyền site](https://support.metamask.io/more-web3/dapps/manage-dapp-permissions/), [disconnect site](https://support.metamask.io/more-web3/dapps/disconnect-wallet-from-a-dapp/).
4. Trở lại dApp, reconnect rồi **Đọc lại từ chain**. Panel phải còn kết quả reconnect sau read. Đối chiếu full Reviewer ở account đầu tiên của request/readback và Wallet, chain `11155111`, role Reviewer, escrow B `0x4358D56F29aEDb5Ddb630669D830594E16d54F51`, milestone 0 Submitted, hash/URI/deadline. Nếu lỗi, gửi cả status/code/message và provider/origin.
5. Chưa bấm **Reviewer approve** hoặc ký. Browser account gate vẫn chờ kết quả này và fresh state/deadline/nonce/simulation sau đó. Không dùng snapshot read-only cũ để tự mở gate.

### Verification của bản diagnostic

`npm test`: **83/83 tests PASS** (15 files). Coverage mới: quyền đã có nên resolve ngay với account không đổi; nhiều accounts vẫn dùng account đầu tiên; raw RPC error `4001`/`-32002`; synchronous throw; 120-second timeout và late response; request resolve nhưng readback timeout; response rỗng/sai định dạng; discovery failure chưa gửi request. Gateway regression xác nhận một lời gọi `eth_requestAccounts` đi qua EIP-6963-only provider, account mismatch vẫn chặn. Component render tests kiểm tra account/provider/origin, thông báo không popup và lỗi có code hiển thị. Đây là mocked-provider/static-render tests, không thay browser extension test hoặc kiểm tra focus thật.

`npm run lint` (`tsc --noEmit`), `npm run check:phase2-scripts`, `npm run build`: **PASS**. Không chạy giao dịch hoặc nâng browser/signing gate thành PASS.
