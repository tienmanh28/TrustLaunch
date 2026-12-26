# TrustLaunch v3.0.0: đặc tả

- Ngày 2026-12-26, nhánh `release/v3.0.0`. Trạng thái: **ĐẶC TẢ CHỜ OWNER DUYỆT, CHƯA CÓ CONTRACT v3 NÀO TRONG `contracts/src`, CHƯA DEPLOY.**
- Người đọc: người viết contract và test v3, người review độc lập, và Owner.
- Số liệu kinh tế sinh từ [v3_economics.py](../contracts/simulation/v3_economics.py) (seed 20261226), kết quả ở [v3_economics.json](../contracts/simulation/v3_economics.json). Kích thước và gas đo từ nguyên mẫu ngoài repo (forge 1.8.4, solc 0.8.30, `prague`, optimizer 200).
- Đơn vị tiền là mUSDC (6 số lẻ). "Ngày" là 86.400 giây.

## 1. Cơ chế trong một trang

1. Ai muốn làm người thẩm định thì đặt cọc 200 mUSDC cho mỗi **suất** (seat) vào nhóm. Vào nhóm là đồng ý nhận việc.
2. Chủ dự án nộp bằng chứng. Cùng giao dịch đó, contract chốt danh sách suất rồi xin Chainlink một số ngẫu nhiên. Số này chọn **1 người thẩm định**.
3. Người đó có 2 ngày để duyệt hoặc từ chối. Im lặng thì mất 40.
4. Duyệt xong, tiền **đứng yên 3 ngày**. Trong 3 ngày ai cũng xem được bằng chứng và khiếu nại, với cọc 75.
5. Có khiếu nại thì bốc **3 người khác** làm hội đồng, bỏ phiếu kín rồi mở phiếu. Từ 2 phiếu trở lên thắng.
6. Lật kết quả: người duyệt sai mất cả 200, người khiếu nại lấy lại 75 và được thưởng 40. Giữ kết quả: người khiếu nại mất 75.
7. Hai lần bị từ chối hoặc bị lật, hoặc ba lần nộp không xong, thì tiền còn lại về người góp vốn.
8. Mọi trạng thái đều có hạn. Quá hạn thì ai cũng bấm được nút cho dự án đi tiếp hoặc hoàn tiền.

