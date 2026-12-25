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
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewerHistoryPanel;
const labels:Record<string,string>={get STAKE_DEPOSITED() {return t().stakeDeposited;},get STAKE_WITHDRAWN() {return t().stakeWithdrawn;},get WITHDRAWAL_REQUESTED() {return t().withdrawalRequested;},get WITHDRAWAL_CANCELLED() {return t().withdrawalCancelled;},
 get REWARD_RESERVED() {return t().rewardReserved;},get REWARD_UNRESERVED() {return t().rewardUnreserved;},get REVIEW_ACCEPTED() {return t().reviewAccepted;},get STAKE_LOCKED() {return t().stakeLocked;},
 get REVIEW_DECIDED() {return t().reviewDecided;},get STAKE_RELEASED() {return t().stakeReleased;},get REWARD_EARNED() {return t().rewardEarned;},get REWARD_CLAIMED() {return t().rewardClaimed;},get SLASHED() {return t().slashed;},get REVIEW_TIMED_OUT() {return t().reviewTimedOut;},
 get ContributionReceived() {return t().contributionReceived;},get CreatorWithdrawal() {return t().creatorWithdrawal;},get RefundClaimed() {return t().refundClaimed;},get MilestoneFinalized() {return t().milestoneFinalized;},get ProjectMadeRefundable() {return t().projectRefundable;},get ProjectActivated() {return t().projectActivated;},get EvidenceSubmitted() {return t().evidenceSubmitted;},get MilestoneDecisionRecorded() {return t().milestoneDecision;},get COMPENSATION_CLAIMED() {return t().compensationClaimed;},get PROJECT_ENROLLED() {return t().projectEnrolled;},get BUDGET_FUNDED() {return t().budgetFunded;},get BUDGET_CLOSED() {return t().budgetClosed;},get BUDGET_REFUNDED() {return t().budgetRefunded;}};
export function ReviewerHistoryPanel({account,gateway,projectId,escrow,load=readCanonicalReviewerHistory}:{account?:Address;gateway?:ReviewerGateway;projectId?:Hex;escrow?:Address;load?:typeof readCanonicalReviewerHistory}) {
 const releasePath=useReleasePath();
 const [result,setResult]=useState<{account?:Address;gateway:ReviewerGateway;projectId?:Hex;escrow?:Address;data:ReviewerHistoryRead}>(),[error,setError]=useState(''),[note,setNote]=useState(''),[loading,setLoading]=useState(false),[page,setPage]=useState(0),[retry,setRetry]=useState(0);
 useEffect(()=>{
  setResult(undefined);setError('');setNote('');setPage(0);
  if((!account&&!projectId)||!gateway){setLoading(false);return;}
  const controller=new AbortController();let active=true;setLoading(true);
  const timer=setTimeout(()=>{controller.abort();if(active){setError(t().loadTimeout);setLoading(false);}},60000);
  void (projectId&&escrow?readProjectFinancialHistory(gateway,projectId,escrow,controller.signal):load(gateway,controller.signal)).then(data=>{if(active&&!controller.signal.aborted)setResult({account,gateway,projectId,escrow,data});}).catch(reason=>{if(!active||controller.signal.aborted)return;if(reason instanceof HistoryUnavailable)setNote(reason.message);else setError(t().unverified);}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[account,gateway,projectId,escrow,load,retry]);
 // Render gating prevents even one frame of the previous account's history.
 const data=result&&result.gateway===gateway&&result.projectId===projectId&&result.escrow===escrow&&(projectId||account&&result.account?.toLowerCase()===account.toLowerCase())?result.data:undefined;
 const entries=data?(projectId?data.entries:account?reviewerHistoryFor(data.entries,account):[]):[],totals=data&&account?reviewerHistoryTotals(data.entries,account):undefined;
 const visible=entries.slice(page*20,page*20+20);
 return <section className="space-y-3 rounded-2xl border p-5" aria-label={projectId?t().projectTitle:t().reviewerTitle}><h2 className="text-lg font-semibold">{projectId?t().projectTitle:t().reviewerTitle}</h2>
  {!account&&!projectId&&<p>{t().connect}</p>}
  {loading&&<p role="status">{t().loading}</p>}
  {error&&<p role="alert">{error}</p>}
  {note&&<p role="status">{t().noteDirectRead(note)}</p>}
  {(account||projectId)&&gateway&&<button className="tl-action tl-action--utility tl-action--refresh min-h-11" disabled={loading} onClick={()=>setRetry(n=>n+1)}><ActionIcon kind="refresh"/>{t().refresh}</button>}
  {data&&<><p>{t().source(data.snapshot.throughBlock)}</p>
   <p>{t().purpose}</p>
   {projectId&&<p>{t().projectScope}</p>}
   {totals&&!projectId&&<p>{t().totals(musdc(totals.deposited), musdc(totals.withdrawn), musdc(totals.earned), musdc(totals.claimed), musdc(totals.slashed), totals.completed)}</p>}
   {!entries.length&&<p>{t().noEvents}</p>}
   <ol className="space-y-3">{visible.map(e=><li key={e.id} className="space-y-1 break-words border-t border-[color:var(--tl-border)] pt-3" data-event-id={e.id}>
    <p>{labels[e.category]??e.event}{e.approved!==undefined?e.approved?t().approved:t().rejected:''}{e.outcome===3?t().rejected:''}{e.amount!==undefined?` · ${musdc(BigInt(e.amount))}`:''}</p>
    {e.projectId&&<p>{t().project(<Link className="tl-action tl-action--inline tl-link tl-link--inline break-all" to={releasePath(`/sepolia/projects/${e.projectId}`)}>{e.projectId}</Link>)}{e.milestone!==undefined&&<span className="block">{`Milestone ${Number(e.milestone)+1} (ID ${e.milestone})${e.attempt!==undefined?t().attempt(e.attempt):''}`}</span>}</p>}
    {e.reviewId&&<p className="break-all">{t().reviewId(e.reviewId)}</p>}
    {e.category==='SLASHED'&&e.beneficiary&&<p className="break-all">{t().compensationCredited(e.beneficiary)}</p>}
    {e.rewardReturned&&<p>{t().rewardReturned(musdc(BigInt(e.rewardReturned)))}</p>}
    {e.closeReason!==undefined&&<p>{t().invitationClosed([t().cancelled,t().expired,t().stateChanged][e.closeReason])}</p>}
    {e.scope==='wallet'&&<p>{t().walletScope}</p>}
    <p><span className="block">Block {e.blockNumber} · Log {e.logIndex}</span><a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark break-all" href={explorerTransaction(e.transactionHash)} target="_blank" rel="noreferrer">{e.transactionHash}</a></p>
   </li>)}</ol>
   {page>0&&<button className="tl-action tl-action--secondary min-h-11" onClick={()=>setPage(n=>n-1)}>{t().previousPage}</button>}
   {(page+1)*20<entries.length&&<button className="tl-action tl-action--secondary min-h-11" onClick={()=>setPage(n=>n+1)}>{t().nextPage}</button>}
  </>}
 </section>;
}
