# Nguồn dữ liệu và quy trình đối chiếu

Trạng thái: **PARTIAL DATA COVERAGE**. Kiểm tra ngày 08/10/2026. `sources.ts` là catalog duy nhất; UI và metric lineage liên kết trực tiếp đến nó. Thư viện không tuyên bố chứa kỳ mới nhất của mọi doanh nghiệp, chỉ ghi kỳ mới nhất đã đối chiếu trong bộ dữ liệu này.

## Nguồn tài chính chính

| Nguồn | Kỳ / ngày | Dữ liệu sử dụng | Phạm vi và giới hạn |
|---|---|---|---|
| [OpenAI: Introducing OpenAI](https://openai.com/index/introducing-openai/) | 11/12/2015 | Thành lập, cam kết hỗ trợ | Cam kết không chứng minh tiền đã nhận |
| [OpenAI: vòng vốn 2025](https://openai.com/index/march-funding-updates/) | 31/03/2025 | Thông báo 40 tỷ USD; post-money 300 tỷ USD | Không có xác nhận tất cả tiền đã chuyển |
| [OpenAI: Scaling AI for everyone](https://openai.com/index/scaling-ai-for-everyone/) | 27/02/2026 | 110 tỷ USD vốn công bố; pre-money 730 tỷ USD; đối tác | Không phải doanh thu, net profit hoặc operating cash flow |
| [OpenAI: Our structure](https://openai.com/our-structure/) | Cơ cấu 28/10/2025 | Foundation/Group PBC và ownership lịch sử | Không dùng tỷ lệ cũ làm cap table hiện tại |
| [Golden Gate: quan hệ cổ đông](https://ggg.com.vn/quan-he-co-dong/) | Danh mục ngày kiểm tra | Định vị tài liệu và ngày công bố | Báo cáo thường niên 2025 công bố 20/04/2026 |
| [Golden Gate: báo cáo thường niên 2025](https://ggg.com.vn/wp-content/uploads/2026/04/Bao-cao-thuong-nien-2025-Updated_signed.pdf) | FY2025, cột so sánh 2024 | BCTC hợp nhất B02 và B03; kiểm toán EY | PDF 47 (kiểm toán), 50 (B02), 51 (B03); trang in 92–101. Không phải số Vuvuzela hoặc cửa hàng |
| [Vinhomes: báo cáo thường niên 2025](https://storage.googleapis.com/vinhomes-data-02/VIE_Vinhomes%20AR%202025%201-6_260411_Compressed_compressed.pdf) | FY2025, cột so sánh 2024 | BCTC hợp nhất B02/B03, kiểm toán EY | PDF 89, 92, 93; trang in 176–185. Đơn vị triệu VND. Ngày ký kiểm toán 23/03/2026; ngày công bố bản thường niên chưa xác minh |

Hai PDF được tải trực tiếp và đọc nội dung bằng pypdf trong `/tmp`, không scrape HTML để suy ra số liệu. Không đưa toàn bộ PDF vào repo. SHA-256 được ghi trong SourceReference và evidence manifest để nhận biết bản tài liệu đã đọc. Nguồn Vinhomes `/vi/bao-cao-tai-chinh` trả HTTP 403 qua công cụ, được ghi UNAVAILABLE; số liệu lấy từ PDF chính thức được tìm trên công bố của doanh nghiệp.

Golden Gate lưu số tiền VND nguyên; chi phí âm trong trình bày B02 được chuẩn hóa dương cho COGS với ghi chú. Vinhomes nguồn là triệu VND, chuẩn hóa nhân 1.000.000, không làm tăng độ chính xác gốc. Lợi nhuận gộp được đối chiếu với doanh thu trừ giá vốn. Lợi nhuận sau thuế hợp nhất và phần thuộc mẹ được giữ riêng.

Biểu đồ Golden Gate dùng **doanh thu thuần** B02 mã 10, không dùng **doanh thu bán hàng trước giảm trừ** mã 01 ở infographic. Cột so sánh 2024 được lấy từ cùng báo cáo 2025; không trộn với bản công bố 2024 khác phạm vi. Nếu sau này có số khác, cần đối chiếu báo cáo/phạm vi/điều chỉnh trước cập nhật; không chọn số lớn hơn.

## Nguồn giáo dục

- [GS1 EPCIS/CBV 2.0](https://ref.gs1.org/guidelines/epcis-cbv/2.0.0/): nền tảng trao đổi sự kiện chuỗi cung ứng; không xác nhận OpenTrace đã đạt chuẩn.
- [WHO Drinking-water](https://www.who.int/news-room/fact-sheets/detail/drinking-water): rủi ro và an toàn nước; không kiểm định cảm biến demo.
- [W3C VC 2.0](https://www.w3.org/TR/2025/REC-vc-data-model-2.0-20250515/): issuer/holder/verifier, privacy và trust model; không xác nhận dự án đạt KYC.
- [Ethereum gas](https://ethereum.org/developers/docs/gas/): gas và thực thi EVM; không chứng thực benchmark Aurora.
- [UNESCO GEM 2023](https://www.unesco.org/gem-report/en/publication/technology): vai trò/giới hạn công nghệ giáo dục; không xác nhận giấy phép Tutor Guild.
- [FAO carbon đất](https://www.fao.org/newsroom/detail/fao-publishes-its-first-global-assessment-of-soil-carbon-in-grasslands/en): khó khăn đo/giám sát; không công nhận chứng chỉ EcoChain.
- Trang sản phẩm OpenAI, Claude/Anthropic và Gemini/Google được dùng để xác nhận có sản phẩm, không tính thị phần hoặc doanh thu từ giá niêm yết.

## Chính sách: quốc gia, thời điểm và phạm vi

[Thuộc tính Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15](https://bocongan.gov.vn/chinh-sach-phap-luat/co-so-du-lieu-van-ban/luat-bao-ve-du-lieu-ca-nhan-1753688803) xác nhận Việt Nam, hiệu lực 01/01/2026. [Council of EU về GDPR](https://www.consilium.europa.eu/en/policies/data-protection-regulation/) xác nhận áp dụng từ 25/05/2018; trang có ngày rà soát 22/05/2026. Không suy ra ZK hoặc OpenAI tuân thủ toàn bộ pháp luật từ các thông tin này.

[PDF BIS về AI Diffusion Rule](https://media.bis.gov/sites/default/files/documents/05.07%20Recission%20of%20AI%20Diffusion%20Press%20Release%20(1)_0.pdf) ghi 12/05/2025; trang danh mục BIS liệt kê thông báo ngày 13/05/2025. Catalog giữ ngày của PDF, ghi sự khác biệt. Nội dung chỉ là ví dụ **lịch sử Hoa Kỳ** về thay đổi chính sách; không khẳng định đó là lệnh cấm đang có hiệu lực vào 08/10/2026. Không nêu mức thuế/phạt hoặc kết luận pháp lý từng dự án chưa xác minh.

## Những dữ liệu chưa có

OpenAI revenue, revenue run rate, net income, operating cash flow và tiền đầu tư thực nhận chưa được xác minh trong bộ nguồn này: `null`. Không có số thực cấp cửa hàng/Vuvuzela; không có ROI/IRR từng dự án Vinhomes/người mua; không xác minh cổ tức Golden Gate trong bộ nguồn. Sáu demo không có doanh thu, lợi nhuận hoặc lợi suất đã chứng thực. Đây là giới hạn công khai trên UI, không coi thiếu dữ liệu là số 0.

## Cập nhật

Đọc nguồn chính thức → ghi phiên bản, publisher, ngày, kỳ, scope, trang, kiểm toán → chuẩn hóa tiền/đơn vị minh bạch → xác minh arithmetic và lineage → chạy tests → review nội dung trước phát hành. Không cập nhật trực tiếp từ HTML hoặc dùng tên mã chứng khoán trùng (GGG có thể chỉ doanh nghiệp khác).
