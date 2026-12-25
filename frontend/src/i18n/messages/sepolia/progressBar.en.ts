import type {Value} from '../../text';
import type vi from './progressBar.vi';

const en: typeof vi = {
  label: 'Progress',
  title: 'Progress to completion',
  released: (clampedReleased: Value) => `Paid out: ${clampedReleased}%`,
  inEscrow: (escrowOnlyPercentage: Value) => `In escrow: ${escrowOnlyPercentage}%`,
  reached: (clampedTotal: Value) => `Reached: ${clampedTotal}%`,
};

export default en;
