import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  missing: 'Hãy chọn ngày kết thúc đợt gọi vốn.',
  helpFunding: 'Chọn khi bạn muốn kết thúc đợt gọi vốn.',
  helpMilestone: 'Chọn hạn nộp bằng chứng cho cột mốc này. Hạn này cần sau hạn gọi vốn và cột mốc trước.',
  earliest: 'Sớm nhất',
  earliestPending: 'Hiện ra khi bạn chọn mốc trước đó',
  latest: 'Muộn nhất',
  presetsLabel: 'Chọn nhanh hạn huy động',
  days: (days: ReactNode) => <>+{days} ngày</>,
  custom: 'Tùy chọn',
  date: 'Ngày kết thúc',
  openCalendar: (label: Value) => `Mở lịch chọn ngày: ${label}`,
  dateLabel: (label: Value) => `${label} · Ngày kết thúc`,
  time: 'Giờ kết thúc',
  timeLabel: (label: Value) => `${label} · Giờ kết thúc`,
  format: 'Ngày/tháng/năm · Giờ 24 giờ, ví dụ 17:00 hoặc 23:59.',
  ends: (formatDeadline: ReactNode) => <>Kết thúc: {formatDeadline}</>,
  remaining: (floor: ReactNode, floor2: ReactNode, localTimezone: ReactNode) => <>Còn khoảng {floor} ngày {floor2} giờ · {localTimezone}</>,
};
