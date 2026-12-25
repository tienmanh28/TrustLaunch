export default {
  revenue: {
    label: 'Doanh thu',
    explanation: 'Giá trị hàng hóa, dịch vụ được ghi nhận theo chuẩn kế toán; không nhất thiết đã thu được tiền.',
    example: 'Bàn giao nhà có thể tạo doanh thu khi khách hàng vẫn còn khoản phải trả.',
  },
  'gross-profit': {
    label: 'Lợi nhuận gộp',
    explanation: 'Doanh thu thuần trừ giá vốn; chưa trừ toàn bộ chi phí vận hành, lãi vay và thuế.',
    example: 'Quán bán được nhiều món nhưng nguyên liệu và hao hụt cao thì phần lãi gộp còn ít.',
  },
  'operating-profit': {
    label: 'Lợi nhuận hoạt động',
    explanation: 'Kết quả từ hoạt động theo định nghĩa trong báo cáo; cần kiểm tra khoản tài chính và khoản bất thường có được tính vào không.',
    example: 'Hai doanh nghiệp có thể dùng chỉ tiêu khác nhau; không so sánh chỉ vì cùng tên.',
  },
  'net-profit': {
    label: 'Lợi nhuận ròng',
    explanation: 'Kết quả sau chi phí và thuế; lợi nhuận hợp nhất và phần thuộc cổ đông công ty mẹ là hai chỉ tiêu khác nhau.',
    example: 'Lợi nhuận doanh nghiệp không tự trở thành tiền lãi cho người tài trợ demo.',
  },
  'cash-flow': {
    label: 'Dòng tiền',
    explanation: 'Tiền thực thu và thực chi, tách hoạt động kinh doanh, đầu tư và tài chính.',
    example: 'Nhận vốn cổ phần làm tăng tiền nhưng không phải doanh thu bán hàng.',
  },
  capex: {
    label: 'Chi đầu tư tài sản',
    explanation: 'Tiền mua hoặc xây tài sản sử dụng nhiều kỳ; thường ảnh hưởng dòng tiền trước khi chi phí khấu hao được ghi nhận đầy đủ.',
    example: 'Mua cảm biến hoặc xây bếp cần tiền ngay.',
  },
  'working-capital': {
    label: 'Vốn lưu động',
    explanation: 'Nguồn lực cần cho tồn kho và công nợ trong chu kỳ vận hành; định nghĩa đơn giản là tài sản ngắn hạn trừ nợ ngắn hạn.',
    example: 'Trả nhà cung cấp trước khi khách thanh toán tạo nhu cầu vốn.',
  },
  debt: {
    label: 'Vốn vay',
    explanation: 'Nghĩa vụ trả nợ theo hợp đồng, thường gồm gốc và lãi; thứ tự ưu tiên phụ thuộc điều khoản và pháp luật.',
    example: 'Vay xây nhà tạo áp lực thanh toán dù chưa bán được nhà.',
  },
  equity: {
    label: 'Vốn chủ sở hữu',
    explanation: 'Quyền sở hữu với phần tài sản còn lại sau nghĩa vụ; quyền biểu quyết và phân phối phụ thuộc loại cổ phần.',
    example: 'Góp token vào escrow không tự cấp cổ phần doanh nghiệp.',
  },
  dividend: {
    label: 'Cổ tức',
    explanation: 'Phân phối cho cổ đông theo quyết định hợp lệ và điều kiện áp dụng; không phải lợi suất chắc chắn.',
    example: 'Doanh nghiệp có lợi nhuận vẫn có thể giữ lại để tái đầu tư.',
  },
  valuation: {
    label: 'Định giá',
    explanation: 'Giá trị được thỏa thuận hoặc ước lượng; pre-money trước vốn mới, post-money sau vốn cổ phần mới theo giả định đơn giản.',
    example: 'Tăng định giá trên giấy không chứng minh nhà đầu tư đã bán cổ phần lấy tiền.',
  },
  roi: {
    label: 'Tỷ suất lợi ích đầu tư (ROI)',
    explanation: 'Lãi ròng của chính nhà đầu tư sau chi phí chia vốn đầu tư; cần đầy đủ lợi ích và chi phí, không thể dùng lợi nhuận hợp nhất thay thế.',
    example: 'Thiếu dòng tiền hoàn trả và quyền lợi thì chưa tính được ROI người góp vốn demo.',
  },
  irr: {
    label: 'Tỷ suất hoàn vốn nội bộ (IRR)',
    explanation: 'Lãi suất làm giá trị hiện tại ròng của chuỗi dòng tiền bằng 0. XIRR xét ngày thực tế; có thể không có hoặc có nhiều nghiệm.',
    example: 'Không có thời điểm thu tiền thì không thể kết luận lợi suất năm.',
  },
  inflation: {
    label: 'Lạm phát',
    explanation: 'Mức tăng của mặt bằng giá; tác động đến doanh nghiệp phụ thuộc khả năng tăng giá bán và cơ cấu chi phí.',
    example: 'Giá thực phẩm tăng có thể thu hẹp biên lãi nếu menu chưa điều chỉnh.',
  },
  interest: {
    label: 'Lãi suất',
    explanation: 'Giá của vốn vay và yếu tố chiết khấu; lãi suất cao có thể tăng nghĩa vụ tài chính và thay đổi quyết định mua.',
    example: 'Người mua nhà cần xem khả năng trả nợ khi hết ưu đãi.',
  },
  exchange: {
    label: 'Tỷ giá',
    explanation: 'Giá một đồng tiền theo đồng tiền khác; quy đổi cần tỷ giá có ngày và nguồn, không trộn USD với VND.',
    example: 'Cảm biến nhập khẩu và doanh thu nội địa có thể chịu rủi ro tỷ giá.',
  },
  liquidity: {
    label: 'Thanh khoản thị trường',
    explanation: 'Khả năng mua bán tài sản trong thời gian phù hợp mà không phải giảm giá quá lớn.',
    example: 'Giá chào bán cao không chứng minh có người mua trả mức đó.',
  },
  'supply-demand': {
    label: 'Cung và cầu',
    explanation: 'Nhu cầu có khả năng chi trả phải gặp nguồn cung phù hợp; nhu cầu xã hội không tự thành hợp đồng mua hàng.',
    example: 'Cộng đồng cần dữ liệu nước sạch nhưng có thể chưa có ngân sách mua dịch vụ.',
  },
  'unit-economics': {
    label: 'Kinh tế trên một đơn vị',
    explanation: 'Doanh thu và chi phí gắn với một khách hàng, đơn hàng hoặc thiết bị; cần đo chi phí phục vụ và thu hút khách.',
    example: 'Một quán đông khách vẫn lỗ khi giảm giá, thuê nhà và nhân công vượt phần đóng góp từ đơn hàng.',
  },
  token: {
    label: 'Kinh tế token',
    explanation: 'Nguồn cung, nhu cầu sử dụng và quyền gắn với token cần cơ chế kiểm chứng; token không tự tạo lợi nhuận hay quyền sở hữu.',
    example: 'mUSDC testnet dùng để thực hành, không đại diện tiền đầu tư USD thật.',
  },
  milestone: {
    label: 'Tài trợ theo cột mốc',
    explanation: 'Chia giải ngân theo đầu ra được nghiệm thu giảm lượng vốn cấp trước; vẫn phụ thuộc chất lượng bằng chứng và người đánh giá.',
    example: 'Reviewer có thể chấp thuận nhầm bằng chứng, nên cần đối chiếu độc lập.',
  },
};
