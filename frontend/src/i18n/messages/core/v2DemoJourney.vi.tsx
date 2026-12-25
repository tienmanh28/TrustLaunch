import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  creator: 'Chủ dự án',
  reviewer: 'Người thẩm định',
  helper: 'Ví thứ ba',
  title: (count: ReactNode) => <>Đã hoàn thành: {count} giao dịch thật</>,
  intro: (checkedAtBlock: ReactNode) => <>Đây là dữ liệu lưu, đã đối chiếu với Sepolia tới block {checkedAtBlock}. Bấm từng dòng để tự kiểm tra trên Etherscan.</>,
  viewTransaction: (index: Value, title: Value) => `Xem giao dịch ${index}, ${title}, trên Etherscan (mở tab mới)`,
  honest: 'Trung thực: đây là mạng thử với token thử, hợp đồng chưa được audit độc lập, và cả ba ví đều do cùng một người giữ. Dự án này cho thấy quy tắc chạy đúng, không cho thấy có ba bên độc lập.',
  /** Same order and same words as v2DemoJourney.json. */
  steps: [
    {title: 'Tạo dự án', change: 'Dự án cần 10 mUSDC, có một cột mốc; một két giữ tiền riêng được tạo.'},
    {title: 'Nạp 20 mUSDC tiền công thẩm định', change: 'Đủ cho hai lần thẩm định của một cột mốc. Phần chưa dùng lấy lại được khi dự án kết thúc.'},
    {title: 'Góp đủ 10 mUSDC', change: 'Tiền nằm trong két, chủ dự án chưa lấy được.'},
    {title: 'Khởi động dự án', change: 'Két chuyển sang trạng thái đang chạy; tiền góp được khoá trong két.'},
    {title: 'Nhận token thử', change: 'Người thẩm định lấy mUSDC miễn phí từ vòi token thử.'},
    {title: 'Cho phép dùng 100 mUSDC', change: 'Chữ ký 1 trên 2 của bước đặt cọc; chưa có tiền nào di chuyển.'},
    {title: 'Đặt cọc 100 mUSDC', change: 'Tiền cọc vào hợp đồng đặt cọc và vẫn thuộc về người thẩm định.'},
    {title: 'Nộp bằng chứng', change: 'Mã kiểm tra của file bằng chứng được ghi lên chain, không sửa lại được.'},
    {title: 'Mời người thẩm định', change: 'Chủ dự án mời một ví cụ thể xem bằng chứng.'},
    {title: 'Nhận lời mời', change: 'Tiền cọc của người thẩm định bị khoá trong lúc làm việc.'},
    {title: 'Quyết định: đồng ý', change: 'Người thẩm định xác nhận bằng chứng đạt và ghi mã kiểm tra của lý do. Tiền cọc được mở khoá.'},
    {title: 'Chốt cột mốc', change: 'Ai cũng bấm được bước này. 10 mUSDC được mở cho chủ dự án.'},
    {title: 'Cấp huy hiệu hoàn thành', change: 'Huy hiệu (Credential) vào ví chủ dự án và không chuyển cho ai được.'},
    {title: 'Nhận 10 mUSDC từ két', change: 'Két của dự án về 0 mUSDC.'},
    {title: 'Nhận 10 mUSDC tiền công', change: 'Người thẩm định nhận tiền công từ quỹ thẩm định.'},
  ],
};
