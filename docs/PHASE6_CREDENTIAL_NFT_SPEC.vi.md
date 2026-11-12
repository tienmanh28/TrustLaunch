# Phase 6 — CredentialNFT v1: đặc tả thiết kế

**Ngày:** 10/11/2026. **Trạng thái:** v1 đã được triển khai và test trên nhánh `feature/phase6-credential-nft` (commit `1ca09d1c`; vendor ERC721 ở `f357b9aa`). **Chưa deploy, chưa ký giao dịch.** Tài liệu này mô tả đúng code đã viết; các điểm khác với bản nháp ban đầu nằm ở §13.

> Dòng trạng thái trên là snapshot thiết kế ngày 10/11, trước khi deploy. Trạng thái hiện hành: contract đã deploy/mint D2 theo hồ sơ finalized trong status register; dashboard badge và coverage mới ở `feature/phase6-labs`. Xem [gói nghiệm thu cuối 13/11](./phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md). Không có giao dịch Sepolia mới trong nhiệm vụ Final Completion.

Owner đã chốt các quyết định sau (10/11/2026):

| # | Quyết định |
|---|---|
| a | Dùng ERC-721 không chuyển nhượng được (soulbound theo ERC-5192), không dùng bản ghi trong contract hay attestation. Lý do quyết định: credential hiện được trong ví và trên Etherscan. |
| b | Không có thu hồi (revocation) trong v1. |
| c | Chỉ dự án thuộc Registry Phase 3 đủ điều kiện. |
| d | Phải xác minh có ít nhất một dự án Completed thật trên Sepolia trước khi chốt spec (xem §9). |
| e | Chỉ cấp cho dự án dùng ReviewCoordinator Phase 3 làm reviewer, tức là có reviewer đặt cọc: `escrow.reviewer() == coordinator` là điều kiện bắt buộc của v1 (thêm ngày 10/11/2026). |

Bước so sánh "bản ghi trong contract / attestation / NFT" mà [PROTOCOL_DESIGN.md §12](./PROTOCOL_DESIGN.md) yêu cầu đã được Owner kết luận bằng quyết định (a).

## 1. Mục tiêu

Cấp credential **"Project Completed"** cho **creator** của một dự án đã đi hết vòng đời on-chain:

- **Không chuyển nhượng được:** không bán, tặng hay ủy quyền được.
- **Tự động, không cần issuer:** điều kiện cấp hoàn toàn do trạng thái on-chain quyết định. Không có ví, vai trò hay chữ ký nào "duyệt" việc cấp.
- **Kiểm chứng độc lập được:** bất kỳ ai cũng tự tính lại được tokenId từ projectId và đối chiếu với Registry và escrow.

"Tự động" ở đây nghĩa là không cần ai duyệt. Việc mint **vẫn cần một giao dịch** (xem §4.3).

## 2. Trạng thái dự án và lý do chọn cách nhị phân

Theo `MilestoneEscrow.sol:20-24`:

```solidity
enum ProjectState { Funding, Active, Refundable, Completed }
```

| Trạng thái | Kết thúc? | Đủ điều kiện v1? |
|---|---|---|
| `Funding` | Không: sẽ sang `Active` (`activateProject`) hoặc `Refundable` (`triggerFundingRefund`) | Không |
| `Active` | Không: mỗi milestone kết thúc ở `Released` hoặc dự án sang `Refundable` | Không |
| `Refundable` | **Có**: không có hàm nào chuyển trạng thái ra khỏi nó | Không |
| `Completed` | **Có**: chỉ được đặt ở `finalizeMilestone` của milestone cuối (dòng 340-341); không có đường ra | **Có** |

Escrow có quan sát được "thành công một phần": một dự án `Refundable` có `totalReleaseCredited > 0` nghĩa là một số milestone đã `Released` trước khi thất bại. **v1 vẫn giữ nhị phân**, vì:

1. `Refundable` gộp chung những lý do rất khác nhau trong `RefundReason`: `FundingFailed` (chưa làm gì), `CreatorMissedDeadline`, `ReviewerRejectedTwice`, `ReviewerTimedOutTwice`, `CreatorMissedRetry`. Một credential "thành công một phần" sẽ làm nhiễu tín hiệu.
2. `Completed` và `Refundable` đều là trạng thái kết thúc bất biến. Với điều kiện nhị phân, một credential đã cấp **không bao giờ trở nên sai**. Đây cũng là nền tảng cho việc không cần thu hồi (§7).
3. Owner không yêu cầu cơ chế tính điểm một phần. v1 không tự đặt ra cơ chế đó.

**Tín hiệu hoàn tất:** không có event riêng kiểu `ProjectCompleted`. Hoàn tất xảy ra trong lần `finalizeMilestone` của milestone cuối. Lần gọi đó phát `MilestoneFinalized(lastId, allocation)` rồi đặt `projectState = Completed`, và chỉ xảy ra đúng một lần. Contract đọc trực tiếp `projectState()`; indexer và UI có thể tìm event `MilestoneFinalized` có `milestoneId + 1 == milestoneCount()`.

## 3. Điều kiện cấp

`issue(projectId)` chỉ thành công khi **tất cả** điều kiện sau đúng tại block của giao dịch:

| # | Kiểm tra | Nguồn |
|---|---|---|
| 1 | `coordinator` là địa chỉ **immutable** đặt trong constructor; `registry = coordinator.registry()` được đọc một lần trong constructor và cũng là immutable. Không có setter | `CredentialNFT.coordinator`, `ReviewCoordinator.registry` |
| 2 | `registry.getProject(projectId)` trả về `(creator, escrow, …)`; projectId lạ thì revert `UnknownProject` | `ProjectRegistry.sol:75-79` |
| 3 | Đối chiếu hai chiều: `registry.projectIdByEscrow(escrow) == projectId` | `ProjectRegistry.sol:36` |
| 4 | `MilestoneEscrow(escrow).creator() == creator` (creator trong Registry khớp creator trong escrow) | `MilestoneEscrow.sol:64` |
| 5 | **`MilestoneEscrow(escrow).reviewer() == coordinator`**: dự án được review qua ReviewCoordinator Phase 3 (reviewer có đặt cọc 100 mUSDC mỗi lần review), không phải một ví EOA do creator tự chọn | `MilestoneEscrow.sol:65`; `ProjectRegistry.sol:95` nhận mọi địa chỉ reviewer nên phải kiểm ở đây |
| 6 | `MilestoneEscrow(escrow).projectState() == Completed` | `MilestoneEscrow.sol:73` |
| 7 | Credential cho dự án này chưa được cấp | Do `ERC721._mint` kiểm: cấp lần hai revert `ERC721InvalidSender(address(0))`, không cần kiểm tra riêng |

Vì sao cần điều kiện 5: Registry Phase 3 nhận **bất kỳ** địa chỉ reviewer nào, kể cả ví EOA. Thiếu điều kiện này, một creator có thể tạo dự án trong Registry hợp lệ với reviewer là ví của chính mình mà không cần đặt cọc. Điều kiện 5 không xóa được giới hạn ở §8: creator vẫn có thể mời một reviewer mà mình kiểm soát, nhưng reviewer đó phải đặt cọc thật qua `ReviewerStaking`. Khi reviewer là Coordinator, constructor của escrow ghi `enrollmentRegistry = coordinator.registry()` và bắt buộc giá trị đó bằng Registry đã tạo escrow (`MilestoneEscrow.sol:151-165`); `activateProject` còn yêu cầu `isEnrolledEscrow(escrow)` (dòng 230-237). Không cần kiểm lại hai điều này, nhưng test nên xác nhận chúng.

Người nhận luôn là `creator` lấy từ Registry, **không phải** `msg.sender`. Ai gọi cũng được và người gọi trả gas, nhưng không ai mint được cho người khác ngoài creator thật.

Vì sao gốc tin cậy là địa chỉ Registry: bất kỳ ai cũng deploy được một contract trả về `projectState() == 3`, hoặc dựng một Registry giả. Registry Phase 3 tạo escrow bằng `new MilestoneEscrow(...)` (`ProjectRegistry.sol:91-102`), nên escrow lấy từ Registry đã ghim là bytecode thật. Các kiểm tra 3-4 là phòng thủ nhiều lớp, chi phí thấp.

