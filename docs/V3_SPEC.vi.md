# TrustLaunch v3.0.0: đặc tả

- Ngày 2026-12-26, nhánh `release/v3.0.0`. Trạng thái: **OWNER ĐÃ DUYỆT 26/12/2026, REVIEW ĐỘC LẬP XONG, ĐÃ SỬA THEO C-1 VÀ M-1 (D25, D26). CONTRACT Ở `contracts/src/v3` LÀ PASS_CANDIDATE, CHƯA DEPLOY.** Các sửa đổi sau khi duyệt ghi ở §13.
- Người đọc: người viết contract và test v3, người review độc lập, và Owner.
- Số liệu kinh tế sinh từ [v3_economics.py](../contracts/simulation/v3_economics.py) (seed 20261226), kết quả ở [v3_economics.json](../contracts/simulation/v3_economics.json). Kích thước và gas đo từ nguyên mẫu ngoài repo (forge 1.8.4, solc 0.8.30, `prague`, optimizer 200), chạy trên fork Sepolia với wrapper Chainlink thật.
- Đơn vị tiền là mUSDC (6 số lẻ). "Ngày" là 86.400 giây.

## 1. Cơ chế trong một trang

1. Ai muốn thẩm định thì đặt cọc 240 mUSDC cho một **suất** (seat): 200 bảo đảm cho việc thẩm định, 40 bảo đảm cho việc ngồi hội đồng. Mỗi ví giữ một suất. Suất mới phải chờ 7 ngày mới được bốc, và cũng chờ đủ 7 ngày đó mới lấy lại cọc được.
2. Chủ dự án nộp bằng chứng. Contract chốt danh sách suất rồi mới xin Chainlink một số ngẫu nhiên. Số này chọn **1 người thẩm định**. Trúng người đang bận việc khác thì lượt bốc hỏng, và hơn 6 ngày sau lượt đó mới được xin bốc lại.
3. Người đó có 2 ngày để **duyệt**, **từ chối**, hoặc báo **không tải được bằng chứng** (`Unavailable`). Báo như vậy thì lần nộp bị huỷ ngay, không ai mất cọc, phí 20 của chủ dự án bị đốt. Im lặng thì mất 40.
4. Quyết định duyệt hay từ chối đều **chờ 3 ngày** rồi mới có hiệu lực. Trong 3 ngày đó, ai cũng khiếu nại được một quyết định duyệt, còn chủ dự án khiếu nại được một quyết định từ chối. Cọc khiếu nại là 75.
5. Có khiếu nại thì bốc **3 người khác** làm hội đồng, bỏ phiếu kín rồi mở phiếu. Từ 2 phiếu cùng phía trở lên thì có kết quả.
6. Lật kết quả: người thẩm định mất 200, người khiếu nại lấy lại 75, còn **người đã trả phí gọi hội đồng** được thưởng 40. Thường đó là một người. Giữ kết quả: người khiếu nại mất 75.
7. Lật một quyết định từ chối **không** làm tiền ra. Lần nộp đó bị huỷ, chủ dự án nộp lại cho người khác thẩm định.
8. Ba lần bị đánh hỏng, hoặc bốn lần nộp không xong, thì tiền còn lại về người góp vốn. Vì một milestone hỏng kéo theo hoàn **toàn bộ** phần còn lại, cả dự án chỉ được tối đa **500 mUSDC**, mỗi milestone ít nhất 100 (§9.1).
9. Mọi trạng thái đều có hạn. Quá hạn thì ai cũng bấm được nút cho dự án đi tiếp hoặc hoàn tiền.

```mermaid
flowchart LR
  A[Nộp bằng chứng] --> B[VRF bốc 1 người]
  B --> C{Người thẩm định}
  C -->|Im lặng, mất 40| R[Nộp lại, người khác]
  C -->|Không tải được bằng chứng| R
  C -->|Duyệt| D[Chờ 3 ngày]
  C -->|Từ chối| N[Chờ 3 ngày]
  D -->|Không ai khiếu nại| E[Giải ngân]
  N -->|Không khiếu nại| R
  D -->|Khiếu nại, cọc 75| F[VRF bốc hội đồng 3 người]
  N -->|Chủ dự án khiếu nại, cọc 75| F
  F -->|Giữ quyết định duyệt| E
  F -->|Mọi kết quả khác| R
  R -->|Hết lượt| G[Hoàn tiền]
```

## 2. Quyết định thiết kế

Mỗi mục so ít nhất hai phương án. Phương án in đậm được chọn.

### 2.1 A. Đường vòng qua người thẩm định tự chọn

| Phương án | Được | Mất |
|---|---|---|
| Giữ `reviewer` là tham số, kiểm địa chỉ có code | Ít sửa | Vẫn nhận được một Coordinator giả tự viết. Lỗi F1 còn |
| Danh sách Coordinator được phép | Đổi được Coordinator | Phải có người giữ danh sách, trái quyết định "không khoá quản trị" |
| **Registry không có tham số nào về người thẩm định** | Không còn đường vòng | Muốn đổi Coordinator phải deploy bộ mới |

`ProjectRegistry.createProject` luôn truyền `COORDINATOR` bất biến của chính nó vào Escrow. Registry deploy **sau cùng**, constructor đối chiếu mọi liên kết hai chiều (§8.2), nên F1 (tạo dự án khi Coordinator chưa có code) không còn xảy ra được. Escrow tự deploy ngoài Registry thì Coordinator không nhận: mọi hàm tra `REGISTRY.escrowOf(projectId)`.

### 2.2 B. Nhóm thẩm định

**Chốt danh sách.**

| Phương án | Được | Mất |
|---|---|---|
| Chép danh sách vào storage mỗi lần bốc | Dễ hiểu | Gas tăng theo số suất, kẻ phá thổi phồng được |
| Cây Merkle do người ngoài chain tính | Rẻ | Phải tin người tính, hoặc thêm vòng tranh chấp |
| **Mảng chỉ thêm cuối, lưu độ dài lúc xin số** | Chi phí cố định | Suất rời đi để lại chỗ trống, phải bốc lại chỗ khác |

Suất đủ điều kiện cho lượt bốc `d` khi thoả **tất cả** (`at = d.requestedAt`):

- `maturesAt <= at`: đã chờ đủ 7 ngày từ lúc cọc hoặc nạp bù;
- `exitAt == 0` hoặc `exitAt >= at`: xin rút sau khi đã xin số thì vẫn phải nhận việc;
- `cutAt == 0` hoặc `cutAt >= at`: suất đã bị cắt cọc thì phải nạp bù mới được bốc tiếp;
- chủ suất chưa có tên trong lượt này (lớp chặn thứ hai, vì mỗi ví chỉ có một suất);
- không phải chủ dự án, người góp vốn dự án đó, người khiếu nại, người đã trả phí gọi hội đồng của lượt bốc này, hay người đã thẩm định cùng milestone từ lần nộp 1 tới lần nộp này. Danh sách này do module trả lời qua `isExcluded(tag, ví)`.

**Trúng suất đang bận.** Riêng lượt bốc người thẩm định: suất đầu tiên thoả mọi điều kiện trên mà đang `reviewing`, hoặc `freedAt >= at`, thì cả lượt thành `Failed` ngay, không thử suất khác. Lần nộp đó phải đợi hơn 6 ngày kể từ lần xin trước (`REDRAW_DELAY`) mới xin lại được. Đây là sửa đổi sau vòng tấn công 3 (T1).

| Phương án | Vấn đề |
|---|---|
| Bỏ qua suất bận, bốc tiếp người còn rảnh (luật cũ) | Kẻ gian mở dự án giả để khoá hết suất trung thực, chỉ còn suất của mình rảnh, rồi chắc chắn được bốc. Nhóm 16 ví có 4 ví của chúng: phá một dự án lời 260, phá ba dự án cùng lúc lời khoảng 1.260 |
| Chỉ cho hỏng khi tỉ lệ bận vượt một ngưỡng | Kết quả tuỳ lúc ai gọi `processDraws`, trái nguyên tắc "cùng số, cùng người" |
| Mỗi suất có hàng đợi việc | Người bị xếp việc giả phải làm lần lượt, dự án thật quá hạn. Chặn rẻ |
| **Trúng suất bận thì lượt hỏng, hơn 6 ngày sau mới xin lại** | Dự án tốt đôi khi phải chờ thêm 6 ngày |

Với luật này, **trong mỗi lượt bốc** khoá người khác không làm phần của kẻ gian tăng lên: xác suất trúng suất của chúng vẫn đúng bằng tỉ lệ suất chúng giữ. Khoá chỉ mua thêm lượt bốc. Cộng cả ba lượt thì có tăng: giữ 20% số suất và khoá hết suất trung thực ở mọi lượt thì có 1 − 0,8³ = 48,8% khả năng một lần nộp rơi vào người của chúng. Mô phỏng tính cả cách này. 6 ngày dài hơn một lần khoá thông thường (2 ngày thẩm định + 3 ngày chờ, tốn phí 20), nên mỗi lượt bốc lại phải trả tiền khoá mới, và mỗi lần nộp có tối đa 3 lượt (ngày 0, 6, 12). Có một cách khoá dài hơn: khiếu nại ở giây cuối rồi không xin hội đồng, suất bị giữ 8 ngày và phủ được hai lượt. Cách đó tốn 40, nhờ `NO_PANEL_FEE` (§2.4), nên không rẻ hơn hai lần khoá 5 ngày. Chờ 1, 2, 3 ngày thì kẻ giữ 4 trên 16 ví và phá ba dự án cùng lúc lời 137, 73, 30; chờ 5 ngày trở lên thì còn 18.

Thành viên hội đồng của lần nộp trước **được** ngồi lại ở lần nộp sau: họ xử một quyết định khác, và loại họ làm nhóm nhỏ cạn nhanh.

Lượt bốc xử lý theo đúng thứ tự xin (FIFO). Lúc xử lý lượt `d`, mọi lượt trước đã xong. Những thay đổi sau `at` không đổi được kết quả:

- Cọc thêm nằm ngoài `snapshot`. Xin rút hay bị cắt cọc sau `at` thì vẫn tính là đủ điều kiện.
- `prune` chỉ chạy khi hàng đợi trống. `topUp` chỉ chạy khi mọi lượt có `requestedAt <= cutAt` đã xử lý: các lượt đó vẫn được bốc suất này, còn các lượt xin sau `cutAt` thì không, dù trước hay sau khi nạp bù. Bắt chờ cả hàng đợi trống thì kẻ phá giữ hàng đợi luôn có việc là chặn được mọi người nạp bù (V7).
- Danh sách người góp vốn đã đóng trước lần nộp đầu tiên.
- Ngoại lệ duy nhất: `Coordinator.settle` nhả một suất đang bận sau `at`. Điều kiện `freedAt >= at` vẫn coi suất này là bận cho cả lượt đó, dù ai chọn lúc gọi `settle`.

Fuzz 512 lượt trên nguyên mẫu xác nhận: thêm suất, xin rút, đổi cỡ bước xử lý đều ra cùng một người.

**Hai loại việc, hai phần cọc.** Đây là thay đổi lớn nhất sau vòng tấn công 1 (§10.2, H1 và H2).

| Phương án | Vấn đề |
|---|---|
| Bốc trúng việc gì cũng khoá cả suất | Kẻ phá mở dự án giả để khoá hết suất, rồi khiếu nại lúc không còn ai làm hội đồng |
| **200 cho thẩm định (khoá, mỗi lúc một việc), 40 cho hội đồng (không khoá, nhiều việc cùng lúc)** | Thành viên ngồi nhiều vụ chỉ có 40 để phạt. Mô phỏng: phần dự phòng cạn hẳn thì gian lận vẫn lỗ 9,7 ở `p = 25%` và hoà vốn ở 30% |

**Trọng số.** Một ví giữ một suất, một suất là một vé, giá 240.

| Phương án | Vấn đề |
|---|---|
| Nhiều suất trong một ví, trọng số theo số suất | Hội đồng phải gồm 3 **ví** khác nhau. Ví lớn trung thực chỉ góp được một phiếu, còn kẻ gian chia nhỏ thì góp được ba. Kẻ gian giữ 20% số suất mà nhóm trung thực là 4 ví × 5 suất thì gian lận lời 182 mỗi milestone 500 |
| Nhiều suất, một ví được ngồi nhiều ghế | Một người có thể tự chiếm đa số hội đồng |
| **Mỗi ví một suất** | Người muốn góp nhiều vốn phải dùng nhiều ví |

Đề bài yêu cầu "trọng số theo số suất cọc để chia nhiều ví không có lợi hơn một ví". Luật này giữ đúng mục đích đó bằng cách khác: tiền cọc và số vé luôn tỉ lệ 1:1, nên chia ví không thêm được gì. Với cùng 20% số suất nhưng mỗi ví một suất, gian lận lỗ 11,7. `requestExit` nhả chỗ ngay, và ví đó cọc được suất mới. Suất mới phải chờ 7 ngày, nên suất cũ và suất mới không bao giờ cùng đủ điều kiện cho một lượt bốc.

- *Trên testnet mUSDC miễn phí*, nên một người vẫn tạo được hàng trăm ví và chiếm đa số nhóm. Cơ chế này chỉ có ý nghĩa kinh tế khi token cọc có giá trị. Không có cách sửa trên chain mà không cần xác minh danh tính.

**Vào nhóm rồi rút ngay.** Suất chỉ được bốc sau 7 ngày. Nhờ vậy, một đợt suất lạ vào cùng lúc hiện ra trước mắt mọi người 7 ngày trước khi dùng được, và không ai thuê suất chỉ cho đúng lúc bốc. Cọc cũng bị giữ ít nhất 7 ngày (luật rút cọc ở §2.6), nên một khoản vốn không quay vòng được để tạo nhiều suất ma trong một ngày. Nó **không chặn** được người đủ vốn: nhóm 20 suất trung thực mà thêm 20 suất của kẻ gian (cọc 4.800) thì gian lận lời khoảng 290 mỗi milestone 500.

**Đồng ý trước.** So với mời rồi nhận như v2, vào nhóm là đồng ý:

| | v2 | v3 |
|---|---|---|
| Hàm của vòng mời | `registerProject`, `proposeReview`, `cancelProposal`, `expireProposal`, `acceptReview`, `activateProject` | Không còn |
| Giao dịch cho dự án 1 milestone, tính cả `approve` | 12 | 9, trong đó 1 giao dịch `processDraws` ai cũng gọi được |
| Người thẩm định ký cho mỗi việc | 2 (nhận, quyết định) | 1 (quyết định) |

**Không vòng lặp vô hạn.** Mỗi lượt bốc thử tối đa 256 lần, chia được nhiều giao dịch (`processDraws(maxTries)`). Với nhóm có tỉ lệ suất hợp lệ `q`, xác suất hỏng của lượt bốc 1 người là `(1-q)^256`: `q = 5%` là khoảng 2 phần triệu. `isParty` lặp tối đa 4 lần nộp. Hội đồng luôn 3 người, milestone tối đa 5.

**Nhóm quá ít người.** Tạo dự án cần ít nhất 8 ví trong nhóm: 4 người thẩm định khác nhau cho 4 lần nộp, 3 thành viên hội đồng, 1 người khiếu nại. Con số này chưa tính người gọi hội đồng: ở lần nộp thứ tư, nếu cả người khiếu nại và người gọi đều giữ suất thì 8 ví chỉ còn 2 người bốc được, và mọi lượt bốc đều hỏng (R17). Người gọi nên dùng ví không có suất. `walletCount` đếm số ví có suất chưa xin rút, và giảm ngay khi `requestExit`. Nó đếm cả suất chưa đủ 7 ngày hoặc đang bị cắt cọc, nên đây là ngưỡng gần đúng, không phải bảo đảm. Lượt bốc không tìm được người thì thành `Failed`, suất đã giữ tạm được nhả. `snapshot == 0` cũng là `Failed`, và phải kiểm **trước** phép chia lấy dư, nếu không `processDraws` revert và kẹt cả hàng đợi. Trong 14 ngày đầu, ai cũng xin bốc lại được, mỗi lần cách lần trước hơn 6 ngày. Quá 14 ngày thì lần nộp ghi `Undecided`, không ai mất cọc. Bốn lần như vậy thì hoàn tiền.

*Vì sao 14 ngày.* Đủ cho ba lượt bốc cách nhau 6 ngày. Muốn chặn hẳn một dự án bằng cách khoá, kẻ phá phải khoá **mọi** suất trung thực ở cả ba lượt của cả bốn lần nộp. Giá là 180 tới 240 cho mỗi suất trung thực (R10). 240 = 3 × 4 × 20 khi chủ dự án đợi vài ngày rồi mới nộp lại. Nộp lại ngay thì một lần khoá phủ được cả lượt cuối của lần nộp cũ lẫn lượt đầu của lần nộp mới, nên chỉ còn 180. Hạn ngắn hơn thì ít lượt hơn và chặn rẻ hơn. Cái mất: lần nộp xấu nhất dài thêm 11 ngày so với hạn 3 ngày.

Chủ dự án bỏ đi thì ai cũng gọi `expire()` khi quá hạn.

### 2.3 C. Số ngẫu nhiên (Chainlink VRF v2.5)

| Tiêu chí | Subscription | **Direct funding, trả ETH qua wrapper** |
|---|---|---|
| Ai dừng được hệ thống | Chủ subscription: rút tiền, gỡ consumer | Không ai phía TrustLaunch |
| Ai trả phí | Người nạp subscription, tức Owner | Người cần số: chủ dự án khi nộp, người khiếu nại khi khiếu nại, hoặc bất kỳ ai trả hộ |
| Hết tiền thì sao | Mọi dự án dừng | Chỉ lượt đó chưa bốc. Gọi lại được: tối đa 3 lượt trong 14 ngày với người thẩm định, 3 ngày với hội đồng |
| Khoá quản trị | `VRFConsumerBaseV2Plus` có `owner` và `setCoordinator` | `VRFV2PlusWrapperConsumerBase` không có cả hai |
| Giá | Rẻ hơn | Đắt hơn: đo trên fork 0,000533 ETH ở 1 gwei |

Đã đọc source: `VRFConsumerBaseV2Plus` kế thừa `ConfirmedOwner` và cho owner hoặc coordinator gọi `setCoordinator`. Điều đó trái quyết định "không khoá quản trị", nên không dùng.

**Quy tắc nhận số.** `fulfillRandomWords` chỉ ghi `word` và `wordAt`. Hàm không revert, không gọi contract khác, bỏ qua yêu cầu lạ, số thứ hai, và số tới sau 24 giờ. Việc chọn người nằm ở `processDraws`, ai cũng gọi được và không đổi được kết quả.

**Nộp và khiếu nại không phụ thuộc wrapper.** `submit` và `challenge` nhận 0 ETH: đồng hồ của Escrow đổi ngay, còn lượt bốc xin sau bằng `requestReviewer` hoặc `requestPanel`. Lý do: nếu khiếu nại phải kèm một lần xin số thành công, thì lúc wrapper tắt không ai chặn được tiền của một quyết định duyệt gian.

**VRF im lặng.**

| Phương án | Vấn đề |
|---|---|
| Cho xin lại số khi lượt cũ còn chờ | Ai thấy số xấu đang chờ trong mempool có thể tìm cách bỏ để bốc lại. Chainlink cũng khuyên không làm |
| Dùng `prevrandao` dự phòng | Validator biết trước và bỏ block được |
| **Quá 24 giờ thì lượt đó `Failed` vĩnh viễn, sau đó mới xin lượt mới** | Còn một cửa hở nhỏ, xem dưới |

Hạn 24 giờ là của chain, không ai kích hoạt sớm được, và số tới trễ bị bỏ. Số đã tới mà không ai xử lý trong 3 ngày từ lúc xin thì lượt cũng hỏng. Muốn bỏ một số xấu, kẻ gian phải làm **mọi người khác** cùng không gọi `processDraws` suốt ít nhất 2 ngày. Chủ dự án, người khiếu nại, người góp vốn và người được bốc đều có lý do để gọi.

Một lượt im lặng chặn các lượt xếp sau nó. Lượt xin lúc `T` chờ các lượt trước tối đa tới `T + 1 ngày`, vì khi đó mọi lượt cũ hơn đã quá 24 giờ. Còn lại ít nhất 2 ngày trước khi chính nó hết hạn.

*Phần còn phải tin Chainlink:* Chainlink có thể giữ lại số xấu để làm hỏng lượt, hoặc tắt wrapper. Tắt hẳn thì không bốc được, và hết lượt thì hoàn tiền.

Nếu Chainlink **thông đồng** với chủ dự án thì cơ chế **không còn an toàn**: họ giữ lại mọi số không có lợi, đợi 24 giờ, xin số khác, cho tới khi trúng người của mình, rồi làm tương tự với hội đồng. Khoảng chờ 6 ngày giới hạn họ ở 3 lượt mỗi lần nộp, chỉ làm chậm chứ không chặn được (R6).

**Thông số Sepolia**, đọc trên chain qua 2 RPC ở block 12414386 và 12414387:

| Mục | Giá trị |
|---|---|
| Wrapper | `0x195f15F2d49d693cE265b4fB0fdDbE15b1850Cc1` |
| VRF Coordinator (chỉ wrapper dùng) | `0x9DdfaCa8183c41ad55329BdeeD9F6A8d53168B1B` |
| Key hash (wrapper giữ) | `0x787d74caea10b2b357790d5b5247c2f63d1d91572a9846f780606e4d953677ae` |
| Xác nhận tối thiểu và tối đa | 3 và 200. v3 dùng 10 |
| Gas callback tối đa | 2.500.000. v3 dùng 300.000 |
| Phụ phí khi trả ETH | 24% |
| LINK cần có | 0 |

Trang tài liệu Chainlink ghi vài số overhead khác với chain. Đặc tả dùng số trên chain. Giá phụ thuộc `tx.gasprice`, nên giao diện phải gọi `requestPrice(gasPrice)` và gửi dư 20%. Contract trả lại phần dư.

Gas callback: 100.000 **không đủ** trên Sepolia hiện nay (hardfork Amsterdam tính phí ghi state cao hơn). Giao dịch nhỏ nhất ghi được số cần 145.625 gas, nên chọn 300.000.

### 2.4 D. Thời gian chờ và khiếu nại

**Đặt đồng hồ ở đâu.**

| Phương án | Coordinator hoặc Court hỏng thì sao |
|---|---|
| Trong Coordinator | Coordinator lỗi có thể thả tiền sớm |
| **Trong Escrow** | Escrow tự đếm 3 ngày từ lúc duyệt. `finalize()` không hỏi contract nào khác |

Trong Escrow, Coordinator chỉ có thể *báo* quyết định, khiếu nại hay phán quyết. Không lời gọi nào rút ngắn được 3 ngày. Phán quyết "giữ" cho một quyết định duyệt đưa về `Held` với mốc cũ, nên vẫn phải qua đủ 3 ngày từ lúc duyệt.

