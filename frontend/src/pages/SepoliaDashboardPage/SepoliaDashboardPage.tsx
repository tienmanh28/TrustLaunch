import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {formatEther, formatUnits} from 'viem';
import {readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readPortfolio, type PortfolioEntry} from '../../blockchain/portfolio';
import {inspectSelectedWallet, watchProviderChanges} from '../../blockchain/walletProvider';
import {readableError} from '../../blockchain/transactions';

export function SepoliaDashboardPage() {
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : undefined, [config]);
  const [revision, setRevision] = useState(0);
  const [portfolio, setPortfolio] = useState<Awaited<ReturnType<typeof readPortfolio>>>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    if (!gateway) { setError('Registry chưa được cấu hình.'); return; }
    const current = ++generation.current;
    let unwatch: (() => void) | undefined;
    const refresh = () => { ++generation.current; setPortfolio(undefined); setRevision(v => v + 1); };
    setPortfolio(undefined); setError(''); setLoading(true);
    void (async () => {
      const {selected, diagnostic} = await inspectSelectedWallet(gateway.config.chainId);
      if (generation.current !== current) return;
      unwatch = watchProviderChanges(selected.provider, refresh);
      if (!diagnostic.account) throw new Error('Chưa có account được cấp quyền. Kết nối ví rồi đọc lại.');
      if (diagnostic.detectedChainId !== gateway.config.chainId) throw new Error('Ví cần ở mạng Sepolia.');
      const result = await readPortfolio(gateway, diagnostic.account);
      if (generation.current === current) setPortfolio(result);
    })().catch(cause => { if (generation.current === current) setError(readableError(cause)); })
      .finally(() => { if (generation.current === current) setLoading(false); });
    return () => { ++generation.current; unwatch?.(); };
  }, [gateway, revision]);
  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-bold">Portfolio · Sepolia</h1>
    <Link className="text-teal-700 underline" to="/sepolia/reviewer">Reviewer dashboard</Link>
    <p>Account từ provider đã chọn · số dư và escrow đọc live cùng block · tách biệt Demo.</p>
    <Link className="text-teal-700 underline" to="/sepolia/projects">Danh sách dự án</Link>
    <button className="ml-4 text-teal-700 disabled:opacity-50" disabled={loading} onClick={() => setRevision(v => v + 1)}>Đọc lại ví và portfolio</button>
    {loading && <p role="status">Đang đọc portfolio Sepolia…</p>}
    {error && <p role="alert" className="text-rose-700">Không có tổng live đầy đủ: {error}</p>}
    {portfolio && <>
      <p className="break-all">Account: {portfolio.account} · block {portfolio.block.toString()}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {Object.entries({'ETH': formatEther(portfolio.ethBalance), 'mUSDC': formatUnits(portfolio.tokenBalance, 6),
          'Đã góp (lũy kế)': formatUnits(portfolio.contributedTotal, 6), 'Creator có thể rút': formatUnits(portfolio.creatorWithdrawable, 6),
          'Refund có thể claim': formatUnits(portfolio.refundClaimable, 6)}).map(([label, value]) => <div key={label} className="rounded-xl border p-4"><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Projects title="Dự án của bạn" entries={portfolio.created} />
      <Projects title="Dự án đã góp" entries={portfolio.contributed} />
    </>}
  </main>;
}
function Projects({title, entries}: {title: string; entries: PortfolioEntry[]}) {
  return <section><h2 className="text-lg font-semibold">{title} ({entries.length})</h2>
    {!entries.length && <p>Chưa có dự án.</p>}
    <ul className="space-y-3">{entries.map(({project, state}) => <li key={project.projectId} className="break-all rounded-xl border p-4">
      <Link className="text-teal-700 underline" to={`/sepolia/projects/${project.projectId}`}>{project.projectId}</Link>
      <p>Escrow: {project.escrow} · state {state.projectState} · góp {formatUnits(state.accountContribution, 6)} mUSDC</p>
      <p>Creator có thể rút: {formatUnits(state.creatorWithdrawable, 6)} mUSDC · refund {state.accountRefundClaimed ? 'đã claim' : 'chưa claim'}</p>
    </li>)}</ul>
  </section>;
}
