import type {ReactNode} from 'react';

export default {
  eyebrow: '01 · VẤN ĐỀ THỰC TẾ',
  title: 'Khi lời hứa đi trước tiến độ',
  intro: 'Trong gọi vốn Web3, tiền có thể được trao đi rất nhanh. Nhưng ai kiểm tra công việc đã thực sự hoàn thành? Những trường hợp dưới đây cho thấy vì sao câu hỏi đó quan trọng.',
  source: (publisher: ReactNode, evidenceDate: ReactNode) => <>Nguồn: {publisher}<small>{evidenceDate}</small></>,
  citedSummary: 'Tóm tắt có dẫn nguồn',
  viewSources: 'Xem nguồn',
  legalNote: 'Hai trường hợp NFT được tóm tắt theo cáo buộc của DOJ, không được trình bày như phán quyết kết tội.',
  bridgeEyebrow: 'TỪ LỜI HỨA ĐẾN BẰNG CHỨNG',
  bridgeTitle: 'Vốn nên đi cùng tiến độ có thể kiểm tra.',
  bridgeBody: 'Những câu chuyện này đặt ra một nhu cầu chung: giữ lại vốn theo từng giai đoạn, nhìn thấy bằng chứng và kiểm tra kết quả trước bước tiếp theo.',
};
