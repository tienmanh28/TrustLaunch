export default {
  at: (date: string, time: string) => `${date} lúc ${time}`,
  unix: (seconds: string) => `${seconds} (Unix giây)`,
  days: (count: bigint) => `${count} ngày`,
  hours: (count: bigint) => `${count} giờ`,
  minutes: (count: bigint) => `${count} phút`,
  seconds: (count: bigint) => `${count} giây`,
};
