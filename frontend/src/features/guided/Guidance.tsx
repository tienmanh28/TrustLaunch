import {isWalletConnectionMessage} from '../../blockchain/walletConnectionState';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useId, type ReactNode} from 'react';
import {useGuidedMode} from './GuidedMode';
import {glossaryEntry, type GlossaryKey} from '../../components/ui/glossary';
import {messages} from '../../i18n';

const t = () => messages('sepolia').guidance;
// Beginner panels show the original 19 terms in their original order; text comes from the shared glossary.
// The names on the left are stable keys for callers, whatever language the glossary shows.
const BEGINNER_TERMS = {
  Approve: 'approve', Escrow: 'escrow', Stake: 'stake', Collateral: 'collateral', Reviewer: 'reviewer', Evidence: 'evidence',
  'Evidence hash': 'evidence-hash', CID: 'cid', IPFS: 'ipfs', Slash: 'slash', Timeout: 'timeout', Refundable: 'refundable',
  Milestone: 'milestone', Reward: 'reward', Wallet: 'wallet', Network: 'network', Gas: 'gas',
  'Transaction hash': 'transaction-hash', 'Smart contract': 'smart-contract',
} as const satisfies Record<string, GlossaryKey>;
type BeginnerTerm = keyof typeof BEGINNER_TERMS;
/** Getters, so each explanation is read in the current language. */
export const beginnerGlossary = Object.defineProperties({}, Object.fromEntries(Object.entries(BEGINNER_TERMS).map(([term, key]) =>
  [term, {enumerable: true, get: () => glossaryEntry(key).explain}]))) as Readonly<Record<BeginnerTerm, string>>;
export function BeginnerTooltip({term}: {term: BeginnerTerm}) {
  const id = useId();
  return <details className="beginner-tooltip"><summary aria-controls={id} className="tl-action tl-action--disclosure">{t().explain(glossaryEntry(BEGINNER_TERMS[term]).term)}</summary><p id={id}>{beginnerGlossary[term]}</p></details>;
}
export function StepProgress({current, total, label}: {current: number; total: number; label: string}) {
  return <section className="step-progress" aria-label={t().progress}><p>{t().step(current, total)}</p><progress value={current} max={total} aria-label={label}/><p>{label}</p></section>;
}
export type ActionGuide = {task: string; money: string; next: string; risk?: string};
export function ActionExplanation({task, money, next, risk}: ActionGuide) {
  return <section className="action-explanation" aria-label={t().actionLabel}><dl>
    <div><dt>{t().whatTitle}</dt><dd>{task}</dd></div>
    <div><dt>{t().moneyTitle}</dt><dd>{money}</dd></div>
    <div><dt>{t().signTitle}</dt><dd>{t().sign}</dd></div>
    <div><dt>{t().afterTitle}</dt><dd>{next}</dd></div>
  </dl>{risk && <p className="risk-notice">{risk}</p>}<p>{t().irreversible}</p></section>;
}
export function AdvancedDetails({children}: {children: ReactNode}) {
  const {advanced} = useGuidedMode();
  return <details className="advanced-details" open={advanced}><summary className="tl-action tl-action--disclosure">{t().web3Details}</summary>{children}</details>;
}
export function NextStepCard({title, children}: {title: string; children: ReactNode}) {
  return <aside className="guided-card next-step-card"><p className="section-eyebrow">{t().nextStep}</p><h2>{title}</h2>{children}</aside>;
}
export function DataStateGuide({state, detail, onRetry}: {state: 'loading' | 'empty' | 'error' | 'stale'; detail?: string; onRetry?: () => void}) {
  const copy = {loading:t().loading,empty:t().empty,error:t().error,stale:t().stale};
  return <section className="guided-card" role={state === 'error' ? 'alert' : 'status'} aria-label={t().dataState}><p>{copy[state]}</p>{detail && <p>{detail}</p>}{onRetry && <button type="button" onClick={onRetry} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>{t().refresh}</button>}</section>;
}
/** Chooses advice for an error text, which can be a raw wallet message or one of our own sentences in either language. */
export function recoveryMessage(error: string) {
  if (isWalletConnectionMessage(error)) return error;
  if (/^(?:Không đọc được dữ liệu từ máy chủ RPC|Could not read data from the RPC server)/.test(error)) return error;
  if (/429|rate limit|too many/i.test(error)) return t().overloaded;
  // Our own sentences that contain "chain" or "reject" without meaning a wrong network or a refusal in the wallet.
  const text = error.replace(/from the blockchain|từ chain|rejected without a reason|^Milestone \S+ is rejected/, '');
  if (/wrong.*network|chain|mạng khác|another network/i.test(text)) return t().wrongNetwork;
  if (/reject|denied|hủy|từ chối yêu cầu|declined the request/i.test(text)) return t().rejected;
  if (/insufficient|không đủ|not have enough|not enough(?! yet)/i.test(text)) return t().insufficient;
  return t().unfinished;
}

export function BeginnerGlossary() {
  return <details className="beginner-glossary"><summary className="tl-action tl-action--disclosure">{t().glossary}</summary>{(Object.keys(BEGINNER_TERMS) as BeginnerTerm[]).map(term=><BeginnerTooltip key={term} term={term}/>)}</details>;
}