**Luật khiếu nại.**

| Câu hỏi | Chọn | Phương án khác và lý do bỏ |
|---|---|---|
| Ai khiếu nại quyết định duyệt | Mọi ví trừ chủ dự án và người vừa duyệt | Chỉ người góp vốn: bỏ mất người ngoài biết việc |
| Ai khiếu nại quyết định từ chối | Chỉ chủ dự án | Ai cũng được: kẻ xấu chiếm mất lượt khiếu nại duy nhất |
| Bao lâu | 3 ngày sau quyết định | 1 ngày dễ lọt cuối tuần. 7 ngày làm mỗi milestone dài thêm 4 ngày |
| Mấy lần | 1 lần cho mỗi quyết định, 1 vòng hội đồng | Nhiều vòng kiểu Kleros: thêm khoảng 10 ngày chờ mỗi vòng và cần 7 ví nữa, nhóm nhỏ không đủ |
| Cọc | 75. Không ai từng xin hội đồng thì chỉ trả lại 55 | 45 không để lại gì cho người thẩm định đúng. 150 làm người khiếu nại thật bị lỗ 1,08 |
| Bằng chứng | Hash và URI trong event. Ai cũng `addEvidence` được tới khi phán quyết | Lưu trong storage: đắt, không cần cho luật |

Chỉ có một lượt khiếu nại, nên kẻ gian có thể tự khiếu nại trước bằng lý do dở. Hai điều chặn việc này: ai cũng nộp thêm bằng chứng được, và **không phiếu nào mở trước khi hết 3 ngày công khai**. Hội đồng phán về **bằng chứng của milestone**, không phán về lý do khiếu nại. Mô phỏng tính cả chiêu này.

**Khiếu nại mà không ai xin hội đồng: đốt 20 (`NO_PANEL_FEE`).** Kẻ gian khiếu nại chính dự án giả của mình ở giây cuối của 3 ngày rồi để đó. Suất của người thẩm định bị giữ 2 + 3 + 3 = 8 ngày, dài hơn 6 ngày chờ bốc lại, nên một lần khoá phủ được hai lượt bốc.

| Phương án | Vấn đề |
|---|---|
| Trả lại đủ 75 (luật cũ) | Khoá 8 ngày chỉ tốn 20. Kẻ giữ 2/12 ví phá hai milestone cùng lúc lời 17,1 mỗi milestone; 4/20 ví phá ba lời 24,3 |
| Trả 20 cho người thẩm định | Người thẩm định đồng loã lấy lại được khoản này |
| Phạt cả khi đã xin mà lượt bốc hỏng | Phạt người khiếu nại đúng vì lỗi của Chainlink |
| **Đốt 20, chỉ khi chưa ai từng xin hội đồng** | Khiếu nại lúc wrapper tắt cũng mất 20 (R7) |

Với luật này hai con số trên còn 4,2 và 5,0. Kẻ gian tránh được khoản 20 này bằng cách tự xin hội đồng ở giây cuối và giữ suất tới khoảng 11 ngày. Khi đó hội đồng thường bốc được, và khiếu nại vô cớ mất cả 75. Ai cũng xin hội đồng thay được bằng `requestPanel`, phí khoảng 0,0005 ETH, và người trả phí được thưởng 40 nếu quyết định bị lật. Giao diện phải nhắc người khiếu nại làm việc đó trong 3 ngày.

**Tiền thưởng đi theo người trả phí gọi hội đồng** (Owner duyệt 26/12/2026, sửa C-1 của báo cáo review). Trước đây thưởng 40 luôn về người khiếu nại. Người duyệt gian thấy khiếu nại thật đang chờ thì cho ví phụ chen trước bằng một khiếu nại 0 ETH. Lượt khiếu nại duy nhất đã bị chiếm, không ai có lợi gì khi bỏ phí gọi hội đồng, và sau 3 ngày người duyệt gian giữ nguyên 200. Luật mới:

1. Mỗi vụ ghi lại `panelCaller`: người gửi giao dịch đã xin được lượt bốc **sau cùng**, dù qua `challenge` kèm ETH hay qua `requestPanel`. Chưa ai xin thì là địa chỉ 0.
2. Chỉ xin lại được khi lượt trước `Failed`. Khi đó người xin sau **thay** người trước, vì thưởng phải đi theo lượt bốc thành công. Người trước không được hoàn phí VRF. Một contract có thể gộp `processDraws` và `requestPanel` trong cùng giao dịch, nên người khác lấy được lượt xin lại ngay khi lượt cũ vừa hỏng; giao diện nên cho người khiếu nại làm đúng như vậy.
3. Contract ghi `panelCaller` **trước** khi gọi `requestDraw`, vì hàm đó trả quyền điều khiển cho người gọi lúc hoàn ETH dư.
4. `panelCaller` **không được bốc** vào hội đồng của vụ đó. Nếu được, người gọi có suất sẽ lời 40 khi bỏ phiếu lật. Trong lúc một lượt đang chờ, `panelCaller` không đổi được, nên danh sách loại vẫn đứng yên (I8). Người đã gọi một lượt hỏng rồi bị thay thì được bốc lại, vì họ không còn phần thưởng.
5. Lật: 75 về người khiếu nại, 40 về `panelCaller`. Người khiếu nại tự trả phí thì nhận đủ 115 như cũ. Lật nghĩa là đã có hội đồng, nên `panelCaller` khi đó luôn khác 0.
6. Giữ kết quả, không đủ phiếu, bốc không được, không ai gọi: tiền đi như cũ, `panelCaller` không nhận gì và không mất gì ngoài phí VRF.
7. Người gọi là `msg.sender`. Gọi qua một contract dùng chung (Multicall, relayer) thì 40 về contract đó, nên giao diện phải gọi thẳng từ ví. Ai cũng gọi được, kể cả chủ dự án và người thẩm định bị khiếu nại. Kẻ gian tự gọi để lấy lại 40 trong 200 vẫn lỗ (§9.3), và việc gọi chính là điều cơ chế cần.

Người khiếu nại nên **gửi phí gọi hội đồng ngay trong giao dịch `challenge`**. Tách ra hai giao dịch thì người khác gọi trước được và lấy 40. Người bị chen mất lượt khiếu nại thì gọi `requestPanel` ngay: không phải bỏ cọc 75, và vẫn được 40 nếu lật.

**Khiếu nại quyết định từ chối: cho, nhưng lật chỉ huỷ lần nộp.** Đề bài đề xuất mặc định là không cho. Số liệu dẫn tới lựa chọn khác:

| Phương án | Kẻ phá hoại lời ở `p` = 25% | Chủ dự án gian lời ở `p` = 25% |
|---|---|---|
| Không cho khiếu nại từ chối | 21,5 | −10,1 |
| Cho, lật thì giải ngân luôn | không đo | **+67,2** |
| **Cho, lật thì huỷ lần nộp và nộp lại** | 6,0 | −10,1 |

6,0 gần bằng tiền phí mà cùng số suất đó kiếm được khi thẩm định trung thực (5,0), nên phá hoại gần như không lời thêm. Muốn tiền ra vẫn phải có một người được bốc ngẫu nhiên **duyệt**, và quyết định duyệt đó vẫn phải qua 3 ngày chờ. Cái mất: chủ dự án phải khiếu nại trong 3 ngày và đặt cọc 75.

Chủ dự án nộp lại ngay khi quyết định từ chối còn chờ thì coi như chấp nhận nó: lần đó thành `Rejected` và lần mới bắt đầu.

**Bỏ phiếu.**

| | Công khai | **Commit-reveal** |
|---|---|---|
| Chữ ký mỗi thành viên | 1 | 2 |
| Trạng thái thêm | 0 | 1 pha (mở phiếu) |
| Người bỏ sau chép phiếu người trước | Được, và có lời | Không, phiếu niêm phong gắn với địa chỉ |
| Mua phiếu | Dễ kiểm | Vẫn kiểm được bằng cách đưa salt. Không chống được |

Hạn niêm phong là `max(resolvedAt + 2 ngày, hết 3 ngày công khai)`, cố định và không rút ngắn khi đủ 3 phiếu. Sau hạn đó có đúng 1 ngày để mở phiếu. Mốc cố định để người niêm phong cuối không điều khiển được giờ mở phiếu của người khác. `voteHash = keccak256(abi.encode(chainid, court, caseId, juror, vote, salt))`, vote 1 là giữ, 2 là lật.

**Im lặng, hoà, thiếu phiếu.** Cần 2 phiếu cùng phía. Không có thì kết quả là `Undecided`: **không giải ngân**, mất một lần nộp, không tính là bị đánh hỏng. "Không quyết được" không bao giờ thả tiền, nên bịt miệng thành viên không giúp chủ dự án gian. Nó cũng không cộng vào 3 lần đánh hỏng, nên bịt miệng phải lặp đủ 4 lần nộp mới phá được dự án. Ai im lặng mất 40, gấp đôi mức phạt phiếu thiểu số, nên im lặng tệ hơn bỏ phiếu, trừ khi phần dự phòng chỉ còn từ 20 trở xuống.

Thành viên trung thực quên việc thì vẫn có hại. Một lần duyệt gian (`p = 25%`) lỗ 25,4 khi không ai quên, lỗ 7,7 khi 10% quên, **lời 1,8 khi 15% quên**. Cả ván thì gian lận vẫn lỗ tới mức 30% quên, và lời 8,6 ở 40%. Lời của kẻ phá hoại tăng từ 6,0 lên 6,8 ở 10% và 46,3 ở 30%. Vì vậy vùng an toàn công bố có điều kiện "im lặng ≤ 10%".

**Không tải được bằng chứng: quyết định thứ ba.** Hội đồng không biết được một file có tải được vào hôm qua hay không.

| Phương án | Vấn đề |
|---|---|
| Từ chối, hội đồng luôn phán theo file lúc xử | Chủ dự án để link chết, chờ bị từ chối, bật lại link rồi khiếu nại: người thẩm định đúng mất 200 |
| Từ chối, hội đồng tha nếu lý do là "không tải được" | Người thẩm định xấu luôn viết lý do đó, và từ chối bừa không còn bị phạt |
| **`Unavailable`: huỷ lần nộp ngay, không khiếu nại được, không strike, không cắt cọc** | Người thẩm định xấu huỷ được một lần nộp mà không mất gì |

Người thẩm định không nhận phí, để không ai có lời khi báo sai. Phí 20 của chủ dự án bị **đốt**: nếu trả lại, chủ dự án gian để link chết và nộp lại miễn phí cho tới khi bốc trúng người của mình. Mô phỏng cho kẻ phá hoại dùng nước này ở mọi lần nộp: lời của họ ở `p = 25%` là 6,0, còn phí thẩm định trung thực với cùng số suất là 5,0. Người đó không được bốc lại cho milestone này. Phần còn hở: ai đó trả tiền cho người được bốc để họ báo `Unavailable` (R13).

**Người thẩm định im lặng: mất 40.** Phạt nặng hơn không chặn thêm được gì, vì ai muốn huỷ một lần nộp thì đã có `Unavailable`. 40 là mức cao nhất đã thử mà người trung thực lỡ 1 việc trong 10 vẫn còn lời (0,78 mỗi việc; mức 50 thì lỗ 0,22).

**Quy tắc bằng chứng cho người thẩm định và hội đồng** (ghi trên giao diện, contract không kiểm được):

1. Không tải được byte nào khớp `evidenceHash`, hoặc tải được mà không đọc được (ví dụ file mã hoá), thì người thẩm định chọn `Unavailable`, không chọn từ chối. Hội đồng không có lựa chọn này: gặp file như vậy thì **lật** quyết định duyệt và **giữ** quyết định từ chối.
2. Trước khi duyệt hoặc từ chối phải giữ một bản sao và ghi URI bản sao đó vào báo cáo của `decide`. `uri` trong `decide` trỏ tới **file báo cáo**, `reportHash = keccak256(các byte của file báo cáo)`, và báo cáo có trường riêng cho URI bản sao. Với `Unavailable`, báo cáo ghi giờ và kết quả từng lần thử tải thay cho URI bản sao. Không tải được báo cáo thì coi như không có bản sao. Làm vậy chặn chiêu chủ dự án gỡ file sau khi có quyết định rồi khiếu nại để lấy thưởng.
3. Hội đồng luôn phán trên đúng các byte khớp `evidenceHash`, ai nộp bản sao cũng được. Lý do "lúc đó không tải được" **không** cứu một quyết định từ chối.
4. Bản sao phải được nộp (`addEvidence` hoặc URI bản sao ghi trong báo cáo của `decide`) muộn nhất **24 giờ trước hạn niêm phong** (Owner duyệt 26/12/2026, trước là 12 giờ), để cả ba thành viên kịp tải và kiểm. Nộp muộn hơn thì coi như không có. Tới mốc đó mà không ai đưa ra được các byte thì hội đồng phán như bằng chứng không có: lật quyết định duyệt, giữ quyết định từ chối. **Không niêm phong phiếu "không có bằng chứng" trước mốc đó**, vì phiếu đã niêm phong không đổi được. Giao diện chặn việc này, và lưu giờ cùng hash của mỗi lần thử tải.
5. `evidenceHash = keccak256(các byte thô của file)`. Nội dung nằm sau một đường link ghi trong file **không** được tính, vì link đó đổi được sau này.
6. Chỉ xét những gì đọc được từ các byte đó và từ giao dịch `submit`, tính tới lúc `decide`. Khoá giải mã hay file đưa ra sau đó coi như không có. Thứ nộp qua `addEvidence` chỉ được dùng làm bản sao của các byte đó, hoặc làm lập luận. Quy tắc này chặn chiêu nộp file mã hoá, chờ bị từ chối rồi mới công bố khoá để lật.
7. File bằng chứng tối đa 1.000.000 byte, như `MAX_EVIDENCE_FILE_BYTES` của giao diện hiện nay. File lớn hơn thì coi như không tải được, xử theo quy tắc 1.
8. Bằng chứng đọc được mà không chứng minh rõ một tiêu chí nào đó thì **từ chối**, không duyệt theo thiện chí. Chủ dự án làm thật vẫn nộp lại hoặc khiếu nại được, còn người duyệt nhầm mất 200 (R15).

### 2.5 Dòng tiền

`U`, `O`, `S` là số phiếu giữ, lật, im lặng (`U + O + S = 3`; niêm phong mà không mở cũng là im lặng). Bảng này đúng cho cả khiếu nại quyết định duyệt và quyết định từ chối.

| Kết quả | Tiền vào Court | Người khiếu nại | Người gọi hội đồng (`panelCaller`) | Người thẩm định | Mỗi phiếu thắng | Đốt |
|---|---|---|---|---|---|---|
| Giữ (`U ≥ 2`) | 75 + 20·O + 40·S | 0 | 0 | 75 − 15·U | 15 | 20·O + 40·S |
| Lật (`O ≥ 2`) | 75 + 200 + 20·U + 40·S | 75 | 40 | 0, và mất 200 | 15 | 160 − 15·O + 20·U + 40·S |
| Không đủ phiếu (`S ≥ 1`) | 75 + 40·S | 75 | 0 | 0 | 15 cho mỗi người có mở phiếu | 40·S − 15·(U + O) |
| Đã xin hội đồng nhưng không lượt nào bốc được trong 3 ngày | 75 | 75 | 0 | 0 | không có | 0 |
| Không ai từng xin hội đồng trong 3 ngày | 75 | 55 | không có | 0 | không có | 20 |

Người khiếu nại tự gọi hội đồng thì cộng hai cột của họ: lật là 75 + 40 = 115, như trước.

Ngoài bảng, người thẩm định nhận phí 20 từ ngân sách trong mọi trường hợp trừ khi bị lật, im lặng hoặc báo `Unavailable`.

**Khi phần dự phòng 40 đã cạn** vì ngồi nhiều vụ, số cắt thật là `taken = min(mức phạt, phần còn lại)`. Contract cắt người thua trước rồi mới trả người thắng:

- Giữ hoặc lật: tiền công lấy từ cọc 75 hoặc từ 200, nên luôn đủ. Phần đốt giảm đúng bằng phần không cắt được.
- Không đủ phiếu: 75 đã hứa trả người khiếu nại, nên mỗi người có mở phiếu nhận `min(15, tổng taken / số người mở)`. Phần lẻ do chia bị đốt. Không ai mở phiếu (`S = 3`) thì không chia cho ai: đốt hết phần đã cắt, và phải tránh phép chia cho 0.

Cả 10 tổ hợp phiếu cho tổng vào bằng tổng ra. Fuzz 512 lượt trên nguyên mẫu kiểm từng con số và số dư contract tới đơn vị nhỏ nhất.

| Trường hợp khác | Dòng tiền |
|---|---|
| Có quyết định, không bị lật | 20 từ ngân sách tới người thẩm định |
| Người thẩm định im lặng | 40 từ cọc bị đốt, không có phí |
| Người thẩm định báo `Unavailable` | 20 từ ngân sách bị đốt, không ai nhận phí, không ai mất cọc |
| Tạo dự án | Chủ dự án nạp ngân sách `80 × số milestone` (4 lần nộp × 20) |
| Dự án kết thúc | Ngân sách còn lại về chủ dự án |
| Milestone giải ngân | Đúng `amount` về chủ dự án |
| Hoàn tiền | `refundPool * góp / tổng góp còn lại`. Người nhận cuối lấy phần làm tròn |

Tiền đốt chuyển tới `0x…dEaD`, vì MockUSDC không có hàm đốt công khai. Đốt thay vì chia cho người thắng để không ai có lời khi tự dàn dựng một vụ thua.

### 2.6 E. Thời hạn

**Khoảng cách giữa milestone (lỗi M1).** v2 dùng mốc tuyệt đối, nên phải chứng minh hai mốc cách đủ xa. v3 dùng **thời lượng**: đồng hồ của milestone sau chỉ bắt đầu lúc milestone trước giải ngân. Hai cửa sổ không thể chồng nhau, nên không cần công thức khoảng cách.

| Phương án | Vấn đề |
|---|---|
| Mốc tuyệt đối, cách nhau ít nhất 153 ngày | Dự án 3 milestone dài tối thiểu 459 ngày dù mọi thứ suôn sẻ |
| **Thời lượng tương đối** | Người góp vốn không biết trước ngày chính xác, chỉ biết trần |

Một lần nộp dài nhất **33 ngày**:

| Đoạn | Trần của Escrow | Gồm |
|---|---|---|
| Bốc và thẩm định | 20 ngày | 14 ngày xin bốc + 3 ngày tới khi xử lý + 2 ngày quyết định + 1 ngày dư |
| Chờ | 3 ngày | Khiếu nại được tới giây cuối |
| Khiếu nại | 10 ngày | 3 ngày xin bốc + 3 ngày tới khi xử lý + 2 ngày niêm phong + 1 ngày mở + 1 ngày dư |

Hạn niêm phong có thể bị đẩy tới hết 3 ngày công khai. Điều này không phá trần 10 ngày: hết công khai muộn nhất là 3 ngày sau khiếu nại, nên chỉ có tác dụng khi hội đồng được bốc sớm.

Sau mỗi lần không đạt có `max(hạn cũ, bây giờ + 7 ngày)` để nộp lại.

- Một milestone: tối đa `work + 4 × 33 + 3 × 7 = work + 153 ngày`.
- Cả dự án: tối đa `90 (gọi vốn) + tổng work (≤ 365) + 153 × số milestone`. Với trần 5 milestone là **1.220 ngày**, chỉ khi mọi người cố kéo tới hạn cuối ở mọi bước, và luôn có ai đó bấm nút ngay khi quá hạn.
- Đường thuận lợi: mỗi milestone tốn khoảng 3 ngày ngoài thời gian làm việc.

`attempt` và `strikes` về 0 khi sang milestone mới, nên một milestone khó không ăn vào lượt của milestone sau.

**Mốc tiền ra muộn nhất từ mọi trạng thái.** Mọi hàm thoát ở đây ai cũng gọi được, trừ hai dòng cuối là người nhận tự rút tiền của mình.

| Trạng thái | Hết hạn sau | Lối thoát | Kết quả |
|---|---|---|---|
| Funding | `FUNDING_DEADLINE` | `expire()` | Hoàn tiền |
| Working | `workDeadline` | `expire()` | Hoàn tiền |
| InReview | `stageSince + 20 ngày` | `Coordinator.settle()` (sớm hơn), `expire()` | `Undecided`: làm lại hoặc hoàn tiền |
| Held, đã duyệt | `stageSince + 3 ngày` | `finalize()` | Giải ngân |
| Held, đã từ chối | `stageSince + 3 ngày` | `finalize()` | `Rejected`: làm lại hoặc hoàn tiền |
| Challenged | `challengedAt + 10 ngày` | `Court.settle()` (sớm hơn), `expire()` | `Undecided`: làm lại hoặc hoàn tiền |
| Refundable | ngay | `refund()` của từng người góp | Tiền về ví |
| Completed | ngay | `withdraw()` của chủ dự án | Tiền về ví |

`finalize()`, `expire()`, `refund()`, `withdraw()` không gọi contract nào ngoài token, nên Pool, Coordinator, Court và Chainlink cùng hỏng thì tiền dự án vẫn ra. Cọc trong Pool thì phụ thuộc Coordinator và Court gọi `release`. Hai contract này bất biến, và `settle` của chúng không có điều kiện nào phụ thuộc một người cụ thể.

Suất bị khoá lâu nhất, nếu có người gọi `settle` đúng lúc: người thẩm định 2 + 3 + 10 = 15 ngày; thành viên hội đồng 4 ngày. `expire()` không nhả suất: khi Escrow đã bỏ cuộc vì quá 10 ngày, `Coordinator.settle` vẫn đợi `Court.settle` rồi mới nhả người thẩm định, vì tiền cọc phải theo phiếu. `Court.settle` lúc đó đã gọi được, nên việc đợi này không kéo dài thêm.

**Đúng giây biên.** Quy tắc chung: hành động của người được hẹn chạy khi `t <= hạn`; lối thoát chỉ chạy khi `t > hạn`.

