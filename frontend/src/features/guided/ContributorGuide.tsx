import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect, useState} from 'react';
import type {OnchainSnapshot} from '../../blockchain/types';
import {amountLabel} from './model';
import {BeginnerGlossary, BeginnerTooltip, StepProgress} from './Guidance';
export function ContributorGuide({snapshot: s, amount, approvalNeeded, readRefundPrincipal, source}: {snapshot: OnchainSnapshot; amount: bigint; approvalNeeded: boolean; readRefundPrincipal?: () => Promise<bigint>; source?: string}) {
  const key = `${source}:${s.projectState}:${s.remainingRefundPool}:${s.blockNumber}:${s.blockTimestamp}:${s.account}:${s.accountContribution}:${s.accountRefundClaimed}`;
  const [retry, setRetry] = useState(0);
  const [quote, setQuote] = useState<{key:string; amount?:bigint; failed?:boolean}>();
  useEffect(() => {
    let valid = true;
    if (s.projectState === 2 && s.accountContribution > 0n && !s.accountRefundClaimed && readRefundPrincipal) {
      setQuote({key});
      void readRefundPrincipal().then(principal=>{
        if (principal <= 0n || s.accountContribution > principal) throw Error('Số vốn dùng để tính hoàn tiền không hợp lệ.');
        const amount=s.accountContribution===principal ? s.remainingRefundPool : s.remainingRefundPool*s.accountContribution/principal;
        if(valid)setQuote({key,amount});
      }).catch(()=>{if(valid)setQuote({key,failed:true});});
    }
    return ()=>{valid=false;};
  }, [key, s.projectState, s.remainingRefundPool, retry]);
  const shown = quote?.key === key ? quote : undefined;
  const remaining = s.fundingGoal > s.totalContributed ? s.fundingGoal-s.totalContributed : 0n;
  return <section className="guided-card contributor-guide" aria-label="Hướng dẫn đóng góp"><h2>Khoản đóng góp của bạn</h2>
    <p>Mục tiêu: {amountLabel(s.fundingGoal)} · Đã huy động: {amountLabel(s.totalContributed)} · Còn thiếu: {amountLabel(remaining)}</p>
    {s.projectState === 0 && <><StepProgress current={approvalNeeded ? 1 : 2} total={2} label={approvalNeeded ? 'Cho phép dùng token' : 'Xác nhận đóng góp'}/><p>Bạn đang chuẩn bị đóng góp {amountLabel(amount)}. Cấp quyền chưa chuyển tiền; giao dịch đóng góp sau đó mới chuyển token từ ví vào hợp đồng giữ vốn.</p></>}
    <p>Khi đủ điều kiện và được kích hoạt, vốn tiếp tục ở hợp đồng và được giải ngân theo cột mốc. Dự án vẫn có rủi ro không hoàn thành.</p>
    {s.projectState === 2 ? <div role="status"><h3>Dự án đã chuyển sang trạng thái hoàn tiền.</h3><p>Khoản có thể nhận: {s.accountRefundClaimed ? '0 mUSDC · đã nhận' : s.accountContribution===0n ? '0 mUSDC' : shown?.amount !== undefined ? amountLabel(shown.amount) : shown?.failed ? 'Chưa xác minh được; hãy đọc lại trước khi ký' : 'Đang kiểm tra quỹ và phần đóng góp'}</p>{shown?.failed && <button type="button" onClick={()=>setRetry(value=>value+1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Kiểm tra lại khoản hoàn</button>}<p>Đóng góp đã ghi nhận của ví: {amountLabel(s.accountContribution)}. Quỹ hoàn còn lại: {amountLabel(s.remainingRefundPool)}.</p><p>{s.accountRefundClaimed ? 'Ví này đã nhận hoàn tiền.' : s.accountContribution > 0n ? 'Bạn cần ký giao dịch nhận hoàn tiền. Hợp đồng tính khoản thực nhận từ đóng góp và quỹ còn lại; đối chiếu số tiền trước khi ký.' : 'Chưa có đóng góp đủ điều kiện của ví này.'}</p></div>
      : <p>Hoàn tiền chỉ khả dụng khi dự án chuyển sang trạng thái hoàn tiền; khoản thực nhận phụ thuộc đóng góp và quỹ còn lại, không bảo đảm hoàn toàn bộ.</p>}
    <BeginnerTooltip term="Escrow"/><BeginnerGlossary/><BeginnerTooltip term="Refundable"/>
  </section>;
}
