import {loadHistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {chainLabel, readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {discoverProjects, historicalDiscovery, type DiscoveryResult} from '../../blockchain/readModel';
import {readableError} from '../../blockchain/transactions';

export function SepoliaProjectsPage() {
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [start, setStart] = useState(0n);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [page, setPage] = useState<DiscoveryResult>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!gateway) {
      setError('Registry chưa được cấu hình.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    let liveResolved = false;
    void loadHistoricalSnapshot(gateway.config).then(snapshot => {
      if (!cancelled && !liveResolved) setPage({...historicalDiscovery(snapshot, start), notice: `Historical indexed snapshot through block ${snapshot.throughBlock} · checking live Sepolia…`});
    }).catch(() => {});
    setLoading(true);
    setPage(undefined);
    setError('');
    void discoverProjects(gateway, start).then(value => {
      liveResolved = true;
      if (!cancelled) setPage(value);
    }).catch(cause => {
      if (!cancelled) setError(readableError(cause));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [gateway, start, refreshVersion]);

  return (
    <main className="mx-auto max-w-4xl space-y-5 px-4 py-10">
      <h1 className="text-2xl font-bold">Dự án {config ? chainLabel(config.chainId) : 'on-chain'} từ Registry</h1>
      {config && <Link className="text-sm text-teal-700 hover:underline" to="/sepolia/create">Tạo dự án {chainLabel(config.chainId)} →</Link>}
      <Link className="block text-sm text-teal-700 underline" to="/sepolia/dashboard">Portfolio Sepolia →</Link>
      <p className="text-sm text-slate-600">Registry live là nguồn authoritative cho discovery. Historical snapshot chỉ cung cấp lịch sử; tách biệt với Demo Mode.</p>
      <button className="text-sm text-teal-700 disabled:text-slate-400" disabled={loading} onClick={() => setRefreshVersion(v => v + 1)}>Refresh live Registry</button>
      {loading && <p>Đang tải danh sách dự án…</p>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      {page && <>
        {page.notice && <p role="status" className="text-sm text-amber-700">{page.notice}</p>}
        <p className="text-sm">{page.page.total.toString()} dự án · {page.source === 'rpc' ? 'Live from Sepolia' : 'Historical indexed snapshot'} · block {page.page.snapshotBlock.toString()}</p>
        {page.page.projectIds.length === 0 && <p>Chưa có dự án ở trang này.</p>}
        <ul className="space-y-3">
          {page.page.projectIds.map(id => <li key={id} className="break-all rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <Link className="text-teal-700 hover:underline" to={`/sepolia/projects/${id}`}>{id}</Link>
            {page.projects.find(project => project.projectId.toLowerCase() === id.toLowerCase()) && <p className="mt-1 text-xs text-slate-500">Creator: {page.projects.find(project => project.projectId.toLowerCase() === id.toLowerCase())?.creator} · escrow: {page.projects.find(project => project.projectId.toLowerCase() === id.toLowerCase())?.escrow}</p>}
          </li>)}
        </ul>
        <div className="flex gap-4 text-sm">
          <button className="text-teal-700 disabled:text-slate-400" disabled={start === 0n} onClick={() => setStart(start >= 20n ? start - 20n : 0n)}>Trang trước</button>
          <button className="text-teal-700 disabled:text-slate-400" disabled={start + 20n >= page.page.total} onClick={() => setStart(start + 20n)}>Trang sau</button>
        </div>
      </>}
    </main>
  );
}
