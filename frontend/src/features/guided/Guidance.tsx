import {ActionIcon} from '../../components/ui/ActionIcon';
import {useId, type ReactNode} from 'react';
import {useGuidedMode} from './GuidedMode';
export const beginnerGlossary = {
  Approve: 'Cấp quyền cho một hợp đồng dùng tối đa số token bạn chọn. Đây chưa phải là chuyển tiền.',
  Escrow: 'Hợp đồng giữ tiền đóng góp và giải ngân hoặc hoàn lại theo các điều kiện của dự án.',
  Stake: 'Khoản bảo đảm của reviewer. Tổng stake gồm cả phần khả dụng, đang khóa và đang chờ rút.',
  Collateral: 'Phần stake bị khóa cho nhiệm vụ đã nhận. Phần này không thể dùng cho nhiệm vụ khác hoặc rút ngay.',
  Reviewer: 'Người đánh giá bằng chứng theo tiêu chí. Phase 3: Creator đề xuất, Reviewer nhận lời mời. Legacy: Creator chỉ định địa chỉ. Ví khác không bảo đảm danh tính độc lập.',
  Evidence: 'Tài liệu hoặc dữ liệu chứng minh kết quả cột mốc. Hợp đồng lưu dấu vân tay và đường dẫn, không lưu toàn bộ tệp.',
  'Evidence hash': 'Dấu vân tay của đúng byte bằng chứng. Nội dung thay đổi sẽ tạo dấu vân tay khác; hash không chứng minh chất lượng nội dung.',
  CID: 'Định danh nội dung trên IPFS. CID không tự bảo đảm tệp luôn có thể tải được.',
  IPFS: 'Mạng lưu trữ nội dung theo định danh. Cần giữ tệp được lưu và kiểm tra lại đúng byte.',
  Slash: 'Phần bảo đảm bị phạt khi reviewer đã nhận nhưng không quyết định đúng hạn. Phase 3 phạt 10 mUSDC mỗi lần quá hạn được xử lý.',
  Timeout: 'Xử lý nghĩa vụ quá hạn theo thời gian và trạng thái hợp đồng. Không tự xảy ra chỉ vì đồng hồ đã hết hạn.',
  Refundable: 'Dự án đã cho phép hoàn tiền. Khoản thực nhận phụ thuộc đóng góp của bạn và quỹ hoàn còn lại.',
  Milestone: 'Cột mốc có tiêu chí, phần vốn phân bổ và hạn nộp bằng chứng. Tiền chỉ được giải ngân theo quy tắc hợp đồng.',
  Reward: 'Phần thưởng được ghi có sau quyết định review hợp lệ. Ghi có và nhận token về ví là hai thao tác riêng.',
  Wallet: 'Ví xác nhận danh tính và ký giao dịch. Không cung cấp khóa bí mật hoặc cụm từ khôi phục cho TrustLaunch.',
  Network: 'Mạng blockchain đang dùng. Các giao dịch thử nghiệm này phải dùng đúng mạng được hiển thị.',
  Gas: 'Phí xử lý giao dịch của mạng, trả bằng token gốc của mạng. Phí này tách biệt số mUSDC của thao tác.',
  'Transaction hash': 'Mã giao dịch để kiểm tra receipt và trạng thái. Có mã chưa có nghĩa giao dịch đã thành công.',
  'Smart contract': 'Chương trình thực thi quy tắc trên blockchain. Một giao dịch đã xác nhận không có nút hoàn tác trong ứng dụng.',
} as const;
export function BeginnerTooltip({term}: {term: keyof typeof beginnerGlossary}) {
  const id = useId();
  return <details className="beginner-tooltip"><summary aria-controls={id} className="tl-action tl-action--disclosure">{term} · Giải thích</summary><p id={id}>{beginnerGlossary[term]}</p></details>;
}
export function StepProgress({current, total, label}: {current: number; total: number; label: string}) {
  return <section className="step-progress" aria-label="Tiến độ"><p>Bước {current} / {total}</p><progress value={current} max={total} aria-label={label}/><p>{label}</p></section>;
}
export type ActionGuide = {task: string; money: string; next: string; risk?: string};
export function ActionExplanation({task, money, next, risk}: ActionGuide) {
  return <section className="action-explanation" aria-label="Giải thích thao tác"><dl>
    <div><dt>Bạn sắp làm gì?</dt><dd>{task}</dd></div>
    <div><dt>Tiền có di chuyển không?</dt><dd>{money}</dd></div>
    <div><dt>Bạn có phải ký giao dịch không?</dt><dd>Có. Ví sẽ yêu cầu xác nhận một giao dịch; phí gas tính riêng.</dd></div>
    <div><dt>Sau bước này điều gì xảy ra?</dt><dd>{next}</dd></div>
  </dl>{risk && <p className="risk-notice">{risk}</p>}<p>Chỉ tiếp tục khi đúng ví và mạng. Giao dịch đã xác nhận không có nút hoàn tác.</p></section>;
}
export function AdvancedDetails({children}: {children: ReactNode}) {
  const {advanced} = useGuidedMode();
  return <details className="advanced-details" open={advanced}><summary className="tl-action tl-action--disclosure">Chi tiết Web3</summary>{children}</details>;
}
export function NextStepCard({title, children}: {title: string; children: ReactNode}) {
  return <aside className="guided-card next-step-card"><p className="section-eyebrow">BƯỚC TIẾP THEO</p><h2>{title}</h2>{children}</aside>;
}
export function DataStateGuide({state, detail, onRetry}: {state: 'loading' | 'empty' | 'error' | 'stale'; detail?: string; onRetry?: () => void}) {
  const copy = {loading:'Đang đọc và kiểm tra dữ liệu. Chưa thể kết luận danh sách trống.',empty:'Hiện chưa có dữ liệu phù hợp cho ví này.',error:'Chưa đọc được dữ liệu. Đây không phải là kết quả danh sách trống.',stale:'Dữ liệu trước đó đang được kiểm tra lại. Thao tác tài chính tạm khóa.'};
  return <section className="guided-card" role={state === 'error' ? 'alert' : 'status'} aria-label="Trạng thái dữ liệu"><p>{copy[state]}</p>{detail && <p>{detail}</p>}{onRetry && <button type="button" onClick={onRetry} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Đọc lại dữ liệu</button>}</section>;
}
export function recoveryMessage(error: string) {
  if (/429|rate limit|too many/i.test(error)) return 'Dịch vụ đọc dữ liệu đang quá tải. Chờ một chút rồi đọc lại; không gửi lại giao dịch để thử khắc phục.';
  if (/wrong.*network|chain|mạng khác/i.test(error)) return 'Bạn đang ở mạng khác hoặc chưa xác minh được mạng. Hãy chuyển sang mạng của dự án rồi đọc lại.';
  if (/reject|denied|hủy|từ chối yêu cầu/i.test(error)) return 'Bạn đã hủy yêu cầu trong ví. Nếu đã có mã giao dịch, kiểm tra receipt trước khi gửi lại.';
  if (/insufficient|không đủ/i.test(error)) return 'Kiểm tra số dư mUSDC, khoản bảo đảm khả dụng và phí gas của ví trước khi thử lại.';
  return 'Chưa hoàn tất thao tác. Đọc lại trạng thái; nếu có mã giao dịch, kiểm tra receipt trước khi gửi lại.';
}

export function BeginnerGlossary() {
  return <details className="beginner-glossary"><summary className="tl-action tl-action--disclosure">Giải thích thuật ngữ Web3</summary>{(Object.keys(beginnerGlossary) as (keyof typeof beginnerGlossary)[]).map(term=><BeginnerTooltip key={term} term={term}/>)}</details>;
}
