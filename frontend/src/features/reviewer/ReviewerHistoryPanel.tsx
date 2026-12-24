import {useReleasePath} from '../release/ReleaseContext';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import type {Address, Hex} from 'viem';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {type ReviewerHistoryRead} from '../../blockchain/reviewerHistoryGateway';
import {HistoryUnavailable,readCanonicalReviewerHistory,readProjectFinancialHistory} from '../../blockchain/canonicalFinancialHistory';
import {reviewerHistoryFor,reviewerHistoryTotals} from '../../blockchain/reviewerHistory';
import {musdc} from '../../blockchain/reviewerModel';
import {explorerTransaction} from '../../blockchain/config';
const labels:Record<string,string>={STAKE_DEPOSITED:'Stake đã nạp',STAKE_WITHDRAWN:'Stake đã rút',WITHDRAWAL_REQUESTED:'Yêu cầu rút stake',WITHDRAWAL_CANCELLED:'Hủy yêu cầu rút',
 REWARD_RESERVED:'Lời mời · thưởng dành trước',REWARD_UNRESERVED:'Đóng lời mời · hoàn thưởng dành trước',REVIEW_ACCEPTED:'Đã nhận đánh giá',STAKE_LOCKED:'Khóa stake',
 REVIEW_DECIDED:'Quyết định đánh giá',STAKE_RELEASED:'Giải phóng stake',REWARD_EARNED:'Phần thưởng được ghi nhận',REWARD_CLAIMED:'Phần thưởng đã nhận vào ví',SLASHED:'Phạt quá hạn',REVIEW_TIMED_OUT:'Đánh giá quá hạn',
 ContributionReceived:'Đóng góp vào escrow',CreatorWithdrawal:'Creator đã rút',RefundClaimed:'Contributor đã nhận hoàn tiền',MilestoneFinalized:'Milestone hoàn tất · ghi có cho Creator',ProjectMadeRefundable:'Escrow chuyển sang hoàn tiền',ProjectActivated:'Dự án đã kích hoạt',EvidenceSubmitted:'Bằng chứng đã nộp',MilestoneDecisionRecorded:'Quyết định milestone',COMPENSATION_CLAIMED:'Khoản bù đã nhận',PROJECT_ENROLLED:'Dự án đăng ký reviewer',BUDGET_FUNDED:'Ngân sách đã nạp',BUDGET_CLOSED:'Chốt ngân sách',BUDGET_REFUNDED:'Hoàn ngân sách'};
