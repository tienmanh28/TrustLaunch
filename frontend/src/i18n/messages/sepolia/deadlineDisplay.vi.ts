import type {Value} from '../../text';

export default {
  notStarted: 'Chưa bắt đầu tính hạn',
  daysHours: (days: Value, hours: Value) => `${days} ngày ${hours} giờ`,
  hoursMinutes: (hours: Value, minutes: Value) => `${hours} giờ ${minutes} phút`,
  left: (remaining: Value) => `Còn ${remaining} (tại lần đọc chain)`,
  expired: 'Đã hết hạn',
};