```mermaid
flowchart LR
  A[Nộp bằng chứng] --> B[VRF bốc 1 người]
  B --> C{Người thẩm định}
  C -->|Từ chối| R[Nộp lại, người khác]
  C -->|Im lặng| R
  C -->|Duyệt| D[Chờ 3 ngày]
  D -->|Không ai khiếu nại| E[Giải ngân]
  D -->|Khiếu nại, cọc 75| F[VRF bốc hội đồng 3 người]
  F -->|Giữ kết quả| E
  F -->|Lật kết quả| R
  F -->|Không đủ phiếu| R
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

Suất đủ điều kiện cho lượt bốc `d` khi thoả **tất cả**:

- `availableSince < d.requestedAt` (vào, nạp thêm hay được nhả cùng block với lúc xin số thì không tính);
- `exitAt == 0` hoặc `exitAt >= d.requestedAt` (xin rút sau khi đã xin số thì vẫn phải nhận việc);
- không bị khoá, và số dư đúng 200;
- chủ suất chưa có tên trong lượt này;
- chủ suất chưa từng thẩm định hay ngồi hội đồng trong mọi lượt trước của **cùng milestone**;
- không phải chủ dự án, người góp vốn dự án đó, hoặc người khiếu nại.

Lượt bốc xử lý theo đúng thứ tự xin (FIFO). Nhờ vậy, lúc xử lý lượt `d` thì mọi lượt trước đã xong, và mọi thay đổi sau `requestedAt` đều không đổi được kết quả. Danh sách người góp vốn cũng đã đóng, vì chỉ góp được khi dự án chưa chạy. Fuzz 512 lượt trên nguyên mẫu xác nhận: thêm suất, xin rút, đổi cỡ bước xử lý đều ra cùng một người.

**Trọng số.** Một suất là một vé. Với một lần bốc, 5 suất trong 1 ví hay trong 5 ví có cùng xác suất.

- *Giới hạn thật:* hội đồng phải gồm 3 **ví** khác nhau. Nếu người trung thực dồn nhiều suất vào một ví còn kẻ gian chia nhỏ, kẻ gian lợi thêm: giữ 20% suất thì xác suất chiếm đa số từ 9,8% lên 10,6% (5 suất mỗi ví) hoặc 12,1% (10 suất mỗi ví).
- *Trên testnet mUSDC miễn phí*, nên một người vẫn tạo được hàng trăm ví và chiếm đa số nhóm. Cơ chế này chỉ có ý nghĩa kinh tế khi token cọc có giá trị. Không có cách sửa trên chain mà không cần xác minh danh tính.

**Đồng ý trước.** So với mời rồi nhận như v2, vào nhóm là đồng ý:

| | v2 | v3 |
|---|---|---|
| Hàm của vòng mời | `registerProject`, `proposeReview`, `cancelProposal`, `expireProposal`, `acceptReview`, `activateProject` | Không còn |
| Giao dịch cho dự án 1 milestone, tính cả `approve` | 12 | 9, trong đó 1 giao dịch `processDraws` ai cũng gọi được |
| Người thẩm định ký cho mỗi việc | 2 (nhận, quyết định) | 1 (quyết định) |

**Không vòng lặp vô hạn.** Mỗi lượt bốc thử tối đa 256 lần, chia được nhiều giao dịch (`processDraws(maxTries)`). Với nhóm có tỉ lệ suất hợp lệ `q`, xác suất hỏng của lượt bốc 1 người là `(1-q)^256`: `q = 5%` là khoảng 2 phần triệu.

**Nhóm quá ít người.** Tạo dự án cần ít nhất 8 ví trong nhóm (đủ hai lượt đầy đủ, mỗi lượt 1 + 3 người). Dự án đang chạy mà nhóm cạn thì lượt bốc thành `Failed`, lần nộp đó ghi `Undecided`, không ai mất cọc. Ba lần như vậy thì hoàn tiền. Chủ dự án bỏ đi thì ai cũng gọi `expire()` khi quá hạn.

### 2.3 C. Số ngẫu nhiên (Chainlink VRF v2.5)

| Tiêu chí | Subscription | **Direct funding, trả ETH qua wrapper** |
|---|---|---|
| Ai dừng được hệ thống | Chủ subscription: rút tiền, gỡ consumer | Không ai phía TrustLaunch |
| Ai trả phí | Người nạp subscription, tức Owner | Người cần số: chủ dự án khi nộp, người khiếu nại khi khiếu nại |
| Hết tiền thì sao | Mọi dự án dừng | Chỉ giao dịch đó revert, nộp lại với đủ ETH |
| Khoá quản trị | `VRFConsumerBaseV2Plus` có `owner` và `setCoordinator` | `VRFV2PlusWrapperConsumerBase` không có cả hai |
| Giá | Rẻ hơn | Đắt hơn: đo trên fork 0,000533 ETH ở 1 gwei |

Đã đọc source: `VRFConsumerBaseV2Plus` kế thừa `ConfirmedOwner` và cho owner hoặc coordinator gọi `setCoordinator`. Điều đó trái quyết định "không khoá quản trị", nên không dùng.

**Quy tắc nhận số.** `fulfillRandomWords` chỉ ghi `word` và `wordAt`. Hàm không revert, không gọi contract khác, bỏ qua yêu cầu lạ, số thứ hai, và số tới sau 24 giờ. Việc chọn người nằm ở `processDraws`, ai cũng gọi được và không đổi được kết quả.

**VRF im lặng.**

| Phương án | Vấn đề |
|---|---|
| Cho xin lại số trong cùng lượt | Ai thấy số xấu đang chờ trong mempool có thể tìm cách bỏ để bốc lại. Chainlink cũng khuyên không làm |
| Dùng `prevrandao` dự phòng | Validator biết trước và bỏ block được |
| **Quá 24 giờ thì lượt hỏng, tính vào 3 lần nộp** | Mất một lần nộp |

Hạn 24 giờ là của chain, không ai kích hoạt sớm được, và số tới trễ bị bỏ. Số đã tới mà không ai xử lý trong 5 ngày thì lượt cũng hỏng. Điều này chỉ xảy ra khi **không một ai** gọi `processDraws` suốt 4 ngày, vì một người gọi là đủ.

*Phần còn phải tin Chainlink:* Chainlink có thể giữ lại số xấu để làm hỏng lượt (tối đa 3 lần mỗi milestone), hoặc tắt wrapper. Khi đó không nộp được, tới hạn thì hoàn tiền. Chainlink không lấy được tiền.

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
| **Trong Escrow** | Escrow tự đếm 3 ngày từ lúc duyệt. `release()` không hỏi contract nào khác |

Trong Escrow, Coordinator chỉ có thể *báo* duyệt, khiếu nại hay phán quyết. Không lời gọi nào rút ngắn được 3 ngày. Phán quyết "giữ" đưa về `Held` với mốc cũ, nên vẫn phải qua đủ 3 ngày từ lúc duyệt.

**Luật khiếu nại.**

| Câu hỏi | Chọn | Phương án khác và lý do bỏ |
|---|---|---|
| Ai | Mọi ví trừ chủ dự án và người vừa duyệt | Chỉ người góp vốn: bỏ mất người ngoài biết việc |
| Bao lâu | 3 ngày sau khi duyệt | 1 ngày dễ lọt cuối tuần. 7 ngày làm mỗi milestone dài thêm 4 ngày |
| Mấy lần | 1 lần cho mỗi lần duyệt, 1 vòng hội đồng | Nhiều vòng kiểu Kleros: thêm 22 ngày chờ và cần 4 + 7 ví, nhóm nhỏ không đủ |
| Cọc | 75 | 45 không để lại gì cho người duyệt đúng. 150 làm người khiếu nại thật bị lỗ |
| Bằng chứng | Hash và URI trong event. Ai cũng `addEvidence` được tới khi phán quyết | Lưu trong storage: đắt, không cần cho luật |

Chỉ có một lượt khiếu nại, nên kẻ gian có thể tự khiếu nại trước bằng lý do dở. Vì vậy ai cũng nộp thêm bằng chứng được, và hội đồng phán về **bằng chứng của milestone**, không phán về lý do khiếu nại. Mô phỏng tính cả chiêu này.

**Khiếu nại quyết định từ chối: không cho.** Cho phép thì cần thêm một nhánh hội đồng và chủ dự án có ví phụ sẽ kiện mọi lần bị từ chối. Thay vào đó lần nộp sau bốc người khác, nên cần **hai người ngẫu nhiên độc lập** mới đánh hỏng một milestone. Nếu cùng một bằng chứng (cùng hash) bị từ chối rồi được duyệt và giải ngân ở lần kế, người từ chối trước mất 25 và không có phí.

**Bỏ phiếu.**

| | Công khai | **Commit-reveal** |
|---|---|---|
| Chữ ký mỗi thành viên | 1 | 2 |
| Trạng thái thêm | 0 | 1 pha (mở phiếu) |
| Người bỏ sau chép phiếu người trước | Được, và có lời | Không, phiếu niêm phong gắn với địa chỉ |
| Mua phiếu | Dễ kiểm | Vẫn kiểm được bằng cách đưa salt. Không chống được |

Đủ 3 phiếu niêm phong thì mở được ngay, không đợi hết 2 ngày. `voteHash = keccak256(abi.encode(chainid, court, caseId, juror, vote, salt))`, vote 1 là giữ, 2 là lật.

**Im lặng, hoà, thiếu phiếu.** Cần 2 phiếu cùng phía. Không có thì kết quả là `Undecided`: **không giải ngân**, mất một lần nộp, không tính là từ chối. Vì "không quyết được" không bao giờ thả tiền, bịt miệng thành viên không giúp chủ dự án gian. Vì nó cũng không phạt chủ dự án một lần từ chối, bịt miệng không đánh hỏng dự án nhanh hơn 3 lần. Ai im lặng mất 40, gấp đôi mức phạt bỏ phiếu thiểu số, nên im lặng luôn tệ hơn bỏ phiếu.

**Quy tắc bằng chứng cho người thẩm định và hội đồng** (ghi trên giao diện, contract không kiểm được):

1. Không tải được bằng chứng, hoặc hash không khớp, thì từ chối.
2. Trước khi duyệt phải giữ một bản sao và ghi URI bản sao đó vào báo cáo của `decide`. Làm vậy chặn chiêu chủ dự án gỡ file sau khi được duyệt rồi tự khiếu nại để lấy cọc.
3. Hội đồng phán trên đúng các byte khớp `evidenceHash`, ai nộp bản sao cũng được.

### 2.5 Dòng tiền

`U`, `O`, `S` là số phiếu giữ, lật, im lặng (`U + O + S = 3`; niêm phong mà không mở cũng là im lặng).

| Kết quả | Tiền vào | Người khiếu nại | Người thẩm định | Mỗi phiếu thắng | Đốt |
|---|---|---|---|---|---|
| Giữ (`U ≥ 2`) | 75 + 20·O + 40·S | 0 | 75 − 15·U (và 10 phí từ ngân sách) | 15 | 20·O + 40·S |
| Lật (`O ≥ 2`) | 75 + 200 + 20·U + 40·S | 75 + 40 | 0 (mất 200) | 15 | 160 − 15·O + 20·U + 40·S |
| Không đủ phiếu (`S ≥ 1`) | 75 + 40·S | 75 | 10 phí từ ngân sách | 15 cho mỗi người có mở phiếu | 40·S − 15·(U + O) |
| Bốc hội đồng hỏng | 75 | 75 | 10 phí từ ngân sách | không có | 0 |

Cả 10 tổ hợp phiếu cho tổng vào bằng tổng ra. Fuzz 512 lượt trên nguyên mẫu kiểm từng con số và số dư contract tới đơn vị nhỏ nhất.

| Trường hợp khác | Dòng tiền |
|---|---|
| Duyệt, không khiếu nại | 10 từ ngân sách tới người thẩm định |
| Từ chối đúng | 10 từ ngân sách tới người thẩm định |
| Từ chối, sau đó cùng hash được giải ngân ở lần kế | 25 từ cọc bị đốt, không có phí |
| Người thẩm định im lặng | 40 từ cọc bị đốt, không có phí |
| Dự án kết thúc | Ngân sách còn lại về chủ dự án |
| Milestone giải ngân | Đúng `amount` về chủ dự án |
| Hoàn tiền | `refundPool * góp / tổng góp còn lại`. Người nhận cuối lấy phần làm tròn |

Tiền đốt chuyển tới `0x…dEaD`, vì MockUSDC không có hàm đốt công khai. Đốt thay vì chia cho người thắng để không ai có lời khi tự dàn dựng một vụ thua.

### 2.6 E. Thời hạn

**Khoảng cách giữa milestone (lỗi M1).** v2 dùng mốc tuyệt đối, nên phải chứng minh hai mốc cách đủ xa. v3 dùng **thời lượng**: đồng hồ của milestone sau chỉ bắt đầu lúc milestone trước giải ngân. Hai cửa sổ không thể chồng nhau, nên không cần công thức khoảng cách.

| Phương án | Vấn đề |
|---|---|
| Mốc tuyệt đối, cách nhau ít nhất 80 ngày | Dự án 3 milestone dài tối thiểu 240 ngày dù mọi thứ suôn sẻ |
| **Thời lượng tương đối** | Người góp vốn không biết trước ngày chính xác, chỉ biết trần |

Một lần nộp dài nhất: bốc và thẩm định 9 ngày (24 giờ VRF, tối đa 5 ngày tới khi xử lý, 2 ngày quyết định, 2 ngày dư), chờ 3 ngày, khiếu nại 10 ngày (5 + 2 ngày niêm phong + 1 ngày mở, 2 ngày dư). Cộng 22 ngày. Sau mỗi lần không đạt có `max(hạn cũ, bây giờ + 7 ngày)` để nộp lại.

- Một milestone: tối đa `work + 3 × 22 + 2 × 7 = work + 80 ngày`.
- Cả dự án: tối đa `90 (gọi vốn) + tổng work (≤ 365) + 80 × số milestone`. Với trần 5 milestone là **855 ngày**, chỉ khi mọi người cố kéo tới hạn cuối ở mọi bước.
- Đường thuận lợi: mỗi milestone tốn khoảng 3 ngày ngoài thời gian làm việc.

**Mốc tiền ra muộn nhất từ mọi trạng thái.** Mọi hàm thoát ở đây ai cũng gọi được.

| Trạng thái | Hết hạn sau | Lối thoát | Kết quả |
|---|---|---|---|
| Funding | `FUNDING_DEADLINE` | `expire()` | Hoàn tiền |
| Working | `workDeadline` | `expire()` | Hoàn tiền |
| InReview | `stageSince + 9 ngày` | `Coordinator.settle()` (sớm hơn), `expire()` | `Undecided`: làm lại hoặc hoàn tiền |
| Held | `stageSince + 3 ngày` | `release()` | Giải ngân |
| Challenged | `challengedAt + 10 ngày` | `Court.settle()` (sớm hơn), `expire()` | `Undecided`: làm lại hoặc hoàn tiền |
| Refundable | ngay | `refund()` của từng người góp | Tiền về ví |
| Completed | ngay | `withdraw()` của chủ dự án | Tiền về ví |

Bốn lối thoát của Escrow không gọi contract nào ngoài token, nên Pool, Coordinator, Court và Chainlink cùng hỏng thì tiền dự án vẫn ra. Cọc trong Pool thì phụ thuộc Coordinator và Court gọi `release`. Hai contract này bất biến, và `settle` của chúng không có điều kiện nào phụ thuộc một người cụ thể.

Suất cọc bị khoá lâu nhất: người duyệt 2 + 3 + 10 ngày; người từ chối 7 ngày, cộng tối đa 22 ngày nếu chủ dự án nộp lại trong lúc đó; thành viên hội đồng 3 ngày.

**Đúng giây biên.** Quy tắc chung: hành động của người được hẹn chạy khi `t <= hạn`; lối thoát chỉ chạy khi `t > hạn`.

| Hạn | `t <= hạn` | `t > hạn` |
|---|---|---|
| `FUNDING_DEADLINE` | `contribute` | `expire` |
| `workDeadline` | `submit` | `expire` |
| `requestedAt + 1 ngày` | callback được ghi | `processDraws` ghi `Failed` nếu chưa có số |
| `requestedAt + 5 ngày` | `processDraws` chọn người | `processDraws` ghi `Failed` |
| `resolvedAt + 2 ngày` (thẩm định) | `decide` | `Coordinator.settle` phạt im lặng |
| `stageSince + 3 ngày` (Held) | `challenge` | `release` |
| `resolvedAt + 2 ngày` (niêm phong) | `commit` | `reveal` (hoặc sớm hơn khi đủ 3 phiếu niêm phong) |
| `mốc mở phiếu + 1 ngày` | `reveal` | `Court.settle` (hoặc sớm hơn khi đủ 3 phiếu mở) |
| `stageSince + 9 ngày` | `onDecision` | `expire` |
| `challengedAt + 10 ngày` | `onVerdict` có hiệu lực | `expire`; `Court.settle` vẫn chia tiền theo phiếu nhưng milestone là `Undecided` |
| `decidedAt + 7 ngày` (từ chối) | chờ | `Coordinator.settle` trả phí và nhả suất, nếu chưa có lần nộp kế |

Sau hạn 9 ngày và 10 ngày, `expire()` và `settle()` cùng gọi được nhưng cho **cùng** kết quả `Undecided`.

### 2.7 F. Kiến trúc

| Phương án | Vấn đề |
|---|---|
| Một Coordinator lớn | v2 đã 17.875 trên 24.576 byte, thêm bốc thăm và hội đồng thì vượt |
| Proxy hoặc clone | Trái quyết định "không proxy"; clone thêm một lớp phải kiểm |
| **5 contract, tiền của người thẩm định gom vào Pool** | Có 2 chỗ giữ tiền, 4 liên kết phải kiểm |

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
  CO -->|requestDraw, collect, pay, slash, release| POOL
  CT -->|requestDraw, collect, pay, slash, release| POOL
  POOL -->|xin số, trả ETH| VRF[Chainlink wrapper]
  VRF -->|số ngẫu nhiên| POOL
```

