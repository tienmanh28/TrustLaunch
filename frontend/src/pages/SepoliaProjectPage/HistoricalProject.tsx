import {formatTokenAmount} from '../../blockchain/tokenAmount';
import {MILESTONE_LABELS, PROJECT_LABELS} from '../../features/escrow/projectLabels';
import type {HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
export function HistoricalProject({snapshot, projectId, liveAvailable}: {
  snapshot: HistoricalSnapshot; projectId: string; liveAvailable: boolean;
}) {
  const archived = snapshot.projects.find(p => p.record.projectId.toLowerCase() === projectId.toLowerCase());
  if (!archived) return liveAvailable ? <p role="status">Dự án được tạo sau bản lưu lịch sử · sự kiện gần đây có thể thiếu</p> : null;
  const state = archived.state;
  return <section className="historical-project-notice rounded-2xl border border-amber-200 bg-amber-50 p-6 text-slate-900">
    <h2 className="text-lg font-semibold">Bản lưu lịch sử đến block {snapshot.throughBlock.toString()}</h2>
    <p className="mt-2 text-sm">Đọc lại từ Sepolia tới một block đã chốt · tạo lúc {snapshot.generatedAt}. Số liệu lịch sử chỉ để xem; mọi thao tác đều đọc lại Sepolia.</p>
    <details open={!liveAvailable} className="mt-3 text-sm">
      <summary>Trạng thái dự án và milestone trong bản lưu · không phải trạng thái hiện tại</summary>
      <dl className="mt-3 space-y-2">
        <div>Trạng thái: {PROJECT_LABELS[state.projectState] ?? 'Chưa xác định'}</div>
        <div>Đã góp: {formatTokenAmount(state.totalContributed)} mUSDC</div>
        <div>Creator có thể rút: {formatTokenAmount(state.creatorWithdrawable)} mUSDC</div>
        <div>Creator đã rút: {formatTokenAmount(state.totalCreatorWithdrawn)} mUSDC</div>
        <div>Quỹ hoàn tiền còn lại: {formatTokenAmount(state.remainingRefundPool)} mUSDC</div>
      </dl>
      <ul className="mt-3 space-y-2">{state.milestones.map((m, i) => <li key={i} className="break-all">
        Milestone {i + 1}: {MILESTONE_LABELS[m.state] ?? 'Chưa xác định'} · phân bổ {formatTokenAmount(m.allocation)} mUSDC · bằng chứng {m.evidenceURI || '—'}
      </li>)}</ul>
      <p className="mt-3 break-all text-xs">Hash của block: {snapshot.throughBlockHash}</p>
    </details>
  </section>;
}
