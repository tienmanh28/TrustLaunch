/** Presentation only: these limits describe existing protocol rules. */
export function ReviewerTrustNotice() {
  return <section className="reviewer-trust-notice text-sm space-y-2" aria-label="Giới hạn tin cậy của Reviewer">
    <p>Reviewer (người đánh giá) kiểm tra bằng chứng theo tiêu chí. Khác địa chỉ ví không chứng minh độc lập danh tính hoặc bảo đảm đánh giá đúng.</p>
    <details className="space-y-2">
      <summary className="tl-action tl-action--disclosure">Ai chọn Reviewer và khoản bảo đảm có ý nghĩa gì?</summary>
      <p>Dự án dùng Coordinator: Creator (người tạo) đề xuất Reviewer; nhiệm vụ chỉ bắt đầu khi Reviewer nhận lời mời. Dự án không dùng Coordinator: Creator chỉ định địa chỉ Reviewer khi tạo, và Reviewer không có khoản bảo đảm (stake).</p>
      <p>Mỗi nhiệm vụ khóa 100 mUSDC (Mock USDC thử nghiệm) của Reviewer. Khi quá hạn được xử lý, Reviewer bị phạt 10 mUSDC. Khoản bảo đảm này phạt việc không quyết định đúng hạn, không tự phát hiện hoặc phạt mọi quyết định gian dối.</p>
      <p>Quyền được tách theo địa chỉ; một người vẫn có thể dùng nhiều ví hoặc thông đồng. Không có bảo đảm danh tính độc lập. Hash bằng chứng giúp đối chiếu đúng bytes đã ghi nhận, không bảo đảm nội dung đúng hoặc chất lượng công việc.</p>
    </details>
  </section>;
}