Pool **không gọi ngược** Coordinator hay Court khi bốc xong. Hai module đọc `drawResult`. Lý do: lời gọi ngược mà revert sẽ chặn cả hàng đợi, còn bọc `try/catch` thì người gọi có thể cấp thiếu gas để bỏ kết quả. Ngoại lệ duy nhất là `isExcluded`, hàm `view` chỉ đọc state đã đóng băng.

Kích thước và gas của nguyên mẫu (giới hạn 24.576 runtime, 49.152 initcode):

| Contract | Runtime | Initcode | Gas deploy trên fork Sepolia |
|---|---|---|---|
| ReviewerPool | 12.030 | 12.621 | 18.924.504 |
| ReviewCoordinator | 11.979 | 12.405 | 18.839.452 |
| AppealCourt | 8.670 | 9.003 | 13.724.188 |
| ProjectRegistry | 10.170 | 11.471 | 15.960.729 |
| MilestoneEscrow | 7.100 | 8.481 | nằm trong `createProject` |

| Hàm | Gas trên fork Sepolia | | Hàm | Gas trên fork Sepolia |
|---|---|---|---|---|
| `stake(1)` | 447.797 | | `challenge` | 1.241.698 |
| `createProject`, 1 milestone | 11.917.520 | | `commit` | 282.661 |
| `contribute`, làm dự án chạy | 499.843 | | `reveal` | 80.505 |
| `submit` | 1.357.345 | | `Court.settle`, lật | 861.960 |
| `processDraws`, 1 người | 512.593 | | `Coordinator.settle` | 92.212 |
| `processDraws`, 3 người | 693.051 | | Chainlink trả số | 152.539 |
| `decide` | 81.275 | | | |

Số này cao vì Sepolia đang chạy hardfork Amsterdam. Cùng `submit` theo luật `prague` tốn khoảng 349.000.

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
    InReview --> Held: onDecision(duyệt)
    InReview --> Working: từ chối, Undecided
    Held --> Challenged: onChallenge, trong 3 ngày
    Challenged --> Held: onVerdict(giữ)
    Challenged --> Working: lật, Undecided
    Held --> Working: release, còn milestone sau
  }
  Active --> Refundable: 2 lần từ chối hoặc lật, 3 lần nộp, hoặc quá workDeadline
  Active --> Completed: release milestone cuối
  Refundable --> [*]
  Completed --> [*]