| Hạn | `t <= hạn` | `t > hạn` |
|---|---|---|
| `FUNDING_DEADLINE` | `contribute` | `expire` |
| `workDeadline` | `submit` | `expire` |
| `maturesAt` | chưa được bốc nếu `requestedAt < maturesAt` | được bốc (tính cả `requestedAt == maturesAt`) |
| `maturesAt` (rút cọc) | `withdrawSeat` bị từ chối (`TooEarly`) nếu `t < maturesAt` | `withdrawSeat`, tính cả `t == maturesAt` |
| `requestedAt + 1 ngày` | callback được ghi | `processDraws` ghi `Failed` nếu chưa có số |
| `requestedAt + 3 ngày` | `processDraws` chọn người | `processDraws` ghi `Failed` |
| `requestedAt + 6 ngày` (lần xin trước, thẩm định) | không ai xin bốc lại được (`TooEarly`) | `requestReviewer`, nếu lượt đó `Failed` và còn trong 14 ngày |
| `submittedAt + 14 ngày` | `requestReviewer` | `Coordinator.settle` nếu lượt cuối `Failed` hoặc chưa xin |
| `resolvedAt + 2 ngày` (thẩm định) | `decide` | `Coordinator.settle` phạt im lặng |
| `stageSince + 3 ngày` (Held) | `challenge` | `finalize` |
| `challengedAt + 3 ngày` | `requestPanel` | `Court.settle` nếu lượt cuối `Failed` hoặc chưa xin |
| `max(resolvedAt + 2 ngày, hết công khai)` | `commit` | `reveal` |
| hạn trên + 1 ngày | `reveal` | `Court.settle` (sớm hơn khi đủ 3 phiếu mở) |
| `stageSince + 20 ngày` (InReview) | `onDecision`, `onUndecided` | `expire`; `onUndecided` cũng còn chạy, cùng kết quả |
| `challengedAt + 10 ngày` | `onVerdict` có hiệu lực | `expire`; `Court.settle` vẫn chia tiền theo phiếu nhưng milestone là `Undecided` |

Nộp lại khi quyết định từ chối còn trong 3 ngày là việc của riêng chủ dự án, và cho cùng kết quả với `finalize`: lần đó thành `Rejected`. Sau hạn 20 và 10 ngày, `expire()` và `settle()` cùng gọi được, có chủ ý, vì cả hai cho **cùng** kết quả `Undecided`.

### 2.7 F. Kiến trúc

| Phương án | Vấn đề |
|---|---|
| Một Coordinator lớn | v2 đã 17.875 trên 24.576 byte, thêm bốc thăm và hội đồng thì vượt |
| Proxy hoặc clone | Trái quyết định "không proxy"; clone thêm một lớp phải kiểm |
| **5 contract, tiền của người thẩm định gom vào Pool** | Có 2 chỗ giữ tiền, các liên kết phải kiểm lúc deploy |

```mermaid
flowchart TB
  U1[Chủ dự án] -->|createProject| REG[ProjectRegistry]
  REG -->|new| ESC[MilestoneEscrow: giữ tiền dự án]
  REG -->|openBudget| CO[ReviewCoordinator: không giữ tiền]
  U1 -->|submit + ETH| CO
  U2[Người góp vốn] -->|contribute, refund| ESC
  U3[Người thẩm định] -->|stake, claim| POOL[ReviewerPool: giữ cọc, phí, cọc khiếu nại]
  U3 -->|decide| CO
  U4[Người khiếu nại] -->|challenge + ETH| CT[AppealCourt: không giữ tiền]
  U5[Hội đồng] -->|commit, reveal| CT
  CO -->|onSubmit, onDecision, onChallenge, onVerdict| ESC
  CT -->|onChallenge, onVerdict| CO
  CO -->|requestDraw, collect, pay, burn, slashReview, release| POOL
  CT -->|requestDraw, collect, pay, burn, slashJuror, release| POOL
  POOL -->|xin số, trả ETH| VRF[Chainlink wrapper]
  VRF -->|số ngẫu nhiên| POOL
```

Pool **không gọi ngược** Coordinator hay Court khi bốc xong. Hai module đọc `drawResult`. Lý do: lời gọi ngược mà revert sẽ chặn cả hàng đợi, còn bọc `try/catch` thì người gọi có thể cấp thiếu gas để bỏ kết quả. Ngoại lệ duy nhất là `isExcluded`, hàm `view` chỉ đọc state đã đóng băng.

`collect(from, amount)` kéo token từ `from` đã `approve` cho **Pool**. Chỉ hai module gọi được, và cả hai chỉ truyền chính người đang gọi: Court truyền `msg.sender`; Registry truyền `msg.sender` của `createProject` cho Coordinator. Contract thật phải giữ điều này, vì `approve` dư của người khác nằm trong tầm với của `collect`.

Kích thước và gas của contract v3 (giới hạn 24.576 runtime, 49.152 initcode). Trong ngoặc là nguyên mẫu. Gas đo trên fork Sepolia với wrapper thật, block 12417743, bằng [fork_scenarios.py](../contracts/script/v3/fork_scenarios.py):

| Contract | Runtime | Initcode | Gas deploy |
|---|---|---|---|
| ReviewerPool | 13.464 (13.674) | 14.113 (14.300) | 21.141.910 (21.466.886) |
| ReviewCoordinator | 12.256 (12.817) | 12.653 (13.250) | 19.268.784 (20.134.729) |
| AppealCourt | 11.058 (9.988) | 11.436 (10.321) | 17.415.752 (15.762.354) |
| ProjectRegistry | 10.384 (10.409) | 12.818 (12.418) | 16.425.596 (16.345.449) |
| MilestoneEscrow | 7.125 (7.365) | 8.462 (8.720) | nằm trong `createProject` |
| CredentialNFT | 6.892 | 7.713 | 11.105.030 |

| Hàm | Gas | Nguyên mẫu | | Hàm | Gas | Nguyên mẫu |
|---|---|---|---|---|---|---|
| `stake()` | 435.359 | 450.405 | | `challenge`, kèm xin bốc | 1.445.971 | 1.342.964 |
| `createProject`, 1 milestone | 11.950.767 | 12.323.113 | | `commit` | 162.654 | 164.270 |
| `contribute`, làm dự án chạy | 489.244 | 499.818 | | `reveal` | 78.542 | 80.444 |
| `submit`, kèm xin bốc | 1.361.983 | 1.360.298 | | `Court.settle`, lật | 997.182 | 987.556 |
| `processDraws`, 1 người | 425.393 | 426.906 | | `Coordinator.settle`, sau khi lật | 88.232 | 88.298 |
| `processDraws`, 3 người | 415.013 | 412.730 | | Chainlink trả số, cả giao dịch | 155.002 | 152.567 |
| `decide`, duyệt | 79.700 | 81.281 | | `decide`, `Unavailable` | 476.328 | 473.537 |
| `requestPanel` | 914.406 | không đo | | `withdrawSeat` | 94.796 tới 173.132 | không đo |

Không dòng nào lệch quá 20%; lớn nhất là AppealCourt, gas deploy +10,5% (kích thước +10,7%), vì có đủ event, lỗi, hàm đọc hằng số và luật người gọi hội đồng (§2.4) mà nguyên mẫu chưa có. Riêng `challenge` kèm xin bốc tăng 7,7% vì phải ghi thêm người gọi hội đồng. Lần gọi đầu tiên của một loại có thể đắt hơn bảng: suất đầu tiên 816.989, phiếu mở đầu tiên 169.906. Riêng callback của Chainlink tốn 131.396 trên hạn mức 300.000. Chưa đo `processDraws` ở trường hợp phải thử rất nhiều suất.

Số này cao vì Sepolia đang chạy hardfork Amsterdam, tính phí ghi state cao hơn luật `prague` nhiều lần.

## 3. Sơ đồ trạng thái

### 3.1 MilestoneEscrow

```mermaid
stateDiagram-v2
  [*] --> Funding
  Funding --> Active: contribute đủ mục tiêu
  Funding --> Refundable: expire, quá hạn gọi vốn
  state Active {
    [*] --> Working
    Working --> InReview: onSubmit
    InReview --> HeldDuyet: onDecision(duyệt)
    InReview --> HeldTuChoi: onDecision(từ chối)
    InReview --> Working: Undecided, gồm cả Unavailable
    HeldDuyet --> Challenged: onChallenge, trong 3 ngày
    HeldTuChoi --> Challenged: onChallenge của chủ dự án, trong 3 ngày
    HeldTuChoi --> Working: finalize, Rejected
    HeldTuChoi --> InReview: onSubmit, chấp nhận Rejected, còn lượt
    Challenged --> HeldDuyet: giữ quyết định duyệt
    Challenged --> Working: mọi kết quả khác
    HeldDuyet --> Working: finalize, còn milestone sau
  }
  Active --> Refundable: 3 lần đánh hỏng, 4 lần nộp, hoặc quá workDeadline
  Active --> Completed: finalize milestone cuối
  Refundable --> [*]
  Completed --> [*]
```

`HeldDuyet` và `HeldTuChoi` là cùng một `Stage.Held`, phân biệt bằng cờ `approved`.

### 3.2 Lượt thẩm định (một lần nộp)

```mermaid
stateDiagram-v2
  [*] --> ChuaBoc: submit, 0 ETH
  [*] --> ChoSo: submit kèm ETH
  ChuaBoc --> ChoSo: requestReviewer, trong 14 ngày, lần sau cách lần trước hơn 6 ngày
  ChoSo --> ChuaBoc: processDraws, Failed, gồm cả trúng suất bận
  ChoSo --> ChoQuyetDinh: processDraws, Found
  ChuaBoc --> DaDong: settle sau 14 ngày, Undecided
  ChoQuyetDinh --> DaQuyet: decide duyệt hoặc từ chối, trong 2 ngày
  ChoQuyetDinh --> DaDong: decide Unavailable, đốt phí 20
  ChoQuyetDinh --> DaDong: settle sau 2 ngày, phạt 40
  DaQuyet --> DaDong: settle sau 3 ngày chờ hoặc sau phán quyết
  DaDong --> [*]
```

### 3.3 Khiếu nại

```mermaid
stateDiagram-v2
  [*] --> ChuaBoc: challenge 0 ETH, thu 75
  [*] --> ChoSo: challenge kèm ETH, thu 75
  ChuaBoc --> ChoSo: requestPanel, trong 3 ngày
  ChoSo --> ChuaBoc: processDraws, Failed
  ChoSo --> NiemPhong: processDraws, 3 người
  ChuaBoc --> DaXu: settle sau 3 ngày, trả 75, hoặc 55 nếu chưa ai xin bốc
  NiemPhong --> MoPhieu: hết 2 ngày và hết 3 ngày công khai
  MoPhieu --> DaXu: đủ 3 phiếu mở hoặc hết 1 ngày, settle
  DaXu --> [*]
```

## 4. Hằng số

Tất cả là `constant`. Cột cuối là lý do từ mô phỏng, ở tỉ lệ kẻ gian `p = 25%`, hội đồng nhầm 5% và 95% khả năng có người khiếu nại, nếu không ghi khác. "Một lần duyệt" là tính riêng một quyết định duyệt gian; "cả ván" là chủ dự án gian chơi tối ưu qua mọi lần nộp, kể cả bỏ cuộc sớm.

| Hằng số | Giá trị | Ở đâu | Lý do |
|---|---|---|---|
| `SEAT` | 200e6 | Pool | Một lần duyệt gian 500, ở đúng 95% của đầu bảng: suất 200 lỗ 25,45; suất 150 lời 12,53; suất 100 lời 50,51. Khi luôn có người khiếu nại (100%), hoặc kẻ gian tự khiếu nại trước: suất 200 lỗ 36,15; suất 150 lỗ 4,17; suất 100 lời 27,81 |
| `RESERVE` | 40e6 | Pool | Đủ trả một lần im lặng. Dù cạn hẳn, cả ván gian vẫn lỗ 9,7 |
| `MATURITY` | 7 ngày | Pool | Chọn theo lịch. Cũng là thời gian tối thiểu trước khi rút cọc, tính từ lần cọc hoặc nạp bù gần nhất. Làm lộ sớm đợt suất lạ, không chặn được người đủ vốn (§2.2) |
| `MAX_GOAL` | 500e6 | Escrow | Tổng mọi milestone. Đầu vào chính sách: ngưỡng hoà vốn của một lần duyệt là 606 ở `p` = 25% và 436 ở 30%; khi luôn có người khiếu nại thì là 680 và 486. Đặt trần cho cả dự án chứ không cho từng milestone, vì phá một milestone lấy lại được toàn bộ phần còn lại (§9.1) |
| `MIN_MILESTONE_AMOUNT` | 100e6 | Escrow | Mỗi milestone cho kẻ phá thêm một bộ 3 strike mới. Không có mức tối thiểu thì 4 milestone gần bằng 0 đứng trước một milestone 500 nâng mức vượt từ 1,2 lên 5,8 (nhóm 2/10; số của vòng tấn công 6, không nằm trong script). 100 vừa đủ cho 5 milestone trong trần 500 |
| `FEE` | 20e6 | Coordinator | Thẩm định trung thực lời 5,32. Phí 15 chỉ còn 0,65, phí 10 lỗ 4,02 |
| `SILENT_SLASH` (thẩm định) | 40e6 | Coordinator | Lỡ 1 việc trong 10 vẫn còn lời 0,78. Mức 50 thì lỗ 0,22 (§2.4) |
| `BOND` | 75e6 | Court | Trả đủ 3 thành viên (45) và còn 30 cho người thẩm định đúng. Khiếu nại bừa lỗ 54,95 |
| `BOUNTY` | 40e6 | Court | Trả cho người gọi hội đồng khi quyết định bị lật (§2.4). Bằng 20% suất. Khiếu nại đúng và tự gọi hội đồng thì lời 13,95. Với suất 100 và thưởng 20 thì người khiếu nại đúng lỗ 2,04 |
| `NO_PANEL_FEE` | 20e6 | Court | Bằng `FEE`, để khoá 8 ngày không rẻ hơn hai lần khoá 5 ngày. Không có nó thì 2/12 ví phá hai milestone cùng lúc lời 17,1; có thì còn 4,2 (§2.4) |
| `JUROR_FEE` | 15e6 | Court | Thành viên trung thực lời 9,36, bỏ phiếu bừa 4,67 |
| `MINORITY_SLASH` | 20e6 | Court | Bằng 0 thì bỏ phiếu bừa (10,57) gần bằng trung thực (11,44) |
| `SILENT_SLASH` (hội đồng) | 40e6 | Court | Gấp đôi phiếu thiểu số, và một người im lặng đủ trả 2 × 15 |
| `MAX_STRIKES`, `MAX_ATTEMPTS` | 3, 4 | Escrow | Gian lận không đổi giữa (2, 3) và (4, 5), vì kẻ gian bỏ cuộc sau lần đầu. Chọn 3 và 4 để dự án tốt chịu được hai lần đánh hỏng và một lần im lặng |
| `CHALLENGE_WINDOW` | 3 ngày | Escrow | Một lần duyệt gian 500 cần ít nhất 90,4% khả năng bị khiếu nại, nên cửa sổ phải qua được cuối tuần. Chọn theo lịch, mô phỏng không đo thời gian |
| `REVIEW_PERIOD`, `COMMIT_PERIOD`, `REVEAL_PERIOD` | 2, 2, 1 ngày | Coordinator, Court | Chọn theo lịch |
| `DRAW_WINDOW` (thẩm định) | 14 ngày | Coordinator | Đủ ba lượt bốc cách nhau 6 ngày (§2.2, R10) |
| `REDRAW_DELAY` | 6 ngày | Coordinator | Dài hơn một lần khoá (2 + 3 ngày) một ngày dư. Kẻ giữ 4/16 ví phá ba dự án cùng lúc: chờ 1 ngày lời 137, chờ 3 ngày 30, chờ 6 ngày 18 |
| `DRAW_WINDOW` (hội đồng) | 3 ngày | Court | Đủ cho hai lượt VRF im lặng rồi xin lại. Hội đồng không khoá suất nên không cần dài hơn |
| `RETRY_PERIOD` | 7 ngày | Escrow | Chọn theo lịch |
| `REVIEW_LIMIT`, `APPEAL_LIMIT` | 20, 10 ngày | Escrow | 14 + 3 + 2 và 3 + 3 + 2 + 1, cộng 1 ngày dư |
| `VRF_TIMEOUT`, `DRAW_EXPIRY` | 1, 3 ngày | Pool | §2.3 |
| `CALLBACK_GAS`, `CONFIRMATIONS`, `MAX_TRIES` | 300.000, 10, 256 | Pool | §2.2, §2.3 |
| `MIN_WALLETS` | 8 | Coordinator | 4 người thẩm định, 3 thành viên, 1 người khiếu nại. Chưa tính người gọi hội đồng (D31) |
| `MAX_MILESTONES` | 5 | Escrow | Giữ trần 1.220 ngày |
| `MAX_FUNDING_DURATION`, `MIN_WORK`, `MAX_TOTAL_WORK` | 90, 1, 365 ngày | Escrow | Trần thời gian, sửa F3 và F4 |

Hằng số dùng ở hai contract phải được constructor của Registry đối chiếu: `Coordinator.SEAT == Court.REVIEWER_SEAT == Pool.SEAT` và `Court.SILENT_SLASH <= Pool.RESERVE`. Hai `DRAW_WINDOW` khác nhau có chủ ý.

Solidity không đọc được hằng số của contract khác qua tên kiểu, và Registry không có sẵn một Escrow nào để hỏi. Vì vậy các quan hệ sau phải có **unit test** đối chiếu, không trông vào constructor:

- `Court` tính `publicUntil` bằng đúng `Escrow.CHALLENGE_WINDOW`;
- ngân sách mỗi milestone bằng `Escrow.MAX_ATTEMPTS × FEE` (80);
- `Coordinator.DRAW_WINDOW + DRAW_EXPIRY + REVIEW_PERIOD < Escrow.REVIEW_LIMIT` (19 < 20);
- `Court.DRAW_WINDOW + DRAW_EXPIRY + COMMIT_PERIOD + REVEAL_PERIOD < Escrow.APPEAL_LIMIT` (9 < 10);
- `REDRAW_DELAY > REVIEW_PERIOD + Escrow.CHALLENGE_WINDOW` (6 > 5).

## 5. Bảng hàm

Nguyên mẫu chỉ để thử rủi ro và đo. Chỗ nào nguyên mẫu khác đặc tả thì theo đặc tả. Nguyên mẫu chưa có: event `ToppedUp`, `Pruned`, `Collected`, `Burned`, `Released`, `Claimed`, `Withdrawn` và `Refunded` của Escrow, `BudgetOpened`, `BudgetClosed`; phép kiểm "Escrow còn InReview ở lần này" trong `requestReviewer`; lỗi `UnknownProject` trong `challenge`.

`t` là `block.timestamp`. "Module" là Coordinator hoặc Court. Mọi hàm **người ngoài gọi được** mà có chuyển token, gửi ETH hoặc gọi Pool đều `nonReentrant`, trừ các hàm chỉ dành cho module. `commit` và `reveal` của Court cũng `nonReentrant`, để không ai chen được vào giữa một hàm đang chạy của Court.

Cột "Lỗi" liệt kê đủ các lỗi có thể gặp, **không** phải thứ tự kiểm tra. Khi một lời gọi sai nhiều điều cùng lúc, lỗi nào hiện ra trước không phải là cam kết. "Lỗi của `requestDraw`" là `Underpaid` và `RefundFailed`.

### 5.1 ReviewerPool

**Rút cọc phải đủ 7 ngày** (Owner duyệt 26/12/2026, sửa M-1). `withdrawSeat` bị từ chối khi `t < maturesAt`, tức chưa đủ 7 ngày kể từ lần `stake` hoặc `topUp` **gần nhất** của suất đó. `requestExit` không đổi: xin lúc nào cũng được, và 7 ngày không đếm lại từ lúc xin rút. Không ai bị kẹt: sau khi xin rút thì `topUp` bị chặn, việc cắt cọc không đụng tới `maturesAt`, và không ai khác đổi được `maturesAt` của suất, nên mốc này chỉ tới gần hơn. Suất đang thẩm định luôn đã qua mốc.

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `stake()` | Ai cũng được | Ví chưa có suất nào, hoặc suất cũ đã xin rút | Thu 240, thêm suất, `maturesAt = t + 7 ngày`, `walletCount++`, trả về số của suất | `Staked` | `AlreadySeated`, `Inexact` |
| `topUp(seat)` | Chủ suất | Không bận, chưa xin rút, còn thiếu cọc, và hàng đợi trống hoặc `draws[head].requestedAt > cutAt` | Thu phần thiếu, xoá `cutAt`, `maturesAt = t + 7 ngày`, đưa lại vào danh sách nếu đã bị gỡ | `ToppedUp` | `NotSeatOwner`, `SeatBusy`, `Exiting`, `Pending`, `NothingToDo`, `Inexact` |
| `requestExit(seat)` | Chủ suất | Chưa xin rút. Đang bận vẫn xin được | `exitAt = t`, `walletCount--`, ví được cọc suất mới ngay | `ExitRequested` | `NotSeatOwner`, `Exiting` |
| `withdrawSeat(seat)` | Chủ suất | Đã xin rút, `t >= maturesAt`, không bận, mọi lượt có `requestedAt <= exitAt` đã xử lý | Trả hết số dư, **giữ nguyên `owner`**; gỡ khỏi danh sách nếu hàng đợi trống và suất còn trong đó (có thể `prune` đã gỡ) | `Withdrawn` | `NotSeatOwner`, `NotExiting`, `TooEarly`, `SeatBusy`, `Pending`, `NothingToDo` |
| `prune(seat)` | Ai cũng được | Đã xin rút hoặc đã bị cắt cọc, hàng đợi trống, còn trong danh sách | Gỡ khỏi danh sách. Không đụng tới tiền hay việc đang làm | `Pruned` | `NothingToDo`, `Pending` |
| `requestDraw(tag, count, payer)` payable | Module | `msg.value >= giá` | Tạo lượt, chốt `snapshot`, xin số, trả ETH dư cho `payer` **sau cùng** | `DrawRequested` | `OnlyModule`, `Underpaid`, `RefundFailed` |
| `rawFulfillRandomWords` | Wrapper | Không revert khi wrapper gọi | Ghi số nếu lượt chưa có số và chưa quá 24 giờ | `WordStored` | revert nếu không phải wrapper |
| `processDraws(maxTries)` | Ai cũng được | Có việc để làm | Xử lý theo thứ tự. Trúng thẩm định: `reviewing = true`. Trúng hội đồng: `duties++`. Hỏng: nhả các suất đã giữ. Lượt thẩm định trúng suất bận thì hỏng ngay | `DrawResolved` | `NothingToDo`, kể cả khi `maxTries = 0` |
| `collect(from, amount)` | Module | `from` là người đang gọi module | Thu token, cộng `funds[module]` | `Collected` | `OnlyModule`, `Inexact` |
| `pay`, `burn` | Module | Đủ `funds[module]` | Trừ `funds`; cộng `credit[to]` hoặc chuyển tới `0x…dEaD` | `Credited`, `Burned` | `OnlyModule`; Panic số học khi vượt `funds` |
| `slashReview(seat, amount, to)` | Coordinator | Suất đang `reviewing`, `to` là Coordinator hoặc Court | Trừ phần 200, cộng `funds[to]`, ghi `cutAt` nếu chưa có | `Slashed` | `OnlyModule`; `NothingToDo`; Panic số học khi vượt phần 200 |
| `slashJuror(seat, amount)` | Court | `duties > 0` | Trừ `min(amount, reserve)`, cộng `funds[Court]`, ghi `cutAt` nếu số trừ khác 0, trả về số trừ thật | `Slashed` | `OnlyModule`, `NothingToDo` |
| `release(seat)` | Module | Coordinator: đang `reviewing`. Court: `duties > 0` | Coordinator: `reviewing = false`, `freedAt = t`. Court: `duties--` | `Released` | `OnlyModule`, `NothingToDo` |
| `claim()` | Ai có `credit` | | Trả hết `credit` | `Claimed` | `NothingToDo` |

