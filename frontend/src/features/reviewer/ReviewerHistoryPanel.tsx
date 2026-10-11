import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import type {Address} from 'viem';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {readReviewerHistory,type ReviewerHistoryRead} from '../../blockchain/reviewerHistoryGateway';
import {reviewerHistoryFor,reviewerHistoryTotals} from '../../blockchain/reviewerHistory';
import {musdc} from '../../blockchain/reviewerModel';
import {explorerTransaction} from '../../blockchain/config';
const labels:Record<string,string>={STAKE_DEPOSITED:'Stake đã nạp',STAKE_WITHDRAWN:'Stake đã rút',WITHDRAWAL_REQUESTED:'Yêu cầu rút stake',WITHDRAWAL_CANCELLED:'Hủy yêu cầu rút',
 REWARD_RESERVED:'Lời mời · reward dành trước',REWARD_UNRESERVED:'Đóng lời mời · hoàn reward dành trước',REVIEW_ACCEPTED:'Đã nhận đánh giá',STAKE_LOCKED:'Khóa stake',
 REVIEW_DECIDED:'Quyết định đánh giá',STAKE_RELEASED:'Giải phóng stake',REWARD_EARNED:'Reward được ghi nhận',REWARD_CLAIMED:'Reward đã nhận vào ví',SLASHED:'Phạt quá hạn',REVIEW_TIMED_OUT:'Đánh giá quá hạn',
 COMPENSATION_CLAIMED:'Khoản bù đã nhận',PROJECT_ENROLLED:'Dự án đăng ký reviewer',BUDGET_FUNDED:'Ngân sách đã nạp',BUDGET_CLOSED:'Chốt ngân sách',BUDGET_REFUNDED:'Hoàn ngân sách'};
export function ReviewerHistoryPanel({account,gateway,load=readReviewerHistory}:{account?:Address;gateway?:ReviewerGateway;load?:typeof readReviewerHistory}) {
 const [result,setResult]=useState<{account:Address;gateway:ReviewerGateway;data:ReviewerHistoryRead}>(),[error,setError]=useState(''),[loading,setLoading]=useState(false),[page,setPage]=useState(0),[retry,setRetry]=useState(0);
 useEffect(()=>{
  setResult(undefined);setError('');setPage(0);
  if(!account||!gateway){setLoading(false);return;}
  const controller=new AbortController();let active=true;setLoading(true);
  const timer=setTimeout(()=>{controller.abort();if(active){setError('Tải lịch sử quá lâu; thử lại.');setLoading(false);}},20000);
  void load(gateway,controller.signal).then(data=>{if(active&&!controller.signal.aborted)setResult({account,gateway,data});}).catch(()=>{if(active&&!controller.signal.aborted)setError('Chưa xác minh được lịch sử reviewer. Tài sản hiện tại vẫn được đọc riêng từ chain.');}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[account,gateway,load,retry]);
 // Render gating prevents even one frame of the previous account's history.
 const data=result&&account&&result.gateway===gateway&&result.account.toLowerCase()===account.toLowerCase()?result.data:undefined;
 const entries=data&&account?reviewerHistoryFor(data.entries,account):[],totals=data&&account?reviewerHistoryTotals(data.entries,account):undefined;
 const visible=entries.slice(page*20,page*20+20);
 return <section className="space-y-3 rounded-2xl border p-5" aria-label="Lịch sử reviewer"><h2 className="text-lg font-semibold">Lịch sử reviewer</h2>
  {!account&&<p>Kết nối ví để xem lịch sử của bạn.</p>}
  {loading&&<p role="status">Đang tải lịch sử reviewer…</p>}
  {error&&<p role="alert">{error}</p>}
  {account&&gateway&&<button className="min-h-11 underline" disabled={loading} onClick={()=>setRetry(n=>n+1)}>Đọc lại lịch sử</button>}
  {data&&<><p>Nguồn: sự kiện Sepolia đã index và kiểm tra replay · đến block {data.snapshot.throughBlock} (finalized). Sự kiện sau mốc này chưa có trong lịch sử.</p>
   <p>Lịch sử giải thích giao dịch; số dư và quyền thao tác lấy từ contract hiện tại.</p>
   {totals&&<p>Trong phạm vi đã index: stake nạp {musdc(totals.deposited)} · stake rút {musdc(totals.withdrawn)} · reward ghi nhận {musdc(totals.earned)} · reward đã claim {musdc(totals.claimed)} · phạt {musdc(totals.slashed)} · {totals.completed} quyết định đã hoàn tất.</p>}
   {!entries.length&&<p>Không có sự kiện của ví này trong phạm vi đã index.</p>}
   <ol className="space-y-3">{visible.map(e=><li key={e.id} className="space-y-1 break-words border-t pt-3" data-event-id={e.id}>
    <p>{labels[e.category]??e.event}{e.approved!==undefined?e.approved?' · Chấp thuận':' · Từ chối':''}{e.outcome===3?' · Từ chối':''}{e.amount!==undefined?` · ${musdc(BigInt(e.amount))}`:''}</p>
    {e.projectId&&<p>Dự án <Link className="break-all underline" to={`/sepolia/projects/${e.projectId}`}>{e.projectId}</Link>{e.milestone!==undefined?` · Milestone ${e.milestone} · Lần ${e.attempt}`:''}</p>}
    {e.reviewId&&<p className="break-all">Review ID: {e.reviewId}</p>}
    {e.rewardReturned&&<p>Không có reward cho reviewer · hoàn {musdc(BigInt(e.rewardReturned))} về ngân sách dự án.</p>}
    {e.closeReason!==undefined&&<p>Lời mời: {['đã hủy','hết hạn','snapshot đã thay đổi'][e.closeReason]}</p>}
    {e.scope==='wallet'&&<p>Toàn ví · không phân bổ giả định cho từng dự án hoặc review.</p>}
    <p>Block {e.blockNumber} · Log {e.logIndex} · <a className="break-all underline" href={explorerTransaction(e.transactionHash)} target="_blank" rel="noreferrer">{e.transactionHash}</a></p>
   </li>)}</ol>
   {page>0&&<button className="min-h-11 underline" onClick={()=>setPage(n=>n-1)}>Trang trước lịch sử</button>}
   {(page+1)*20<entries.length&&<button className="min-h-11 underline" onClick={()=>setPage(n=>n+1)}>Trang tiếp lịch sử</button>}
  </>}
 </section>;
}