```

### 3.2 Lượt thẩm định (một lần nộp)

```mermaid
stateDiagram-v2
  [*] --> ChoBoc: submit
  ChoBoc --> ChoQuyetDinh: processDraws, Found
  ChoBoc --> DaDong: Failed rồi settle, Undecided
  ChoQuyetDinh --> DaDuyet: decide(duyệt)
  ChoQuyetDinh --> DaTuChoi: decide(từ chối)
  ChoQuyetDinh --> DaDong: settle sau 2 ngày, phạt 40
  DaDuyet --> DaDong: settle sau giải ngân hoặc phán quyết
  DaTuChoi --> DaDong: settle khi lần kế có kết quả, sau 7 ngày, hoặc dự án kết thúc
  DaDong --> [*]
```

### 3.3 Khiếu nại

```mermaid
stateDiagram-v2
  [*] --> ChoHoiDong: challenge, thu 75
  ChoHoiDong --> NiemPhong: processDraws, 3 người
  ChoHoiDong --> DaXu: Failed rồi settle, trả 75
  NiemPhong --> MoPhieu: đủ 3 phiếu hoặc hết 2 ngày
  MoPhieu --> DaXu: đủ 3 phiếu mở hoặc hết 1 ngày, settle
  DaXu --> [*]
```

## 4. Hằng số

Tất cả là `constant`. Cột cuối là lý do từ mô phỏng, ở tỉ lệ kẻ gian `p = 25%` nếu không ghi khác.

| Hằng số | Giá trị | Ở đâu | Lý do |
|---|---|---|---|
| `SEAT` | 200e6 | Pool | Suất nhỏ nhất làm gian lận 500 lỗ ít nhất 10% cọc (lỗ 36,15). Suất 150 chỉ lỗ 4,17; suất 100 lời 27,81 |
| `MAX_MILESTONE_AMOUNT` | 500e6 | Escrow | Đầu vào chính sách. Ngưỡng hoà vốn là 680 ở 25% và 486 ở 30% |
| `FEE` | 10e6 | Coordinator | Thẩm định trung thực lời 2,28; duyệt bừa lỗ 20,59 |
| `BOND` | 75e6 | Court | Trả đủ 3 thành viên (45) và còn 30 cho người duyệt đúng. Khiếu nại bừa lỗ 54,95 |
| `BOUNTY` | 40e6 | Court | Khiếu nại đúng lời 13,95. Lớn hơn thì tự khiếu nại có lợi hơn |
| `JUROR_FEE` | 15e6 | Court | Thành viên trung thực lời 9,36, bỏ phiếu bừa 4,67 |
| `MINORITY_SLASH` | 20e6 | Court | Bằng 0 thì bỏ phiếu bừa (10,57) gần bằng trung thực (11,44) |
| `SILENT_SLASH` | 40e6 | Coordinator, Court | Gấp đôi phiếu thiểu số, và một người im lặng đủ trả 2 × 15 |
| `FALSE_REJECT_SLASH` | 25e6 | Coordinator | Từ chối bừa lỗ 17,51. Phạt 100 làm người trung thực lỗ 1,75 |
| `MAX_REJECTIONS`, `MAX_ATTEMPTS` | 2, 3 | Escrow | Cần hai người độc lập để đánh hỏng; lần thứ ba dành cho im lặng hoặc VRF hỏng |
| `CHALLENGE_WINDOW` | 3 ngày | Escrow | Gian lận 500 cần ít nhất 90,4% khả năng bị phát hiện, nên cửa sổ phải qua được cuối tuần. Chọn theo lịch, mô phỏng không đo thời gian |
| `REVIEW_PERIOD`, `COMMIT_PERIOD`, `REVEAL_PERIOD` | 2, 2, 1 ngày | Coordinator, Court | Chọn theo lịch |
| `RETRY_PERIOD`, `REJECT_HOLD` | 7 ngày | Escrow, Coordinator | Bằng nhau, để suất của người từ chối không bị giữ quá hạn nộp lại |
| `REVIEW_LIMIT`, `APPEAL_LIMIT` | 9, 10 ngày | Escrow | 5 + 2 và 5 + 2 + 1, cộng 2 ngày dư |
| `VRF_TIMEOUT`, `DRAW_EXPIRY` | 1, 5 ngày | Pool | §2.3 |
| `CALLBACK_GAS`, `CONFIRMATIONS`, `MAX_TRIES` | 300.000, 10, 256 | Pool | §2.2, §2.3 |
| `MIN_WALLETS` | 8 | Coordinator | Hai lượt đầy đủ, mỗi lượt 4 ví |
| `MAX_MILESTONES` | 5 | Escrow | Giữ trần 855 ngày |
| `MAX_FUNDING_DURATION`, `MIN_WORK`, `MAX_TOTAL_WORK` | 90, 1, 365 ngày | Escrow | Trần thời gian, sửa F3 và F4 |

Hằng số dùng ở hai contract phải được constructor của Registry đối chiếu: `Coordinator.REJECT_HOLD == Escrow.RETRY_PERIOD`, `Coordinator.SEAT == Court.REVIEWER_SEAT == Pool.SEAT`.

## 5. Bảng hàm

Nguyên mẫu chỉ để thử rủi ro và đo. Chỗ nào nguyên mẫu khác đặc tả thì theo đặc tả.

`t` là `block.timestamp`. "Module" là Coordinator hoặc Court. Mọi hàm đổi state có chuyển token, gửi ETH hoặc gọi Pool đều `nonReentrant`.

### 5.1 ReviewerPool

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `stake(count)` | Ai cũng được | `1 <= count <= 20` | Thu `count × 200`, thêm suất | `Staked` | `NothingToDo`, `Inexact` |
| `topUp(seat)` | Chủ suất | Không khoá, chưa xin rút, số dư < 200 | Thu phần thiếu, `availableSince = t` | `ToppedUp` | `NotSeatOwner`, `SeatBusy`, `Exiting`, `NothingToDo` |
| `requestExit(seat)` | Chủ suất | Chưa xin rút. Đang khoá vẫn xin được | `exitAt = t` | `ExitRequested` | `NotSeatOwner`, `Exiting` |
| `withdrawSeat(seat)` | Chủ suất | Đã xin rút, không khoá, mọi lượt có `requestedAt <= exitAt` đã xử lý | Trả số dư, đặt số dư về 0, **giữ nguyên `owner`**; gỡ khỏi danh sách nếu hàng đợi trống | `Withdrawn` | `NotSeatOwner`, `SeatBusy`, `NotExiting`, `Pending`, `NothingToDo` |
| `prune(seat)` | Ai cũng được | Đã xin rút, không khoá, hàng đợi trống, còn trong danh sách | Gỡ khỏi danh sách | `Pruned` | `NothingToDo`, `Pending` |
| `requestDraw(chain, tag, count, payer)` payable | Module | `msg.value >= giá` | Tạo lượt, chốt `snapshot`, xin số, trả ETH dư cho `payer` **sau cùng** | `DrawRequested` | `OnlyModule`, `Underpaid`, `RefundFailed` |
| `rawFulfillRandomWords` | Wrapper | Không revert khi wrapper gọi | Ghi số nếu lượt chưa có số và chưa quá 24 giờ | `WordStored` | revert nếu không phải wrapper |
| `processDraws(maxTries)` | Ai cũng được | Có việc để làm | Xử lý theo thứ tự; khoá suất trúng | `DrawResolved` | `NothingToDo` |
| `collect(from, amount)` | Module | `from` là người gọi module | Thu token, cộng `funds[module]` | `Collected` | `OnlyModule`, `Inexact` |
| `pay`, `burn` | Module | Đủ `funds[module]` | Trừ `funds`; cộng `credit[to]` hoặc chuyển tới `0x…dEaD` | `Credited`, `Burned` | `OnlyModule` |
| `slash(seat, amount, to)` | Module đang khoá suất | Số dư đủ, `to` là Coordinator hoặc Court | Suất sang `funds[to]` | `Slashed` | `OnlyModule` |
| `release(seat)` | Module đang khoá suất | | Nhả suất, `availableSince = t` | `Released` | `OnlyModule` |
| `claim()` | Ai có `credit` | | Trả hết `credit` | `Claimed` | `NothingToDo` |

Chọn suất thứ `i`: `live[uint256(keccak256(abi.encode(word, i))) % snapshot]`, `i` từ 0, bỏ suất không hợp lệ. `processDraws` dừng giữa chừng được: `tries` và danh sách đã chọn nằm trong storage. `chain = keccak256(abi.encode(projectId, milestone))` nối các lượt của cùng milestone để loại người cũ; tối đa 6 lượt.

`owner` của suất **không bao giờ bị xoá**, kể cả sau khi rút. Nguyên mẫu đầu xoá `owner`, nên người từ chối có thể rút, cọc lại bằng cùng ví, rồi ngồi hội đồng của chính milestone đó. Test `test_rejoinedWalletStaysExcluded` tái hiện lỗi này.

### 5.2 MilestoneEscrow

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| constructor | Registry | 1–5 milestone, mỗi cái 1..500e6, work ≥ 1 ngày, tổng ≤ 365 ngày, hạn gọi vốn trong (t, t + 90 ngày] | Ghi điều khoản | | `BadTerms` |
| `contribute(amount)` | Ai cũng được, trừ chủ dự án | Funding, `t <= hạn`, không vượt mục tiêu | Cộng phần góp; đủ thì sang Active và đặt `workDeadline` | `Contributed`, `StateChanged` | `WrongState`, `TooLate`, `GoalExceeded`, `Unauthorized`, `Inexact`, `NothingToDo` |
| `onSubmit()` | Coordinator | Working, `t <= workDeadline` | `attempt++`, sang InReview | `StageChanged` | `Unauthorized`, `WrongState`, `TooLate` |
| `onDecision(approve)` | Coordinator | InReview, `t <= stageSince + 9 ngày` | Duyệt: Held, `stageSince = t`. Từ chối: `_end(Rejected)` | `StageChanged` hoặc `AttemptEnded` | như trên |
| `onChallenge()` | Coordinator | Held, chưa từng khiếu nại lần này, trong 3 ngày | Challenged, `challengedAt = t` | `StageChanged` | như trên |
| `onVerdict(upheld)` | Coordinator | Challenged, `t <= challengedAt + 10 ngày` | Giữ: Held, mốc cũ. Lật: `_end(Overturned)` | như trên | như trên |
| `onUndecided()` | Coordinator | InReview hoặc Challenged | `_end(Undecided)` | `AttemptEnded` | `Unauthorized`, `WrongState` |
| `release()` | Ai cũng được | Held, `t > stageSince + 3 ngày` | Cộng `creatorCredit`; sang milestone sau hoặc Completed | `AttemptEnded`, `StateChanged` | `WrongState`, `TooEarly` |
| `expire()` | Ai cũng được | §2.6 | §2.6 | `AttemptEnded`, `StateChanged` | `WrongState`, `TooEarly` |
| `withdraw()` | Chủ dự án | `creatorCredit > 0` | Trả hết | `Withdrawn` | `Unauthorized`, `NothingToDo` |
| `refund()` | Người góp | Refundable, còn phần góp | Trả theo tỉ lệ | `Refunded` | `WrongState`, `NothingToDo` |

`_end(r)`: ghi `result[milestone][attempt] = r`; nếu `r` khác `Undecided` thì `rejections++`; tới 2 lần từ chối hoặc 3 lần nộp thì Refundable, không thì về Working với `workDeadline = max(workDeadline, t + 7 ngày)`.

### 5.3 ReviewCoordinator

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `openBudget(projectId, creator, milestones)` | Registry | Nhóm có ≥ 8 ví | Thu `30 × milestones` từ chủ dự án | `BudgetOpened` | `Unauthorized`, `PoolTooSmall` |
| `submit(projectId, milestone, hash, uri)` payable | Chủ dự án | Đúng milestone đang làm, hash khác 0, URI 1–256 byte | `onSubmit`, xin 1 người | `Submitted` | `UnknownProject`, `Unauthorized`, `BadEvidence`, `WrongState` |
| `decide(projectId, milestone, attempt, approve, reportHash, uri)` | Người được bốc | Lượt `Found`, chưa quyết, `t <= resolvedAt + 2 ngày`, báo cáo có hash và URI | Ghi quyết định, `decidedAt`, gọi `onDecision` | `Decided` | `WrongState`, `Unauthorized`, `TooLate`, `BadEvidence` |
| `settle(projectId, milestone, attempt)` | Ai cũng được | Theo bảng dưới, chưa settle | Trả phí hoặc phạt, nhả suất | `Settled` | `WrongState`, `TooEarly` |
| `closeBudget(projectId)` | Ai cũng được | Dự án đã kết thúc, mọi lần nộp đã settle | Ngân sách còn lại vào `credit` của chủ dự án | `BudgetClosed` | `TooEarly`, `WrongState` |
| `onChallenge(projectId, milestone, challenger)` | Court | Người khiếu nại khác chủ dự án và người duyệt | `Escrow.onChallenge` | | `Unauthorized`, `WrongState` |
| `onVerdict(projectId, milestone, attempt, verdict)` | Court | | Báo Escrow nếu lần nộp chưa đóng; lật thì chuyển 200 của người duyệt sang Court | | `Unauthorized` |

`settle` theo tình huống:

| Tình huống | Khi nào chạy | Làm gì |
|---|---|---|
| Lượt bốc `Failed` | Ngay | `onUndecided` nếu Escrow chưa đóng |
| Có người, không quyết | `t > resolvedAt + 2 ngày` | Phạt 40, đốt, nhả, `onUndecided` |
| Đã duyệt, không khiếu nại | Escrow cho `release` | `release`, phí 10, nhả |
| Đã duyệt, có khiếu nại | Sau phán quyết | Giữ: `release`, phí. Lật: chỉ nhả. Không đủ phiếu: phí, nhả |
| Đã từ chối, đã có lần nộp kế cùng hash | Lần kế có kết quả | Kế được giải ngân: phạt 25, đốt. Còn lại: phí 10 |
| Đã từ chối, lần nộp kế khác hash | Ngay | Phí 10, nhả |
| Đã từ chối, chưa có lần kế | Dự án rời milestone, hoặc `t > decidedAt + 7 ngày` | Phí 10, nhả |

### 5.4 AppealCourt

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `challenge(projectId, milestone, hash, uri)` payable | Ai cũng được trừ chủ dự án và người duyệt | Escrow ở Held, trong 3 ngày | Thu 75, xin 3 người | `Challenged` | `BadEvidence` và lỗi của `onChallenge` |
| `addEvidence(caseId, hash, uri)` | Ai cũng được | Chưa xử xong | Chỉ phát event | `EvidenceAdded` | `WrongState`, `BadEvidence` |
| `commit(caseId, sealed)` | Thành viên | `t <= resolvedAt + 2 ngày`, chưa niêm phong, `sealed` khác 0 | Ghi phiếu kín | `Committed` | `NotJuror`, `WrongState`, `TooLate` |
| `reveal(caseId, vote, salt)` | Thành viên | Đủ 3 phiếu kín hoặc hết hạn niêm phong; trong 1 ngày; hash khớp | Ghi phiếu | `Revealed` | `NotJuror`, `WrongState`, `TooEarly`, `TooLate`, `BadReveal` |
| `settle(caseId)` | Ai cũng được | Đủ 3 phiếu mở, hoặc hết hạn mở phiếu, hoặc bốc hỏng | Chia tiền theo §2.5, báo Coordinator, nhả suất | `CaseSettled` | `WrongState`, `TooEarly` |

Case lưu `drawPlusOne`, và giá trị 0 nghĩa là chưa xin số. Nguyên mẫu đầu lưu `draw`, nên lúc hoàn ETH dư, người khiếu nại gọi lồng `settle` được và huỷ một quyết định duyệt mà không mất cọc. Test `test_reenterRefund` tái hiện lỗi này. Contract thật phải có test tương đương.

### 5.5 ProjectRegistry và CredentialNFT

| Hàm | Ai gọi | Điều kiện | Đổi gì | Event | Lỗi |
|---|---|---|---|---|---|
| `createProject(slug, uri, metadataHash, fundingDeadline, terms)` | Ai cũng được | Slug 3–64 byte, URI 1–256 byte, hash khác 0, `projectId` chưa có, đã `approve` Pool phần ngân sách | Tạo Escrow, mở ngân sách | `ProjectCreated` | `BadSlug`, `Exists`, và lỗi của Escrow, Coordinator |
| constructor | Người deploy | Mọi liên kết và hằng số chung khớp (§8.2) | | | `BadBinding` |
| `CredentialNFT.issue(projectId)` | Ai cũng được | Escrow Completed | Như v2 | Như v2 | Như v2 |

`projectId = keccak256(abi.encode(creator, keccak256(bytes(slug))))`, như v2. CredentialNFT v3 giữ luật của v2 (không chuyển được, không quản trị, `tokenId` như cũ). Chỉ đổi cách đọc Escrow, và bỏ kiểm `reviewer()` vì Registry v3 đã bảo đảm.

## 6. Interface

```solidity
pragma solidity 0.8.30;

