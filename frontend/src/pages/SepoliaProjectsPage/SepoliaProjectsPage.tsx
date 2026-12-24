import {ReleaseScope, useRelease, useReleasePath} from '../../features/release/ReleaseContext';
import {ReleaseNotice, ReleaseSwitch} from '../../features/release/ReleaseNotice';
import {releaseInfo} from '../../blockchain/releases';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {SepoliaGateway} from '../../blockchain/gateway';
import {escrowConfigForProject} from '../../blockchain/config';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectMetadata} from '../../blockchain/registry';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {RegistryProjectCard, RegistryEmptyState} from '../../features/registry/RegistryProjectCard';
import {LegacyRegistryView} from '../SepoliaProjectPage/LegacyRegistryView';
import {loadHistoricalSnapshot, type HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {useReadingState} from '../../features/taskFlow/ContextualBack';
import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {chainLabel, readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {boundedMap, discoverProjects, LIVE_NOTICE, historicalDiscovery, type DiscoveryResult} from '../../blockchain/readModel';
import {readableError} from '../../blockchain/transactions';

/** Progress saved in the pinned snapshot, so a card still says where the project stood when Sepolia cannot be read. */
const savedSummaries = (snapshot: HistoricalSnapshot) => Object.fromEntries(snapshot.projects.map(({record, state}) => [record.projectId, {state}]));

export function SepoliaProjectsPage() {return <ReleaseScope><ProjectDirectory/></ReleaseScope>;}

function ProjectDirectory() {
  const release = useRelease(), releasePath = useReleasePath();
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readRegistryConfig(release), [release]);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [summaries, setSummaries] = useState<Record<string, {state?: OnchainSnapshot; metadata?: ProjectMetadata}>>({});
  const [start, setStart] = useReadingState('registry-page',0n);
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
    let saved: HistoricalSnapshot | undefined;
    void loadHistoricalSnapshot(gateway.config).then(snapshot => {
      if (cancelled) return;
      saved = snapshot;
      if (!liveResolved) {
        setPage({...historicalDiscovery(snapshot, start), notice: `Bản lưu đến block ${snapshot.throughBlock} · đang đọc dữ liệu mới từ Sepolia…`});
        setSummaries(savedSummaries(snapshot));
      }
    }).catch(() => {});
    setLoading(true);
    setPage(undefined);
    setError('');
    setSummaries({});
    void discoverProjects(gateway, start).then(async value => {
      liveResolved = true;
      if (cancelled) return;
      const lastStart = value.page.total > 0n ? ((value.page.total - 1n) / 20n) * 20n : 0n;
      if (start > lastStart) {setStart(lastStart); return;}
      setPage(value);
      if (value.source !== 'rpc') {
        if (saved) setSummaries(savedSummaries(saved));
        return;
      }
      setSummaries({});
      const records = await boundedMap(value.page.projectIds, 2, async id => {
        try {
          const record = await gateway.readProject(id, value.page.snapshotBlock);
          const [state, metadata] = await Promise.allSettled([
            new SepoliaGateway(escrowConfigForProject(gateway.config, record.escrow)).read(undefined, value.page.snapshotBlock),
            gateway.readVerifiedMetadata(record),
          ]);
          if (!cancelled) setSummaries(current => ({...current, [id]: {state: state.status === 'fulfilled' ? state.value : undefined, metadata: metadata.status === 'fulfilled' ? metadata.value : undefined}}));
          return record;
        }
        catch { return undefined; }
      });
      if (!cancelled) {
        const projects = records.flatMap(record => record ? [{...record, blockNumber: Number(record.snapshotBlock)}] : []);
        setPage({...value, projects, notice: projects.length === records.length ? value.notice : `${value.notice} · Một số thông tin Registry chưa đọc được. Mở dự án hoặc bấm Cập nhật danh sách.`});
      }
    }).catch(cause => {
      if (!cancelled) setError(readableError(cause));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [gateway, start, refreshVersion]);

  return (
    <div className="tl-page-surface discovery-workspace mx-auto max-w-6xl space-y-5 px-4 py-10">
      <h1 className="text-2xl font-bold">Khám phá dự án</h1>
      <div className="flex flex-wrap gap-3">{config && !releaseInfo(config).superseded && <Link className="tl-action tl-action--secondary tl-link tl-link--action text-sm" to="/sepolia/create">Tạo dự án {chainLabel(config.chainId)} →</Link>}
      <Link className="tl-action tl-action--secondary tl-link tl-link--action text-sm" to={releasePath('/sepolia/dashboard')}>Dự án của tôi →</Link></div>
      <p>Khám phá dự án được ghi nhận on-chain. Xem mục tiêu, tiến độ và bằng chứng trước khi đóng góp. </p>
      <ReleaseSwitch path="/sepolia/projects" release={release}/>
      {config && <ReleaseNotice info={releaseInfo(config)}/>}
      <button className="tl-action tl-action--utility tl-action--refresh text-sm disabled:text-slate-400" disabled={loading} onClick={() => setRefreshVersion(v => v + 1)}><ActionIcon kind="refresh"/>Cập nhật danh sách</button>
      {loading && <p>Đang tải danh sách dự án…</p>}
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      {page && <>
        {advanced && page.notice && <p role="status" className={`text-sm ${page.notice === LIVE_NOTICE ? 'text-slate-600' : 'text-amber-700'}`}>{page.notice}</p>}
        {!advanced && page.source !== 'rpc' && <p role="status">{loading ? 'Đây là dữ liệu đã lưu; đang đọc bản mới nhất từ Sepolia…' : `Đây là dữ liệu đã lưu đến block ${page.page.snapshotBlock}, vì lúc này chưa đọc được Sepolia. Bấm Cập nhật danh sách để thử lại.`}</p>}
        <p hidden={!advanced} className="text-sm">{page.page.total.toString()} dự án · {page.source === 'rpc' ? 'Đọc trực tiếp từ Sepolia' : 'Bản lưu trước đó'} · block {page.page.snapshotBlock.toString()}</p>
        {page.page.projectIds.length === 0 ? <RegistryEmptyState/> : <ul className="registry-card-grid">
          {page.page.projectIds.map(id => <li key={id}>
            <RegistryProjectCard artwork release={config ? releaseInfo(config) : undefined} summary={summaries[id]} project={page.projects.find(project => project.projectId.toLowerCase() === id.toLowerCase()) ?? {projectId: id}} network={config ? chainLabel(config.chainId) : undefined}/>
          </li>)}
        </ul>}
        {page.page.total > 20n && <nav aria-label="Phân trang dự án" className="flex flex-wrap items-center gap-4 text-sm">
          <button className="tl-action tl-action--secondary text-teal-700 disabled:text-slate-400" disabled={loading || start === 0n} onClick={() => setStart(start >= 20n ? start - 20n : 0n)}>Trang trước</button>
          <button className="tl-action tl-action--secondary text-teal-700 disabled:text-slate-400" disabled={loading || start + 20n >= page.page.total} onClick={() => setStart(start + 20n)}>Trang sau</button>
          <span aria-live="polite">Trang {(start / 20n + 1n).toString()} / {((page.page.total + 19n) / 20n).toString()}</span>
        </nav>}
      </>}
      {advanced && config?.chainId === 11155111 && <><details className="registry-source-details"><summary>Thông tin nguồn on-chain</summary><p className="break-all">{config.registryAddress}</p></details><details className="rounded-2xl border p-5"><summary>Registry lịch sử · chỉ đọc</summary><LegacyRegistryView/></details></>}
    </div>
  );
}
