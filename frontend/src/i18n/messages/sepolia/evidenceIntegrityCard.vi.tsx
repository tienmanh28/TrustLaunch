import type {ReactNode} from 'react';

export default {
  heading: 'BẰNG CHỨNG / TOÀN VẸN',
  original: 'Bằng chứng gốc',
  inEscrow: 'Bằng chứng trong escrow',
  sourceFile: 'File gốc',
  sourceChain: 'Dữ liệu on-chain',
  path: 'Đường dẫn bằng chứng (IPFS)',
  deadline: (deadline: ReactNode) => <>Hạn đánh giá: <strong>{deadline}</strong></>,
  publicCopy: 'Bản công khai: chưa kiểm tra tại đây',
};
