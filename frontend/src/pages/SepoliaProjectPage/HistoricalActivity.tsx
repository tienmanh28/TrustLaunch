import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect, useState} from 'react';
import type {Hex} from 'viem';
import type {RegistryConfig} from '../../blockchain/config';
import {indexedActivity, type IndexedActivityPage} from '../../blockchain/readModel';
export function HistoricalActivity({config, projectId}: {config: RegistryConfig; projectId: Hex}) {
  const [start, setStart] = useState(0);
  const [page, setPage] = useState<IndexedActivityPage>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setPage(undefined);
    void indexedActivity(config, projectId, fetch, start).then(value => {
      if (!cancelled) setPage(value);
    }).catch(() => { if (!cancelled) setError('Historical snapshot unavailable · Recent events may be partial.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [config, projectId, start, retry]);
  return <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
    <h2 className="text-lg font-semibold">Historical indexed activity</h2>
    <p className="mt-1 text-sm text-slate-600">Lịch sử từ static verified replay, không phải live feed. Current state và quyền thao tác được đọc từ Sepolia RPC.</p>
    {loading && <p role="status">Đang tải trang lịch sử…</p>}
    {error && <><p role="status" className="text-amber-700">{error}</p><button onClick={() => setRetry(v => v + 1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Thử lại lịch sử</button></>}
    {page && <>
      <p role="status" className="mt-2 text-sm text-amber-700">{page.afterSnapshot ? 'Project created after snapshot' : `Historical indexed snapshot through block ${page.indexedBlock}`} · Recent events may be partial.</p>
      {page.items.length ? <ul className="mt-3 space-y-2 text-sm">{page.items.map(item =>
        <li key={`${item.txHash}:${item.logIndex}`} className="break-all border-t border-slate-200 pt-2 dark:border-slate-700">
          {item.eventName} · block {item.blockNumber} · {item.txHash}
        </li>)}</ul> : <p className="mt-3 text-sm">Chưa có sự kiện trong phần đã index.</p>}
      <div className="mt-4 flex gap-4 text-sm">
        <button disabled={loading || start === 0} onClick={() => setStart(v => Math.max(0, v - 20))} className="tl-action tl-action--secondary">Lịch sử: trang trước</button>
        <span>{page.total ? `${start + 1}–${start + page.items.length} / ${page.total}` : '0 sự kiện'}</span>
        <button disabled={loading || page.nextStart === undefined} onClick={() => { if (page.nextStart !== undefined) setStart(page.nextStart); }} className="tl-action tl-action--secondary">Lịch sử: trang sau</button>
      </div>
    </>}
  </section>;
}
