import {getProjectDisplayMetadata} from '../../features/registry/projectDisplayMetadata';
import {ProjectContextHeader} from '../../features/taskFlow/ProjectContextHeader';
import {taskOrigin} from '../../features/taskFlow/navigation';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {DescriptionContent, AcceptanceCriteria} from '../../components/ui/DescriptionContent';
import {Term} from '../../components/ui/Term';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {ReviewerHistoryPanel} from '../../features/reviewer/ReviewerHistoryPanel';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {ProjectVisual} from '../../components/ui/ProjectVisual';
import {LegacyRegistryView} from './LegacyRegistryView';
import {ProjectReviewerPanel} from '../../features/reviewer/ProjectReviewerPanel';
import {loadHistoricalSnapshot, type HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {HistoricalProject} from './HistoricalProject';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {BaseError, ContractFunctionRevertedError, isHex} from 'viem';
import {Link, useLocation, useNavigate, useParams, useSearchParams} from 'react-router-dom';
import {releaseInfo} from '../../blockchain/releases';
import {defaultRelease, registrySource, withRelease} from '../../features/release/releaseRoute';
import {ReleaseProvider, UnknownRegistrySource, useRelease, useReleasePath} from '../../features/release/ReleaseContext';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';
import {readReviewerConfig, chainLabel, escrowConfigForProject, explorerAddress, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {RegistryGateway, type RegistryProject} from '../../blockchain/registryGateway';
import type {ProjectMetadata} from '../../blockchain/registry';
import {HistoricalActivity} from './HistoricalActivity';
import {isV2Demo, V2DemoJourney} from '../../features/registry/V2DemoJourney';
import {readCachedProject, writeCachedProject} from '../../blockchain/readCache';
import {readableError} from '../../blockchain/transactions';
import {SepoliaEscrowPage} from '../SepoliaEscrowPage/SepoliaEscrowPage';
import {readCredentialConfig} from '../../blockchain/credential';
import {CredentialPanel} from '../../features/credential/CredentialPanel';
import type {OnchainSnapshot} from '../../blockchain/types';

export function SepoliaProjectPage() {
  const [query] = useSearchParams();
  const {projectId} = useParams<{projectId: string}>();
  const source = registrySource(query);
  if (source === 'legacy') return <LegacyRegistryView projectId={projectId}/>;
  if (source === 'unknown') return <UnknownRegistrySource/>;
  return <ReleaseProvider release={source}><ActiveSepoliaProjectPage key={`${source}:${projectId}`}/></ReleaseProvider>;
}

function ActiveSepoliaProjectPage() {
  const [taskQuery] = useSearchParams();
  const origin = taskOrigin(taskQuery.get('from'));
  const release = useRelease(), releasePath = useReleasePath();
  const location = useLocation(), navigate = useNavigate();
  const {advanced} = useGuidedMode();
  const {projectId} = useParams<{projectId: string}>();
  const config = useMemo(() => readRegistryConfig(release), [release]);
  const reviewerConfig = useMemo(() => readReviewerConfig(release), [release]);
  const credentialConfig = useMemo(() => readCredentialConfig(release), [release]);
  const reviewerGateway = useMemo(() => reviewerConfig ? new ReviewerGateway(reviewerConfig) : undefined, [reviewerConfig]);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [project, setProject] = useState<RegistryProject | undefined>(() => readCachedProject(config, projectId));
  const [historical, setHistorical] = useState<HistoricalSnapshot>();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [projectVerified, setProjectVerified] = useState(false);
  // Last verified record, kept during a re-read so the credential panel keeps its open dialog and pending
  // transaction (connecting a wallet triggers a re-read). Cleared when a read fails.
  const [verifiedProject, setVerifiedProject] = useState<RegistryProject>();
  const [criticalReady, setCriticalReady] = useState(false);
  const [escrowReading, setEscrowReading] = useState(false);
  const [currentReview, setCurrentReview] = useState<ProjectReviewSnapshot>();
  const onReviewSnapshotReady = useCallback((value: ProjectReviewSnapshot) => setCurrentReview(previous => previous && previous.blockNumber > value.blockNumber ? previous : value), []);
  const [currentSnapshot, setCurrentSnapshot] = useState<OnchainSnapshot>();
  const projectRead = useRef<{key: string; promise: Promise<RegistryProject>} | undefined>(undefined);
  const [metadata, setMetadata] = useState<ProjectMetadata>();
  const [metadataError, setMetadataError] = useState('');
  const [error, setError] = useState('');
  const [unknownProject, setUnknownProject] = useState(false);
  const [loading, setLoading] = useState(true);
  const onSnapshotReady = useCallback((snapshot: OnchainSnapshot) => {
    setCurrentSnapshot(previous => previous && previous.blockNumber > snapshot.blockNumber ? previous : snapshot);
    setCriticalReady(true);
    setEscrowReading(false);
  }, []);
  const onSnapshotInvalidated = useCallback(() => {setCriticalReady(false); setEscrowReading(true);}, []);
  const onSnapshotFailed = useCallback(() => setEscrowReading(false), []);
  const refreshLiveState = useCallback(() => {
    setCriticalReady(false);
    setRefreshVersion(v => v + 1);
  }, []);
  const escrowAddress = project?.escrow;
  const escrowConfig = useMemo(() => config && escrowAddress
    ? escrowConfigForProject(config, escrowAddress) : undefined, [config, escrowAddress]);

  useEffect(() => {
    if (!gateway || !projectId || !isHex(projectId, {strict: true}) || projectId.length !== 66) {
      setError(gateway ? 'Mã dự án (project ID) không hợp lệ.' : 'Registry chưa được cấu hình.');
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
    setProject(previous => previous?.projectId === projectId ? previous : readCachedProject(config, projectId));
    setProjectVerified(false);
    setCriticalReady(false);
    setMetadata(undefined);
    setMetadataError('');
    setError('');
    setUnknownProject(false);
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
        setVerifiedProject(value);
        if (config) writeCachedProject(config, value);
      }
    }).catch(cause => {
      if (!cancelled) {
        const reverted = cause instanceof BaseError ? cause.walk(error => error instanceof ContractFunctionRevertedError) : undefined;
        const unknown = reverted instanceof ContractFunctionRevertedError && reverted.data?.errorName === 'UnknownProject';
        setUnknownProject(unknown);
        setVerifiedProject(undefined);
        setError(unknown ? 'Không tìm thấy dự án trong Registry hiện tại.' : readableError(cause));
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [gateway, config, projectId, refreshVersion]);

  // Links from before v2 carry no `registry`: open them on v1, but only when v1 really has this project.
  const namesRegistry = taskQuery.has('registry');
  useEffect(() => {
    const older = release === 'v2' && defaultRelease() === 'v2' && !namesRegistry && unknownProject ? readRegistryConfig('v1') : null;
    if (!older || !projectId || !isHex(projectId, {strict: true})) return;
    let cancelled = false;
    void new RegistryGateway(older).readProject(projectId).then(() => {
      if (cancelled) return;
      const next = new URLSearchParams(location.search);
      next.set('registry', 'v1');
      void navigate({pathname: location.pathname, search: `?${next}`, hash: location.hash}, {replace: true});
    }).catch(() => {});
    return () => {cancelled = true;};
  }, [release, namesRegistry, unknownProject, projectId, location, navigate]);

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


  const display = getProjectDisplayMetadata(projectId ?? '', {title: metadata?.title ?? `Dự án #${projectId?.slice(2, 8) ?? '—'}`, description: metadata?.description});

  return (
    <div className="tl-page-surface task-project-surface live-project-workspace mx-auto max-w-6xl space-y-5 px-4 py-10">
      <ProjectContextHeader title={display.displayTitle} origin={origin} network={config ? chainLabel(config.chainId) : 'Chưa cấu hình mạng'} snapshot={currentSnapshot} verified={projectVerified && criticalReady} review={criticalReady && currentReview?.blockNumber === currentSnapshot?.blockNumber ? currentReview : undefined}/>
      <div className="project-overview rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="project-overview-art"><ProjectVisual id={projectId ?? 'project'}/></div><div className="section-eyebrow">DỰ ÁN ON-CHAIN / {config ? chainLabel(config.chainId) : 'CHƯA CẤU HÌNH MẠNG'}</div>
        <h1 className="text-2xl font-bold">{display.displayTitle} · {config ? chainLabel(config.chainId) : 'on-chain'}</h1>
        {config && <ReleaseNotice info={releaseInfo(config)}/>}
        {loading && !project && <p className="mt-4 text-sm text-slate-500" role="status">Đang tải dữ liệu dự án…</p>}
        {/* One line in one place: a background read swaps the words and moves nothing below it. */}
        {(projectVerified || loading && project) && <p role="status" className={`project-verified-badge my-3 text-sm ${projectVerified ? 'text-emerald-700' : 'text-slate-600 dark:text-slate-300'}`}>{!projectVerified ? 'Đang cập nhật dữ liệu dự án…' : advanced ? 'Đọc trực tiếp từ Sepolia · đã xác minh trong Registry' : '✓ Đã xác minh on-chain'}</p>}
        {error && <p role="alert" className="mt-4 text-rose-700">{unknownProject ? 'Dự án không tồn tại' : 'Tạm không đọc được Sepolia'} · {/[.!?]$/.test(error) ? error : `${error}.`} Các thao tác đang khóa.</p>}
        {unknownProject && release === 'v2' && <p className="mt-2">Dự án này không có trên bản v2. Nếu bạn mở từ một liên kết cũ, hãy <Link className="tl-action tl-action--inline tl-link tl-link--inline" to={withRelease(`/sepolia/projects/${projectId}`, 'v1')}>tìm trên bản v1</Link>.</p>}
        <button disabled={loading} className="tl-action tl-action--utility tl-action--refresh mt-3 text-sm disabled:text-slate-400" onClick={refreshLiveState}><ActionIcon kind="refresh"/>Cập nhật dự án</button>
        {advanced && project && <div className="project-identity"><span title={project.projectId}>Mã dự án · {project.projectId.slice(0, 10)}…{project.projectId.slice(-6)}</span><span title={project.creator}>Creator · {project.creator.slice(0, 6)}…{project.creator.slice(-4)}</span></div>}
        {project && <details className="project-technical-details mt-5"><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật · nguồn dữ liệu</summary><dl className="mt-3 space-y-3 break-all text-sm">
          <div><dt className="font-semibold"><Term termKey="project-id">Mã dự án (projectId)</Term></dt><dd>{project.projectId}</dd></div>
          <div><dt className="font-semibold">Creator</dt><dd>{project.creator}</dd></div>
          <div><dt className="font-semibold">Escrow</dt><dd>{config?.chainId === SEPOLIA_CHAIN_ID
            ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external break-all" href={explorerAddress(project.escrow)} target="_blank" rel="noreferrer">{project.escrow}</a>
            : project.escrow}</dd></div>
          <div><dt className="font-semibold">Đường dẫn metadata (URI)</dt><dd>{project.metadataURI}</dd></div>
          <div><dt className="font-semibold">Hash của metadata</dt><dd>{project.metadataHash}</dd></div>
          <div><dt className="font-semibold">Đọc tại block</dt><dd>{project.snapshotBlock.toString()}</dd></div>
          {display.technicalFixtureLabel && <><div><dt className="font-semibold">Dữ liệu kiểm thử</dt><dd>{display.technicalFixtureLabel}</dd></div>{metadata && <><div><dt className="font-semibold">Tên trong metadata gốc</dt><dd>{metadata.title}</dd></div><div><dt className="font-semibold">Mô tả trong metadata gốc</dt><dd><DescriptionContent text={metadata.description}/></dd></div></>}</>}
        </dl></details>}
        {(metadata || display.technicalFixtureLabel) && <section className="project-description mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
          <h2 className="text-lg font-semibold">Thông tin dự án</h2>
          <DescriptionContent text={display.displayDescription ?? ''}/>
          {metadata && <><p className="metadata-verification mt-2 text-xs text-emerald-700">{display.technicalFixtureLabel ? 'Metadata gốc và tiêu chí milestone khớp hash on-chain.' : 'Metadata và tiêu chí milestone khớp hash on-chain.'}</p>
          <details className="mt-3"><summary className="tl-action tl-action--disclosure">Tiêu chí hoàn thành theo từng milestone</summary><AcceptanceCriteria items={metadata.milestones}/></details></>}
        </section>}
        {metadataError && <p role="alert" className="mt-5 text-sm text-amber-700">Không xác minh được metadata: {metadataError}. Điều khoản on-chain phía trên vẫn được đọc từ Registry.</p>}
      </div>

      {isV2Demo(projectId) && <V2DemoJourney/>}

      {verifiedProject && gateway && <CredentialPanel key={`credential:${verifiedProject.projectId}`} config={credentialConfig} client={gateway.publicClient}
        projectId={verifiedProject.projectId} escrow={verifiedProject.escrow} creator={verifiedProject.creator} refreshVersion={refreshVersion}/>}

      {!project && loading && <section aria-label="Đang tải bố cục dự án" className="space-y-6 animate-pulse">
        <div className="h-64 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({length: 5}, (_, index) =>
          <div key={index} className="h-28 rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}</div>
        <div className="grid gap-6 lg:grid-cols-2">{[0, 1].map(index =>
          <div key={index} className="h-72 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}</div>
        <div className="h-96 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
      </section>}

      <div id="current-task">{escrowConfig && <SepoliaEscrowPage projectConfig={escrowConfig} registryVerified={projectVerified} registryUpdating={loading} onSnapshotReady={onSnapshotReady}
        evidenceContext={{projectId: project?.projectId, projectTitle: metadata?.title, back: releasePath(`/sepolia/projects/${projectId}`)}}
        onSnapshotInvalidated={onSnapshotInvalidated} onSnapshotFailed={onSnapshotFailed} refreshVersion={refreshVersion} currentReview={criticalReady && currentReview?.blockNumber === currentSnapshot?.blockNumber ? currentReview : undefined} />}</div>
      {projectId && isHex(projectId, {strict: true}) && projectId.length === 66 && <ProjectReviewerPanel key={`review:${projectId}`} projectId={projectId} registryVerified={projectVerified} escrowAddress={project?.escrow}
        currentSnapshot={currentSnapshot} currentStateVerified={criticalReady} currentStateUpdating={loading || escrowReading} onRefresh={refreshLiveState} onReviewSnapshotReady={onReviewSnapshotReady}/>}
      <section id="project-history" className="task-history-section" aria-label="Lịch sử dự án"><h2 className="text-lg font-semibold">Lịch sử dự án · chỉ đọc</h2>
      {config && project && <details className="spaced-details my-3"><summary>Hoạt động trước đây · dữ liệu lịch sử</summary><HistoricalActivity key={`activity:${project.projectId}`} config={config} projectId={project.projectId}/></details>}
      {historical && projectId && <HistoricalProject snapshot={historical} projectId={projectId} liveAvailable={projectVerified && criticalReady} />}
      {projectVerified && project && reviewerGateway && <ReviewerHistoryPanel key={`financial-history:${project.projectId}`} projectId={project.projectId} escrow={project.escrow} gateway={reviewerGateway}/>}
      </section>

    </div>
  );
}
