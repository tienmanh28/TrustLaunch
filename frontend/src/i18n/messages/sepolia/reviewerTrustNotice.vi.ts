export default {
  label: 'Giới hạn tin cậy của Reviewer',
  intro: 'Reviewer (người đánh giá) kiểm tra bằng chứng theo tiêu chí. Khác địa chỉ ví không chứng minh độc lập danh tính hoặc bảo đảm đánh giá đúng.',
  question: 'Ai chọn Reviewer và khoản bảo đảm có ý nghĩa gì?',
  selection: 'Dự án dùng Coordinator: Creator (người tạo) đề xuất Reviewer; nhiệm vụ chỉ bắt đầu khi Reviewer nhận lời mời. Dự án không dùng Coordinator: Creator chỉ định địa chỉ Reviewer khi tạo, và Reviewer không có khoản bảo đảm (stake).',
  collateral: 'Mỗi nhiệm vụ khóa 100 mUSDC (Mock USDC thử nghiệm) của Reviewer. Khi quá hạn được xử lý, Reviewer bị phạt 10 mUSDC. Khoản bảo đảm này phạt việc không quyết định đúng hạn, không tự phát hiện hoặc phạt mọi quyết định gian dối.',
  limits: 'Quyền được tách theo địa chỉ; một người vẫn có thể dùng nhiều ví hoặc thông đồng. Không có bảo đảm danh tính độc lập. Hash bằng chứng giúp đối chiếu đúng bytes đã ghi nhận, không bảo đảm nội dung đúng hoặc chất lượng công việc.',
};
