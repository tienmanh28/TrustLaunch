import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  label: 'Các bước tạo dự án',
  step: (current: ReactNode, count: ReactNode) => <>Bước {current} / {count}</>,
  goToLabel: 'Chuyển bước tạo dự án',
  goTo: 'Chuyển bước',
  progress: (labels: Value) => `Tiến độ tạo dự án: ${labels}`,
};
