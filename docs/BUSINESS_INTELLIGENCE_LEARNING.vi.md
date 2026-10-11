# Học từ code đã triển khai

## Vì sao có hai lớp nghiên cứu?

`cases.ts` lưu dữ liệu doanh nghiệp có tài liệu công bố. `profiles.ts` lưu đề xuất kinh tế của sáu demo. Hai lớp trả lời hai câu hỏi khác nhau: “đã công bố điều gì?” và “mô hình này cần kiểm chứng điều gì?”. `ResearchPages.tsx` liên kết sang demo để học khái niệm, không sao chép doanh thu thật sang dự án giả định.

## Vì sao cần provenance?

Một số tiền chỉ có nghĩa khi biết doanh nghiệp, kỳ, tiền tệ, phạm vi và định nghĩa. `FinancialMetric` trong `model.ts` giữ các thuộc tính đó. `SourceReference` trong `sources.ts` chỉ đến trang tài liệu; `MetricCard` cho xem nguồn và đầu vào. Nếu bỏ lineage, lợi nhuận hợp nhất rất dễ bị hiểu nhầm thành lợi nhuận một quán hoặc lợi suất người góp vốn.

## Vì sao không nhúng số tài chính vào UI?

Nếu số xuất hiện trực tiếp trong nhiều component, cập nhật kỳ báo cáo dễ làm các trang mâu thuẫn. `cases.ts` là tập dữ liệu curated versioned, UI chỉ render. Đây vẫn là dữ liệu tĩnh có kiểm soát; khác hardcode con số rải rác mà không nguồn/ngày. Dữ liệu chưa có là null, không đặt 0 vì 0 là một kết quả kinh tế cụ thể.

## Vì sao engine độc lập UI?

`engine.ts` chỉ nhận inputs và trả result hoặc reason. Có thể kiểm tra cùng một phép tính ở test, bảng KPI hay ứng dụng khác mà không cần ví hoặc trình duyệt. `decimal.ts` tránh lỗi nhị phân như 0.1+0.2, giữ số tiền lớn và quy tắc làm tròn. `engine.test.ts` dùng số synthetic riêng để kiểm tra toán, không đưa số đó lên trang công ty.

## Blockchain data khác business data thế nào?

Event, số dư escrow hoặc stake được xác minh từ blockchain phản ánh hành vi hợp đồng trên một mạng cụ thể. Nó không tự là tiền bán hàng, cổ phần hoặc lợi nhuận. Sáu project trong `mocks/projects.ts` còn là mô phỏng localStorage; `DemoEconomics` không gọi chúng TESTNET_VERIFIED. Các trang Sepolia thật vẫn dùng gateway/indexer cũ.

## On-chain evidence vì sao chưa là toàn bộ sự thật?

Hash hỗ trợ đối chiếu tệp có thay đổi không, không kiểm chứng người lấy mẫu nước đúng cách, nhà cung cấp giao hàng thật hoặc khách thanh toán đúng hóa đơn. `profiles.ts` yêu cầu kiểm định ngoài chuỗi khác nhau theo ngành. Reviewer staking có thể làm tăng chi phí quyết định xấu; nó không tạo kiến thức chuyên môn hoặc loại bỏ thông đồng.

## Doanh thu khác dòng tiền thế nào?

Doanh thu được ghi nhận theo chính sách kế toán; tiền có thể thu trước hoặc sau. Trong `cases.ts`, B02 (kết quả) và B03 (dòng tiền) là các metric riêng. Người mua ứng tiền chưa đồng nghĩa chủ đầu tư đã tạo doanh thu hoặc lợi nhuận. Một nhà hàng phải trả nguyên liệu và lương dù tiền bán chưa đủ trang trải mở cửa hàng mới.

## Vốn đầu tư vì sao không phải lợi nhuận?

Nhận vốn làm tăng nguồn tài trợ và thường phát sinh quyền/nghĩa vụ. Lợi nhuận là kết quả sau thu nhập và chi phí. OpenAI funding timeline tách cam kết, thông báo và cashReceived chưa xác minh. Tăng định giá chưa phải tiền cổ đông thu hồi; founder nhận giải ngân chưa chứng minh kinh doanh sinh lời.

## Gọi vốn thành công vẫn có thể thất bại vì sao?

Vốn giúp tạo sản phẩm, không tự tạo người trả tiền. Aurora cần giá trị hơn công cụ miễn phí, Water Grid cần ngân sách bảo trì, Tutor Guild cần cả người học lẫn gia sư phù hợp. Đạt goal demo không kiểm chứng những điều kiện đó. Trạng thái COMPLETED của EcoChain cũng không chứng minh tín chỉ được thị trường công nhận.

## Smart contract vì sao không giải quyết mọi quản trị?

Hợp đồng thực thi điều kiện được lập trình, không tự quyết định chất lượng sản phẩm hay tính đúng của thông tin pháp lý. `DemoEconomics.tsx` giải thích vốn giải ngân có thể không thu hồi được nếu người đánh giá chấp thuận sai. Cần tiêu chí, kiểm định, dữ liệu ngoài chuỗi và trách nhiệm con người.

## Tự kiểm tra hiểu biết

1. Vì sao không dùng 110 tỷ USD vốn công bố của OpenAI làm doanh thu?
2. Vì sao biên lợi nhuận gộp của Golden Gate không phải lợi nhuận một cửa hàng Vuvuzela?
3. Người mua nhà cần thêm dữ liệu gì để tính XIRR?
4. Một hash báo cáo cảm biến xác minh điều gì và không xác minh điều gì?
5. Khi REFUND chỉ hoàn phần đủ điều kiện, phần đã giải ngân chịu rủi ro nào?
6. Nếu đổi doanh thu FY2025 sang 6 tháng 2026, engine nên chấp nhận biên tính với giá vốn FY2025 không?

Mở nguồn và các phần giải thích trong UI để trả lời. Tài liệu này không thay phần học/checkpoint của từng PHASE blockchain.