interface IReviewerPool {
    enum Status { Waiting, Found, Failed }
    struct Seat { address owner; uint64 availableSince; uint32 position; uint96 balance; uint64 exitAt; address holder; }

    function stake(uint256 count) external;
    function topUp(uint256 seat) external;
    function requestExit(uint256 seat) external;
    function withdrawSeat(uint256 seat) external;
    function prune(uint256 seat) external;
    function claim() external;
    function processDraws(uint256 maxTries) external;
    function requestDraw(bytes32 chain, uint256 tag, uint8 count, address payer) external payable returns (uint256 draw);
    function collect(address from, uint256 amount) external;
    function pay(address to, uint256 amount) external;
    function burn(uint256 amount) external;
    function slash(uint256 seat, uint96 amount, address to) external;
    function release(uint256 seat) external;
    function drawResult(uint256 draw) external view returns (Status status, uint64 resolvedAt, uint32[] memory seats);
    function requestPrice(uint256 gasPriceWei) external view returns (uint256);
    function getSeat(uint256 seat) external view returns (Seat memory);
    function seatOwner(uint256 seat) external view returns (address);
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
    enum Result { None, Released, Rejected, Overturned, Undecided }
    struct Terms { uint128 amount; uint64 workDuration; }

    function contribute(uint256 amount) external;
    function onSubmit() external;
    function onDecision(bool approve) external;
    function onChallenge() external;
    function onVerdict(bool upheld) external;
    function onUndecided() external;
    function release() external;
    function expire() external;
    function withdraw() external;
    function refund() external;
    function state() external view returns (ProjectState);
    function stage() external view returns (Stage);
    function current() external view returns (uint8);
    function attempt() external view returns (uint8);
    function rejections() external view returns (uint8);
    function workDeadline() external view returns (uint64);
    function stageSince() external view returns (uint64);
    function challengedAt() external view returns (uint64);
    function result(uint256 milestone, uint256 attempt) external view returns (Result);
    function contributionOf(address wallet) external view returns (uint256);
    function terms(uint256 milestone) external view returns (Terms memory);
    function milestoneCount() external view returns (uint256);
}