"Bận" là `reviewing` hoặc `duties > 0`. `snapshot == 0` thì ghi `Failed`, kiểm trước khi chọn. Chọn suất thứ `i`: `live[uint256(keccak256(abi.encode(word, i))) % snapshot]`, `i` từ 0, bỏ suất không hợp lệ. Lượt của Coordinator: suất hợp lệ đầu tiên mà `reviewing` hoặc `freedAt >= requestedAt` thì ghi `Failed`. Lượt của Court không xét hai điều kiện này. `processDraws` dừng giữa chừng được: `tries` và danh sách đã chọn nằm trong storage. Mỗi lần thử một suất, và mỗi lượt bị ghi `Failed` vì hết hạn hoặc `snapshot == 0`, tính là một đơn vị của `maxTries`. Lần thử thứ 256 làm lượt hỏng luôn, không tốn thêm đơn vị nào. Lượt có `snapshot == 0` hỏng ngay, không đợi số.

Module gọi `slashReview`, `slashJuror` hay `release` cho suất không có việc tương ứng thì revert `NothingToDo`. Hai module của v3 không bao giờ làm vậy; đây là lớp chặn thứ hai cho tiền cọc.

Giờ xin của các lượt không bao giờ giảm, nên `topUp` và `withdrawSeat` chỉ cần xem lượt ở đầu hàng đợi, không phải lặp. Gỡ một suất khỏi `live` thì suất đứng **cuối** danh sách chuyển vào chỗ trống. Vì thế chỉ được gỡ khi hàng đợi trống: gỡ lúc khác là đổi người mà một số ngẫu nhiên đã xin trỏ tới. Suất không còn trong `live` có `position = type(uint32).max`. Không dùng 0, vì 0 là một vị trí thật.

`owner` của suất **không bao giờ bị xoá**, kể cả sau khi rút. Nguyên mẫu đầu xoá `owner`, nên người cũ có thể rút, cọc lại bằng cùng ví, rồi ngồi hội đồng của chính milestone đó. Test `test_rejoinedWalletStaysExcluded` tái hiện lỗi này.

### 5.2 MilestoneEscrow

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| constructor | Registry | 1–5 milestone, mỗi cái **≥ 100e6** (`MIN_MILESTONE_AMOUNT`), **tổng ≤ 500e6** (`GOAL <= MAX_GOAL`), work ≥ 1 ngày, tổng ≤ 365 ngày, hạn gọi vốn trong (t, t + 90 ngày] | Ghi điều khoản | | `BadTerms` |
| `contribute(amount)` | Ai cũng được, trừ chủ dự án | Funding, `t <= hạn` | Góp `min(amount, phần còn thiếu)`; đủ thì sang Active và đặt `workDeadline` | `Contributed`, `StateChanged` | `WrongState`, `TooLate`, `Unauthorized`, `Inexact`, `NothingToDo` |
| `onSubmit()` | Coordinator | Working, `t <= workDeadline`. Nếu đang Held với quyết định từ chối thì `_end(Rejected)` trước, rồi mới so `t` với `workDeadline` **đã gia hạn**; nếu bước đó đưa dự án về Refundable thì revert `WrongState`, và lối đi là `finalize` | `attempt++`, `challengedAt = 0`, `stageSince = t`, `approved = false`, sang InReview | `StageChanged`; đè lên một quyết định từ chối thì thêm `AttemptEnded` | `Unauthorized`, `WrongState`, `TooLate` |
| `onDecision(approve)` | Coordinator | InReview, `t <= stageSince + 20 ngày` | `approved = approve`, sang Held, `stageSince = t` | `StageChanged` | như trên |
| `onChallenge()` | Coordinator | Held, chưa từng khiếu nại lần này, trong 3 ngày | Challenged, `challengedAt = t` | `StageChanged` | như trên |
| `onVerdict(upheld)` | Coordinator | Challenged, `t <= challengedAt + 10 ngày` | Xem bảng dưới | `StageChanged`; đóng lần nộp thì `AttemptEnded`, `StageChanged` | như trên |
| `onUndecided()` | Coordinator | InReview hoặc Challenged | `_end(Undecided)` | `AttemptEnded`, `StageChanged` hoặc `StateChanged` | `Unauthorized`, `WrongState` |
| `finalize()` | Ai cũng được | Held, `t > stageSince + 3 ngày` | Đã duyệt: ghi `result[milestone][attempt] = Released`, cộng `creatorCredit`, rồi sang milestone sau với `workDeadline = t + workDuration` của milestone đó, hoặc Completed. Đã từ chối: `_end(Rejected)` | `AttemptEnded`, `StageChanged` hoặc `StateChanged` | `WrongState`, `TooEarly` |
| `expire()` | Ai cũng được | §2.6 | §2.6 | `AttemptEnded`, `StageChanged` hoặc `StateChanged` | `WrongState`, `TooEarly` |
| `withdraw()` | Chủ dự án | `creatorCredit > 0` | Trả hết | `Withdrawn` | `Unauthorized`, `NothingToDo` |
| `refund()` | Người góp | Refundable, còn phần góp | Trả theo tỉ lệ | `Refunded` | `WrongState`, `NothingToDo` |

| `onVerdict` | Giữ | Lật |
|---|---|---|
| Quyết định duyệt | Held, giữ mốc 3 ngày cũ | `_end(ApprovalOverturned)` |
| Quyết định từ chối | `_end(Rejected)` | `_end(RejectionOverturned)` |

`_end(r)`: ghi `result[milestone][attempt] = r`; `strikes++` chỉ khi `r` là `Rejected` hoặc `ApprovalOverturned`. Tới 3 strike hoặc 4 lần nộp thì Refundable, không thì về Working với `workDeadline = max(workDeadline, t + 7 ngày)`. Khi sang milestone mới, `attempt` và `strikes` về 0. **Mọi** đường vào Refundable (hết hạn góp vốn, hết hạn làm việc, 3 strike, 4 lần nộp) đều ghi `refundPool = raised − số đã giải ngân`.

`milestone` và `current` đếm từ 0, `attempt` đếm từ 1. Sau khi Completed, `current` giữ nguyên ở milestone cuối.

Khi dự án sang Completed hoặc Refundable, `stage` về Working mà không có event `StageChanged`: `StateChanged` đã nói đủ. Người đọc event không được chờ thêm `StageChanged`.

### 5.3 ReviewCoordinator

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `openBudget(projectId, creator, milestones)` | Registry | Nhóm có ≥ 8 ví | Thu `80 × milestones` từ chủ dự án | `BudgetOpened` | `Unauthorized`, `PoolTooSmall` |
| `submit(projectId, milestone, hash, uri)` payable | Chủ dự án | Đúng milestone đang làm, hash khác 0, URI 1–256 byte | `onSubmit`, ghi `submittedAt`; có ETH thì xin 1 người, 0 ETH thì để sau | `Submitted` | `UnknownProject`, `Unauthorized`, `BadEvidence`, `WrongState`, `TooLate`, lỗi của `requestDraw` |
| `requestReviewer(projectId, milestone, attempt)` payable | Ai cũng được | Đã nộp, chưa settle, Escrow còn InReview ở lần này, lượt cuối `Failed` hoặc chưa xin, `t <= submittedAt + 14 ngày`; nếu đã từng xin thì thêm `t > requestedAt + 6 ngày` | Ghi `drawPlusOne` (là `Pool.drawCount() + 1`, đọc ngay trước) và `requestedAt` **trước** khi gọi `requestDraw`; xin 1 người, ETH dư về người gọi | `DrawRequested` của Pool | `UnknownProject`, `WrongState`, `TooLate`, `TooEarly`, lỗi của `requestDraw` |
| `decide(projectId, milestone, attempt, decision, reportHash, uri)` | Người được bốc | `decision` khác `None` (không thì `WrongState`), lượt `Found`, chưa quyết, `t <= resolvedAt + 2 ngày`, báo cáo có hash và URI 1–256 byte | `Approved`, `Rejected`: ghi quyết định, gọi `onDecision`. `Unavailable`: xem dưới bảng | `Decided`, thêm `Settled` nếu `Unavailable` | `WrongState`, `Unauthorized`, `TooLate`, `BadEvidence` |
| `settle(projectId, milestone, attempt)` | Ai cũng được | Theo bảng dưới, chưa settle | Trả phí hoặc phạt, nhả suất | `Settled` | `WrongState`, `TooEarly` |
| `closeBudget(projectId)` | Ai cũng được | Dự án đã kết thúc, mọi lần nộp đã settle | Ngân sách còn lại vào `credit` của chủ dự án | `BudgetClosed` | `UnknownProject`; `TooEarly` khi dự án chưa kết thúc hoặc còn lần nộp chưa settle; `WrongState` khi ngân sách bằng 0, kể cả gọi lần hai |
| `onChallenge(projectId, milestone, challenger)` | Court | Quyết định duyệt: khác chủ dự án và khác người thẩm định. Quyết định từ chối: là chủ dự án | `Escrow.onChallenge` | | `UnknownProject`, `Unauthorized`, `WrongState`, `TooLate` của Escrow |
| `onVerdict(projectId, milestone, attempt, verdict)` | Court | | Báo Escrow nếu lần nộp chưa đóng (quá 10 ngày thì báo `Undecided`); lật thì chuyển 200 của người thẩm định sang Court | | `Unauthorized` |

`decide(Unavailable)` đóng lần nộp ngay trong giao dịch đó: ghi quyết định, đánh dấu đã settle, trừ 20 khỏi `budget` và đốt, nhả suất, rồi gọi `Escrow.onUndecided()` nếu `result(milestone, attempt) == None`. Sau đó `settle` revert `WrongState`. Người này vẫn nằm trong danh sách loại của các lần nộp sau.

Mỗi lần nộp lưu ở `attempts(projectId, milestone, attempt)`: `drawPlusOne`, `decision`, `settled`, `challenged`, `verdictIn`, `overturned`, `submittedAt`, `requestedAt`. `onChallenge` đặt `challenged`. `onVerdict` đặt `verdictIn`, và đặt `overturned` khi phán quyết là lật. `settle` chỉ đọc ba cờ này, không hỏi lại Court.

`tag` gửi cho Pool: Coordinator dùng số thứ tự trong mảng `_tags`, mỗi phần tử là `{projectId, milestone, attempt}`; Court dùng `caseId`. Trước mọi lời gọi `onUndecided`, Coordinator kiểm `result(milestone, attempt) == None`, vì `expire()` có thể đã đóng lần nộp.

`settle` theo tình huống:

| Tình huống | Khi nào chạy | Làm gì |
|---|---|---|
| Lượt bốc cuối `Failed` hoặc chưa xin | `t > submittedAt + 14 ngày` | `onUndecided` nếu Escrow chưa đóng |
| Lượt bốc còn chờ | Không chạy | `TooEarly`. Chậm nhất 3 ngày sau khi xin, lượt nào cũng xử lý được thành `Found` hoặc `Failed`, nhưng phải có người gọi `processDraws` (ai cũng gọi được) |
| Có người, không quyết | `t > resolvedAt + 2 ngày` | Phạt 40, đốt, nhả, `onUndecided` |
| Có quyết định, không khiếu nại | Escrow cho `finalize`, hoặc lần đó đã đóng | `finalize` nếu chưa đóng, phí 20, nhả |
| Có khiếu nại | Sau khi Court báo phán quyết | Giữ quyết định duyệt: `finalize` khi đủ 3 ngày. Không bị lật: phí 20. Bị lật: không phí. Luôn nhả |

### 5.4 AppealCourt

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `challenge(projectId, milestone, hash, uri)` payable | §2.4 | Escrow ở Held, trong 3 ngày, dự án có thật | Thu 75, ghi `publicUntil = stageSince + 3 ngày`; có ETH thì ghi `panelCaller = msg.sender` và xin 3 người | `Challenged` | `BadEvidence`, `UnknownProject`, `Inexact`, lỗi của `onChallenge` ở Coordinator và Escrow (gồm `TooLate`), lỗi của `requestDraw` |
| `requestPanel(caseId)` payable | Ai cũng được | Chưa xử, lượt cuối `Failed` hoặc chưa xin, `t <= challengedAt + 3 ngày` | Ghi `panelCaller = msg.sender` (thay người trước nếu có), xin 3 người | `DrawRequested` của Pool | `WrongState`, `TooLate`, lỗi của `requestDraw` |
| `addEvidence(caseId, hash, uri)` | Ai cũng được | Chưa xử xong | Chỉ phát event | `EvidenceAdded` | `WrongState`, `BadEvidence` |
| `commit(caseId, sealed)` | Thành viên | `t <= max(resolvedAt + 2 ngày, publicUntil)`, chưa niêm phong, `sealed` khác 0 (không thì `WrongState`) | Ghi phiếu kín | `Committed` | `NotJuror`, `WrongState`, `TooLate` |
| `reveal(caseId, vote, salt)` | Thành viên | Sau hạn niêm phong, trong 1 ngày. Chưa mở phiếu và vụ chưa xử (không thì `WrongState`). `vote` là 1 hoặc 2 và hash khớp phiếu đã niêm phong (không thì `BadReveal`) | Ghi phiếu | `Revealed` | `NotJuror`, `WrongState`, `TooEarly`, `TooLate`, `BadReveal` |
| `settle(caseId)` | Ai cũng được | Đủ 3 phiếu mở, hoặc hết hạn mở phiếu, hoặc `t > challengedAt + 3 ngày` và lượt cuối `Failed` hoặc chưa từng xin | Cắt người thua, báo Coordinator (để 200 của người thẩm định bị lật về tới Court), rồi mới trả tiền theo §2.5 và nhả suất. `drawPlusOne == 0` thì trả 55 và đốt 20 | `CaseSettled` | `WrongState`, `TooEarly` |

Case lưu `drawPlusOne`, và giá trị 0 nghĩa là chưa xin số. Giá trị này và `panelCaller` phải ghi **trước** khi gọi `requestDraw`, vì hàm đó hoàn ETH dư ở cuối. Nguyên mẫu đầu để người khiếu nại gọi lồng `settle` trong lúc nhận ETH và huỷ một quyết định duyệt mà không mất cọc. Test `test_reenterRefund` tái hiện lỗi này. Contract thật phải có test tương đương.

Court tìm Escrow qua `COORDINATOR.REGISTRY()`, nên không cần giữ địa chỉ Registry riêng.

`caseId` không tồn tại thì mọi hàm **đổi trạng thái** nhận `caseId` revert `WrongState`. Hàm đọc `getCase` và `isExcluded` thì revert bằng Panic (vượt mảng); `voteHash` chỉ tính hash nên không revert. Vụ chưa có lượt bốc `Found` thì `commit` và `reveal` cũng revert `WrongState`.

### 5.5 ProjectRegistry và CredentialNFT

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `createProject(slug, uri, metadataHash, fundingDeadline, terms)` | Ai cũng được | Slug 3–64 byte (chỉ kiểm độ dài), URI 1–256 byte, hash khác 0, `projectId` chưa có, đã `approve` Pool phần ngân sách | Tạo Escrow, mở ngân sách | `ProjectCreated` | `BadSlug` cho slug, `BadEvidence` cho hash và URI, `Exists`, và lỗi của Escrow, Coordinator |
| constructor | Người deploy | Mọi liên kết và hằng số chung khớp (§8.2) | | | `BadBinding` |
| `CredentialNFT.issue(projectId)` | Ai cũng được | Escrow Completed | Như v2 | Như v2 | Như v2 |

`projectId = keccak256(abi.encode(creator, keccak256(bytes(slug))))`, như v2. CredentialNFT v3 giữ luật của v2 (không chuyển được, không quản trị, `tokenId` như cũ). Khác v2 ở bốn chỗ: đọc Escrow theo interface mới; bỏ kiểm `reviewer()` và `CreatorMismatch` vì Registry v3 tự tạo Escrow nên đã bảo đảm; `UnknownProject` kèm `projectId`; câu mô tả trong `tokenURI` nói đúng luật v3. `tokenURI` vẫn là JSON để trần (`data:application/json;utf8,`), không phải Base64. Gọi `issue` lần hai thì revert `ERC721InvalidSender(address(0))` của OpenZeppelin, như v2.

## 6. Interface

```solidity
pragma solidity 0.8.30;

interface IReviewerPool {
    event Staked(address indexed owner, uint256 indexed seat);
    event ToppedUp(uint256 indexed seat, uint256 amount);
    event ExitRequested(uint256 indexed seat);
    event Withdrawn(uint256 indexed seat, uint256 amount);
    event Pruned(uint256 indexed seat);
    event DrawRequested(uint256 indexed draw, uint256 indexed requestId, address module, uint256 tag, uint32 snapshot);
    event WordStored(uint256 indexed draw);
    event DrawResolved(uint256 indexed draw, Status status);
    event Collected(address indexed module, address indexed from, uint256 amount);
    event Burned(address indexed module, uint256 amount);
    event Slashed(uint256 indexed seat, uint256 amount);
    event Released(uint256 indexed seat, address indexed module);
    event Credited(address indexed to, uint256 amount);
    event Claimed(address indexed to, uint256 amount);

    enum Status { Waiting, Found, Failed }
    struct Seat {
        address owner; uint64 maturesAt; uint32 position;
        uint96 balance; uint96 reserve; uint32 duties; bool reviewing;
        uint64 exitAt; uint64 freedAt; uint64 cutAt;
    }

    function stake() external returns (uint256 seat);
    function topUp(uint256 seat) external;
    function requestExit(uint256 seat) external;
    function withdrawSeat(uint256 seat) external;
    function prune(uint256 seat) external;
    function claim() external;
    function processDraws(uint256 maxTries) external;
    function requestDraw(uint256 tag, uint8 count, address payer) external payable returns (uint256 draw);
    function collect(address from, uint256 amount) external;
    function pay(address to, uint256 amount) external;
    function burn(uint256 amount) external;
    function slashReview(uint256 seat, uint96 amount, address to) external;
    function slashJuror(uint256 seat, uint96 amount) external returns (uint96 taken);
    function release(uint256 seat) external;
    function drawResult(uint256 draw) external view returns (Status status, uint64 resolvedAt, uint32[] memory seats);
    function requestPrice(uint256 gasPriceWei) external view returns (uint256);
    function seat(uint256 id) external view returns (Seat memory);
    function seatOwner(uint256 id) external view returns (address);
    function activeSeat(address wallet) external view returns (bool found, uint256 id);
    function walletCount() external view returns (uint256);
    function liveSeats() external view returns (uint256);
    function head() external view returns (uint256);
    function drawCount() external view returns (uint256);
    function funds(address module) external view returns (uint256);
    function credit(address wallet) external view returns (uint256);
}

interface IDrawModule {
    function isExcluded(uint256 tag, address wallet) external view returns (bool);
}

interface IMilestoneEscrow {
    enum ProjectState { Funding, Active, Refundable, Completed }
    enum Stage { Working, InReview, Held, Challenged }
    enum Result { None, Released, Rejected, ApprovalOverturned, RejectionOverturned, Undecided }
    struct Terms { uint128 amount; uint64 workDuration; }

    event Contributed(address indexed from, uint256 amount);
    event StageChanged(uint256 indexed milestone, uint256 attempt, Stage stage);
    event AttemptEnded(uint256 indexed milestone, uint256 attempt, Result result);
    event StateChanged(ProjectState state);
    event Withdrawn(uint256 amount);
    event Refunded(address indexed to, uint256 amount);

    function contribute(uint256 amount) external;
    function onSubmit() external;
    function onDecision(bool approve) external;
    function onChallenge() external;
    function onVerdict(bool upheld) external;
    function onUndecided() external;
    function finalize() external;
    function expire() external;
    function withdraw() external;
    function refund() external;
    function state() external view returns (ProjectState);
    function stage() external view returns (Stage);
    function approved() external view returns (bool);
    function current() external view returns (uint8);
    function attempt() external view returns (uint8);
    function strikes() external view returns (uint8);
    function workDeadline() external view returns (uint64);
    function stageSince() external view returns (uint64);
    function challengedAt() external view returns (uint64);
    function result(uint256 milestone, uint256 attempt) external view returns (Result);
    function contributionOf(address wallet) external view returns (uint256);
    function terms(uint256 milestone) external view returns (Terms memory);
    function milestoneCount() external view returns (uint256);
}

interface IReviewCoordinator is IDrawModule {
    enum Decision { None, Approved, Rejected, Unavailable }
    enum Verdict { Undecided, Upheld, Overturned }

    event BudgetOpened(bytes32 indexed projectId, uint256 amount);
    event BudgetClosed(bytes32 indexed projectId, uint256 amount);
    event Submitted(bytes32 indexed projectId, uint256 indexed milestone, uint256 attempt, bytes32 evidenceHash, string uri);
    event Decided(bytes32 indexed projectId, uint256 indexed milestone, uint256 attempt, address reviewer, Decision decision, bytes32 reportHash, string uri);
    event Settled(bytes32 indexed projectId, uint256 indexed milestone, uint256 attempt);

    function openBudget(bytes32 projectId, address creator, uint256 milestones) external;
    function submit(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri) external payable;
    function requestReviewer(bytes32 projectId, uint256 milestone, uint256 attempt) external payable;
    function decide(bytes32 projectId, uint256 milestone, uint256 attempt, Decision decision, bytes32 reportHash, string calldata uri) external;
    function settle(bytes32 projectId, uint256 milestone, uint256 attempt) external;
    function closeBudget(bytes32 projectId) external;
    function onChallenge(bytes32 projectId, uint256 milestone, address challenger) external returns (uint256 attempt);
    function onVerdict(bytes32 projectId, uint256 milestone, uint256 attempt, Verdict verdict) external;
    function reviewerOf(bytes32 projectId, uint256 milestone, uint256 attempt) external view returns (address);
    function isParty(bytes32 projectId, uint256 milestone, uint256 attempt, address wallet) external view returns (bool);
    function budget(bytes32 projectId) external view returns (uint256);
    function openAttempts(bytes32 projectId) external view returns (uint256);
    function attempts(bytes32 projectId, uint256 milestone, uint256 attempt) external view returns (
        uint32 drawPlusOne, Decision decision, bool settled, bool challenged,
        bool verdictIn, bool overturned, uint64 submittedAt, uint64 requestedAt
    );
}

interface IAppealCourt is IDrawModule {
    struct Case {
        bytes32 projectId; address challenger; uint32 drawPlusOne; uint8 milestone; uint8 attempt; uint8 reveals;
        bool settled; uint64 challengedAt; uint64 publicUntil; address panelCaller; bytes32[3] sealedVotes; uint8[3] votes;
    }

    event Challenged(uint256 indexed caseId, bytes32 indexed projectId, uint256 milestone, uint256 attempt, address challenger, bytes32 hash, string uri);
    event EvidenceAdded(uint256 indexed caseId, address indexed from, bytes32 hash, string uri);
    event Committed(uint256 indexed caseId, address indexed juror);
    event Revealed(uint256 indexed caseId, address indexed juror, uint8 vote);
    event CaseSettled(uint256 indexed caseId, uint8 verdict); // 0 Undecided, 1 Upheld, 2 Overturned

    function challenge(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri) external payable returns (uint256 caseId);
    function requestPanel(uint256 caseId) external payable;
    function addEvidence(uint256 caseId, bytes32 hash, string calldata uri) external;
    function commit(uint256 caseId, bytes32 sealedVote) external;
    function reveal(uint256 caseId, uint8 vote, bytes32 salt) external;
    function settle(uint256 caseId) external;
    function voteHash(uint256 caseId, address juror, uint8 vote, bytes32 salt) external view returns (bytes32);
    function getCase(uint256 caseId) external view returns (Case memory);
}

interface IProjectRegistry {
    event ProjectCreated(bytes32 indexed projectId, address indexed creator, address escrow, string slug, string metadataURI, bytes32 metadataHash);

    function createProject(string calldata slug, string calldata uri, bytes32 metadataHash, uint64 fundingDeadline, IMilestoneEscrow.Terms[] calldata terms)
        external returns (bytes32 projectId, address escrow);
    function escrowOf(bytes32 projectId) external view returns (address);
    function projectOf(address escrow) external view returns (bytes32);
}
```

