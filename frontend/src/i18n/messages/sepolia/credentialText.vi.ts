import type {Value} from '../../text';

export default {
  notCoordinator: 'Reviewer của escrow không phải ReviewCoordinator (hệ thống reviewer có đặt cọc), nên dự án không đủ điều kiện.',
  refundable: 'Dự án đã kết thúc ở trạng thái hoàn tiền. Trạng thái này không thể chuyển sang hoàn tất, nên dự án không bao giờ đủ điều kiện.',
  notCompleted: (PROJECT_LABELS: Value) => `Dự án chưa hoàn tất (trạng thái hiện tại: ${PROJECT_LABELS}). Credential chỉ cấp khi milestone cuối được hoàn tất.`,
  scope: 'Credential xác nhận dự án đã đi hết vòng đời on-chain qua ReviewCoordinator; nó không chứng minh chất lượng dự án. Hãy xem mục tiêu gọi vốn và số milestone để tự đánh giá quy mô.',
};
