# Bộ tính toán tài chính

## Module thuần và dữ liệu đầu vào

`frontend/src/features/intelligence/engine.ts` độc lập React, ví, RPC và localStorage. `decimal.ts` dùng BigInt hệ số và scale; cộng/trừ/nhân thập phân chính xác. Chia làm tròn half-away-from-zero; số chữ số ghi rõ trong output (mặc định 2; hỗ trợ 0–18). Giá trị lớn không qua Number để hiển thị tiền; `formatMetric` đổi sang tỷ với phép chia Decimal và vẫn có giá trị đầy đủ trong bảng.

`calculate(operation, inputs, digits)` trả `{ok:true,value,formula,inputIds,rounding}` hoặc `{ok:false,reason}`. Dữ liệu thiếu không trả 0. Kiểm tra metric code, nguồn/công thức, verified classification, đơn vị money, tiền tệ, doanh nghiệp, phạm vi, ngày hợp lệ và kỳ. Không dùng token testnet trong financial engine. Catalog/UI kiểm tra nguồn thực có trong `sources.ts`; engine không truy cập mạng hoặc tự chứng thực tài liệu mà caller đánh dấu VERIFIED.

## Công thức và điều kiện

| Operation | Công thức | Điều kiện |
|---|---|---|
| GROSS_PROFIT | Revenue − COGS | COGS đã chuẩn hóa dương |
| GROSS_MARGIN | Gross profit / Revenue × 100 | Doanh thu > 0 |
| OPERATING_MARGIN | Operating profit / Revenue × 100 | Đọc định nghĩa chỉ tiêu; B02 mã 30 VAS có thể gồm tài chính |
| NET_MARGIN | Net income / Revenue × 100 | Net income đúng phạm vi hợp nhất/riêng lẻ |
| REVENUE_GROWTH | (Kỳ này − kỳ trước) / kỳ trước × 100 | Hai kỳ không chồng lấn, cùng ngày đầu/cuối trong năm và thời lượng gần bằng nhau; bản đầu hỗ trợ so sánh cùng mùa qua năm |
| COST_RATIO | COGS / Revenue × 100 | Cùng kỳ/phạm vi |
| NET_DEBT | Nợ chịu lãi − tiền và tương đương tiền | Không dùng toàn bộ nợ phải trả; cần định nghĩa phạm vi đồng nhất |
| ROE | Net income / average equity × 100 | Bình quân vốn đúng kỳ, > 0 và có nguồn |
| ROA | Net income / average assets × 100 | Bình quân tài sản đúng kỳ, > 0 và có nguồn |
| ROI | Net investment gain / investment cost × 100 | Phạm vi INVESTOR của cùng người; không dùng net income công ty |
| POST_MONEY | Pre-money + new primary capital | Phạm vi ANNOUNCEMENT; toàn bộ vốn mới là cổ phần sơ cấp, cùng vòng/tiền tệ, không có điều khoản làm thay đổi phép cộng |
| OWNERSHIP | New primary capital / post-money × 100 | Giả định vòng vốn sơ cấp đơn giản, không thay cap table có công cụ pha loãng |

Bộ dữ liệu OpenAI dùng mã FUNDING_ANNOUNCED, không NEW_PRIMARY_CAPITAL: không tự tính post-money hoặc quyền sở hữu bằng cách coi toàn thông báo là tiền cổ phần đã thực nhận.

Không có quy đổi ngoại tệ: khác currency bị từ chối. Muốn thêm FX phải thiết kế tỷ giá có ngày/nguồn và lineage riêng trước; không dùng tỷ giá mặc định.

## IRR / XIRR

`xirr` yêu cầu cash flows có ngày ISO hợp lệ, amount thập phân, cùng currency/investorId, sourceId và verified. Bản đầu chỉ nhận VND/USD, từ chối token testnet như mUSDC và tiền tệ chưa hỗ trợ. Sắp xếp ngày, nhóm cùng ngày, phải có khoản ra trước và một lần đổi dấu. Nhiều lần đổi dấu bị từ chối thay vì chọn một nghiệm tùy ý. Dòng một chiều hoặc cùng một ngày không có lợi suất theo thời gian.

Giải `Σ CF_i / (1+r)^((date_i-date_0)/365) = 0` bằng bracket/bisection. `irr` dùng các khoảng đều 365 ngày cho dòng tiền định kỳ. Amount được kiểm tra Decimal; bước giải lũy thừa dùng Number nên đây là nghiệm số gần đúng, không phép tính đại số BigInt. Từ chối amount vượt Number.MAX_SAFE_INTEGER và nghiệm không bracket được trong miền hỗ trợ. Không đảm bảo cho dòng tiền rất nhỏ so với dòng lớn hoặc biểu thức gần suy biến; cần đánh giá sai số chuyên sâu trước dùng cho tài chính thực. Không có IRR/ROI trên UI demo vì không đủ dòng tiền và quyền lợi.

## Test và provenance

`engine.test.ts`: decimal lớn, 0.1+0.2, làm tròn âm/dương, missing, zero/negative denominator, wrong currency/period/scope/entity, loại chỉ số, ROI đúng chủ thể, funding assumptions, IRR/XIRR ngày thực/âm/không có nghiệm duy nhất.

`data.test.ts`: catalog, nguồn, công thức gộp đối chiếu B02, đơn vị triệu VND → VND, sáu identities/states, không có financial result giả cho demo. Số synthetic chỉ nằm trong unit tests.
