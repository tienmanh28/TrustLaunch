import type {ReactNode} from 'react';

export default {
  summary: 'Tóm tắt',
  contracts: 'Hợp đồng & địa chỉ',
  notes: 'Ghi chú quan trọng',
  goals: 'Mục tiêu kiểm chứng',
  milestone: (index: ReactNode) => <>Cột mốc {index}</>,
};
