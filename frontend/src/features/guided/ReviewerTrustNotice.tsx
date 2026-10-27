/** Presentation only: these limits describe existing protocol rules. */
export function ReviewerTrustNotice() {
  return <section className="text-sm space-y-2" aria-label="Giới hạn tin cậy của Reviewer">
    <p>Reviewer (người đánh giá) kiểm tra bằng chứng theo tiêu chí. Khác địa chỉ ví không chứng minh độc lập danh tính hoặc bảo đảm đánh giá đúng.</p>
    <details>
      <summary className="tl-action tl-action--disclosure">Ai chọn Reviewer và khoản bảo đảm có ý nghĩa gì?</summary>
      <p>Phase 3: Creator (người tạo) đề xuất Reviewer; nhiệm vụ chỉ bắt đầu khi Reviewer nhận lời mời. Legacy: Creator chỉ định địa chỉ Reviewer khi tạo dự án, không có cơ chế staking Phase 3.</p>
      <p>Phase 3 khóa 100 mUSDC (Mock USDC thử nghiệm) mỗi nhiệm vụ. Khi quá hạn được xử lý, Reviewer bị phạt 10 mUSDC. Staking này phạt việc không quyết định đúng hạn, không tự phát hiện hoặc phạt mọi quyết định gian dối.</p>
      <p>Quyền được tách theo địa chỉ; một người vẫn có thể dùng nhiều ví hoặc thông đồng. Không có bảo đảm danh tính độc lập. Hash bằng chứng giúp đối chiếu đúng bytes đã ghi nhận, không bảo đảm nội dung đúng hoặc chất lượng công việc.</p>
    </details>
  </section>;
}
