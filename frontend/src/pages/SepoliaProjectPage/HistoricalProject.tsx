import {formatUnits} from 'viem';
import type {HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
export function HistoricalProject({snapshot, projectId, liveAvailable}: {
  snapshot: HistoricalSnapshot; projectId: string; liveAvailable: boolean;
}) {
  const archived = snapshot.projects.find(p => p.record.projectId.toLowerCase() === projectId.toLowerCase());
  if (!archived) return liveAvailable ? <p role="status">Project created after snapshot · Recent events may be partial</p> : null;
  const state = archived.state;
  return <section className="historical-project-notice rounded-2xl border border-amber-200 bg-amber-50 p-6 text-slate-900">
    <h2 className="text-lg font-semibold">Historical indexed snapshot through block {snapshot.throughBlock.toString()}</h2>
    <p className="mt-2 text-sm">Verified real Sepolia replay · finalized block · {snapshot.generatedAt}. Historical values are display only; actions require fresh live Sepolia reads.</p>
    <details open={!liveAvailable} className="mt-3 text-sm">
      <summary>Historical project state and milestones · không phải trạng thái hiện tại</summary>
      <dl className="mt-3 space-y-2">
        <div>Historical state: {['Funding', 'Active', 'Refundable', 'Completed'][state.projectState]}</div>
        <div>Contributed: {formatUnits(state.totalContributed, 6)} mUSDC</div>
        <div>Creator credit: {formatUnits(state.creatorWithdrawable, 6)} mUSDC</div>
        <div>Creator withdrawn: {formatUnits(state.totalCreatorWithdrawn, 6)} mUSDC</div>
        <div>Remaining refund pool: {formatUnits(state.remainingRefundPool, 6)} mUSDC</div>
      </dl>
      <ul className="mt-3 space-y-2">{state.milestones.map((m, i) => <li key={i} className="break-all">
        Historical milestone {i}: state {m.state} · allocation {formatUnits(m.allocation, 6)} mUSDC · evidence {m.evidenceURI || '—'}
      </li>)}</ul>
      <p className="mt-3 break-all text-xs">Block hash: {snapshot.throughBlockHash}</p>
    </details>
  </section>;
}