Interface trong `contracts/src/v3/interfaces/` có thêm, không bớt: khai báo lỗi, hàm đọc cho mọi hằng số ở §4, `Coordinator.BUDGET_PER_MILESTONE`, và bốn hàm đọc `Escrow.raised`, `Escrow.creatorCredit`, `Escrow.refundPool`, `Court.caseCount`. Pool còn có `getBalance()`, `getLinkToken()` và lỗi `OnlyVRFWrapperCanFulfill` thừa hưởng từ Chainlink. Tham số `seat` tên là `seatId`, vì trùng tên với hàm `seat`.

Tham số constructor, theo thứ tự: Pool `(token, wrapper, coordinator, court)`; Coordinator `(pool, registry, court)`; Court `(pool, coordinator)`; Registry `(token, wrapper, pool, coordinator, court)`; Escrow `(creator, coordinator, token, fundingDeadline, terms)`; CredentialNFT `(coordinator)`.

Biến bất biến công khai: Pool `TOKEN`, `COORDINATOR`, `COURT`, `i_vrfV2PlusWrapper`; Escrow `CREATOR`, `COORDINATOR`, `TOKEN`, `GOAL`, `FUNDING_DEADLINE`; Coordinator `POOL`, `REGISTRY`, `COURT`; Court `POOL`, `COORDINATOR`; Registry `COORDINATOR`, `TOKEN`.

## 7. Bất biến và kế hoạch test

| # | Bất biến |
|---|---|
| I1 | Số dư token của Escrow ≥ `creatorCredit + refundPool` khi đã kết thúc, và ≥ `raised − đã giải ngân + creatorCredit` khi đang chạy |
| I2 | Số dư token của Pool ≥ tổng (`balance + reserve`) của mọi suất + `funds[Coordinator]` + `funds[Court]` + tổng `credit`. Bằng nhau nếu không ai gửi nhầm token |
| I3 | Giữa hai giao dịch, `funds[Court]` bằng 75 × số vụ chưa xử, và `funds[Coordinator]` bằng tổng `budget` |
| I4 | `creatorCredit` chỉ tăng qua `finalize()`, khi `approved == true`, sau hơn 3 ngày kể từ quyết định duyệt của đúng lần nộp đó. Không phán quyết nào tự làm tăng nó |
| I5 | Kết quả của một lần nộp ghi đúng một lần. `Rejected`, `ApprovalOverturned`, `RejectionOverturned`, `Undecided` không bao giờ đổi thành `Released` |
| I6 | Mỗi milestone giải ngân tối đa một lần; `Σ giải ngân + Σ hoàn = raised` khi rút hết |
| I7 | Người trong một lượt bốc là các ví khác nhau, không phải chủ dự án, người góp, người khiếu nại, người gọi hội đồng của lượt đó, hay người đã thẩm định milestone đó |
| I8 | Với cùng số ngẫu nhiên, mọi thao tác của chủ suất sau `requestedAt` và mọi cách chia bước không đổi kết quả |
| I9 | Suất `reviewing` thuộc đúng một lần nộp chưa settle. `duties` bằng số vụ chưa xử (kể cả lượt đang bốc dở) có suất đó. Ngồi hội đồng không bao giờ làm giảm phần 200, thẩm định không bao giờ làm giảm phần 40 |
| I10 | Từ mọi trạng thái, chỉ tua thời gian và gọi các hàm "ai cũng gọi được" thì dự án kết thúc trong hạn §2.6, kể cả khi wrapper luôn revert |
| I11 | Ở mỗi giây, không có hai hàm cho **hai kết quả khác nhau** cùng chạy được, trừ khi cả hai thuộc quyền của một người. Hai hàm cho cùng kết quả được phép chồng nhau (§2.6) |
| I12 | Mỗi lần nộp settle đúng một lần, mỗi vụ xử đúng một lần, và ngân sách không bao giờ âm |
| I13 | Mỗi ví có tối đa một suất chưa xin rút; `walletCount` bằng số ví đó; hai suất của một ví không bao giờ cùng đủ điều kiện cho một lượt bốc |
| I14 | `Unavailable` không tăng `strikes`, không đổi `balance` hay `reserve` của suất nào, và trừ đúng 20 khỏi ngân sách |
| I15 | Trong **mỗi lượt bốc**, khoá suất không làm tăng cơ hội của ai: với cùng số ngẫu nhiên, người được bốc thẩm định hoặc là người sẽ được bốc khi không suất nào bận, hoặc lượt hỏng. Một lần nộp có tối đa 3 lượt bốc |
| I16 | `panelCaller` là người đã xin lượt bốc sau cùng của vụ, và bằng 0 đúng khi `drawPlusOne == 0`. Vụ bị lật cộng đúng 75 cho người khiếu nại và đúng 40 cho `panelCaller`; mọi kết quả khác không cộng gì cho `panelCaller` với tư cách đó |
| I17 | Từ `stake` hoặc `topUp` gần nhất tới lúc `withdrawSeat` của một suất luôn đủ 7 ngày. Suất đã xin rút, không bận, hàng đợi đã xử lý xong thì rút được từ `maturesAt` trở đi |

- **Unit:** mọi dòng của bảng §2.5, §2.6, §5, ở `hạn` và `hạn + 1`; các quan hệ hằng số giữa contract ở §4.
- **Fuzz:** tổ hợp phiếu, phần dự phòng còn 0 tới 40, thứ tự vào ra nhóm, cỡ bước `processDraws`.
- **Invariant:** handler với nhiều dự án và nhiều ví. Bật `fail_on_revert` cho nhóm hàm luôn phải chạy được.
- **Fork:** wrapper thật trên Sepolia. Lặp lại test gas callback, vì mock không phát hiện được lỗi thiếu gas. Không dùng ví mặc định của Anvil trên fork: các địa chỉ đó đã gắn code EIP-7702 trên Sepolia nên ETH hoàn về bị chuyển đi mất.
- **Tấn công:** gọi lồng lúc hoàn ETH, số tới trễ, số giả, token gửi nhầm, Escrow tự deploy, và mỗi dòng "đã sửa" ở §10.2. Gồm cả: `snapshot == 0`, `S = 3`, trả 75 khi lượt bốc hội đồng hỏng nhưng 55 khi chưa ai xin, và `topUp` khi hàng đợi còn lượt xin trước hoặc sau `cutAt`.
- **Phủ nhánh:** từ 95% cho mỗi contract v3, đo riêng từng file `src`. Nhánh không tới được phải ghi `file:dòng` và lý do. Dự kiến gồm: `Inexact` (MockUSDC luôn chuyển đủ; phủ bằng token giả) và `words.length == 0`. Số gốc v2: Escrow 87,84%, Coordinator 86,96%, Staking 89,29%.
- **Luật mới (C-1, M-1):** người gọi khác người khiếu nại ở cả ba kết quả, người gọi sau thay người trước, người gọi có suất không bao giờ ngồi hội đồng của vụ đó; rút cọc ở `maturesAt − 1` và `maturesAt`, sau `stake` và sau `topUp`.
- **Công cụ:** Slither chạy trong CI, có phát hiện mức High là đỏ. Halmos chạy tay (xem [DEVELOPMENT](DEVELOPMENT.md)). CI chạy `v3_economics.py --check`.

## 8. Triển khai

### 8.1 Giữ và thay

| Contract | v3 |
|---|---|
| `MockUSDC`, 6 contract Phase 5 | Giữ nguyên địa chỉ và source, kể cả pragma |
| `ProjectRegistry`, `ReviewCoordinator`, `MilestoneEscrow`, `CredentialNFT` | Viết lại và deploy mới |
| `ReviewerStaking` | Thay bằng `ReviewerPool` |
| `AppealCourt` | Mới |
| `V2CoreDeployment`, `IERC20`, `SafeTransferLib`, `ReentrancyGuard` tự viết | Contract v3 không dùng. File còn được Phase 5 hay MockUSDC import thì **không được xoá hay sửa** |

Contract v3 dùng OpenZeppelin v5.7.0 đã ghim. Bộ hiện có thiếu `ReentrancyGuard.sol`: prompt 2 thêm file đó từ đúng commit đang ghim và cập nhật `SOURCE.json`. File Chainlink `VRFV2PlusWrapperConsumerBase.sol`, `VRFV2PlusClient.sol` và interface đi kèm lấy từ `smartcontractkit/chainlink-evm`, ghim commit và SHA-256 theo cùng cách.

### 8.2 Cách deploy

| Phương án | Vấn đề |
|---|---|
| Một giao dịch như `V2CoreDeployment` | Bốn initcode cộng lại 51.020 byte, chưa tính contract gộp đã vượt giới hạn 49.152 |
| Factory CREATE2 nhiều bước | Thêm một contract phải kiểm |
| **5 giao dịch riêng từ một ví, địa chỉ tính trước theo nonce** | Dừng giữa chừng thì phải làm lại từ đầu |

Thứ tự với nonce `n`: Pool (`n`), Coordinator (`n+1`), Court (`n+2`), Registry (`n+3`), CredentialNFT (`n+4`). Constructor của Registry đọc và so cả bộ: token, wrapper, Pool, Coordinator, Court trỏ đúng nhau và trỏ đúng Registry, cùng các hằng số dùng chung (§4). Sai một chỗ thì Registry không tồn tại. Khi đó Coordinator từ chối mọi lời gọi, nên không ai mất tiền dự án. Giao dịch lạ chen vào làm lệch nonce cũng dẫn tới kết quả này.

Trước khi Registry có thật, giao diện và manifest không công bố địa chỉ Pool, để không ai cọc sớm. Ai lỡ cọc vẫn rút được sau 7 ngày, vì `requestExit` và `withdrawSeat` không cần Coordinator.

**Trần gas mỗi giao dịch.** EIP-7825 đặt trần 16.777.216 gas, và Pool, Coordinator, Court đều vượt con số đó. Đã hỏi `eth_estimateGas` và `eth_call` ngày 26/12/2026 với bytecode thật, ví deploy thật và nonce thật, trên 2 RPC công khai (PublicNode, Tenderly) bằng [check_deploy_gas.py](../contracts/script/v3/check_deploy_gas.py). Hai nơi trả về cùng số, **không giao dịch nào bị chặn**:

| Giao dịch | `eth_estimateGas` | Gas limit nên đặt (× 1,3) |
|---|---|---|
| ReviewerPool | 21.310.870 | 27.704.131 |
| ReviewCoordinator | 19.422.878 | 25.249.741 |
| AppealCourt | 17.555.140 | 22.821.682 |
| ProjectRegistry | 16.557.125 | 21.524.262 |
| CredentialNFT | 11.194.332 | 14.552.631 |
| **Tổng** | **86.040.345** | |

Script deploy và công cụ đo đều từ chối chạy nếu chain id, địa chỉ token, địa chỉ wrapper hoặc code hash của chúng khác bảng đã ghim ở [v3-dependencies.json](../contracts/deployments/v3-dependencies.json). Bảng này lấy từ chain qua 2 RPC và từ docs.chain.link.

Phép thử đối chứng: tính nonce lệch đi thì node từ chối giao dịch Registry với `BadBinding()`.

Trên fork, phần thực thi suy ra được của mỗi giao dịch nhiều nhất là 260.470 gas, tức 1,6% của trần; phần còn lại là gas ghi state, được Sepolia đếm riêng. Đây là số suy ra: node chỉ trả tổng.

Giới hạn của cách đo: bốn giao dịch sau phụ thuộc contract trước đó, nên phép đo giả lập code ở địa chỉ dự kiến với storage trống, từng giao dịch một. Trên RPC thật chưa giao dịch nào được gửi. Luật gas của Sepolia có thể đổi, nên công cụ ở prompt 5 phải đo lại ngay trước mỗi lần ký.

### 8.3 Build lại v2 sau v3

Làm như v1: tag `v2.1.0` giữ source v2. `check:sepolia-bytecode` thêm một worktree tạm ở tag `v2.1.0`, build và so với [v2-bytecode.json](../contracts/deployments/v2-bytecode.json) và chain. Các test đang ghim artifact v2 vào `contracts/out` phải chuyển sang file bytecode đã lưu. MockUSDC và Phase 5 vẫn build từ `main`.

## 9. Mô phỏng kinh tế

**Kiểm mô phỏng.** Công thức `3p² − 2p³` ở `p = 0,2` là 0,104; mô phỏng ra 0,1044 với 200.000 lượt. Cách tính chính xác (quy hoạch động trên mọi trạng thái của milestone) và sổ cái Monte Carlo khớp trong 4 sai số chuẩn. Sổ cái từng lượt luôn cân.

**Giả định, không phải số đo:** người trung thực nhầm 5%; công thẩm định 3, công thành viên 2, công khiếu nại 2, phí VRF 1; 80% khiếu nại là đúng. Kẻ gian chọn nước đi tốt nhất ở mỗi bước, kể cả bỏ cuộc và chọn cách chia phiếu có lợi nhất cho các thành viên hội đồng của mình.

### 9.1 Cọc cố định 100 bảo vệ tới đâu

Không nhầm lẫn, luôn có người khiếu nại, không thưởng: ngưỡng hoà vốn là 3.471 ở `p = 10%`, **861** ở 20%, 363 ở 30%. Khớp ước tính 860 của đề bài.

| Cách | Kết quả | |
|---|---|---|
| Cọc tăng theo milestone | Milestone 5.000 cần cọc 1.600. Trong 60 ví giả định chỉ 6 ví đủ tiền, nên phần của kẻ gian trong nhóm đủ điều kiện từ 20% lên 41% và chúng lời 1.261 | Bỏ |
| **Đặt trần giá trị** | Suất 200 bảo vệ một lần duyệt tới 995 ở 20%, 680 ở 25%, 486 ở 30% (luôn có người khiếu nại; ở 95% là 848, 606, 436) | **Chọn, trần 500 cho cả dự án** |
| Kết hợp hai mức cọc | Chia nhóm làm hai, mỗi nhóm ít người hơn, bốc dễ hỏng hơn | Bỏ cho v3 |

**Vì sao trần tính cho cả dự án.** Người góp phần lớn vốn mà có suất trong nhóm thì có lời khi phá milestone đầu: họ lấy lại toàn bộ phần còn lại, không chỉ phần của milestone đó. Bảng dưới là lời **vượt** thẩm định trung thực, theo số tiền được hoàn, ở góc xấu nhất của vùng công bố, một dự án bị nhắm:

| Nhóm (ví của kẻ gian / tổng), phần suất bận | Hoàn 500 | 1.000 | 1.500 | 2.500 |
|---|---|---|---|---|
| 1 / 8, 0% và 30% | 0,8 và 3,5 | 41 và 319 | 530 và 819 | 1.530 và 1.819 |
| 2 / 12, 0% và 30% | 0,9 và 1,8 | 9 và 104 | 205 và 592 | 1.205 và 1.592 |
| 4 / 20, 0% và 30% | 1,3 và 2,2 | 4 và 23 | 30 và 197 | 570 và 1.147 |
| 8 / 40, 0% và 30% | 1,4 và 2,3 | 6 và 15 | 13 và 35 | 42 và 217 |

| Phương án | Được | Mất |
|---|---|---|
| Trần 500 cho mỗi milestone, tối đa 5 (luật cũ) | Dự án tới 2.500 | Chỉ an toàn khi nhóm rất lớn và ít việc |
| Milestone hỏng chỉ hoàn phần của nó, dự án đi tiếp | Dự án tới 2.500 | Milestone sau thường dựa vào milestone trước. Người góp vốn bị giữ tiền trong một dự án đã hỏng |
| **Trần 500 cho cả dự án** | Một điều kiện, kiểm lúc tạo | Dự án nhỏ. Chia 5 milestone 100 thì phí 20 là 20% mỗi milestone. Giao diện gợi ý sẵn 2 milestone và hiện rủi ro khi chọn nhiều hơn (§9.3) |

### 9.2 Lời lỗ kỳ vọng của bốn vai

Đơn vị mUSDC mỗi việc; với chủ dự án là dự án một milestone 500.

| Vai | Hành vi | `p` = 20% | 25% | 30% |
|---|---|---|---|---|
| Thẩm định | **Trung thực** | 6,60 | 5,32 | 3,87 |
| | Luôn duyệt | −21,57 | −22,68 | −23,92 |
| | Luôn từ chối | −146,26 | −146,64 | −147,05 |
| | Im lặng | −40 | −40 | −40 |
| Hội đồng | **Trung thực** | 10,07 | 9,36 | 8,49 |
| | Bỏ phiếu bừa | 3,88 | 4,67 | 5,30 |
| | Luôn lật | 9,34 | 9,13 | 8,76 |
| | Bênh kẻ gian | −5,22 | −2,77 | −0,48 |
| | Im lặng | −40 | −40 | −40 |
| Khiếu nại | **Đúng** | 20,31 | 13,95 | 6,93 |
| | Phá đám | −61,31 | −54,95 | −47,93 |
| Chủ dự án | **Làm thật** (chi phí 70%) | 133,24 | 129,76 | 123,11 |
| | Nộp rác, không có suất | −17,87 | −17,87 | −17,87 |
| | Gian, có suất trong nhóm | −11,61 | −10,00 | −2,56 |

Trung thực là lựa chọn tốt nhất ở `p ≤ 25%`. Hai chỗ yếu: "luôn lật" gần bằng trung thực và vượt ở 30%, vì giả định 80% khiếu nại là đúng; "bỏ phiếu bừa" vẫn dương nhưng kém trung thực.

### 9.3 Cả ván: vùng an toàn và không an toàn

Lời của chủ dự án gian trên một milestone 500, chơi tối ưu qua mọi lần nộp. Cột là khả năng có người khiếu nại một quyết định duyệt gian.

| `p` | 100% | 95% | 90% | 80% |
|---|---|---|---|---|
| 0% | −16,9 | −16,9 | −16,4 | −14,1 |
| 10% | −14,5 | −14,5 | −14,0 | −11,9 |
| 20% | −11,6 | −11,6 | −10,9 | −4,5 |
| 25% | −10,1 | **−10,0** | −8,7 | **+22,4** |
| 30% | −7,5 | −2,6 | **+19,0** | +71,6 |
| 40% | +103,3 | +126,8 | +149,5 | +192,0 |

Tỉ lệ suất lớn nhất mà gian lận còn lỗ:

| Hội đồng và người thẩm định nhầm | 100% | 95% | 90% | 80% | Phá hoại không đáng làm, ở 95% (chú thích dưới) |
|---|---|---|---|---|---|
| 0% | 35,5% | 34,1% | 31,9% | 26,9% | 31,1% |
| 5% | 32,5% | **30,8%** | 28,3% | 22,4% | 25,4% |
| 10% | 27,1% | 25,4% | 22,4% | 14,9% | 13,3% |
| 20% | 1,3% | 1,3% | 0% | 0% | 1,0% |

"Không đáng làm" nghĩa là lời của kẻ phá hoại không vượt quá 1 mUSDC so với phí mà cùng số suất đó kiếm được khi thẩm định trung thực.

Giá trị milestone lớn nhất mà **một lần duyệt gian** còn lỗ (chặt hơn bảng cả ván, vì không tính chi phí các lần thua):

| `p` | 100% | 95% | 90% | 80% | 50% |
|---|---|---|---|---|---|
| 0% | 21.939 | 3.310 | 1.675 | 771 | 197 |
| 10% | 2.735 | 1.727 | 1.126 | 617 | 179 |
| 20% | 995 | 848 | 655 | 425 | 147 |
| 25% | 680 | 606 | 492 | 340 | 128 |
| 30% | 486 | 436 | 368 | 268 | 109 |
| 40% | 252 | 223 | 197 | 155 | 71 |

- **Vùng công bố an toàn**, khi thoả tất cả: kẻ gian giữ ≤ 20% số suất đủ điều kiện; khả năng có người khiếu nại ≥ 95%, tức là bằng chứng phải **tải được trong cả 3 ngày công khai**; nhầm ≤ 5%, kể cả ở dự án giả của kẻ gian; thành viên hội đồng trung thực im lặng ≤ 10%; người thẩm định trung thực im lặng ≤ 5%; dự án ≤ 500 có **một milestone**, hoặc **hai milestone mà cái sau không lớn hơn cái trước**; nhóm từ 8 tới 60 ví; ≤ 30% số suất trung thực đang bận vì dự án của người khác (nhóm 8–11 ví: ≤ 20%); số dự án bị nhắm cùng lúc trong **bảng giới hạn** dưới đây, tra theo **cách đọc bảng** ghi ngay dưới bảng; Chainlink không thông đồng; người được bốc không nhận hối lộ. **Thêm sau review, chờ Owner duyệt (D28):** người khiếu nại trả phí gọi hội đồng ngay trong giao dịch khiếu nại; và khi một vụ chưa có hội đồng thì khả năng có người ngoài gọi trong 3 ngày là ≥ 50%. Các hằng số được chọn ở `p = 25%`, chặt hơn vùng công bố.
- **Khi kẻ gian phản ứng với khiếu nại thật (C-1).** Kẻ gian thấy khiếu nại đang chờ thì chen trước bằng ví phụ. Một lần duyệt gian, milestone 500, `p = 20%`, khả năng bị khiếu nại 95%:

| Khả năng có người ngoài gọi hội đồng | 0% | 25% | 50% | 75% | 90% | 100% |
|---|---|---|---|---|---|---|
| Chen trước với 0 ETH rồi chờ | **+6,0** | −6,3 | −18,6 | −31,0 | −38,4 | −43,3 |
| Như trên, chen được một nửa số lần | −29,7 | −37,9 | −46,1 | −54,3 | −59,2 | −62,5 |
| Nước tốt nhất, thêm 10% thành viên im lặng | **+6,0** | −2,8 | −11,6 | −20,4 | −25,6 | −29,2 |
| Người thẩm định duyệt bừa mọi thứ, mỗi việc | **+16,2** | +8,6 | +1,1 | −6,5 | −11,0 | −14,1 |

  Không chen thì một lần duyệt gian lỗ 65,4 và người duyệt bừa lỗ 21,6. Chen rồi **tự gọi** hội đồng thì lỗ 43,3. Người thẩm định trung thực lời 6,6.
  - **Luật mới không tự đổi các con số trong một cột, nếu kẻ gian luôn chen được**: khi thấy người ngoài sắp gọi, chúng gọi trước và vẫn lấy lại 40. Luật mới đổi **cột nào xảy ra**. Trước đây người ngoài gọi hội đồng thì lỗ 1 phí VRF. Nay gọi cho một quyết định duyệt sai lời 38,7 / 36,7 / 33,2 / 31,0 ở `p` = 0 / 10 / 20 / 25%, mà không phải đặt cọc 75. Đó là lời **khi gọi được**. Nếu kẻ gian chen trước lượt gọi với khả năng `f` thì người ngoài lời trung bình khoảng (1 − `f`) lần số đó: 16,6 ở `f` = 50%, và chỉ mất gas ở `f` = 100%. Vì vậy phần thưởng không tự bảo đảm mức "≥ 50% có người gọi". Dù vậy, một lượt gọi bị chen vẫn có ích, vì chính kẻ gian phải mở hội đồng.
  - **Cần khả năng gọi bao nhiêu:** từ 17% thì một lần duyệt gian lỗ (ở `p = 20%`, thành viên im lặng 10%); từ 32% thì thẩm định trung thực hơn duyệt bừa. Vùng công bố lấy 50%.
  - **Cả ván gian lận vẫn lỗ kể cả khi không ai gọi**: −9,6 ở `p = 20%`, và −9,2 ở góc xấu nhất của vùng công bố. Tỉ lệ suất lớn nhất còn lỗ giảm từ 30,8% xuống **29,9%** ở 95% bị khiếu nại, từ 28,3% xuống 26,6–27,0% ở 90%, và từ 22,4% xuống 12,4% (không ai gọi) tới 20,2% (luôn có người gọi) ở 80%.
  - **Khiếu nại thật gửi 0 ETH thì kẻ gian gọi trước để lấy 40.** Nếu chủ dự án luôn khiếu nại một quyết định từ chối bằng 0 ETH, lời của kẻ phá hoại ở `p = 20%` tăng từ 0,7 lên 2,2 (luôn có người gọi) tới 5,5 (không ai gọi). Mức sau vượt mức 3. Trong đó luật cũ đã là 3,5 khi không ai gọi; luật mới thêm 2,0. Vì vậy vùng công bố đòi trả phí ngay trong giao dịch khiếu nại. Khi lượt bốc đó hỏng vì Chainlink thì lượt gọi lại vẫn cướp được.
  - **Người gọi là người giữ suất trung thực** thì không ngồi hội đồng, nên phần của kẻ gian nhích lên. Khả năng chúng chiếm đa số khi loại thêm 0 / 1 / 2 người: nhóm 2/12 là 4,5 / 5,5 / 6,7%, nhóm 4/20 là 8,8 / 9,7 / 10,8%, nhóm 12/60 là 9,9 / 10,2 / 10,6%. Vẫn quanh mức 10,4% mà các bảng dùng cho `p = 20%`.
- **Không an toàn:** `p` từ khoảng 31% (gian lận có lời) và từ khoảng 25% (phá hoại bắt đầu hơn thẩm định trung thực quá 1 mUSDC); ít người theo dõi (ở `p = 25%`, khả năng khiếu nại 80% là gian lận đã lời 22,4); ở `p = 25%`, hội đồng im lặng từ khoảng 15% thì một lần duyệt gian có lời; nhầm 20% thì gần như không còn vùng an toàn; nhóm nhỏ (8 suất có 3 của kẻ gian: 37,1% chiếm đa số một hội đồng).
- **Thêm suất ồ ạt:** nhóm 20 suất trung thực thêm 5 suất gian (cọc 1.200) thì gian lận vẫn lỗ 11,6; thêm 10 suất (2.400) thì lời 32,2; thêm 20 suất (4.800) thì lời 290,5.
- **Khoá người trung thực bằng dự án giả:** lời của kẻ phá hoại khi khoá tối ưu, theo số dự án 500 bị nhắm **cùng lúc** (mỗi dự án chỉ có một milestone đang chạy):

| Nhóm (ví của kẻ gian / tổng) | Không khoá | 1 | 2 | 3 | 5 | 10 |
|---|---|---|---|---|---|---|
| 1 / 8 | 2,9 | 2,9 | 5,7 | 120,6 | 272,3 | 386,2 |
| 2 / 12 | 3,8 | 3,8 | 4,2 | 17,5 | 196,1 | 348,1 |
| 4 / 20 | 4,6 | 4,6 | 4,6 | 5,0 | 46,9 | 273,5 |
| 8 / 40 | 4,6 | 4,6 | 4,6 | 4,6 | 4,8 | 57,4 |
| 4 / 16 (25%) | 5,9 | 5,9 | 6,0 | 18,2 | 178,8 | 339,4 |

  Đơn vị là lời trên mỗi dự án bị nhắm. Bảng này tính khi không ai im lặng, nhóm không có việc khác và mỗi lần khoá tốn đúng 20, nên nó đẹp hơn thực tế. Vùng công bố dùng bảng giới hạn ngay dưới.
- **Bảng giới hạn: số dự án 500 bị nhắm cùng lúc mà cơ chế còn chịu được**, khi mọi điều kiện khác đều ở mức xấu nhất của vùng công bố cùng một lúc (thành viên im lặng 10%, thẩm định im lặng 5%, khiếu nại 95%, nhầm 5%, `p ≤ 20%`). Cột là phần suất trung thực đang bận vì dự án của người khác; suất do chính kẻ gian khoá đã tính riêng.

| Tổng số ví trong nhóm | 0% bận | 10% | 20% | 30% |
|---|---|---|---|---|
| 8–11 | 1 | 1 | 1 | **0** |
| 12–19 | 1 | 1 | 1 | 1 |
| 20–24 | 2 | 2 | 2 | 1 |
| 25–39 | 3 | 3 | 2 | 2 |
| 40–60 | 5 | 4 | 3 | 2 |

  "Chịu được" nghĩa là mỗi dự án bị nhắm cho kẻ phá hoại lời không quá **3 mUSDC** (0,6% của 500) so với phí mà cùng số suất đó kiếm được khi thẩm định trung thực. Script quét mọi cỡ nhóm từ 8 tới 60 ví và mọi số ví gian tới 20%. Mức 3 là một lựa chọn, không phải một ngưỡng tự nhiên.
  - **Cách đọc bảng (bắt buộc).** (1) Cộng `(m − 1) / số ví trung thực` vào phần bận, với `m` là số dự án bị nhắm. (2) Kết quả nằm giữa hai cột thì **làm tròn lên** cột sau. (3) Trên 30% là **ngoài vùng**. (4) Dự án **hai milestone** ở cột 30% thì chỉ tính **1** dự án bị nhắm, kể cả khi ô ghi 2. Script kiểm cả bốn bước.
  - Số đếm là của **cả nhóm**: nhiều kẻ gian khác nhau thì cộng số suất và số dự án của họ lại.
  - Bảng này tính một lần khoá giá **17**, còn các bảng khác tính 20. Kẻ gian để bằng chứng dở trong dự án giả: 5% người thẩm định im lặng nên không tốn phí, 5% số còn lại duyệt nhầm và bị chúng khiếu nại ăn khoảng 45. 0,95 × (0,95 × 20 − 0,05 × 45) + 1 phí VRF ≈ 17.
  - Ô **0** nghĩa là ngoài vùng ngay với một dự án: nhóm 2/10 ở 30% bận lời hơn trung thực 3,6.
  - Vượt bảng một dự án thì mức vượt là từ 3,1 (nhóm 2/12 ở 0% bận, hoặc 8/40 ở 20%) tới 110 (nhóm 1/8 ở 20% bận) (R10).
  - **Nhóm trên 60 ví nằm ngoài vùng công bố**, dù mức vượt nhỏ: ở 30% bận, `p = 20%`, ba dự án, là 2,9 với 60 ví, 3,1 với 80, 3,3 với 100, 3,7 với 200.
- **Nói thẳng:** trong vùng công bố, *gian lận* lấy tiền thì lỗ, còn *phá hoại* thì **không lỗ**. Ở góc xấu nhất, trong giới hạn của bảng, kẻ phá lời hơn người thẩm định trung thực có cùng số suất 1,2 tới 2,8 mUSDC mỗi dự án bị nhắm. Dự án hai milestone thì tới 3,9 mỗi dự án, nhiều hơn nữa thì xem ngay dưới. Cơ chế làm việc phá gần như không đáng công, không làm nó thành thua lỗ. Mức 3 này khác mức 1 ở bảng tỉ lệ suất phía trên: mức 1 đo một dự án trong nhóm rất lớn, không ai im lặng, không ai khoá suất.
- **Dự án nhiều milestone.** Bảng giới hạn trên tính cho một milestone, với mức 3. Strike và số lần nộp về 0 ở mỗi milestone, nên kẻ phá được thử lại. Mức vượt mỗi **dự án** khi chia 500 thành nhiều phần, ở đúng giới hạn của bảng:

| Nhóm, phần bận, số dự án | 1 × 500 | 2 × 250 | 400 + 100 | 100 + 400 | 200 + 150 + 150 | 100 + 100 + 300 | 5 × 100 |
|---|---|---|---|---|---|---|---|
| 8–11 ví, 0%, 1 | 1,2 | 2,0 | 1,9 | 2,1 | 2,8 | 3,0 | 4,5 |
| 12–19 ví, 30%, 1 | 2,2 | 3,2 | 3,0 | 3,8 | 4,2 | 5,0 | 6,6 |
| 25–39 ví, 30%, 2 | 2,6 | 3,7 | 3,4 | 4,4 | 4,7 | 5,7 | 7,3 |
| 40–60 ví, 30%, 2 | 2,8 | 3,9 | 3,5 | 4,6 | 4,9 | 5,9 | 7,3 |

  - **Vùng công bố cho dự án 1 tới 2 milestone: mức vượt không quá 4 mUSDC mỗi dự án** (Owner duyệt 26/12/2026), khi tra bảng đúng cách ở trên. Với một milestone cao nhất là 2,8, với 2 × 250 là 3,9.
  - **Điều kiện đi kèm: milestone sau không lớn hơn milestone trước.** Tiền dồn về cuối thì kẻ phá có thêm lượt thử mà phần lấy lại vẫn lớn: 200 + 300 là 4,1, 150 + 350 là 4,3, 100 + 400 là 4,6. Các cách chia này nằm **ngoài** vùng công bố. Contract vẫn cho phép.
  - Ba milestone: 200 + 150 + 150 vượt từ 2,8 tới 4,9 (5 trong 19 ô vượt mức 4, tính trước khi làm tròn), 100 + 100 + 300 tới 5,9. Năm milestone 100: từ 4,5 tới 7,3, ô nào cũng vượt 4.
  - Giao diện gợi ý sẵn **2 milestone bằng nhau**. Chọn nhiều hơn 2, hoặc để milestone sau lớn hơn milestone trước, thì hiện con số của bảng này trước khi ký.
- **Các dự án bị nhắm chiếm suất của nhau.** Mỗi dự án bị nhắm giữ một người thẩm định trung thực, nên khi tra bảng phải cộng `(m − 1) / số ví trung thực` vào phần bận, với `m` là số dự án bị nhắm. Bỏ bước này thì mức vượt thật cao hơn: nhóm 4/20 ở 20% bận, hai dự án: 4,8 chứ không phải 2,4; nhóm 8/40 ở 0%, năm dự án: 6,4 chứ không phải 1,9. Với dự án 2 × 250: nhóm 4/20 ở 20% bận, hai dự án: 5,6 chứ không phải 3,2; nhóm 5/25 ở 10%, ba dự án: 8,8 chứ không phải 3,2; nhóm 5/25 ở 30%, hai dự án: 6,4 chứ không phải 3,7; nhóm 8/40 ở 0%, năm dự án: 7,2 chứ không phải 2,6; nhóm 8/40 ở 30%, hai dự án: 4,5 chứ không phải 3,5. Đọc đúng cách thì cả năm trường hợp đều bị xếp ngoài vùng.
- **Bằng chứng cài bẫy làm khoá rẻ đi** (R15). Người thẩm định nhầm 5 / 15 / 25 / 32% ở dự án giả thì một lần khoá giá 16,9 / 10,7 / 4,6 / 0,2. Số dự án chịu được, ở 0% và 30% bận:

| Tổng số ví | Nhầm 5% | 15% | 25% |
|---|---|---|---|
| 8–11 | 1 và 0 | 0 và 0 | 0 và 0 |
| 12–19 | 1 và 1 | 1 và 0 | 0 và 0 |
| 20–24 | 2 và 1 | 1 và 1 | 0 và 0 |
| 25–39 | 3 và 2 | 2 và 1 | 0 và 0 |
| 40–60 | 5 và 2 | 3 và 1 | 1 và 0 |

- **Giấu bằng chứng** (R14). Ở `p = 20%`, thành viên im lặng 10%, thẩm định im lặng 5%, cả ván gian lận lỗ 11,2 khi khả năng bị khiếu nại là 95%, lỗ 1,1 ở 80%, lời 41,5 ở 70% và 124,4 ở 50%. Điểm hoà vốn là khoảng 79%.
- **Người thẩm định trung thực im lặng** (nhóm 4/20, thành viên im lặng 10%): khi 0 / 5 / 10 / 20 / 30% người thẩm định trung thực quên việc, kẻ phá hoại lời 4,7 / 5,3 / 6,5 / 12,8 / 26,9; nếu thêm 30% suất đang bận thì 6,3 / 7,4 / 9,1 / 20,0 / 37,5. Mỗi lần im lặng đốt một lần nộp mà kẻ phá không tốn gì. Gian lận thì vẫn lỗ 8,2 ở mức 30%. Vì vậy vùng công bố dừng ở 5%.
- **Nhóm tự nhiên đông việc** (20 ví, 4 của kẻ gian): khi 0 / 30 / 50 / 70% số suất bận, kẻ phá hoại lời 4,6 / 6,1 / 9,2 / 42,6, và một lần nộp không tìm được người với xác suất 0 / 1,4 / 6,4 / 17,6%. Vì vậy vùng công bố dừng ở 30%.
- **Phá hoại dự án tốt:** kẻ chỉ muốn lời thì được 6,0 ở `p = 25%`, 64,5 ở 40%, 186,2 ở 50%. Kẻ phá bất chấp lỗ thì tốn khoảng 88 tới 128 mỗi milestone. Với 20% suất thù địch kiểu đó và không ai khác im lặng, 98,5% milestone tốt vẫn được trả; thêm 10% người trung thực im lặng thì còn 94,7%, thêm 30% thì còn 75,0%.

## 10. Tự phá thiết kế

### 10.1 Các hướng đã thử

| Hướng | Cách làm | Tốn, được | Chặn ở đâu |
|---|---|---|---|
| Nhiều ví giả | Mở nhiều suất | 240 mỗi suất; có lời từ khoảng 31% số suất | Mỗi ví một suất, mỗi suất 240, nên chia ví không thêm được gì. Testnet miễn phí nên **còn hở** (R1) |
| Vào ra nhóm quanh lúc bốc | Cọc, rút, nạp bù sau khi xin số | Không đổi được kết quả | `snapshot`, mốc `at`, chờ 7 ngày, FIFO |
| Chặn VRF | Trả thiếu phí, làm callback thiếu gas, chờ số trễ | Hỏng tối đa một lượt | Giá kiểm trước, 300.000 gas, callback chỉ ghi số |
| Đảo block | Reorg để đổi số hoặc danh sách | Phải đảo quá 10 block | 10 xác nhận. Validator **chưa mô hình hoá** |
| Khiếu nại phá đám | Khiếu nại quyết định đúng | Lỗ 54,95 ở 25% | Cọc 75; bỏ mặc không xin hội đồng mất 20. Lúc wrapper tắt thì **còn hở** (R7) |
| Mua chuộc hội đồng | Trả tiền cho phiếu | Từ gần 0 tới 70 | **Còn hở** (R2) |
| Mua chuộc người thẩm định | Trả tiền để họ báo `Unavailable` | Khoảng 80 đổi lấy hoàn tiền tới 500 | **Còn hở** (R13) |
| Bắt hội đồng im lặng | Đe doạ hoặc trả tiền | Kết quả `Undecided`, tiền không ra | §2.4; mỗi người im lặng mất 40 |
| Sát giây biên | Hai hàm trái nhau cùng giây | Không có | §2.6, bất biến I11 |
| Nhóm rỗng | Mọi người rút | Dự án bị hoàn tiền | Ngưỡng 8 ví lúc tạo, `Undecided`, `expire` |
| Khoá quá nhiều cọc | Mở dự án giả | Mỗi lần nộp giữ 1 suất, tối đa 15 ngày. Chặn hẳn tốn 153 tới 240 cho mỗi suất trung thực | Trúng suất bận thì lượt hỏng, 6 ngày sau mới bốc lại, nên khoá không làm tăng cơ hội của suất mình. Hội đồng không khoá suất. **Còn hở** khi số dự án bị nhắm cùng lúc vượt bảng giới hạn §9.3 (R10). Phá dự án lớn: trần 500 cho cả dự án |
| Phá lại ở từng milestone | Chia nhỏ dự án hoặc chờ milestone sau | Vượt phí trung thực tới 3,9 với 2 milestone bằng nhau, 4,6 với 100 + 400, 5,9 với 3, 7,3 với 5 | Mỗi milestone ít nhất 100, giao diện gợi ý 2 milestone bằng nhau và hiện rủi ro khi chọn khác. **Còn hở** một phần (§9.3) |
| Giấu bằng chứng để dụ khiếu nại | Đưa file đúng ra sau khi bị khiếu nại | Khoảng 41 mỗi lần dụ được | **Còn hở** (R14) |
| Cài lỗi khó thấy vào dự án giả | Ăn thưởng của người duyệt nhầm | Khoá rẻ từ 17 xuống gần 0 | Quy tắc bằng chứng 8. **Còn hở** (R15) |
| Coordinator giả | Escrow tự deploy, module lạ | Không được gì | Registry bất biến, `escrowOf` kiểm mỗi lời gọi |
| Vòng lặp tốn gas | Nhồi suất ma, nhồi hàng đợi | Để một lượt bốc hỏng 50% cạnh 50 suất trung thực: khoảng 18.500 suất ma nếu bốc **một** người thẩm định, nhưng chỉ khoảng 4.650 nếu bốc hội đồng **ba** người (cạnh 12 suất: khoảng 1.040) | 256 lần thử, chia nhiều giao dịch, `prune`, cọc bị giữ đủ 7 ngày |
| Ép quá hạn để lấy hoàn tiền | Từ chối bừa, im lặng, báo `Unavailable` bừa, khiếu nại bừa | Lời 6,0 ở 25%, so với phí trung thực 5,0; kẻ bất chấp lỗ tốn 88–128 | Khiếu nại từ chối, 4 người thẩm định khác nhau, `workDeadline` gia hạn 7 ngày |

### 10.2 Lỗi đã tìm thấy và đã sửa

S1–S4 do tự rà. H, M là vòng tấn công 1, do một phiên độc lập chỉ đọc đặc tả và mô phỏng. K là vòng 2, T là vòng 3, V là vòng 4, W là vòng 5, X là vòng 6, Y là vòng 7, mỗi vòng do một phiên độc lập khác.

