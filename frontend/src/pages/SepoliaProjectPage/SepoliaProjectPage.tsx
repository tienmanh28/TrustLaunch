import {loadHistoricalSnapshot, type HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {HistoricalProject} from './HistoricalProject';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {isHex} from 'viem';
import {Link, useParams} from 'react-router-dom';
import {chainLabel, escrowConfigForProject, explorerAddress, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {RegistryGateway, type RegistryProject} from '../../blockchain/registryGateway';
import type {ProjectMetadata} from '../../blockchain/registry';
import {indexedActivity, type IndexedActivity} from '../../blockchain/readModel';
import {readCachedProject, writeCachedProject} from '../../blockchain/readCache';
import {readableError} from '../../blockchain/transactions';
import {SepoliaEscrowPage} from '../SepoliaEscrowPage/SepoliaEscrowPage';

export function SepoliaProjectPage() {
  const {projectId} = useParams<{projectId: string}>();
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [project, setProject] = useState<RegistryProject | undefined>(() => readCachedProject(config, projectId));
  const [historical, setHistorical] = useState<HistoricalSnapshot>();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [projectVerified, setProjectVerified] = useState(false);
  const [criticalReady, setCriticalReady] = useState(false);
  const projectRead = useRef<{key: string; promise: Promise<RegistryProject>} | undefined>(undefined);
  const [metadata, setMetadata] = useState<ProjectMetadata>();
  const [metadataError, setMetadataError] = useState('');
  const [activity, setActivity] = useState<IndexedActivity[]>();
  const [activityNotice, setActivityNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const onSnapshotReady = useCallback(() => setCriticalReady(true), []);
  const escrowAddress = project?.escrow;
  const escrowConfig = useMemo(() => config && escrowAddress
    ? escrowConfigForProject(config, escrowAddress) : undefined, [config, escrowAddress]);

  useEffect(() => {
    if (!gateway || !projectId || !isHex(projectId, {strict: true}) || projectId.length !== 66) {
      setError(gateway ? 'Project ID không hợp lệ.' : 'Registry chưa được cấu hình.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    let liveResolved = false;
    if (config) void loadHistoricalSnapshot(config).then(value => {
      if (cancelled) return;
      setHistorical(value);
      const archived = value.projects.find(p => p.record.projectId.toLowerCase() === projectId.toLowerCase());
      if (!liveResolved && archived) setProject(previous => previous ?? archived.record);
    }).catch(() => {});
    setLoading(true);
    setProject(readCachedProject(config, projectId));
    setProjectVerified(false);
    setCriticalReady(false);
    setMetadata(undefined);
    setMetadataError('');
    setError('');
    const key = `${config?.chainId}:${config?.registryAddress}:${projectId}`;
    if (projectRead.current?.key !== key) {
      const promise = gateway.readProject(projectId);
      projectRead.current = {key, promise};
      void promise.finally(() => { if (projectRead.current?.promise === promise) projectRead.current = undefined; }).catch(() => {});
    }
    void projectRead.current.promise.then(value => {
      liveResolved = true;
      if (!cancelled) {
        setProject(value);
        setProjectVerified(true);
        if (config) writeCachedProject(config, value);
      }
    }).catch(cause => {
      if (!cancelled) setError(readableError(cause));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [gateway, config, projectId, refreshVersion]);

  useEffect(() => {
    if (!gateway || !project || !criticalReady || !projectVerified) return;
    let cancelled = false;
    void gateway.readVerifiedMetadata(project).then(value => {
      if (!cancelled) setMetadata(value);
    }).catch(cause => {
      if (!cancelled) setMetadataError(readableError(cause));
    });
    return () => { cancelled = true; };
  }, [gateway, project, criticalReady, projectVerified]);

  useEffect(() => {
    if (!config || !project) return;
    let cancelled = false;
    setActivity(undefined);
    setActivityNotice('');
    void indexedActivity(config, project.projectId).then(value => {
      if (!cancelled) {
        setActivity(value.items);
        setActivityNotice(value.afterSnapshot
          ? 'Project created after snapshot · Recent events may be partial. Load recent Sepolia events below.'
          : `Historical indexed snapshot through block ${value.indexedBlock} · Recent events may be partial.`);
      }
    }).catch(() => {
      if (!cancelled) setActivityNotice('Historical snapshot unavailable · Recent events may be partial.');
    });
    return () => { cancelled = true; };
  }, [config, project, criticalReady, projectVerified]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-10">
      <Link className="text-sm text-teal-700 hover:underline" to="/sepolia/projects">← Dự án {config ? chainLabel(config.chainId) : 'on-chain'}</Link>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold">Dự án · {config ? chainLabel(config.chainId) : 'on-chain'}</h1>
        {loading && <p className="mt-4 text-sm text-slate-500" role="status">{project ? 'Đang xác minh Registry…' : 'Đang đọc Registry và escrow từ chain…'}</p>}
        {projectVerified && <p role="status" className="mt-3 text-sm text-emerald-700">Live from Sepolia · Registry verified</p>}
        {error && <p role="alert" className="mt-4 text-rose-700">Live Sepolia unavailable · {error} · actions disabled</p>}
        <button disabled={loading} className="mt-3 text-sm text-teal-700 disabled:text-slate-400" onClick={() => setRefreshVersion(v => v + 1)}>Refresh live Registry</button>
        {project && <dl className="mt-5 space-y-3 break-all text-sm">
          <div><dt className="font-semibold">Project ID</dt><dd>{project.projectId}</dd></div>
          <div><dt className="font-semibold">Creator</dt><dd>{project.creator}</dd></div>
          <div><dt className="font-semibold">Escrow</dt><dd>{config?.chainId === SEPOLIA_CHAIN_ID
            ? <a className="text-teal-700 hover:underline" href={explorerAddress(project.escrow)} target="_blank" rel="noreferrer">{project.escrow}</a>
            : project.escrow}</dd></div>
          <div><dt className="font-semibold">Metadata URI</dt><dd>{project.metadataURI}</dd></div>
          <div><dt className="font-semibold">Metadata hash</dt><dd>{project.metadataHash}</dd></div>
          <div><dt className="font-semibold">Snapshot block</dt><dd>{project.snapshotBlock.toString()}</dd></div>
        </dl>}
        {metadata && <section className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
          <h2 className="text-lg font-semibold">{metadata.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm">{metadata.description}</p>
          <p className="mt-2 text-xs text-emerald-700">Metadata và tiêu chí milestone khớp hash on-chain.</p>
          <ol className="mt-3 list-inside list-decimal space-y-1 text-sm">{metadata.milestones.map((item, index) => <li key={index}>{item.criteria}</li>)}</ol>
        </section>}
        {metadataError && <p role="alert" className="mt-5 text-sm text-amber-700">Không xác minh được metadata: {metadataError}. Điều khoản on-chain phía trên vẫn được đọc từ Registry.</p>}
      </div>
      {project && <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold">Historical indexed activity</h2>
        <p className="mt-1 text-sm text-slate-600">Lịch sử từ static verified replay, không phải live feed. Current state và quyền thao tác được đọc từ Sepolia RPC.</p>
        {activityNotice && <p role="status" className="mt-2 text-sm text-amber-700">{activityNotice}</p>}
        {activity && (activity.length ? <ul className="mt-3 space-y-2 text-sm">{activity.map(item =>
          <li key={`${item.txHash}:${item.logIndex}`} className="break-all border-t border-slate-200 pt-2 dark:border-slate-700">
            {item.eventName} · block {item.blockNumber} · {item.txHash}
          </li>)}</ul> : <p className="mt-3 text-sm">Chưa có sự kiện trong phần đã index.</p>)}
      </section>}
      {!project && loading && <section aria-label="Đang tải bố cục dự án" className="space-y-6 animate-pulse">
        <div className="h-64 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({length: 5}, (_, index) =>
          <div key={index} className="h-28 rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}</div>
        <div className="grid gap-6 lg:grid-cols-2">{[0, 1].map(index =>
          <div key={index} className="h-72 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}</div>
        <div className="h-96 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
      </section>}
      {historical && projectId && <HistoricalProject snapshot={historical} projectId={projectId} liveAvailable={projectVerified && criticalReady} />}
      {escrowConfig && <SepoliaEscrowPage projectConfig={escrowConfig} registryVerified={projectVerified} onSnapshotReady={onSnapshotReady} />}
    </div>
  );
}