interface IReviewCoordinator is IDrawModule {
    function openBudget(bytes32 projectId, address creator, uint256 milestones) external;
    function submit(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri) external payable;
    function decide(bytes32 projectId, uint256 milestone, uint256 attempt, bool approve, bytes32 reportHash, string calldata uri) external;
    function settle(bytes32 projectId, uint256 milestone, uint256 attempt) external;
    function closeBudget(bytes32 projectId) external;
    function onChallenge(bytes32 projectId, uint256 milestone, address challenger) external returns (uint256 attempt);
    function onVerdict(bytes32 projectId, uint256 milestone, uint256 attempt, uint8 verdict) external;
    function reviewerOf(bytes32 projectId, uint256 milestone, uint256 attempt) external view returns (address);
    function budget(bytes32 projectId) external view returns (uint256);
}

interface IAppealCourt is IDrawModule {
    function challenge(bytes32 projectId, uint256 milestone, bytes32 hash, string calldata uri) external payable returns (uint256 caseId);
    function addEvidence(uint256 caseId, bytes32 hash, string calldata uri) external;
    function commit(uint256 caseId, bytes32 sealedVote) external;
    function reveal(uint256 caseId, uint8 vote, bytes32 salt) external;
    function settle(uint256 caseId) external;
    function voteHash(uint256 caseId, address juror, uint8 vote, bytes32 salt) external view returns (bytes32);
}

