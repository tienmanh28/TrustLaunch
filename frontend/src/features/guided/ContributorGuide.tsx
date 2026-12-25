import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect, useState} from 'react';
import type {OnchainSnapshot} from '../../blockchain/types';
import {amountLabel} from './model';
import {BeginnerGlossary, BeginnerTooltip, StepProgress} from './Guidance';
import {messages} from '../../i18n';

const t = () => messages('sepolia').contributorGuide;
export function ContributorGuide({snapshot: s, amount, approvalNeeded, readRefundPrincipal, source}: {snapshot: OnchainSnapshot; amount: bigint; approvalNeeded: boolean; readRefundPrincipal?: () => Promise<bigint>; source?: string}) {
  const key = `${source}:${s.projectState}:${s.remainingRefundPool}:${s.blockNumber}:${s.blockTimestamp}:${s.account}:${s.accountContribution}:${s.accountRefundClaimed}`;
  const [retry, setRetry] = useState(0);
  const [quote, setQuote] = useState<{key:string; amount?:bigint; failed?:boolean}>();
  useEffect(() => {
    let valid = true;
    if (s.projectState === 2 && s.accountContribution > 0n && !s.accountRefundClaimed && readRefundPrincipal) {
      setQuote({key});
      void readRefundPrincipal().then(principal=>{
        if (principal <= 0n || s.accountContribution > principal) throw Error(t().badPrincipal);
        const amount=s.accountContribution===principal ? s.remainingRefundPool : s.remainingRefundPool*s.accountContribution/principal;
        if(valid)setQuote({key,amount});
      }).catch(()=>{if(valid)setQuote({key,failed:true});});
    }
    return ()=>{valid=false;};
  }, [key, s.projectState, s.remainingRefundPool, retry]);
  const shown = quote?.key === key ? quote : undefined;
  const remaining = s.fundingGoal > s.totalContributed ? s.fundingGoal-s.totalContributed : 0n;
  return <section className="guided-card contributor-guide" aria-label={t().label}><h2>{t().title}</h2>
    <p>{t().totals(amountLabel(s.fundingGoal), amountLabel(s.totalContributed), amountLabel(remaining))}</p>
    {s.projectState === 0 && <><StepProgress current={approvalNeeded ? 1 : 2} total={2} label={approvalNeeded ? t().allowToken : t().confirmContribution}/><p>{t().preparing(amountLabel(amount))}</p></>}
    <p>{t().afterFunding}</p>
    {s.projectState === 2 ? <div role="status"><h3>{t().refundsOpen}</h3><p>{t().claimable(s.accountRefundClaimed ? t().claimed : s.accountContribution===0n ? '0 mUSDC' : shown?.amount !== undefined ? amountLabel(shown.amount) : shown?.failed ? t().unverified : t().checking)}</p>{shown?.failed && <button type="button" onClick={()=>setRetry(value=>value+1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>{t().recheck}</button>}<p>{t().recorded(amountLabel(s.accountContribution), amountLabel(s.remainingRefundPool))}</p><p>{s.accountRefundClaimed ? t().walletClaimed : s.accountContribution > 0n ? t().signToClaim : t().noContribution}</p></div>
      : <p>{t().refundsLater}</p>}
    <BeginnerTooltip term="Escrow"/><BeginnerGlossary/><BeginnerTooltip term="Refundable"/>
  </section>;
}