| # | Lỗi | Hậu quả | Sửa |
|---|---|---|---|
| S1 | Suất của người từ chối bị giữ tới lần nộp kế | Khoá cọc người khác tới một năm | Nhả khi quyết định từ chối có hiệu lực |
| S2 | Gọi lồng `settle` lúc hoàn ETH dư trong `challenge` | Huỷ quyết định duyệt mà không mất cọc | `nonReentrant`, hoàn ETH sau cùng, ghi `drawPlusOne` trước |
| S3 | Suất xin rút mà chủ không rút thì nằm mãi trong danh sách | Bốc trượt nhiều dần | `prune` ai cũng gọi được, cả với suất bị cắt cọc |
| S4 | `withdrawSeat` xoá `owner` | Người cũ quay lại đúng milestone đã thẩm định | Giữ `owner` |
| H1 | Mở dự án giả để khoá suất của người trung thực | Phần của kẻ gian trong số suất còn rảnh tăng vọt | Hội đồng không khoá suất; mỗi suất chỉ bận khi thẩm định |
| H2 | Khoá hết suất rồi khiếu nại, hội đồng không bốc được | Huỷ quyết định duyệt miễn phí | Như H1. Còn hở khi nhóm có dưới 3 người đủ điều kiện (C-4, R17) |
| H3 | Người góp vốn có suất cố ý từ chối để lấy hoàn tiền | Lời 9 / 29 / 49 / 83 ở `p` = 10 / 20 / 25 / 30% | Chủ dự án khiếu nại được quyết định từ chối; người từ chối sai mất 200 |
| H4 | Thuê suất đúng lúc bốc rồi rút | Lời 161 khi thuê 20 suất cạnh 20 suất trung thực | Chờ 7 ngày mới được bốc |
| M1 | Wrapper tắt thì không khiếu nại được | Quyết định duyệt gian được giải ngân | `challenge` nhận 0 ETH, xin bốc sau |
| M2 | Tự khiếu nại sớm để xử xong trong vài giờ | Người ngoài không kịp nộp bằng chứng | Không mở phiếu trước khi hết 3 ngày công khai |
| M3 | Người niêm phong cuối quyết định giờ mở phiếu | Người khác lỡ hạn mở | Mốc niêm phong cố định |
| M4 | Từ chối đúng vì URI chết, rồi file sống lại | Người thẩm định đúng bị phạt | Vòng 1 sửa bằng quy tắc hội đồng, sinh ra K2. Nay là `Unavailable` |
| M5 | `Coordinator.settle` chạy trước `Court.settle` sau 10 ngày | Suất bị nhả trước khi cắt, kẹt cọc | Phải có phán quyết của Court rồi mới settle |
| M6 | Suất đã chọn của lượt hỏng không ai nhả | Kẹt cọc mãi | Nhả ngay khi lượt thành `Failed` |
| K1 | Người trung thực dồn nhiều suất vào ít ví, kẻ gian chia nhỏ | Giữ 20% số suất mà lời 182 | Mỗi ví một suất |
| K2 | Quy tắc tha "không tải được" cho quyết định từ chối | Từ chối bừa không bị phạt, H3 quay lại | Quyết định thứ ba `Unavailable`, đốt phí 20 |
| K3 | Khoá hết người thẩm định trung thực trong 3 ngày xin bốc | Dự án tốt mất lượt với giá thấp | Xin bốc được trong 14 ngày. Chưa đủ, xem T1 |
| K4 | Mô phỏng coi thành viên trung thực không bao giờ quên | Vùng an toàn công bố rộng hơn thật | Mô phỏng có tham số im lặng, vùng an toàn thêm điều kiện ≤ 10% |
| K5 | Đặc tả viết "Chainlink không lấy được tiền" | Sai khi Chainlink thông đồng | Sửa lời khẳng định (§2.3, R6) |
| T1 | Khoá mọi suất trung thực bằng dự án giả để lượt bốc chỉ còn trúng suất của mình | Phá một dự án lời 260 với 4/16 ví, ba dự án cùng lúc lời khoảng 1.260 | Trúng suất bận thì lượt hỏng, hơn 6 ngày sau mới xin lại (§2.2) |
| T2 | Trả tiền cho người được bốc để họ báo `Unavailable` | Khoảng 80 đổi lấy hoàn tiền 500 | Không sửa được. Công bố ở R13, sửa R9 |
| T3 | Nộp file mã hoá, bị từ chối thì công bố khoá | Người từ chối đúng mất 200 | Quy tắc bằng chứng 6 (§2.4) |
| T4 | Mô phỏng chưa cho thành viên gian chia phiếu tối ưu | Vùng an toàn rộng hơn thật | Sửa mô phỏng. Vùng công bố hạ từ 25% xuống 20% |
| T5 | "Ít nhất 1.440" để chặn 6 suất không phải mức tối thiểu | Giá chặn bị nói quá | Tính lại theo luật mới (R10) |
| T6 | Demo ghi `expire` được từ ngày 14 | Sai, vì hạn làm việc đã gia hạn | Ngày 17 (§11) |
| T7 | Bảng hàm thiếu điều kiện của `reveal` | Người viết phải đoán | Bổ sung (§5.4) |
| V1 | Vùng an toàn cho từng điều kiện riêng, chưa tính khi mọi điều kiện cùng xấu | Nhóm 1/8 với 30% suất bận: phá hai milestone cùng lúc lời 101,6 mỗi milestone | Bảng giới hạn theo cỡ nhóm và phần bận (§9.3) |
| V2 | Khiếu nại ở giây cuối, không xin hội đồng, lấy lại đủ 75 | Khoá suất 8 ngày với giá 20, phủ hai lượt bốc | `NO_PANEL_FEE` = 20 (§2.4) |
| V3 | Mô phỏng coi người thẩm định trung thực không bao giờ quên | Vùng công bố rộng hơn thật | Tham số im lặng của người thẩm định, điều kiện ≤ 5% |
| V4 | "240 mỗi suất" không phải giá thấp nhất để chặn hẳn | Nộp lại ngay thì chỉ tốn 180 | Sửa thành 180–240, khuyên chủ dự án đợi rồi nộp lại (R10) |
| V5 | Chưa nói `snapshot == 0` và `S = 3` xử lý thế nào | Chia cho 0, kẹt hàng đợi hoặc kẹt vụ | Ghi rõ (§2.2, §2.5) |
| V6 | Chưa nói hash tính trên gì, và bản sao nộp muộn tới đâu | Nộp bản sao ở phút cuối để thành viên không kịp kiểm | Quy tắc bằng chứng 4 và 5 (§2.4) |
| V7 | `topUp` đòi hàng đợi trống | Giữ hàng đợi luôn có việc là chặn mọi người nạp bù | Chỉ chờ các lượt xin tới `cutAt` (§2.2) |
| W1 | Trần 500 tính cho từng milestone, trong khi milestone hỏng thì hoàn cả phần còn lại, tới 2.500 | Nhóm 1/8 phá một dự án 5 × 500 lời hơn trung thực 1.530, nhóm 4/20 lời 570 | `MAX_GOAL` = 500 cho cả dự án (§9.1) |
| W2 | Giá một lần khoá thật ra khoảng 17, không phải 20 | Vài ô của bảng giới hạn vượt mức 3 | Tính lại bảng với giá 17 và 37 (§9.3) |
| W3 | Dòng "từ 40 ví" sai với nhóm lớn, và phép quét cỡ nhóm không nằm trong script | Nhóm 80–200 ví, 30% bận: vượt mức 3 | Quét trong script, vùng công bố dừng ở 60 ví |
| W4 | Thành viên niêm phong phiếu "không có bằng chứng" quá sớm | Bản sao tới sau đó, và họ bỏ phiếu sai | Quy tắc bằng chứng 4 và 7 (§2.4) |
| W5 | "Khoá không làm tăng phần của kẻ gian" chỉ đúng cho từng lượt bốc | Người đọc hiểu sai mức bảo vệ của cả lần nộp | Ghi rõ "mỗi lượt" và con số cho 3 lượt (§2.2, I15) |
| W6 | Chưa nói `position` của suất đã gỡ là gì, và `topUp` kiểm hàng đợi bằng cách nào | Nhầm với vị trí 0, hoặc phải lặp qua hàng đợi | Ghi rõ (§5.1) |
| X1 | Strike và số lần nộp về 0 ở mỗi milestone | Bảng giới hạn chỉ đúng cho dự án một milestone. 5 × 100 vượt tới 7,3 | `MIN_MILESTONE_AMOUNT` = 100, công bố số cho 2 và 5 milestone (§9.3) |
| X2 | Kẻ gian cài lỗi khó thấy vào dự án giả để người thẩm định duyệt nhầm nhiều hơn | Khoá rẻ đi, bảng giới hạn co lại | Công bố độ nhạy (§9.3), quy tắc bằng chứng 8, R15 |
| X3 | Giấu file, để người của mình duyệt, chờ bị khiếu nại rồi mới đưa file ra | Người khiếu nại trung thực mất 75, dần không ai dám khiếu nại | Không sửa được trên chain. Công bố ở R14, giao diện cảnh báo |
| X4 | Dự án bị nhắm chiếm suất của nhau | Đọc bảng giới hạn thấy an toàn hơn thật | Cách cộng thêm vào phần bận (§9.3) |
| X5 | R7 gộp hai kiểu hỏng của Chainlink | Giá phá bị ghi sai | Tách làm hai (R7) |
| X6 | Quy tắc bằng chứng bảo hội đồng chọn `Unavailable` | Hội đồng không có lựa chọn đó | Ghi rõ hội đồng phán gì (§2.4, quy tắc 1 và 7) |
| X7 | Script gọi trần dự án bằng tên khác với contract | Người viết dễ nhầm | Đổi thành `MAX_GOAL` |
| X8 | Bảng này bị ngắt giữa chừng | Các dòng W hiện thành chữ thường | Nối lại |
| Y1 | Số "tối đa 4" của dự án 2 milestone tính mà chưa cộng phần chiếm suất của nhau, và không nói làm tròn thế nào khi rơi giữa hai cột | Nhóm 5/25 ở 10% bận, ba dự án: vượt 8,8 chứ không phải 3,2 | Cách đọc bảng bốn bước, script kiểm (§9.3) |
| Y2 | §5.2 không liệt kê bốn lần ghi trạng thái, quan trọng nhất khi có 2 milestone | Người viết theo bảng có thể để `stageSince` hoặc `workDeadline` cũ, và milestone 2 bị huỷ sớm | Ghi đủ vào bảng (§5.2) |
| Y3 | Gọi `finalize` rồi nộp milestone sau ngay | Người thẩm định cũ vẫn bận, lượt bốc trúng họ thì mất 6 ngày | Giao diện dùng `settle` (§12) |
| Y4 | `uri` trong `decide` là báo cáo hay bản sao | Giao diện không biết link nào chết | Định nghĩa rõ (§2.4, quy tắc 2) |
| Y5 | Quy tắc 4 dồn việc niêm phong vào 12 giờ cuối | Thành viên dễ lỡ hạn hơn | Đổi thành 24 giờ (D27) |
| Y6 | Mốc đếm, `closeBudget`, đường tìm Registry chưa ghi | Người viết phải đoán | Ghi rõ (§5.2–§5.4) |

Vòng 6 không còn lỗi mức cao: 3 lỗi vừa (X1–X3) và 5 lỗi nhẹ. Các số của X1–X4 đã đưa vào script và mức tối thiểu 100 đã có test nguyên mẫu. Vòng 7 (26/12/2026) có 1 lỗi vừa (Y1), 4 lỗi nhẹ và 1 nhóm góp ý; không tìm thấy đường nào làm kẹt hay trả sai tiền. Vòng 8 là review độc lập ở prompt 3, gồm 7 phát hiện: C-1 và M-1 sửa trong contract (D25, D26), C-4, C-5, A-8 ở §10.3, D-1 sửa ở script deploy, T-1 tới T-3 sửa ở test và CI.

### 10.3 Lỗ hổng còn lại, không sửa được trong v3

| # | Cách phá | Tốn và được | Vì sao còn |
|---|---|---|---|
| R1 | Nhiều ví giả trên testnet | Gần như 0; chiếm đa số nhóm | mUSDC miễn phí, không xác minh danh tính |
| R2 | Mua chuộc thành viên hội đồng | Khoảng 70 cho hai người, 35 nếu đã có một người của mình. Một contract hứa trả chỉ khi "đã bỏ phiếu giữ **và thua**" có thể tốn gần 0 | Phiếu mở ra là bằng chứng bán phiếu. Commit-reveal không ngăn được. Lập luận, chưa mô phỏng |
| R3 | Giữ từ khoảng 31% số suất | Có lời với dự án 500 | Giới hạn toán học của hội đồng 3 người |
| R4 | Không ai theo dõi | Gian lận qua sau 3 ngày | Cơ chế cần người xem. Phát hiện sau 3 ngày thì không lấy lại được |
| R5 | Chủ dự án gỡ bằng chứng sau khi được duyệt rồi cho ví phụ khiếu nại | Lời 40 mỗi lần nộp, lặp lại được tới 3 lần (khoảng 120); người thẩm định mất 200 mỗi lần | Chỉ giảm được bằng quy tắc giữ bản sao (§2.4) |
| R6 | Chainlink giữ lại số, đổi giá hoặc tắt wrapper | Tắt wrapper: dự án bị hoàn tiền. Thông đồng với chủ dự án: chọn được cả người thẩm định lẫn hội đồng, tức là lấy được tiền | Tin vào nhà cung cấp số ngẫu nhiên |
| R7 | Trong lúc Chainlink hỏng, khiếu nại mọi quyết định duyệt | Wrapper từ chối yêu cầu: mất 20 mỗi lần, vì chưa từng xin được hội đồng. Wrapper vẫn nhận yêu cầu nhưng Chainlink im lặng: lấy lại đủ 75, chỉ tốn phí VRF và gas. Mỗi quyết định duyệt đang chờ chỉ bị huỷ một lần, vì lần nộp sau cũng không bốc được người thẩm định cho tới khi Chainlink chạy lại | Phạt nặng hơn thì phạt cả người khiếu nại đúng, vốn cũng không xin được hội đồng lúc đó. Tiền không ra sai chỗ |
| R8 | Khiếu nại với 0 ETH rồi bỏ mặc | Không ai trả khoảng 0,0005 ETH trong 3 ngày thì quyết định duyệt bị huỷ. Người khiếu nại mất 20, suất của người thẩm định bị giữ thêm 3 ngày, nhiều hơn nếu không ai gọi `settle` | Ai cũng gọi `requestPanel` được. Quyết định sai thì người gọi được 40 nếu lật. Quyết định **đúng** thì người gọi gần như không được gì (−0,7 khi không có kẻ gian), nên chủ dự án phải tự gọi. Giao diện phải nhắc |
| R9 | Phá hoại bất chấp lỗ | 88 tới 128 mỗi milestone nếu dùng quyết định sai và khiếu nại. Rẻ hơn khi báo `Unavailable` (không mất cọc, chỉ mất phí 20 đáng lẽ được nhận), khi mua chuộc (R13), hoặc khi khoá suất (R10) | Không cơ chế cọc hữu hạn nào chặn được người chịu lỗ |
| R10 | Mở dự án giả để giữ hết người thẩm định trung thực | 180 cho mỗi suất trung thực nếu nạn nhân nộp lại ngay, 240 nếu đợi 7 ngày; ví dụ 2.160 tới 2.880 cho 12 suất, để chặn hẳn. Tính giá khoá rẻ (17 thay vì 20, W2) thì còn 153 và 204. Cùng số tiền đó chặn được **mọi** dự án đang chờ bốc, nên có lời khi số dự án 500 bị nhắm cùng lúc vượt khoảng 0,31 tới 0,48 × số suất trung thực. Kết hợp với suất của mình thì sớm hơn nhiều, xem bảng giới hạn ở §9.3 | Mỗi suất chỉ làm một việc một lúc. Chỉ nhóm lớn mới làm giá phá tăng. Giao diện khuyên chủ dự án đợi vài ngày rồi mới nộp lại nếu lượt bốc cứ trúng người bận |
| R11 | Cọc ồ ạt nhiều suất mới, hoặc để suất ma | Suất chưa đủ 7 ngày vẫn chiếm chỗ trong mảng, làm lượt bốc trượt nhiều hơn. Khoảng 450.000 gas mỗi suất, cọc lấy lại được | 256 lần thử hấp thụ được tới mức ở §10.1; `prune` dọn suất đã xin rút khi hàng đợi trống. Mỗi suất ma nay giữ 240 đủ 7 ngày: 4.650 suất cần khoảng 1,1 triệu mUSDC trong một tuần, hoặc ít vốn hơn nhưng nhiều tuần hơn. Trên testnet mUSDC miễn phí nên chỉ còn tốn gas (R1) |
| R12 | Nhóm co lại sau khi dự án đã tạo | Ngưỡng 8 ví chỉ kiểm lúc `createProject` | Không giữ người ta ở lại được. Luật 7 ngày không giữ được suất cũ, vì suất cũ đã đủ 7 ngày. Dưới 3 người đủ điều kiện thì xem R17. Giao diện phải cảnh báo |
| R13 | Trả tiền cho người được bốc để họ báo `Unavailable` | Hơn 20 mỗi người là họ có lời, tức khoảng 80 cho 4 lần nộp, đổi lấy hoàn tiền tới 500. Trả 100 mỗi người thì vẫn lời 100. Người nhận không bị phạt, và một contract có thể tự trả theo `reviewerOf` và kết quả `Undecided` | Chain không biết file có tải được hay không. Chỉ có lợi cho người góp phần lớn vốn muốn rút lại, hoặc cho đối thủ |
| R14 | Chủ dự án giấu file. Người của mình được bốc thì duyệt, ghi URI bản sao chết. Bị khiếu nại mới đưa file đúng ra | Người khiếu nại lời 20,3 nếu file là rác, mất 77,5 nếu file đúng, nên phải tin chắc 79% là rác mới đáng khiếu nại. Người góp vốn đang có 500 trong dự án chỉ cần tin 13%. Mỗi lần dụ được, kẻ gian lời khoảng 41, chưa tính chi phí để người của mình được bốc | Chain không biết URI có tải được hay không, và link bật tắt được. Đã xét nút báo "thiếu file" miễn phí: không kiểm được trên chain, và bắt người thẩm định trung thực trực thêm 24 giờ. Giao diện gắn cờ quyết định duyệt có URI bản sao không tải được, và khuyên người góp nhiều vốn khiếu nại. Mốc nộp bản sao nay là 24 giờ trước hạn niêm phong, nên thành viên có một ngày để niêm phong phiếu "không có bằng chứng". **Chưa mô phỏng** có bao nhiêu người vẫn lỡ hạn; hai người lỡ thì vụ thành `Undecided` và người duyệt gian không mất cọc |
| R15 | Mở dự án giả với lỗi khó thấy, chờ người thẩm định duyệt nhầm rồi khiếu nại | Khoá rẻ đi (§9.3). Nhầm từ khoảng 32% trở lên thì bẫy tự có lời, và mỗi người mắc bẫy mất 200 | Con người có thể nhầm. Giảm bằng quy tắc bằng chứng 8 |
| R16 (C-1) | Người duyệt gian thấy khiếu nại thật thì chen trước bằng ví phụ với 0 ETH, rồi chờ | Không ai gọi hội đồng trong 3 ngày: chỉ mất 20 của ví phụ, giữ 200. Milestone 500, `p = 20%`: một lần duyệt gian từ lỗ 65,4 thành lời 6,0. Có người gọi: lỗ 43,3, hoặc 29,2 khi 10% thành viên im lặng. Biến thể: khiếu nại thật gửi 0 ETH thì kẻ gian gọi hội đồng trước để lấy lại 40 | Mỗi quyết định chỉ nhận một khiếu nại. Luật mới trả 40 cho người gọi, nên người ngoài lời khoảng 33 nếu gọi được trước kẻ gian. Contract không ép được ai gọi (§9.3) |
| R17 (C-4) | Nhóm còn dưới 3 người đủ điều kiện làm hội đồng, khiếu nại một quyết định duyệt đúng | Lượt bốc hỏng, lấy lại đủ 75, quyết định duyệt bị huỷ. Chỉ tốn phí VRF và gas. Người gọi hội đồng có suất làm ngưỡng này thành 4: còn đúng 3 người mà một trong ba người đó gọi thì lượt bốc hỏng, kể cả khi họ có ý tốt. Kẻ có hai suất làm được việc này có chủ đích: một ví khiếu nại, ví kia gọi, và gộp `processDraws` với `requestPanel` để gọi lại ngay sau mỗi lần hỏng cho hết 3 ngày. Chỉ cần một lần người **không** có suất gọi được là chuỗi đó đứt | Owner quyết không sửa contract. Giao diện đếm số người đủ điều kiện **sau khi trừ ví sắp gọi**, bảo người giữ suất dùng ví khác khi chỉ còn 3 người, nhắc ví không có suất gọi lại ngay khi một lượt hỏng, và cảnh báo trước khi tạo dự án, nộp, và khiếu nại |
| R18 (C-5) | Chủ dự án bị từ chối lần thứ ba thì khiếu nại 0 ETH rồi bỏ mặc | Mất 20 (và phí 20 của lần nộp), lần từ chối đó thành `Undecided` nên không tính strike, còn nộp được nếu chưa hết 4 lần | Owner chấp nhận. Vẫn bị chặn bởi trần 4 lần nộp. Người góp vốn gọi được hội đồng để giữ strike |
| R19 (C-7) | Suất ngồi nhiều vụ, phần dự phòng 40 đã cạn ở vụ đầu | Im lặng ở vụ sau không mất gì thêm | Ngồi hội đồng không được đụng tới phần 200 (I9). Suất đã bị cắt không được bốc tiếp cho tới khi nạp bù |
| R20 (A-8) | Chép một khiếu nại đúng đang chờ, gửi trước kèm ETH | Lấy 40 của người tìm ra lỗi. Người đó chỉ mất gas | Owner chấp nhận. Quyết định sai vẫn bị xử. Người chép phải đặt cọc 75 thật |
| R21 | Nhóm có người trong hội đồng gọi hội đồng cho khiếu nại 0 ETH của người lạ, rồi bỏ phiếu lật một quyết định **đúng** | Lời 1,4 / 4,4 / 6,4 ở `p` = 10 / 20 / 25%, chưa trừ phí VRF (trừ rồi còn 0,4 / 3,3 / 5,4), không phải đặt cọc. Quyết định đúng bị lật với xác suất 5,7 / 14,5 / 20,0% | Là mặt trái của luật mới. Chỉ có khi ai đó đã bỏ cọc 75 khiếu nại quyết định đúng mà không trả phí. Tự dựng vụ thì phải tự mất cọc |

## 11. Kế hoạch demo trên Sepolia

Hai dự án chạy song song: A có 2 milestone 100 + 100, B có 1 milestone 500. **Cả 10 ví đều của Owner**, và trang demo phải nói rõ điều này. Demo chứng minh cơ chế chạy, không chứng minh người thẩm định độc lập.

| Ví | Số lượng | Việc |
|---|---|---|
| Chủ dự án | 1 | Tạo A (100 + 100) và B (500). Cần ngân sách 160 cho A và 80 cho B, tổng 240 |
| Người góp vốn, kiêm người khiếu nại B | 1 | Cần 200 + 500 + 75 = 775 |
| Người thẩm định | 8 | Mỗi ví một suất 240 |

Mỗi ví chỉ cần một lần faucet (1.000 mUSDC).

| Giờ thật | A: hai milestone, không khiếu nại | B: khiếu nại và lật |
|---|---|---|
| Ngày 0 | Deploy, 8 ví vào nhóm, tạo dự án (mỗi milestone 14 ngày làm việc), góp đủ vốn | Như A |
| Ngày 7 + 1 giây | Milestone 1: nộp, bốc, duyệt | Nộp, bốc, duyệt, khiếu nại, bốc 3 người, niêm phong |
| Ngày 10 + 1 giây | Milestone 1: `settle`. Sau khi B xong, milestone 2: nộp, bốc, duyệt | Mở phiếu (trong đúng 1 ngày), `Court.settle`, `Coordinator.settle`, `claim` |
| Ngày 13 + 1 giây | Milestone 2: `settle`, `withdraw` 200 một lần | |
| Sau ngày 17 (tuỳ chọn) | | `expire`, `refund`, `closeBudget` |

