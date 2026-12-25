import {formatTokenAmount} from '../../blockchain/tokenAmount';
import {MILESTONE_LABELS, PROJECT_LABELS} from '../../features/escrow/projectLabels';
import type {HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {messages} from '../../i18n';

const t = () => messages('sepolia').historicalProject;
export function HistoricalProject({snapshot, projectId, liveAvailable}: {
  snapshot: HistoricalSnapshot; projectId: string; liveAvailable: boolean;
}) {
  const archived = snapshot.projects.find(p => p.record.projectId.toLowerCase() === projectId.toLowerCase());
  if (!archived) return liveAvailable ? <p role="status">{t().createdLater}</p> : null;
  const state = archived.state;
  return <section className="historical-project-notice rounded-2xl border border-amber-200 bg-amber-50 p-6 text-slate-900">
    <h2 className="text-lg font-semibold">{t().snapshotTo(snapshot.throughBlock.toString())}</h2>
    <p className="mt-2 text-sm">{t().intro(snapshot.generatedAt)}</p>
    <details open={!liveAvailable} className="mt-3 text-sm">
      <summary>{t().stateSummary}</summary>
      <dl className="mt-3 space-y-2">
        <div>{t().state(PROJECT_LABELS[state.projectState] ?? t().unknown)}</div>
        <div>{t().contributed(formatTokenAmount(state.totalContributed))}</div>
        <div>{t().withdrawable(formatTokenAmount(state.creatorWithdrawable))}</div>
        <div>{t().withdrawn(formatTokenAmount(state.totalCreatorWithdrawn))}</div>
        <div>{t().refundPool(formatTokenAmount(state.remainingRefundPool))}</div>
      </dl>
      <ul className="mt-3 space-y-2">{state.milestones.map((m, i) => <li key={i} className="break-all">
        {t().milestone(i + 1, MILESTONE_LABELS[m.state] ?? t().unknown, formatTokenAmount(m.allocation), m.evidenceURI || '—')}
      </li>)}</ul>
      <p className="mt-3 break-all text-xs">{t().blockHash(snapshot.throughBlockHash)}</p>
    </details>
  </section>;
}
