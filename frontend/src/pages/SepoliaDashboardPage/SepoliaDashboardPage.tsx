import {ReleaseScope, useRelease, useReleasePath} from '../../features/release/ReleaseContext';
import {ReleaseNotice, ReleaseSwitch} from '../../features/release/ReleaseNotice';
import {releaseInfo} from '../../blockchain/releases';
import {getProjectDisplayMetadata} from '../../features/registry/projectDisplayMetadata';
import {acknowledgeExternalWalletRequest, walletConnectionMessage} from '../../blockchain/walletConnectionState';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {getProjectNextAction} from '../../features/guided/model';
import {LegacyRegistryView} from '../SepoliaProjectPage/LegacyRegistryView';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {formatEther, formatUnits} from 'viem';
import {readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readPortfolio, type PortfolioEntry} from '../../blockchain/portfolio';
import {inspectProvider, selectWalletProvider, watchProviderChanges, type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {readableError} from '../../blockchain/transactions';
import {readCredentialConfig, type CredentialConfig, type CredentialReadClient} from '../../blockchain/credential';
import {CreatorCredentialBadge} from '../../features/credential/CreatorCredentialBadge';
import {readPublishedCredentialConfig} from '../../features/publication/credentialPublication';

export function SepoliaDashboardPage() {return <ReleaseScope><Dashboard/></ReleaseScope>;}

function Dashboard() {
  const release = useRelease(), releasePath = useReleasePath();
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readRegistryConfig(release), [release]);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : undefined, [config]);
  // CredentialNFT reads only when this build has a credential bound to the same chain and Registry as the portfolio.
  const credentialConfig = useMemo(() => {
    const value = readPublishedCredentialConfig() ?? readCredentialConfig(release);
    return value && config && value.chainId === config.chainId && value.registryAddress.toLowerCase() === config.registryAddress.toLowerCase() ? value : null;
  }, [config, release]);
  const [revision, setRevision] = useState(0);
  const [portfolio, setPortfolio] = useState<Awaited<ReturnType<typeof readPortfolio>>>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const generation = useRef(0);
  const selectedProvider = useRef<SelectedWalletProvider | undefined>(undefined);
  useEffect(() => {
    if (!gateway) { setError('Registry chưa được cấu hình.'); return; }
    const current = ++generation.current;
    let unwatch: (() => void) | undefined;
    const refresh = () => { ++generation.current; setPortfolio(undefined); setRevision(v => v + 1); };
    setPortfolio(undefined); setError(''); setLoading(true);
    void (async () => {
      const selected = await selectWalletProvider(gateway.config.chainId, selectedProvider.current);
      if (generation.current !== current) return;
      selectedProvider.current = selected;
      unwatch = watchProviderChanges(selected.provider, refresh);
      const diagnostic = await inspectProvider(selected, gateway.config.chainId);
      if (generation.current !== current) return;
      if (!diagnostic.account) throw new Error('Chưa có account được cấp quyền. Kết nối ví rồi đọc lại.');
      if (diagnostic.detectedChainId !== gateway.config.chainId) throw new Error('Ví cần ở mạng Sepolia.');
      const result = await readPortfolio(gateway, diagnostic.account);
      if (generation.current === current) setPortfolio(result);
    })().catch(cause => { if (generation.current === current) setError(readableError(cause)); })
      .finally(() => { if (generation.current === current) setLoading(false); });
    return () => { ++generation.current; unwatch?.(); };
  }, [gateway, revision]);
  const disconnected = /Tab không có ví EIP-1193|Chưa có account được cấp quyền/.test(error);
  return <div className="tl-page-surface dashboard-workspace mx-auto max-w-4xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-bold">Dự án của tôi</h1>
    <ReleaseSwitch path="/sepolia/dashboard" release={release}/>
    {config && releaseInfo(config).superseded && <ReleaseNotice info={releaseInfo(config)}/>}
    <Link className="text-teal-700 underline" to={releasePath('/sepolia/reviewer')}>Nhiệm vụ Reviewer</Link>
    <p>Theo dõi dự án bạn tạo hoặc đóng góp, khoản có thể nhận và bước tiếp theo.</p>
    <Link className="text-teal-700 underline" to={releasePath('/sepolia/projects')}>Danh sách dự án</Link>
    <button className="ml-4 text-teal-700 disabled:opacity-50" disabled={loading} onClick={() => {acknowledgeExternalWalletRequest(); setRevision(v => v + 1);}}>Cập nhật dự án của tôi</button>
    {loading && <p role="status">Đang tải dự án của bạn…</p>}
    {disconnected ? <section className="guided-card"><h2>Kết nối ví để xem dự án của bạn</h2><p>Xem dự án bạn đã tạo hoặc đóng góp, tiến độ và các khoản có thể nhận sau khi kết nối ví.</p><button className="min-h-11 rounded-lg bg-violet-600 px-4 text-white" disabled={!config || loading || connecting} onClick={() => {if (config) {setConnecting(true); setConnectionError(''); void reconnectWallet(() => selectWalletProvider(config.chainId, selectedProvider.current), config.chainId).then(() => setRevision(v => v + 1)).catch(cause => setConnectionError(walletConnectionMessage(cause))).finally(() => setConnecting(false));}}}>Kết nối ví</button>{connectionError && <p role="alert">{connectionError}</p>}<p className="text-sm">Dùng trình duyệt có ví hoặc mở trang trong trình duyệt của ví. Bạn có thể khám phá dự án mà không cần kết nối.</p>{advanced && <details><summary>Thông tin kỹ thuật ví</summary><p>{error}</p></details>}</section> : error && <p role="alert" className="text-rose-700">{error === 'Ví cần ở mạng Sepolia.' ? 'Ví đang ở mạng khác. Mở MetaMask, chuyển sang Sepolia rồi cập nhật dự án của tôi.' : 'Không thể cập nhật dự án của bạn. Thử lại.'} {advanced && error}</p>}
    {portfolio && <>
      <div className="task-account-context" aria-label="Ngữ cảnh dự án của tôi"><span>Không gian: Creator / Contributor</span><span>Mạng: {config?.chainId === 11155111 ? 'Sepolia' : config?.chainId ?? 'Chưa xác minh'}</span><span title={portfolio.account}>Ví {portfolio.account.slice(0,6)}…{portfolio.account.slice(-4)}</span><span>Đã đọc dự án của ví · xem vai trò riêng tại từng dự án</span></div>
      {!advanced && <section className="guided-card"><h2>Việc cần chú ý</h2>{(() => {const entries=[...portfolio.created,...portfolio.contributed];const next=entries.find(entry => !['wait','connect','network'].includes(getProjectNextAction(entry.state,portfolio.account).type));return next ? <><p>{getProjectNextAction(next.state,portfolio.account).title}</p><p>{getProjectNextAction(next.state,portfolio.account).description}</p><Link className="inline-flex min-h-11 items-center rounded-lg bg-violet-600 px-4 text-white" to={releasePath(`/sepolia/projects/${next.project.projectId}?from=portfolio#current-task`)}>Tiếp tục</Link></> : <p>Chưa có thao tác cần thực hiện. Xem dự án của bạn để theo dõi tiến độ.</p>;})()}</section>}
      <p hidden={!advanced} className="break-all">Account: {portfolio.account} · block {portfolio.block.toString()}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {Object.entries({'ETH': advanced ? formatEther(portfolio.ethBalance) : Number(formatEther(portfolio.ethBalance)).toLocaleString('vi-VN', {maximumFractionDigits: 5}), 'mUSDC': formatUnits(portfolio.tokenBalance, 6),
          'Đã góp (lũy kế)': formatUnits(portfolio.contributedTotal, 6), 'Creator có thể rút': formatUnits(portfolio.creatorWithdrawable, 6),
          'Refund có thể claim': formatUnits(portfolio.refundClaimable, 6)}).map(([label, value]) => <div key={label} className="rounded-xl border p-4"><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Projects title="Dự án của bạn" entries={portfolio.created}
        credential={credentialConfig && gateway ? {config: credentialConfig, client: gateway.publicClient, blockNumber: portfolio.block} : undefined} />
      <Projects title={advanced ? "Dự án đã góp" : "Dự án khác đã góp"} entries={advanced ? portfolio.contributed : portfolio.contributed.filter(entry => !portfolio.created.some(created => created.project.projectId.toLowerCase() === entry.project.projectId.toLowerCase()))} />
    </>}
    {advanced && import.meta.env.DEV && config?.chainId === 11155111 && <details><summary>Registry lịch sử · chỉ đọc</summary><LegacyRegistryView/></details>}
  </div>;
}
/** credential: only for the creator's own list; each badge is pinned to the portfolio block. */
function Projects({title, entries, credential}: {title: string; entries: PortfolioEntry[];
  credential?: {config: CredentialConfig; client: CredentialReadClient; blockNumber: bigint}}) {
  const {advanced} = useGuidedMode(), releasePath = useReleasePath();
  const ordered = advanced ? entries : [...entries].sort((a, b) => {
    const priority = (entry: PortfolioEntry) => !['wait', 'connect', 'network'].includes(getProjectNextAction(entry.state, entry.state.account).type) ? 0 : entry.state.projectState >= 2 ? 2 : 1;
    return priority(a) - priority(b);
  });
  return <section><h2 className="text-lg font-semibold">{title} ({entries.length})</h2>
    {!entries.length && <p>{title === 'Dự án khác đã góp' ? 'Chưa có dự án khác bạn đã đóng góp. Dự án bạn tạo được hiển thị phía trên.' : 'Chưa có dự án trong danh sách này.'}</p>}
    <ul className="space-y-3">{ordered.map(({project, state}) => <li key={project.projectId} className="break-all rounded-xl border p-4">
      <Link className="text-teal-700 underline" to={releasePath(`/sepolia/projects/${project.projectId}?from=portfolio`)}>{advanced ? project.projectId : getProjectDisplayMetadata(project.projectId, {title: `Dự án #${project.projectId.slice(2,8)}`}).displayTitle}</Link>
      {advanced ? <p>Escrow: {project.escrow} · state {state.projectState} · góp {formatUnits(state.accountContribution, 6)} mUSDC</p> : <p>{['Đang huy động', 'Đang thực hiện milestone', 'Đã mở hoàn tiền', 'Các milestone đã hoàn tất'][state.projectState]} · Khoản bạn đã góp: {formatUnits(state.accountContribution,6)} mUSDC</p>}
      <p>Creator có thể rút: {formatUnits(state.creatorWithdrawable, 6)} mUSDC{(advanced || state.projectState === 2) && <> · Hoàn tiền {state.accountRefundClaimed ? 'đã nhận' : 'chưa nhận'}</>}</p>
      {!advanced && <p className="font-semibold">{!['wait', 'connect', 'network'].includes(getProjectNextAction(state, state.account).type) ? 'Cần xử lý' : state.projectState >= 2 ? 'Đã kết thúc' : 'Đang chờ'}</p>}
      {!advanced && <p>Vai trò: {getProjectNextAction(state, state.account).role} · {getProjectNextAction(state, state.account).title}</p>}
      {credential && <CreatorCredentialBadge config={credential.config} client={credential.client} projectId={project.projectId}
        escrow={project.escrow} creator={project.creator} blockNumber={credential.blockNumber}/>}
    </li>)}</ul>
  </section>;
}