- **Chờ bắt buộc:** 7 ngày cho suất đủ điều kiện, rồi 3 ngày công khai cho **mỗi** milestone của A, tức **ít nhất 13 ngày**; lên lịch 14–15 ngày. Độ trễ thật của VRF **chưa xác minh**; xấu nhất là 24 giờ rồi phải xin lại.
- **Thứ tự ngày 10:** `settle` hết A và B trước, sang block sau mới nộp milestone 2 của A. Suất được nhả đúng giây xin bốc vẫn bị coi là bận (§2.2).
- **Có thể phải chờ thêm 6 ngày:** A và B nộp cùng ngày trong nhóm 8 ví, nên lượt bốc thứ hai có khoảng 1/8 khả năng trúng người đang bận và hỏng. Khi đó dự án ấy xin bốc lại sau hơn 6 ngày. Dự phòng 6 ngày trong lịch, và cho B nộp trước vì B dài hơn.
- **Milestone 2 bốc từ 7 suất:** người thẩm định của B đã bị cắt cọc nên không còn đủ điều kiện cho tới khi nạp bù và chờ 7 ngày. Người đã thẩm định milestone 1 vẫn được bốc cho milestone 2.
- **Đừng lỡ ngày 10:** B có đúng 1 ngày để ba ví mở phiếu. Lỡ thì cả ba mất 40 và kết quả là `Undecided`.
- **Chữ ký:** khoảng 62: deploy 5, tám người thẩm định 24, chủ dự án 4, người góp vốn 5, A 9, B 15. Bước tuỳ chọn thêm khoảng 6.
- **ETH thử:** khoảng 128 triệu gas (cộng từ số đo trên fork), tức 0,13 ETH ở 1 gwei. Chuẩn bị 0,3 ETH. Bốn lần xin số tốn khoảng 0,0021 ETH. **LINK: 0.**
- **Đã giảm chữ ký bằng cách:** đủ vốn thì tự chạy, vào nhóm là đồng ý, `approve` một lần, `settle` gộp giải ngân với trả phí. Gộp giao dịch của ví (ERC-5792) có thể giảm thêm nhưng **chưa xác minh** ví nào hỗ trợ trên Sepolia.
- **Không rút ngắn hằng số để demo nhanh.** Bản tua nhanh chạy trên Anvil.

## 12. Giao diện phải đổi ở prompt 5

Dùng từ "thẩm định". Mọi chuỗi có đủ tiếng Việt và tiếng Anh. v2 chuyển sang chỉ đọc, như v1.

| Phần | Việc |
|---|---|
| Người mới, chủ dự án (`features/beginner/steps.ts`) | Bỏ bước mời người thẩm định và bước khởi động. Thêm: trần 500 cho cả dự án, mỗi milestone ít nhất 100, **gợi ý sẵn 2 milestone bằng nhau** (chọn nhiều hơn 2, hoặc cái sau lớn hơn cái trước, thì hiện mức rủi ro ở §9.3), phí VRF, chờ bốc thăm, trúng người bận thì chờ 6 ngày, đếm ngược 3 ngày, khiếu nại quyết định từ chối, nộp lại |
| Người mới, người góp vốn | Thêm: xem bằng chứng trong 3 ngày, khiếu nại, hoàn tiền |
| Người mới, người thẩm định | Bỏ lời mời. Thêm: vào nhóm (mỗi ví một suất), chờ 7 ngày, bị bốc trúng, giữ bản sao, nút "Không tải được bằng chứng" kèm giải thích khi nào được dùng, bỏ phiếu kín, mở phiếu, nạp bù, rút suất |
| Sao lưu phiếu kín | Tải file chứa salt **trước** khi ký `commit`. Mất salt là mất 40. Nhắc rõ giờ mở phiếu, vì chỉ có 1 ngày |
| Bản mô phỏng (`features/beginner/sim/`) | Viết lại theo luật v3. `simChain.differential.test.ts` so từng bước với contract v3 |
| Chuyên gia (`features/reviewer/*`, trang Sepolia) | Thay thẻ mời, đăng ký, cọc bằng: suất, hàng đợi bốc thăm, quyết định, khiếu nại, hội đồng, `credit`. Đóng một milestone bằng `Coordinator.settle`, không bằng `finalize`, vì chỉ `settle` nhả người thẩm định; chỉ mở nút nộp milestone sau khi block mới nhất có giờ **lớn hơn** `freedAt` của người đó, không thì lượt bốc có thể trúng họ và chờ 6 ngày. Nút `processDraws`, `requestReviewer`, `requestPanel`, `settle`, `finalize`, `expire`, `prune` cho mọi người |
| Cảnh báo | Quyết định duyệt có bằng chứng hoặc URI bản sao không tải được: gắn cờ trong 3 ngày công khai, nhắc riêng người góp nhiều vốn (R14). Vụ khiếu nại chưa ai xin hội đồng: xin trong 3 ngày, không thì mất 20 và quyết định bị huỷ (R8); nói rõ ai trả phí thì được 40 nếu lật (R16). Form khiếu nại mặc định gửi kèm phí VRF. Khiếu nại bị người khác chen trước thì đề nghị gọi hội đồng ngay. Dưới 3 người đủ điều kiện làm hội đồng (R17). Suất chưa đủ 7 ngày: hiện giờ rút được. Wrapper tắt (R7). Số dự án đang chờ bốc vượt bảng giới hạn §9.3 (theo đúng bốn bước của "Cách đọc bảng"), hoặc nhóm trên 60 ví (R10). Hạn nộp bản sao bằng chứng, 24 giờ trước hạn niêm phong; trước mốc đó chặn việc niêm phong phiếu "không có bằng chứng". Lưu giờ và hash của mỗi lần thử tải. Nhóm dưới 8 ví đủ điều kiện (chain chỉ kiểm lúc tạo dự án, R12) |
| Lớp chain (`blockchain/`) | ABI v3, danh sách bản phát hành v3, lỗi contract, luật giờ biên §2.6 |
| Tạo Escrow lẻ (`SepoliaEscrowPage`) | Bỏ đường chọn reviewer |
| Bản dịch (`i18n/messages/`) | Các bước, từ điển, lỗi, thẻ thẩm định, hội đồng, mô phỏng |
| `indexer/`, `preflight/` | Event v3; công cụ deploy 5 giao dịch, kiểm nonce, `eth_estimateGas` và địa chỉ trước mỗi lần ký |
| Web công khai | Vẫn chỉ đọc và mô phỏng. Không mở giao dịch thật |

## 13. Thay đổi sau khi Owner duyệt

Owner duyệt cả 10 quyết định ngày 26/12/2026. Riêng dòng 4: contract giữ nguyên (1 tới 5 milestone, mỗi cái ít nhất 100, cả dự án tối đa 500), còn giao diện gợi ý sẵn **2** milestone thay vì khuyên 1. Từ đó về sau, mỗi chỗ đặc tả đổi đều ghi ở đây. D1 tới D24 không đổi số tiền, hằng số, quyền gọi hàm hay đường đi của tiền. **D25 đổi đường đi của tiền thưởng, D26 đổi lúc được rút cọc**; cả hai do Owner duyệt sau review.

| # | Chỗ | Trước | Nay | Vì sao |
|---|---|---|---|---|
| D1 | §9.1, §9.3, §10.1, §12 | Khuyên 1 milestone | Gợi ý 2 milestone bằng nhau, hiện rủi ro khi chọn khác. Vùng công bố gồm cả dự án 2 milestone, mức vượt tối đa 4 mỗi dự án | Owner quyết |
| D2 | §9.3 | "2 milestone" không nói cách chia | Milestone sau không được lớn hơn milestone trước | Quét các cách chia: 100 + 400 vượt tới 4,6, tức quá mức 4 |
| D3 | §9.3 | Bảng chỉ có 1, 2, 5 milestone | Thêm 3 milestone và các cách chia lệch | Owner yêu cầu |
| D4 | §4 dòng `SEAT`, `MAX_GOAL`; §9.1 | Ghi số của 100% bị khiếu nại dưới đầu bảng nói 95% | Ghi cả hai, tách rõ | Lẫn điều kiện. Kết luận chọn 200 không đổi |
| D5 | §11 | A có 1 milestone | A có 2 milestone 100 + 100; tính lại tiền, chữ ký, lịch | Owner quyết |
| D6 | §5.1 | Chưa nói `maxTries` đếm gì, và `snapshot == 0` có đợi số không | Ghi rõ cách đếm; hỏng ngay | Hàng đợi không phải đợi 24 giờ cho một lượt chắc chắn hỏng |
| D7 | §5.1 | Chưa nói module gọi nhầm suất thì sao | `NothingToDo` | Chặn thêm một lớp trước tiền cọc |
| D8 | §5.4, §5.5 | Thiếu lỗi cho `caseId` lạ, phiếu kín bằng 0, hash và URI của `createProject` | `WrongState`, `WrongState`, `BadEvidence` | Người viết khỏi phải đoán |
| D9 | §6 | Interface chưa có lỗi, hằng số, và vài số dư | Thêm vào, không bớt gì | Giao diện và test đọc được mà không phải chép số |
| D10 | §9.3, §12 | Bảng giới hạn không nói cách tra | Cách đọc bảng bốn bước. Dự án 2 milestone ở cột 30% chỉ tính 1 dự án bị nhắm | Y1. Giữ đúng mức 4 Owner đã duyệt thì vùng công bố phải hẹp lại. Owner duyệt riêng việc hẹp lại này ngày 26/12/2026 |
| D11 | §5.2–§5.4 | Thiếu bốn lần ghi trạng thái, mốc đếm, điều kiện lỗi của `closeBudget` | Ghi đủ | Y2, Y6 |
| D12 | §2.4, §12 | `uri` của `decide` mơ hồ; chưa nói nên gọi `settle` hay `finalize` | `uri` là file báo cáo; giao diện gọi `settle` | Y3, Y4 |
| D13 | §5, §5.3, §5.4 | Cột lỗi thiếu `UnknownProject`, `TooLate` và lỗi của `requestDraw`; không nói có phải thứ tự kiểm không | Ghi đủ; nói rõ không phải thứ tự | So từng hàm với code |
| D14 | §5.1 | Không nói danh sách sắp lại ra sao khi gỡ một suất | Suất cuối chuyển vào chỗ trống | Người ngoài cần luật này để tự tính lại kết quả bốc |
| D15 | §5.5, §6 | "Như v2" cho CredentialNFT; thiếu vài hàm đọc | Liệt kê bốn chỗ khác, cách mã hoá, lỗi khi cấp hai lần, hàm thừa hưởng | Người viết test phải đoán |
| D16 | §2.7, §8.2, §11 | Số của nguyên mẫu; trần gas "chưa xác minh" | Số của contract v3; đã hỏi 2 RPC | Đo xong ở prompt 2. Owner duyệt ngày 26/12/2026 |
| D17 | `v3_economics.py` | Hoà 1–1 với 1 người im lặng: người mở phiếu thứ hai nhận 12,5, đốt 12,5 | 15 mỗi người, đốt 10, đúng §2.5 | Script chia lại số dư sau khi đã trả người đầu. Đặc tả và contract vốn đúng. Chỉ 6 trên 2.124 số đổi, nhiều nhất 0,5; không số nào ở tài liệu này đổi |
| D18 | §10.2, §10.3 | Hết ở vòng 6 | Thêm vòng 7 (Y1–Y6). R14 ghi thêm: mốc 12 giờ của quy tắc bằng chứng số 4 có thể quá sát | Y5 sau đó đổi luật ở D27 |
| D19 | §6 | Không ghi thứ tự tham số của constructor | Ghi đủ | Script deploy và test cần đúng thứ tự |
| D20 | §5.5 | Không nói kiểm gì ở `slug` | Chỉ kiểm độ dài | Contract không kiểm được ký tự nào nên hiện; giao diện lo |
| D21 | §5.3 | Chưa nói `drawPlusOne` lấy từ đâu khi phải ghi trước `requestDraw` | `Pool.drawCount() + 1`, đọc ngay trước | Ghi sau thì gọi lồng được (S2) |
| D22 | §5.4 | Chưa nói Court tìm Escrow bằng cách nào | Qua `COORDINATOR.REGISTRY()` | Y6. Không thêm địa chỉ thứ hai có thể lệch |
| D23 | §2.7, §5 | Cột event, lỗi, và thứ tự trong `settle` của Court còn thiếu hoặc nói gọn quá | Ghi theo đúng code | Lượt so thứ hai. Không đổi hành vi |
| D24 | §5 | Chỉ hàm có chuyển tiền hoặc gọi Pool mới cần `nonReentrant` | Thêm cho `commit` và `reveal` của Court | Chặt hơn, không đổi luật. Đóng mọi lối gọi lồng vào Court |
| D25 | §2.2, §2.4, §2.5, §5.4, §6, §7 | Thưởng 40 về người khiếu nại | Thưởng 40 về người trả phí cho lượt bốc hội đồng sau cùng; người đó không ngồi hội đồng của vụ | C-1, Owner duyệt. Thêm trường `panelCaller` vào `Case` |
| D26 | §2.6, §5.1, §7 | Rút cọc được ngay sau khi xin rút | Phải đủ 7 ngày từ lần cọc hoặc nạp bù gần nhất; lỗi `TooEarly` | M-1, Owner duyệt |
| D27 | §2.4 quy tắc 4, §10.3 R14, §12 | Bản sao nộp muộn nhất 12 giờ trước hạn niêm phong | 24 giờ | Y5, Owner duyệt |
| D28 | §9.3, `v3_economics.py` | Kẻ gian không phản ứng khi thấy khiếu nại thật | Mô phỏng chen trước, tự gọi, cướp lượt gọi, đồng loã. Vùng công bố thêm hai điều kiện | C-1. **[OWNER QUYẾT]**: hai điều kiện này làm vùng công bố hẹp hơn vùng đã duyệt |
| D29 | §10.1, §10.2, §10.3 | "18.500 suất ma" cho mọi lượt bốc; H2 ghi là đã đóng | Tách số cho 1 và 3 người; H2 còn hở khi dưới 3 người; thêm R16–R21 | Kết quả review. C-4, C-5, A-8 Owner chấp nhận |
| D30 | §2.4, §5.1 | Ai cũng tính lại được mọi lượt bốc chỉ từ event | Danh sách loại nay gồm `panelCaller`, mà không event nào ghi ví đó. Muốn tính lại một lượt bốc hội đồng thì đọc `getCase(caseId).panelCaller` tại block của `DrawRequested`, cần node lưu state cũ | Luật C-1. **[OWNER QUYẾT]**: thêm event ghi người gọi thì tính lại được từ log, nhưng đó là thay đổi contract ngoài hai mục đã duyệt nên chưa làm |
| D31 | §2.2, §4 | 8 ví vừa đủ cho lần nộp thứ tư | Người gọi hội đồng có suất cũng bị loại, nên lần nộp thứ tư có thể chỉ còn 2 người bốc được. Vụ đó khép lại như R17: quyết định duyệt bị huỷ, trả lại đủ 75 | Luật C-1, mức Low. **[OWNER QUYẾT]**: nâng `MIN_WALLETS` lên 9 thì có lại một chỗ dự phòng, nhưng đó là đổi contract ngoài hai mục đã duyệt nên chưa làm. Giữ 8 thì giao diện cảnh báo khi nhóm dưới 9 ví |

## 14. Ánh xạ: luật nằm ở đâu trong code và test

Tên hàm và tên test, không ghi số dòng vì số dòng đổi theo mỗi lần sửa. Contract viết tắt: **P** `ReviewerPool`, **E** `MilestoneEscrow`, **C** `ReviewCoordinator`, **A** `AppealCourt`, **R** `ProjectRegistry`, **N** `CredentialNFT`. Test nằm trong `contracts/test/v3`.

### 14.1 Luật

| Luật | Code | Test |
|---|---|---|
| §2.1 Chủ dự án không chọn được người thẩm định, module giả không vào được | R `createProject`, `_checkPool`, `_checkModules`; C `_escrow` | `unit-core/RegistryBinding`, `attack/Fakes` |
| §2.2 Mỗi ví một suất, cọc 200 + 40, chờ 7 ngày | P `stake`, `topUp`, `requestExit`, `withdrawSeat`, `prune` | `unit-core/PoolSeats`, `PoolQueue.fuzz` |
| §2.2 Lượt bốc: FIFO, `snapshot`, 256 lần thử, trúng suất bận thì hỏng | P `processDraws`, `_step`, `_tryNextSeat`, `_isEligible`, `_isTakenForReview` | `unit-core/PoolDraws`, `PoolQueue.fuzz` |
| §2.2 Ai bị loại khỏi lượt bốc | C `isExcluded`, `isParty`; A `isExcluded` | `unit-review/Exclusions` |
| §2.2 Xin bốc trong 14 ngày, xin lại sau 6 ngày | C `requestReviewer`, `_needsDraw` | `unit-review/CoordinatorSubmit` |
| §2.3 VRF: phí, hoàn ETH dư, callback chỉ ghi số | P `requestDraw`, `fulfillRandomWords`, `_returnEth` | `unit-core/PoolRandomness`, `attack/ReentrancyEth`, `script/v3/fork_scenarios.py` |
| §2.4 Ba ngày công khai, không trả tiền sớm | E `onDecision`, `finalize`, `onVerdict` | `unit-core/EscrowAttempts`, `EscrowTransitions`; Halmos `EscrowPublicDays` |
| §2.4 Ai được khiếu nại, cọc 75 | A `challenge`; C `onChallenge` | `unit-review/CourtCase` |
| §2.4 Thưởng về người gọi hội đồng, người đó không ngồi hội đồng | A `_requestPanel`, `isExcluded`, `_payOverturned` | `unit-review/PanelCaller` |
| §2.4 Niêm phong, mở phiếu, mốc cố định | A `commit`, `reveal`, `_sealingEnds`, `voteHash` | `unit-review/CourtCase` |
| §2.4 Kết quả theo đa số, `Undecided` khi không đủ phiếu | A `settle`, `_count`, `_settleWithoutPanel`, `_settleWithPanel` | `unit-review/CourtCase`, `CourtMoney` |
| §2.4 `Unavailable` | C `decide` | `unit-review/CoordinatorSubmit`, `CoordinatorSettle` |
| §2.5 Tiền của một lần nộp | C `_settleDecided`, `_settleSilentReviewer`, `_settleWithoutReviewer`, `onVerdict` | `unit-review/CoordinatorSettle`, `differential` |
| §2.5 Tiền của một vụ khiếu nại | A `_payUpheld`, `_payOverturned`, `_payUndecided`, `_payJurors`, `_slashJurors` | `unit-review/CourtMoney`, `differential`; Halmos `CourtSettlement` |
| §2.5 Tiền dự án, hoàn tiền theo tỉ lệ | E `contribute`, `refund`, `withdraw`, `_releaseMilestone` | `unit-core/EscrowTerms`, `EscrowMoney`, `EscrowModel.fuzz` |
| §2.6 Mọi hạn, ở đúng hạn và hạn + 1 giây | E `_requirePast` và các hàm có hạn của P, C, A | các test có `atThe…`, `…OneSecondLater`; `unit-core/EscrowTransitions` |
| §3.1 Ba lần bị từ chối hoặc bốn lần nộp thì kết thúc | E `_endAttempt`, `_openRefunds` | `unit-core/EscrowAttempts` |
| §4 Hằng số và quan hệ giữa chúng | hằng số của P, E, C, A; R constructor | `test_constants`, `unit-review/Constants`, `unit-core/Registry` (`test_relations_*`) |
| §5 Quyền gọi, lỗi, event | mọi hàm | `unit-core`, `unit-review`; gọi lồng qua token: `attack/ReentrancyToken`; approve dư: `attack/Allowance`; gas: `Gas` |
| §5.5 NFT hoàn thành | N `issue`, `tokenURI`, `locked` | `unit-core/Credential` |
| §8.2 Năm giao dịch, địa chỉ tính theo nonce | R constructor; `script/v3/DeployV3.s.sol` `_checkPins` | `deploy/DeployV3`; `script/v3/check_deploy_gas.py` |
| §9.2 Sổ cái của mô phỏng | cả hệ | `differential`: 1.040 kịch bản, so mọi số dư |

### 14.2 Bất biến

Cả 17 bất biến được kiểm sau từng bước trong `invariant/` (`WalkTest` và `CampaignTest`). Sổ đối chiếu ở `Ledger.sol` tự tính theo đặc tả, không gọi lại hàm của contract. Cột cuối là test khác cũng kiểm bất biến đó.

| # | Code giữ nó | Test khác |
|---|---|---|
| I1 | E `contribute`, `_releaseMilestone`, `_openRefunds`, `withdraw`, `refund` | `unit-core/EscrowModel.fuzz` |
| I2 | P `_pull`, `collect`, `pay`, `burn`, `slashReview`, `slashJuror`, `withdrawSeat`, `claim` | `differential` |
| I3 | C `openBudget`, `closeBudget`; A `challenge`, `settle` | `unit-review/CourtMoney`; Halmos `CourtSettlement` |
| I4 | E `finalize`, `_releaseMilestone` | Halmos `EscrowPublicDays` |
| I5 | E `_endAttempt`, `_releaseMilestone`; C `_markSettled` | `unit-core/EscrowAttempts` |
| I6 | E `refund`, `withdraw`, `_releaseMilestone` | `testFuzz_refundShares` |
| I7 | P `_isEligible`; C, A `isExcluded` | `unit-review/Exclusions` |
| I8 | P `processDraws`, `_isEligible`, `_markCut`, `_hasWaitingDrawUpTo` | `testFuzz_splitSteps`, `testFuzz_laterActionsChangeNothing` |
| I9 | P `_take`, `release`, `slashReview`, `slashJuror` | `unit-core/PoolModules` |
| I10 | E `expire`, `finalize`; C, A `settle`; P `processDraws` | `attack/Faults` |
| I11 | E `_requirePast`; C, A `settle` | `test_expireAndSettle_*` |
| I12 | C `_markSettled`, `closeBudget`; A `settle` | `unit-review/CoordinatorSettle` |
| I13 | P `stake`, `requestExit`, `_markCut` | `test_K1_oneSeatPerWallet`, `test_oldAndNewSeatOfOneWallet` |
| I14 | C `decide` | `test_decide_unavailable`, `test_M4_aDeadLinkCostsTheReviewerNothing` |
| I15 | P `_isTakenForReview`; C `requestReviewer` | `testFuzz_W5_lockingNeverRedirectsADraw`, `test_requestReviewer_threeDrawsFit` |
| I16 | A `_requestPanel`, `_payOverturned` | `unit-review/PanelCaller`, `differential` |
| I17 | P `withdrawSeat` | `unit-core/PoolSeats` |

### 14.3 Các dòng "đã sửa" của §10.2

- **Có test tái hiện** trong `attack/AttackRows` (tên test bắt đầu bằng mã của dòng): S1–S4, H1–H4, M1–M6, K1–K3, T1, T6, T7, V2, V5, V7, W1, W5, W6, X1, Y2, Y3, Y6. Với H3, W1 và X1, test kiểm giới hạn trên chain, không kiểm lời lỗ.
- **Không có test contract, vì contract không thấy được:** quy tắc bằng chứng và hành vi ngoài chain (T2, T3, V6, W4, X3, X6, Y5).
- **Thuộc mô phỏng hoặc câu chữ:** K4, K5, T4, T5, V1, V3, V4, W2, W3, X2, X4, X5, X7, X8, Y1, Y4. Phần số được `v3_economics.py --check` giữ.