Mọi lời gọi ra ngoài đều là hàm `view` khai báo qua interface. Solidity dùng `STATICCALL` cho các lời gọi này, nên Registry và escrow không thể thay đổi state hay gọi ngược vào `CredentialNFT` trong lúc kiểm tra.

**Registry và Coordinator v1:** Phase 3 Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` và ReviewCoordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` ([phase3Deployment.json](../frontend/src/blockchain/phase3Deployment.json)). Đã đọc trên hai RPC tại block finalized 12098857: `coordinator.registry()` trả về đúng Registry trên. Không đủ điều kiện: Registry cũ `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, escrow Phase 1 đứng riêng `0x7c9dd360fc255daf4b1415839a57aafb4a36c6e7`, và escrow Phase 4.

## 4. Interface

### 4.1 Hàm

```solidity
contract CredentialNFT is ERC721, IERC5192   // ERC721("TrustLaunch Project Completion", "TLPC")

constructor(ReviewCoordinator coordinator_)     // revert InvalidCoordinator nếu coordinator hoặc coordinator_.registry() không có code;
                                                // coordinator và registry đều immutable

function issue(bytes32 projectId) external returns (uint256 tokenId); // permissionless
function tokenIdFor(bytes32 projectId) public view returns (uint256);
function isIssued(bytes32 projectId) external view returns (bool);
function credentialOf(uint256 tokenId) external view returns (Credential memory); // revert nếu token không tồn tại
function locked(uint256 tokenId) external view returns (bool);         // ERC-5192: true cho token tồn tại, revert nếu không
function supportsInterface(bytes4 interfaceId) public view returns (bool); // thêm IERC5192 (0xb45a3c0e)
function tokenURI(uint256 tokenId) public view returns (string memory);   // JSON utf8 từ snapshot đã lưu
// cộng các hàm đọc ERC-721 chuẩn; các hàm chuyển nhượng/ủy quyền luôn revert (§4.2)
```

`projectId` là `bytes32` vì `ProjectRegistry` thật dùng `bytes32` (`ProjectRegistry.sol:35-36, 75`).

**Name và symbol:** `"TrustLaunch Project Completion"` / `"TLPC"`. ERC721 đặt chúng trong constructor và không có setter, nên **không đổi được sau khi deploy**. Owner cần chốt trước khi deploy.

**Không có:** owner, admin, `AccessControl`, pause, upgrade/proxy, setter, `revoke`, `burn`, hay `withdraw`. Contract không giữ và không nhận ETH hay token.

### 4.2 Khóa chuyển nhượng (dựa trên ERC721 v5.7.0)

- Override trực tiếp `transferFrom`, `safeTransferFrom(address,address,uint256,bytes)`, `approve` và `setApprovalForAll` thành `pure`, luôn revert `CredentialNonTransferable()`, bất kể người gọi hay token có tồn tại hay không.
- `safeTransferFrom(address,address,uint256)` trong OpenZeppelin 5.7.0 **không phải `virtual`** nên không override được. Nó gọi sang bản 4 tham số ở trên và revert ở đó.
- **Không override `_update`.** Override `_update` sẽ chặn luôn đường mint vào token đã tồn tại, làm lỗi cấp trùng đổi từ `ERC721InvalidSender(address(0))` thành lỗi chuyển nhượng, gây hiểu nhầm. Contract không gọi `_transfer`, `_safeTransfer` hay `_burn` ở đâu, nên mọi đường di chuyển token đều là 4 hàm public đã chặn. Test kiểm cả 5 đường (kể cả bản 3 tham số), và kiểm tra đột biến xác nhận test fail nếu bỏ chặn `transferFrom`.
- `locked(tokenId)`: trả về `true`; revert `ERC721NonexistentToken` nếu token không tồn tại (ERC-5192 yêu cầu revert với token không tồn tại).
- Emit `Locked(tokenId)` ngay khi mint. `supportsInterface` trả về true cho IERC721, IERC721Metadata, IERC165 và IERC5192 (`0xb45a3c0e`; test phải so sánh với `type(IERC5192).interfaceId`).
- Mint bằng `_mint`, **không** dùng `_safeMint`, để không có bề mặt reentrancy qua `onERC721Received`: không có callback nào chạy trong lúc cấp, nên creator là contract không thể re-enter, và cũng không thể làm việc cấp thất bại bằng cách từ chối nhận. Forge lint nhắc nên dùng `_safeMint`; đây là lựa chọn có chủ đích.
- Mọi lời gọi ra ngoài trong `issue` là hàm `view`, chạy bằng STATICCALL. Test bảo mật xác nhận một escrow giả cố re-enter `issue` từ getter sẽ bị chặn đúng ở bước mint (`StateChangeDuringStaticCall`).

### 4.3 Việc mint cần một giao dịch

Mint ERC-721 ghi vào storage (`_owners`, `_balances`) và phát `Transfer`. Hàm `view` (STATICCALL) không thể thay đổi state, nên không có "tự cấp khi đọc". Frontend vẫn cần một nút **"Mint credential"**, và nút này ai bấm cũng được. Khi chưa ai mint, UI hiện "Đủ điều kiện, chưa mint" bằng cách đọc `projectState()` và `isIssued()`.

### 4.4 Event và lỗi

```solidity
event Locked(uint256 tokenId);   // ERC-5192 (contracts/src/interfaces/IERC5192.sol)
event CredentialIssued(
    uint256 indexed tokenId,
    bytes32 indexed projectId,
    address indexed creator,
    address escrow,
    uint256 fundingGoal,
    uint256 milestoneCount,
    uint256 issuedAtBlock
);

