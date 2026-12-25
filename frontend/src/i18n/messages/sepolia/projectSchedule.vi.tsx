import type {ReactNode} from 'react';

export default {
  activationDeadline: 'Hạn kích hoạt',
  fundingDeadline: 'Hạn góp vốn',
  submissionDeadline: 'Hạn nộp bằng chứng',
  reviewDeadline: 'Hạn đánh giá',
  retryDeadline: 'Hạn nộp lại',
  currentDeadline: 'Hạn hiện tại',
  noDeadline: 'Không có hạn đang chạy',
  windowLabel: 'Hạn góp vốn và kích hoạt',
  activateUntil: 'Có thể kích hoạt tới',
  refundFrom: 'Có thể mở hoàn tiền từ',
  afterActivation: (activationDeadline: ReactNode) => <>sau {activationDeadline}, nếu dự án vẫn chưa được kích hoạt</>,
  afterFunding: (fundingDeadline: ReactNode) => <>sau {fundingDeadline}, nếu chưa góp đủ vốn</>,
  noActivationDeadline: 'Bản contract này không có hạn kích hoạt.',
  activationUnread: 'Chưa đọc được hạn kích hoạt.',
  overdue: <><strong>Đã quá hạn kích hoạt.</strong> Dự án không thể bắt đầu nữa. Bất kỳ ví nào cũng có thể mở hoàn tiền; sau đó mỗi người góp tự nhận lại tiền của mình.</>,
  fromSubmission: 'Tính từ lúc nộp bằng chứng',
  label: 'Lịch dự án',
  heading: 'Các milestone và hạn chót',
  timeNote: (blockNumber: ReactNode) => <>Thời gian hiển thị theo giờ Việt Nam, đọc từ block {blockNumber}.</>,
  unknown: 'Chưa xác định',
};
