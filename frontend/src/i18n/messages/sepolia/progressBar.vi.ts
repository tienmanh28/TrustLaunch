import type {Value} from '../../text';

export default {
  label: 'Tiến độ',
  title: 'Tiến độ hoàn thành',
  released: (clampedReleased: Value) => `Đã giải ngân: ${clampedReleased}%`,
  inEscrow: (escrowOnlyPercentage: Value) => `Đang trong escrow: ${escrowOnlyPercentage}%`,
  reached: (clampedTotal: Value) => `Đạt: ${clampedTotal}%`,
};