interface IProjectRegistry {
    function createProject(string calldata slug, string calldata uri, bytes32 metadataHash, uint64 fundingDeadline, IMilestoneEscrow.Terms[] calldata terms)
        external returns (bytes32 projectId, address escrow);
    function escrowOf(bytes32 projectId) external view returns (address);
    function projectOf(address escrow) external view returns (bytes32);
}
```

Biến bất biến công khai: Pool `TOKEN`, `COORDINATOR`, `COURT`, `i_vrfV2PlusWrapper`; Escrow `CREATOR`, `COORDINATOR`, `TOKEN`, `GOAL`, `FUNDING_DEADLINE`; Coordinator `POOL`, `REGISTRY`, `COURT`; Court `POOL`, `COORDINATOR`; Registry `COORDINATOR`, `TOKEN`.

## 7. Bất biến và kế hoạch test

| # | Bất biến |
|---|---|
| I1 | Số dư token của Escrow ≥ `creatorCredit + refundPool` khi đã kết thúc, và ≥ `raised − đã giải ngân + creatorCredit` khi đang chạy |
| I2 | Số dư token của Pool ≥ tổng số dư suất + `funds[Coordinator]` + `funds[Court]` + tổng `credit`. Bằng nhau nếu không ai gửi nhầm token |
| I3 | `funds[Court]` bằng 75 × số vụ chưa xử; `funds[Coordinator]` bằng tổng `budget` |
| I4 | Tiền chỉ vào `creatorCredit` qua `release()`, và luôn sau ít nhất 3 ngày kể từ lần duyệt của đúng lần nộp đó |
| I5 | Kết quả `Rejected`, `Overturned`, `Undecided` không bao giờ đổi thành `Released` |
| I6 | Mỗi milestone giải ngân tối đa một lần; `Σ giải ngân + Σ hoàn = raised` khi rút hết |
| I7 | Người trong một lượt bốc là các ví khác nhau, không phải chủ dự án, người góp, người khiếu nại, hay người đã làm trên milestone đó |
| I8 | Với cùng số ngẫu nhiên, mọi thao tác của suất sau `requestedAt` và mọi cách chia bước không đổi kết quả |
| I9 | Suất bị khoá bởi tối đa một lượt; mỗi suất khoá thuộc một lần nộp hoặc một vụ chưa settle |
| I10 | Từ mọi trạng thái, chỉ tua thời gian và gọi các hàm "ai cũng gọi được" thì dự án kết thúc trong hạn §2.6 |
| I11 | Ở mỗi giây biên, hàm của người được hẹn và lối thoát không cùng chạy được |
| I12 | Mỗi lần nộp settle đúng một lần, và ngân sách không bao giờ âm |

- **Unit:** mọi dòng của bảng §2.5, §2.6, §5, ở `hạn` và `hạn + 1`.
- **Fuzz:** tổ hợp phiếu, thứ tự vào ra nhóm, cỡ bước `processDraws`.
- **Invariant:** handler với nhiều dự án và nhiều ví. Bật `fail_on_revert` cho nhóm hàm luôn phải chạy được.
- **Fork:** wrapper thật trên Sepolia. Lặp lại test gas callback, vì mock không phát hiện được lỗi thiếu gas.
- **Tấn công:** gọi lồng lúc hoàn ETH, số tới trễ, số giả, token gửi nhầm, Escrow tự deploy.
- **Phủ nhánh:** từ 95% cho mỗi contract v3, đo riêng từng file `src`. Nhánh không tới được phải ghi `file:dòng` và lý do. Dự kiến gồm: `Inexact` (MockUSDC luôn chuyển đủ; phủ bằng token giả), `words.length == 0`, và kiểm trùng trong `prune`. Số gốc v2: Escrow 87,84%, Coordinator 86,96%, Staking 89,29%.
- **Công cụ:** Slither và Halmos như v2. CI chạy `v3_economics.py --check`.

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
| Một giao dịch như `V2CoreDeployment` | Tổng khoảng 67,4 triệu gas. Initcode gộp khoảng 45.500 byte, sát giới hạn 49.152 |
| Factory CREATE2 nhiều bước | Thêm một contract phải kiểm |
| **5 giao dịch riêng từ một ví, địa chỉ tính trước theo nonce** | Dừng giữa chừng thì phải làm lại từ đầu |

Thứ tự với nonce `n`: Pool (`n`), Coordinator (`n+1`), Court (`n+2`), Registry (`n+3`), CredentialNFT (`n+4`). Constructor của Registry đọc và so cả bộ: token, wrapper, Pool, Coordinator, Court trỏ đúng nhau và trỏ đúng Registry, cùng các hằng số dùng chung. Sai một chỗ thì Registry không tồn tại. Khi đó Coordinator từ chối mọi lời gọi, nên không ai mất tiền dự án. Giao dịch lạ chen vào làm lệch nonce cũng dẫn tới kết quả này.

Trước khi Registry có thật, giao diện và manifest không công bố địa chỉ Pool, để không ai cọc sớm. Ai lỡ cọc vẫn rút được, vì `requestExit` và `withdrawSeat` không cần Coordinator.

Tổng gas khoảng 67,4 triệu cho 4 giao dịch, lớn nhất 18,9 triệu. CredentialNFT v2 tốn 11,9 triệu, bản v3 chưa đo.

### 8.3 Build lại v2 sau v3

Làm như v1: tag `v2.1.0` giữ source v2. `check:sepolia-bytecode` thêm một worktree tạm ở tag `v2.1.0`, build và so với [v2-bytecode.json](../contracts/deployments/v2-bytecode.json) và chain. Các test đang ghim artifact v2 vào `contracts/out` phải chuyển sang file bytecode đã lưu. MockUSDC và Phase 5 vẫn build từ `main`.

## 9. Mô phỏng kinh tế

**Kiểm mô phỏng.** Công thức `3p² − 2p³` ở `p = 0,2` là 0,104; mô phỏng ra 0,1044 với 200.000 lượt. Sổ cái từng lượt luôn cân. Kỳ vọng tính chính xác và Monte Carlo khớp trong 4 sai số chuẩn.

**Giả định, không phải số đo:** người trung thực nhầm 5%; công thẩm định 3, công thành viên 2, công khiếu nại 2, phí VRF 1.

### 9.1 Cọc cố định 100 bảo vệ tới đâu

Không nhầm lẫn, luôn có người khiếu nại, không thưởng: ngưỡng hoà vốn là 3.471 ở `p = 10%`, **861** ở 20%, 363 ở 30%. Khớp ước tính 860.

| Cách | Kết quả | |
|---|---|---|
| Cọc tăng theo milestone | Milestone 5.000 cần cọc 1.600. Trong 60 ví trung thực giả định chỉ 6 ví đủ tiền, nên tỉ lệ kẻ gian trong nhóm đủ điều kiện từ 20% lên 41% và chúng lời 1.261 | Bỏ |
| Trần milestone | Cọc 200 bảo vệ tới 995 ở 20%, 680 ở 25%, 486 ở 30% | **Chọn, trần 500** |
| Kết hợp hai mức cọc | Chia nhóm làm hai, mỗi nhóm ít người hơn, bốc dễ hỏng hơn | Bỏ cho v3 |

### 9.2 Lời lỗ kỳ vọng của bốn vai

Đơn vị mUSDC mỗi việc.

| Vai | Hành vi | `p` = 20% | 25% | 30% |
|---|---|---|---|---|
| Thẩm định | Trung thực | 3,34 | 2,28 | 1,09 |
| | Luôn duyệt | −21,92 | −20,59 | −19,12 |
| | Luôn từ chối | −17,27 | −17,51 | −17,81 |
| | Im lặng | −40 | −40 | −40 |
| Hội đồng | Trung thực | 10,07 | 9,36 | 8,49 |
| | Bỏ phiếu bừa | 3,88 | 4,67 | 5,30 |
| | Luôn lật | 9,34 | 9,13 | 8,76 |
| | Bênh kẻ gian | −5,22 | −2,77 | −0,48 |
| Khiếu nại | Đúng | 20,31 | 13,95 | 6,93 |
| | Phá đám | −61,31 | −54,95 | −47,93 |
| Chủ dự án | Làm thật (chi phí 70%) | 103,98 | 89,45 | 72,39 |
| | Nộp rác, không có suất | −16,63 | −16,63 | −16,63 |
| | Gian, có người thẩm định của mình | −71,89 | −36,15 | **+3,74** |

Trung thực là lựa chọn tốt nhất ở `p ≤ 25%`. Hai chỗ yếu: "luôn lật" gần bằng trung thực và vượt ở 30%, vì giả định 80% khiếu nại là đúng; "bỏ phiếu bừa" vẫn dương nhưng kém trung thực.

### 9.3 Vùng an toàn và không an toàn

Milestone lớn nhất mà gian lận còn lỗ. Cột là khả năng có người khiếu nại.

| `p` | 100% | 95% | 90% | 80% | 50% |
|---|---|---|---|---|---|
| 0% | 21.939 | 3.310 | 1.675 | 771 | 197 |
| 10% | 2.735 | 1.727 | 1.126 | 617 | 179 |
| 20% | 995 | 848 | 655 | 425 | 147 |
| 25% | 680 | 606 | **492** | 340 | 128 |
| 30% | 486 | 436 | 368 | 268 | 109 |
| 40% | 252 | 223 | 197 | 155 | 72 |

- **Vùng công bố an toàn:** kẻ gian giữ ≤ 25% suất, ≥ 95% khả năng có người khiếu nại, hội đồng nhầm ≤ 5%, milestone ≤ 500.
- **Không an toàn:** `p` từ khoảng 30%; ít người theo dõi (milestone 500 cần ≥ 90,4% ở `p = 25%`); hội đồng nhầm 20% (chỉ chịu được `p` ≤ 16,3%); nhóm nhỏ (8 suất có 3 của kẻ gian: 37,1% chiếm đa số).
- **Dự án thật bị phá:** nhóm 50 suất có 20% thù địch và không ai im lặng thì 94,1% milestone tốt vẫn được trả; thù địch 30% và 30% người im lặng thì còn 77,9%.

## 10. Tự phá thiết kế

### 10.1 Lỗi đã tìm thấy và đã sửa

Mỗi lỗi đều có test tái hiện trên nguyên mẫu, đỏ trước khi sửa và xanh sau khi sửa.

| # | Lỗi | Hậu quả | Sửa |
|---|---|---|---|
| S1 | Suất của người từ chối bị giữ tới khi có lần nộp kế | Chủ dự án khoá cọc người khác tới một năm | `REJECT_HOLD` 7 ngày |
| S2 | Gọi lồng `settle` lúc hoàn ETH dư trong `challenge` | Huỷ một quyết định duyệt mà không mất cọc | `nonReentrant` và `drawPlusOne` |
| S3 | Suất xin rút mà chủ không rút thì nằm mãi trong danh sách | Bốc trượt nhiều dần | `prune` ai cũng gọi được |
| S4 | `withdrawSeat` xoá `owner` | Người cũ quay lại đúng milestone đã thẩm định | Giữ `owner` |

### 10.2 Lỗ hổng còn lại, không sửa được trong v3

| # | Cách phá | Tốn và được | Vì sao còn |
|---|---|---|---|
| R1 | Nhiều ví giả trên testnet | Gần như 0; chiếm đa số nhóm | mUSDC miễn phí, không xác minh danh tính |
| R2 | Mua chuộc 2 thành viên hội đồng | Khoảng 70 mUSDC để giữ milestone 500 | Hai người bị mua tạo thành đa số nên không bị phạt. Commit-reveal không ngăn được việc đưa salt |
| R3 | Giữ từ khoảng 30% số suất | Có lời với milestone gần 500 | Giới hạn toán học của hội đồng 3 người |
| R4 | Không ai theo dõi | Gian lận qua sau 3 ngày | Cơ chế cần người xem. Phát hiện sau 3 ngày thì không lấy lại được |
| R5 | Chủ dự án gỡ bằng chứng sau khi được duyệt rồi tự khiếu nại | Lời 40, người thẩm định mất 200 | Chỉ giảm được bằng quy tắc giữ bản sao (§2.4) |
| R6 | Chainlink giữ lại số, đổi giá hoặc tắt wrapper | Không ai lấy được tiền; dự án bị hoàn tiền | Tin vào nhà cung cấp số ngẫu nhiên |
| R7 | Hai người từ chối ác ý liên tiếp | Xác suất khoảng `p²`; dự án tốt bị hoàn tiền | Không cho khiếu nại quyết định từ chối (§2.4) |

## 11. Kế hoạch demo trên Sepolia

Hai dự án, mỗi dự án 1 milestone, chạy song song. **Cả 10 ví đều của Owner**, và trang demo phải nói rõ điều này. Demo chứng minh cơ chế chạy, không chứng minh người thẩm định độc lập.

| Ví | Số lượng | Việc |
|---|---|---|
| Chủ dự án | 1 | Tạo A (100 mUSDC) và B (500 mUSDC) |
| Người góp vốn, kiêm người khiếu nại B | 1 | Cần 100 + 500 + 75 = 675, một lần faucet là đủ |
| Người thẩm định | 8 | Mỗi ví 1 suất 200 |

| Giờ thật | Kịch bản A: không khiếu nại | Kịch bản B: khiếu nại và lật |
|---|---|---|
| Ngày 0 | Deploy, vào nhóm, tạo, góp vốn, nộp, bốc, duyệt | Như A, rồi khiếu nại, bốc 3 người, niêm phong, mở phiếu, phán quyết |
| Ngày 3 + 1 giây | `settle`, `withdraw` | |
| Ngày 7 (tuỳ chọn) | | `expire`, `refund` |

- **Chờ bắt buộc:** 3 ngày cho A. B xong trong ngày vì đủ 3 phiếu là mở được ngay. Độ trễ thật của VRF **chưa xác minh**; xấu nhất là 24 giờ rồi phải nộp lại.
- **Chữ ký:** khoảng 58: deploy 5, tám người thẩm định 24, chủ dự án 4, người góp vốn 5, A 5, B 15. Bước tuỳ chọn thêm khoảng 6.
- **ETH thử:** khoảng 115 triệu gas, tức 0,12 ETH ở 1 gwei. Chuẩn bị 0,3 ETH. Ba lần xin số tốn khoảng 0,0016 ETH. **LINK: 0.**
- **Đã giảm chữ ký bằng cách:** đủ vốn thì tự chạy, vào nhóm là đồng ý, `approve` một lần, `settle` gộp giải ngân với trả phí. Gộp giao dịch của ví (ERC-5792) có thể còn khoảng 31 chữ ký, nhưng **chưa xác minh** ví nào hỗ trợ trên Sepolia.
- **Không rút ngắn hằng số để demo nhanh.** Bản tua nhanh chạy trên Anvil.

## 12. Giao diện phải đổi ở prompt 4

Dùng từ "thẩm định". Mọi chuỗi có đủ tiếng Việt và tiếng Anh. v2 chuyển sang chỉ đọc, như v1.

| Phần | Việc |
|---|---|
| Người mới, chủ dự án (`features/beginner/steps.ts`) | Bỏ bước mời người thẩm định và bước khởi động. Thêm: trần 500, phí VRF, chờ bốc thăm, đếm ngược 3 ngày, nộp lại |
| Người mới, người góp vốn | Thêm: xem bằng chứng trong 3 ngày, khiếu nại, hoàn tiền |
| Người mới, người thẩm định | Bỏ lời mời. Thêm: vào nhóm theo suất, bị bốc trúng, giữ bản sao, bỏ phiếu kín, mở phiếu, rút suất |
| Sao lưu phiếu kín | Tải file chứa salt **trước** khi ký `commit`. Mất salt là mất 40 |
| Bản mô phỏng (`features/beginner/sim/`) | Viết lại theo luật v3. `simChain.differential.test.ts` so từng bước với contract v3 |
| Chuyên gia (`features/reviewer/*`, trang Sepolia) | Thay thẻ mời, đăng ký, cọc bằng: suất, hàng đợi bốc thăm, quyết định, khiếu nại, hội đồng, `credit`. Nút `processDraws`, `settle`, `expire`, `release` cho mọi người |
| Lớp chain (`blockchain/`) | ABI v3, danh sách bản phát hành v3, lỗi contract, luật giờ biên §2.6 |
| Tạo Escrow lẻ (`SepoliaEscrowPage`) | Bỏ đường chọn reviewer |
| Bản dịch (`i18n/messages/`) | Các bước, từ điển, lỗi, thẻ thẩm định, hội đồng, mô phỏng |
| `indexer/`, `preflight/` | Event v3; công cụ deploy 5 giao dịch, kiểm nonce và địa chỉ trước mỗi lần ký |
| Web công khai | Vẫn chỉ đọc và mô phỏng. Không mở giao dịch thật |
