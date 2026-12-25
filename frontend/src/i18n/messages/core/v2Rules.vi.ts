import type {Value} from '../../text';

export default {
  unixTime: (seconds: Value) => `${seconds} (Unix giây)`,
  fundingPast: (now: Value) => `Hạn góp vốn đã qua. Hãy chọn một thời điểm sau ${now}.`,
  fundingTooLong: (funding: Value, latest: Value, actual: Value) => `Hạn góp vốn quá xa: tối đa ${funding} kể từ bây giờ, tức muộn nhất ${latest}. Bạn đang chọn ${actual}.`,
  reviewTooLong: (days: Value, days2: Value) => `Thời gian đánh giá quá dài: tối đa ${days}, bạn đang nhập ${days2}.`,
  retryTooLong: (days: Value, days2: Value) => `Thời gian nộp lại quá dài: tối đa ${days}, bạn đang nhập ${days2}.`,
  firstTooEarly: (required: Value, actual: Value, activation: Value, buffer: Value) => `Cột mốc 1 có hạn nộp quá sớm: sớm nhất là ${required}, bạn đang chọn ${actual}. Cần đủ ${activation} để kích hoạt sau hạn góp vốn và thêm ${buffer} dự phòng.`,
  nextTooClose: (index: Value, index2: Value, required: Value, actual: Value, buffer: Value) => `Cột mốc ${index} có hạn nộp quá sát cột mốc ${index2}: sớm nhất là ${required}, bạn đang chọn ${actual}. Khoảng cách phải đủ cho 2 lần đánh giá, 1 lần nộp lại và thêm ${buffer} dự phòng.`,
  projectTooLong: (project: Value, latest: Value, actual: Value) => `Dự án kéo dài quá lâu: hạn nộp cuối tối đa ${project} kể từ bây giờ, tức muộn nhất ${latest}. Bạn đang chọn ${actual}.`,
  notSent: (scheduleIssueMessage: Value) => `${scheduleIssueMessage} Chưa gửi giao dịch.`,
  /** A length in days: "12.5" arrives with a point. */
  days: (count: string) => `${count.replace('.', ',')} ngày`,
  limitAt: (day: string, time: string) => `${day} lúc ${time}`,
};
