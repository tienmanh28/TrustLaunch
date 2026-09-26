import {useEffect, useMemo, useState} from 'react';
import {isHex} from 'viem';
import {Link, useParams} from 'react-router-dom';
import {chainLabel, escrowConfigForProject, explorerAddress, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {RegistryGateway, type RegistryProject} from '../../blockchain/registryGateway';
import type {ProjectMetadata} from '../../blockchain/registry';
import {indexedActivity, type IndexedActivity} from '../../blockchain/readModel';
import {readableError} from '../../blockchain/transactions';
import {SepoliaEscrowPage} from '../SepoliaEscrowPage/SepoliaEscrowPage';

export function SepoliaProjectPage() {
  const {projectId} = useParams<{projectId: string}>();
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [project, setProject] = useState<RegistryProject>();
  const [metadata, setMetadata] = useState<ProjectMetadata>();
  const [metadataError, setMetadataError] = useState('');
  const [activity, setActivity] = useState<IndexedActivity[]>();
  const [activityNotice, setActivityNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const escrowConfig = useMemo(() => config && project
    ? escrowConfigForProject(config, project.escrow) : undefined, [config, project]);

  useEffect(() => {
    if (!gateway || !projectId || !isHex(projectId, {strict: true}) || projectId.length !== 66) {
      setError(gateway ? 'Project ID không hợp lệ.' : 'Registry chưa được cấu hình.');
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setProject(undefined);
    setMetadata(undefined);
    setMetadataError('');
    setError('');
    void gateway.readProject(projectId).then(value => {
      if (!cancelled) setProject(value);
    }).catch(cause => {
      if (!cancelled) setError(readableError(cause));
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [gateway, projectId]);

  useEffect(() => {
    if (!gateway || !project) return;
    let cancelled = false;
    void gateway.readVerifiedMetadata(project).then(value => {
      if (!cancelled) setMetadata(value);
    }).catch(cause => {
      if (!cancelled) setMetadataError(readableError(cause));
    });
    return () => { cancelled = true; };
  }, [gateway, project]);

  useEffect(() => {
    if (!config || !project) return;
    let cancelled = false;
    setActivity(undefined);
    setActivityNotice('');
    void indexedActivity(config, project.projectId).then(value => {
      if (!cancelled) {
        setActivity(value.items);
        setActivityNotice(value.indexedBlock < project.snapshotBlock
          ? `Indexer mới đến block ${value.indexedBlock}; lịch sử có thể chưa đủ. Lịch sử RPC của escrow ở bên dưới.` : '');
      }
    }).catch(() => {
      if (!cancelled) setActivityNotice('Indexer chưa khả dụng; lịch sử RPC của escrow vẫn ở bên dưới.');
    });
    return () => { cancelled = true; };
  }, [config, project]);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-10">
      <Link className="text-sm text-teal-700 hover:underline" to="/sepolia/projects">← Dự án {config ? chainLabel(config.chainId) : 'on-chain'}</Link>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-2xl font-bold">Dự án · {config ? chainLabel(config.chainId) : 'on-chain'}</h1>
        {loading && <p className="mt-4">Đang đọc Registry và escrow từ chain…</p>}
        {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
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
        <h2 className="text-lg font-semibold">Hoạt động được index</h2>
        <p className="mt-1 text-sm text-slate-600">Bản sao sự kiện để tìm kiếm nhanh; trạng thái và tiền ở phần escrow được đọc từ chain.</p>
        {activityNotice && <p role="status" className="mt-2 text-sm text-amber-700">{activityNotice}</p>}
        {activity && (activity.length ? <ul className="mt-3 space-y-2 text-sm">{activity.map(item =>
          <li key={`${item.txHash}:${item.logIndex}`} className="break-all border-t border-slate-200 pt-2 dark:border-slate-700">
            {item.eventName} · block {item.blockNumber} · {item.txHash}
          </li>)}</ul> : <p className="mt-3 text-sm">Chưa có sự kiện trong phần đã index.</p>)}
      </section>}
      {escrowConfig && <SepoliaEscrowPage projectConfig={escrowConfig} />}
    </div>
  );
}
