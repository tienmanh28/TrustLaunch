import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect, useState} from 'react';
import type {Hex} from 'viem';
import {explorerTransaction, type RegistryConfig} from '../../blockchain/config';
import {indexedActivity, type IndexedActivityPage} from '../../blockchain/readModel';
import {isSnapshotNotApplicable} from '../../blockchain/historicalSnapshot';

const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export function HistoricalActivity({config, projectId}: {config: RegistryConfig; projectId: Hex}) {
  const [start, setStart] = useState(0);
  const [page, setPage] = useState<IndexedActivityPage>();
  const [error, setError] = useState('');
  /** Registry of a snapshot that exists but belongs to another registry (not a fault). */
  const [otherRegistry, setOtherRegistry] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setOtherRegistry(''); setPage(undefined);
    void indexedActivity(config, projectId, fetch, start).then(value => {
      if (!cancelled) setPage(value);
    }).catch((reason: unknown) => {
      if (cancelled) return;
      // (a) Snapshot of another registry: neutral note. (b) Missing, wrong digest or corrupt: warn.
      if (isSnapshotNotApplicable(reason)) setOtherRegistry(reason.snapshotRegistry);
      else setError('Cảnh báo: bản lịch sử tĩnh không dùng được (không tải được, sai mã băm hoặc dữ liệu hỏng) · Sự kiện gần đây có thể thiếu.');
    })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [config, projectId, start, retry]);
  return <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
    <h2 className="text-lg font-semibold">Hoạt động trong bản lưu lịch sử</h2>
    <p className="mt-1 text-sm text-slate-600">Danh sách này lấy từ bản lưu đã kiểm chứng, không cập nhật trực tiếp. Trạng thái hiện tại và quyền thao tác luôn đọc từ Sepolia.</p>
    {loading && <p role="status">Đang tải trang lịch sử…</p>}
    {otherRegistry && <p role="note" className="mt-2 text-sm text-slate-600 dark:text-slate-400">Không áp dụng: bản lịch sử tĩnh đã kiểm chứng thuộc registry khác ({shortAddress(otherRegistry)}), không phải registry của dự án này. Trạng thái hiện tại vẫn đọc trực tiếp từ Sepolia.</p>}
    {error && <><p role="status" className="text-amber-700">{error}</p><button onClick={() => setRetry(v => v + 1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Thử lại lịch sử</button></>}
    {page && <>
      <p role="status" className="mt-2 text-sm text-amber-700">{page.afterSnapshot ? 'Dự án được tạo sau bản lưu lịch sử' : `Bản lưu lịch sử đến block ${page.indexedBlock}`} · sự kiện gần đây có thể thiếu.</p>
      {page.items.length ? <ul className="mt-3 space-y-2 text-sm">{page.items.map(item =>
        <li key={`${item.txHash}:${item.logIndex}`} className="break-all border-t border-slate-200 pt-2 dark:border-slate-700">
          {item.eventName} · block {item.blockNumber} · {config.chainId === 11155111 ? <a className="tl-link tl-link--inline" href={explorerTransaction(item.txHash)} target="_blank" rel="noreferrer" aria-label={`Xem giao dịch ${item.eventName} trên Etherscan (mở tab mới)`}>{item.txHash}</a> : item.txHash}
        </li>)}</ul> : <p className="mt-3 text-sm">Chưa có sự kiện trong bản lưu.</p>}
      <div className="mt-4 flex gap-4 text-sm">
        <button disabled={loading || start === 0} onClick={() => setStart(v => Math.max(0, v - 20))} className="tl-action tl-action--secondary">Lịch sử: trang trước</button>
        <span>{page.total ? `${start + 1}–${start + page.items.length} / ${page.total}` : '0 sự kiện'}</span>
        <button disabled={loading || page.nextStart === undefined} onClick={() => { if (page.nextStart !== undefined) setStart(page.nextStart); }} className="tl-action tl-action--secondary">Lịch sử: trang sau</button>
      </div>
    </>}
  </section>;
}
