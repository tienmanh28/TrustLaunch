import type {ReactNode} from 'react';
import type {Wrap} from '../../text';

export default {
  issueDetails: (id: ReactNode) => <>Chi tiết lỗi {id}</>,
  versionLabel: 'Phiên bản contract',
  v1Replaced: 'v1 · đã được thay thế',
  oldReplaced: 'Bản cũ · đã được thay thế',
  replacedNote: (term: Wrap) => <>Đây là {term('bản đã được thay thế')}: không tạo dự án mới và không góp thêm tiền. Khi dự án mở hoàn tiền, người đã góp vẫn nhận lại được; người tạo dự án vẫn rút được khoản đã duyệt.</>,
  reason: 'Lý do thay thế:',
  knownIssues: 'Lỗi đã biết của bản v1',
  chooseVersion: 'Chọn phiên bản contract',
  v2: 'Bản v2',
  v1: 'Bản v1 (đã thay thế)',
};