export function ReviewerHistoryPanel({account,gateway,projectId,escrow,load=readCanonicalReviewerHistory}:{account?:Address;gateway?:ReviewerGateway;projectId?:Hex;escrow?:Address;load?:typeof readCanonicalReviewerHistory}) {
 const releasePath=useReleasePath();
 const [result,setResult]=useState<{account?:Address;gateway:ReviewerGateway;projectId?:Hex;escrow?:Address;data:ReviewerHistoryRead}>(),[error,setError]=useState(''),[note,setNote]=useState(''),[loading,setLoading]=useState(false),[page,setPage]=useState(0),[retry,setRetry]=useState(0);
 useEffect(()=>{
  setResult(undefined);setError('');setNote('');setPage(0);
  if((!account&&!projectId)||!gateway){setLoading(false);return;}
  const controller=new AbortController();let active=true;setLoading(true);
  const timer=setTimeout(()=>{controller.abort();if(active){setError('Tải lịch sử quá lâu; thử lại.');setLoading(false);}},60000);
  void (projectId&&escrow?readProjectFinancialHistory(gateway,projectId,escrow,controller.signal):load(gateway,controller.signal)).then(data=>{if(active&&!controller.signal.aborted)setResult({account,gateway,projectId,escrow,data});}).catch(reason=>{if(!active||controller.signal.aborted)return;if(reason instanceof HistoryUnavailable)setNote(reason.message);else setError('Chưa xác minh được lịch sử reviewer. Tài sản hiện tại vẫn được đọc riêng từ chain.');}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[account,gateway,projectId,escrow,load,retry]);
 // Render gating prevents even one frame of the previous account's history.
 const data=result&&result.gateway===gateway&&result.projectId===projectId&&result.escrow===escrow&&(projectId||account&&result.account?.toLowerCase()===account.toLowerCase())?result.data:undefined;
 const entries=data?(projectId?data.entries:account?reviewerHistoryFor(data.entries,account):[]):[],totals=data&&account?reviewerHistoryTotals(data.entries,account):undefined;
 const visible=entries.slice(page*20,page*20+20);
 return <section className="space-y-3 rounded-2xl border p-5" aria-label={projectId?"Lịch sử tài chính dự án":"Lịch sử reviewer"}><h2 className="text-lg font-semibold">{projectId?"Lịch sử tài chính dự án":"Lịch sử reviewer"}</h2>
  {!account&&!projectId&&<p>Kết nối ví để xem lịch sử của bạn.</p>}
  {loading&&<p role="status">Đang tải lịch sử reviewer…</p>}
  {error&&<p role="alert">{error}</p>}
  {note&&<p role="status">{note} Số dư và quyền thao tác vẫn đọc trực tiếp từ contract.</p>}
  {(account||projectId)&&gateway&&<button className="tl-action tl-action--utility tl-action--refresh min-h-11" disabled={loading} onClick={()=>setRetry(n=>n+1)}><ActionIcon kind="refresh"/>Đọc lại lịch sử</button>}
  {data&&<><p>Nguồn: sự kiện Sepolia đã xác minh · đến block {data.snapshot.throughBlock} (đã chốt). Sự kiện sau mốc này chưa có trong lịch sử.</p>
   <p>Lịch sử giải thích giao dịch; số dư và quyền thao tác lấy từ contract hiện tại.</p>
   {projectId&&<p>Chỉ gồm sự kiện gắn được với dự án này. Phần thưởng và khoản bù đã nhận tính theo cả ví, nên nằm ở lịch sử của ví.</p>}
   {totals&&!projectId&&<p>Trong phạm vi đã đọc: stake nạp {musdc(totals.deposited)} · stake rút {musdc(totals.withdrawn)} · thưởng ghi nhận {musdc(totals.earned)} · thưởng đã nhận {musdc(totals.claimed)} · phạt {musdc(totals.slashed)} · {totals.completed} quyết định đã hoàn tất.</p>}
   {!entries.length&&<p>Không có sự kiện của ví này trong phạm vi đã đọc.</p>}
   <ol className="space-y-3">{visible.map(e=><li key={e.id} className="space-y-1 break-words border-t border-[color:var(--tl-border)] pt-3" data-event-id={e.id}>
    <p>{labels[e.category]??e.event}{e.approved!==undefined?e.approved?' · Chấp thuận':' · Từ chối':''}{e.outcome===3?' · Từ chối':''}{e.amount!==undefined?` · ${musdc(BigInt(e.amount))}`:''}</p>
    {e.projectId&&<p>Dự án <Link className="tl-action tl-action--inline tl-link tl-link--inline break-all" to={releasePath(`/sepolia/projects/${e.projectId}`)}>{e.projectId}</Link>{e.milestone!==undefined&&<span className="block">{`Milestone ${Number(e.milestone)+1} (ID ${e.milestone})${e.attempt!==undefined?` · Lần ${e.attempt}`:''}`}</span>}</p>}
    {e.reviewId&&<p className="break-all">Mã đánh giá: {e.reviewId}</p>}
    {e.category==='SLASHED'&&e.beneficiary&&<p className="break-all">Khoản bù được ghi có cho Creator {e.beneficiary} · chưa phải token đã nhận.</p>}
    {e.rewardReturned&&<p>Không có thưởng cho reviewer · hoàn {musdc(BigInt(e.rewardReturned))} về ngân sách dự án.</p>}
    {e.closeReason!==undefined&&<p>Lời mời: {['đã hủy','hết hạn','trạng thái đã thay đổi'][e.closeReason]}</p>}
    {e.scope==='wallet'&&<p>Toàn ví · không tách riêng theo dự án hoặc đánh giá.</p>}
    <p><span className="block">Block {e.blockNumber} · Log {e.logIndex}</span><a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark break-all" href={explorerTransaction(e.transactionHash)} target="_blank" rel="noreferrer">{e.transactionHash}</a></p>
   </li>)}</ol>
   {page>0&&<button className="tl-action tl-action--secondary min-h-11" onClick={()=>setPage(n=>n-1)}>Trang trước lịch sử</button>}
   {(page+1)*20<entries.length&&<button className="tl-action tl-action--secondary min-h-11" onClick={()=>setPage(n=>n+1)}>Trang tiếp lịch sử</button>}
  </>}
 </section>;
}