error InvalidCoordinator();
error RegistryBindingMismatch(bytes32 projectId);
error ReviewerNotCoordinator(bytes32 projectId, address reviewer);
error ProjectNotCompleted(bytes32 projectId, MilestoneEscrow.ProjectState state);
error CreatorMismatch(bytes32 projectId, address registryCreator, address escrowCreator);
error CredentialNonTransferable();
```

Lỗi đến từ contract khác: `UnknownProject(projectId)` từ Registry khi projectId không tồn tại; `ERC721InvalidSender(address(0))` khi cấp trùng; `ERC721NonexistentToken(tokenId)` từ các view khi token không tồn tại; `SafeCastOverflowedUintDowncast` nếu một escrow (chỉ có thể là giả) trả `fundingGoal` vượt `uint128`.

Thứ tự event trong một lần cấp: `Transfer(0, creator, tokenId)` → `Locked(tokenId)` → `CredentialIssued(...)`.

## 5. tokenId

```solidity
tokenId = uint256(keccak256(abi.encode(block.chainid, address(registry), projectId)));
```

- **Không đụng độ giữa các Registry:** địa chỉ Registry nằm trong dữ liệu được băm, nên hai Registry khác nhau cho hai dữ liệu khác nhau. `abi.encode` đệm mỗi giá trị lên đúng 32 byte, nên không có mơ hồ khi ghép chuỗi. Đụng độ chỉ có thể xảy ra nếu keccak256 bị phá.
- **Trong một contract:** `chainid` và `registry` cố định, nên tokenId duy nhất khi và chỉ khi projectId duy nhất. Bản thân projectId đã duy nhất trong Registry: `keccak256(abi.encode(creator, slugHash))`, và trùng lặp thì revert `DuplicateProject`.
- **Ai cũng tự tính được:** frontend tính tokenId từ projectId mà không cần indexer hay `ERC721Enumerable`.

## 6. Metadata on-chain

Khi `issue`, contract lưu một snapshot bất biến:

```solidity
struct Credential {
    bytes32 projectId;
    address escrow;
    address creator;
    uint128 fundingGoal;     // MilestoneEscrow.fundingGoal() (<= uint128 theo constructor escrow)
    uint32  milestoneCount;  // MilestoneEscrow.milestoneCount()
    uint64  issuedAtBlock;   // block.number lúc mint
}
```

`registry` là immutable của contract, không cần lưu trong mỗi token.

`tokenURI` trả về `data:application/json;utf8,{...}` với chính xác các trường: `registry`, `projectId`, `escrow`, `creator`, `fundingGoal` (đơn vị raw, 6 chữ số thập phân của MockUSDC), `milestoneCount`, `issuedAtBlock`, cùng `name` và `description` cố định.

- Mọi trường đều là địa chỉ, hex hoặc số thập phân, nên **không cần escape JSON**.
- `metadataURI` của Registry do người dùng tự nhập, có thể chứa ký tự đặc biệt, nên **không** được nhúng vào. Muốn liên kết nội dung thì UI tự đọc từ Registry.
- Dùng dạng `utf8` để không phải vendor `Base64.sol`. Muốn base64 thì phải vendor thêm file thứ 5.

**Đính chính trường `completedAtBlock`:** escrow **không lưu** block hoàn tất, và contract không đọc được event. Vì vậy contract chỉ ghi được `issuedAtBlock`. Trường này chứng minh "đã Completed **chậm nhất** tại block này". Block hoàn tất thật lấy từ event `MilestoneFinalized` cuối cùng và được hiển thị **off-chain** (UI/indexer) kèm theo, ghi rõ là dữ liệu từ event.

## 7. Vì sao không có thu hồi (lý do cho phỏng vấn)

Credential này chỉ khẳng định một sự thật on-chain bất biến: escrow đã ở `Completed`, và không có hàm nào đưa escrow ra khỏi trạng thái đó. Vì không có tình huống nào khiến điều được khẳng định trở nên sai, thu hồi không sửa được lỗi nào. Nó chỉ thêm một vai trò đặc quyền có thể xóa hồ sơ của người khác. Vai trò đó là đúng loại tin cậy tập trung mà thiết kế này cố ý tránh: điều kiện cấp hoàn toàn do Registry và escrow quyết định, nên một credential đứng vững mà không cần tin ai. Nếu sau này cần một loại credential có tiêu chí chủ quan hoặc có thể thay đổi (ví dụ đánh giá chất lượng reviewer), loại đó phải là một contract hoặc loại token riêng với chính sách thu hồi riêng, không trộn vào loại "Project Completed".

## 8. Giới hạn (phải hiển thị trên UI và trong tài liệu)

> Credential chứng minh dự án đã đi hết vòng đời on-chain; nó **không** chứng minh chất lượng. Creator có thể tự góp vốn cho một dự án rất nhỏ với reviewer do chính mình kiểm soát (xem Known Limitations §2: mô hình tin cậy reviewer). Luôn hiển thị `fundingGoal` và `milestoneCount` cạnh badge để người xem tự đánh giá quy mô.

Bổ sung từ khảo sát: dự án Completed duy nhất hiện có (§9) có `fundingGoal` 1 mUSDC và 1 milestone. Đó chính là trường hợp giới hạn này mô tả, nên UI phải hiện quy mô rõ ràng.

## 9. Kiểm chứng khả năng demo (10/11/2026)

Đọc chỉ-đọc bằng `cast` trên **hai RPC** (PublicNode và Tenderly) tại block **finalized 12098857** (hash `0xbac5d28e…a7248`). Hai RPC trả kết quả giống hệt nhau:

| # | projectId | Escrow | `projectState` | fundingGoal | Milestone | Đối chiếu hai chiều | Reviewer |
|---|---|---|---|---|---|---|---|
| 0 | `0x5f738245…10be38` | `0xbAbc80760486Bd170580Cedb21E36883d338ee43` | **3 = Completed** | 1.000000 mUSDC | 1 | khớp | Coordinator `0x7526…3555` |
| 1 | `0x22d7edcc…459840` | `0xebc61474A89301946C830dC016c228a406515bD9` | 2 = Refundable | 0.000001 mUSDC | 1 | khớp | Coordinator `0x7526…3555` |

- `projectCount() = 2`. **Có đúng 1 dự án Completed:** dự án D2, đã được nghiệm thu tài chính ([D2-L](./PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md)).
- Block hoàn tất thật: `MilestoneFinalized` tại block **11865728**, tx `0x86ed6054ba96348391b7820833d771dae3e264853eae4040da13e7f9005cc601`. Hai RPC khớp nhau.
- Dự án 1 (Refundable) là ca âm thật, dùng để demo việc `issue` bị từ chối.
- Demo trên Sepolia có thể làm ngay sau khi contract được review và **được duyệt deploy riêng**. Đó là một quyết định trong tương lai, không thuộc spec này.

## 10. Vendor OpenZeppelin

Dùng đúng bản đã ghim: OpenZeppelin Contracts **v5.7.0**, commit `cab19933c33c2ad1d4c7a84864a3601dddfd16f3`, `sourceArchiveSHA256 = 8158f1a22b468a0b1afa85269a0b50595ccfb77f5ebc2a954aacedb2911c32b1`.

Bốn file mới (copy nguyên vẹn từ archive đã ghim):

| File | Import (đã đối chiếu tại commit đã ghim) |
|---|---|
| `contracts/token/ERC721/ERC721.sol` | IERC721, IERC721Metadata, ERC721Utils, Context, Strings, ERC165, draft-IERC6093 |
| `contracts/token/ERC721/IERC721.sol` | IERC165 |
| `contracts/token/ERC721/extensions/IERC721Metadata.sol` | IERC721 |
| `contracts/token/ERC721/utils/ERC721Utils.sol` | IERC721Receiver, draft-IERC6093 |

Mọi import khác (Context, Strings, ERC165, IERC165, draft-IERC6093, IERC721Receiver) **đã có sẵn** trong bộ vendor hiện tại. Bốn file này đóng kín được cây import.

Cập nhật `SOURCE.json`:

- Thêm 4 entry vào `filesSHA256`. Hash phải lấy từ file **giải nén từ archive đã ghim**, không lấy từ bản tải lẻ.
- Mở rộng `scope` để ghi thêm "ERC721 import closure".
- Giữ nguyên `release`, `commit` và `sourceArchiveSHA256`.

Hiện **chưa có test tự động** nào kiểm `SOURCE.json`; các hash trước đây được đối chiếu thủ công trong P5-02/05/06. Bước 1 của kế hoạch (§12) thêm bộ kiểm này.

## 11. Ngoài phạm vi v1 (để v2)

- Credential cho reviewer. Reviewer thật được gán theo từng lần review trong `ReviewCoordinator`; vì reviewer không bị phạt khi quyết định sai, credential đó chỉ chứng minh được hoạt động, không chứng minh độ đúng.
- Thu hồi, cho bất kỳ loại credential nào.
- Registry cũ, escrow Phase 1 đứng riêng, và các Registry khác.
- Tích hợp escrow Phase 4 (`ChallengeEscrow`, vòng đời có challenge window; source hiện chưa được commit).
- Credential cho contributor (backer).
- `ERC721Enumerable`, metadata base64/SVG.

Câu hỏi mở trước đây về reviewer đã được Owner chốt (quyết định e): `escrow.reviewer() == coordinator` là điều kiện 5 ở §3.

## 12. Kế hoạch triển khai (chưa code)

Mỗi bước là một commit nhỏ, có test riêng, và review độc lập được. Thứ tự: đọc trước khi viết; viết test trước khi có thể.

**Tiến độ (10/11/2026):** bước 1 xong (`f357b9aa`), bước 2 và 3 xong (`1ca09d1c`; 24 test, 9 đột biến đều bị bắt), các bước 4-6 chưa làm. Chưa push.

**Tiến độ (13/11/2026, nhánh `feature/phase6-labs`, chưa merge):**

- Bước 4 (fixture Anvil `setup-credential-anvil.ts`) đã có trên `main`. Ngày 13/11 bổ sung biên gas 25% vì Anvil 1.8.4 ước lượng thiếu gas cho `proposeReview`.
- Bước 5:
  - Panel trên trang dự án (badge, Mint) đã có từ `f3dc05cb`. Commit `aa251f48` bổ sung trạng thái "Không đủ điều kiện" kèm lý do, và trỏ tới block hoàn tất lấy từ event trong "Lịch sử tài chính dự án" trên cùng trang. Không quét event riêng, vì RPC công khai giới hạn 2.000 block mỗi lần.
  - Badge dashboard cho creator (`CreatorCredentialBadge`) đã triển khai: chỉ đọc, ghim theo block của portfolio và theo creator trong Registry.
  - Test Vitest cho model, component và dashboard ở commit `443edbcc`, cùng một suite Playwright (`playwright.credential.config.ts`) trên fixture Anvil. Commit `4971d1b1` bổ sung 5 regression cases về đổi nguồn credential và đưa browser suite vào CI.
- Bước 6: deploy và mint D2 đã thực hiện ngày 10/11 theo hồ sơ `FINALIZED_VERIFIED`.
- **Giới hạn giữ nguyên:**
  - Giao diện credential chỉ bật ở **development build** có `VITE_CREDENTIAL_NFT_ADDRESS`. Không build production nào gắn địa chỉ Sepolia; đây là quyết định chờ Owner.
  - Badge cho Portfolio Public vẫn "để sau".

1. **Vendor và kiểm hash đã ghim.** Thêm 4 file OpenZeppelin và cập nhật `SOURCE.json`. Thêm `scripts/verify_vendor_pins.py` cùng `scripts/tests/test_vendor_pins.py` (Python stdlib, cùng kiểu với job `evidence-tools` trong CI). Script tính lại SHA-256 của mọi file trong `filesSHA256`, báo lỗi khi thiếu, thừa hoặc lệch hash, và kiểm cây import của mọi file vendor đều nằm trong bộ đã vendor. Thêm bước chạy script vào job `evidence-tools`. Kiểm tra: `forge build` vẫn sạch, và 307 test hiện có không đổi.
2. **`contracts/src/CredentialNFT.sol`.** Constructor nhận Registry immutable; có `issue`, các view, ERC-5192 và khóa chuyển nhượng như §4. Không có hàm admin. Đi kèm `contracts/src/interfaces/IERC5192.sol` (tự viết, rất nhỏ).
3. **`contracts/test/CredentialNFT.t.sol` (+ `CredentialNFT.security.t.sol`).**
   - `issue` thành công với dự án Completed thật. Đã làm: helper nằm trong `contracts/test/fixtures/Phase3ProjectFixture.sol`, theo đúng mẫu `_create`/`_activate`/`_stake`/propose/accept của `ReviewCoordinator.t.sol` và có tham số stack để dùng được hai Registry. `ReviewCoordinator.t.sol` không bị sửa, vì kế thừa test contract đó sẽ chạy lại 44 test của nó.
   - Revert với `Funding`, `Active` và `Refundable` (cả `FundingFailed` lẫn sau khi đã có milestone `Released`).
   - Revert khi `issue` hai lần, và khi projectId không có trong Registry đã ghim (kể cả dự án thật trong một Registry thứ hai).
   - Revert `ReviewerNotCoordinator` cho một dự án **Completed thật trong chính Registry đã ghim** nhưng dùng reviewer là ví EOA.
   - Constructor đọc đúng `registry` từ Coordinator, và revert khi Coordinator không có code.
   - `transferFrom`, `safeTransferFrom`, `approve` và `setApprovalForAll` luôn revert.
   - `locked()` đúng cho token tồn tại và revert cho token không tồn tại; `supportsInterface` đúng.
   - Fuzz: tokenId khác nhau giữa hai Registry, cùng projectId.
   - `tokenURI` đúng từng trường; người nhận luôn là creator dù ai gọi.
4. **Fixture Anvil.** Đã kiểm tra: hiện **không có** script Anvil nào đưa dự án tới `Completed`. `setup-review-step2/5-anvil.ts` không finalize, `smoke-registry-anvil.ts` không có Coordinator. Viết `frontend/scripts/setup-credential-anvil.ts` theo mẫu `setup-review-step5-anvil.ts`: Registry và Coordinator, dự án 1 milestone, góp vốn, kích hoạt, nộp evidence, reviewer chấp nhận và duyệt, tăng thời gian EVM, `finalizeMilestone`. Thêm một dự án Refundable làm ca âm, và typecheck script giống các `check:*-scripts` khác.
5. **Frontend (Full DApp trước).**
   - Component badge chỉ-đọc trên `/sepolia/projects/:projectId`: trạng thái (Đã cấp / Đủ điều kiện, chưa mint / Không đủ điều kiện), `fundingGoal`, `milestoneCount`, `issuedAtBlock`, block hoàn tất lấy từ event, và câu giới hạn ở §8.
   - Nút **"Mint credential"** ai bấm cũng được (cần vì §4.3), đi qua preview và simulate rồi đối chiếu receipt như các gateway hiện có.
   - Badge trong `SepoliaDashboardPage` (`readPortfolio`) cho vai trò creator.
   - Test Vitest cho model và component.
   - Badge chỉ-đọc cho Portfolio Public để sau.
6. **Deploy:** không thuộc kế hoạch này. Chỉ quyết định sau khi contract được review, và cần Owner duyệt riêng (manifest, địa chỉ Registry, ký giao dịch).

## 13. Khác biệt so với bản nháp ban đầu

Ghi lại những gì đã đổi giữa bản nháp đầu của spec (và các prompt triển khai) với code thật, kèm lý do.

| Bản nháp | Code thật | Lý do |
|---|---|---|
| Constructor nhận `ProjectRegistry` | Constructor nhận `ReviewCoordinator`, rồi đọc `registry = coordinator.registry()` | Owner thêm điều kiện `escrow.reviewer() == coordinator` (quyết định e). Lấy Registry từ chính Coordinator thì chỉ còn một gốc tin cậy, và Registry không thể lệch với Coordinator. Đã xác nhận trên Sepolia: `coordinator.registry()` của Coordinator Phase 3 trả về đúng Registry Phase 3. |
| `issue(uint256 projectId)` (theo prompt triển khai) | `issue(bytes32 projectId)` | `ProjectRegistry` thật dùng `bytes32` cho projectId. |
| Override `_update` để chặn chuyển nhượng và burn | Override trực tiếp `transferFrom`, `safeTransferFrom` (4 tham số), `approve`, `setApprovalForAll` | Override `_update` sẽ làm lỗi cấp trùng hiện ra dưới dạng lỗi chuyển nhượng. Contract không có đường nội bộ nào khác để di chuyển token. |
| Override cả hai bản `safeTransferFrom` | Chỉ override bản 4 tham số | Bản 3 tham số không phải `virtual` trong OpenZeppelin 5.7.0; nó gọi sang bản 4 tham số nên vẫn revert. |
| Lỗi `Soulbound()` | `CredentialNonTransferable()` | Tên rõ nghĩa hơn, theo prompt triển khai. |
| Event `ProjectCredentialIssued(tokenId, projectId, creator, escrow)` | `CredentialIssued(tokenId, projectId, creator, escrow, fundingGoal, milestoneCount, issuedAtBlock)` | Đưa đủ dữ liệu metadata vào event để indexer không phải gọi thêm. |
| Lỗi `AlreadyIssued(tokenId)` | Không có; dùng `ERC721InvalidSender(address(0))` từ `_mint` | Tránh kiểm tra trùng lặp với logic sẵn có của ERC721. |
| `ProjectNotCompleted(bytes32, uint8)` | `ProjectNotCompleted(bytes32, MilestoneEscrow.ProjectState)` | Dùng đúng kiểu enum; ABI vẫn mã hóa như `uint8`. |
| Không có kiểm tra creator riêng | Thêm `CreatorMismatch` và `InvalidCoordinator` | Phòng thủ nhiều lớp; có test bằng contract giả, vì Registry thật không thể tạo ra các trường hợp này. |
| Chưa có name/symbol | `"TrustLaunch Project Completion"` / `"TLPC"` | Bất biến sau khi deploy; cần Owner chốt trước khi deploy. |
