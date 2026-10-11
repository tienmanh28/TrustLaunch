import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Layers} from 'lucide-react';
import {chainLabel, escrowConfigForProject, readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {SepoliaGateway} from '../../blockchain/gateway';
import {boundedMap, discoverProjects, historicalDiscovery, type DiscoveryResult} from '../../blockchain/readModel';
import {loadHistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectMetadata} from '../../blockchain/registry';
import {RegistryProjectCard} from '../../features/registry/RegistryProjectCard';

// Uses the same verified, read-only discovery path as the existing project directory.
export function HomeProjectDiscovery() {
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : undefined, [config]);
  const [discovery, setDiscovery] = useState<DiscoveryResult>();
  const [summaries, setSummaries] = useState<Record<string, {state?: OnchainSnapshot; metadata?: ProjectMetadata}>>({});
  const [error, setError] = useState('');
  useEffect(() => {
    if (!gateway) return;
    let cancelled = false;
    let liveResolved = false;
    void loadHistoricalSnapshot(gateway.config).then(snapshot => {
      if (!cancelled && !liveResolved) setDiscovery(historicalDiscovery(snapshot, 0n));
    }).catch(() => {});
    void discoverProjects(gateway, 0n).then(async result => {
      liveResolved = true;
      if (cancelled) return;
      setDiscovery(result);
      if (result.source !== 'rpc') return;
      await boundedMap(result.page.projectIds.slice(0, 3), 2, async id => {
        try {
          const record = await gateway.readProject(id, result.page.snapshotBlock);
          const [state, metadata] = await Promise.allSettled([
            new SepoliaGateway(escrowConfigForProject(gateway.config, record.escrow)).read(undefined, result.page.snapshotBlock),
            gateway.readVerifiedMetadata(record),
          ]);
          if (!cancelled) setSummaries(current => ({...current, [id]: {state: state.status === 'fulfilled' ? state.value : undefined, metadata: metadata.status === 'fulfilled' ? metadata.value : undefined}}));
        } catch { /* The existing card explains unavailable verified progress. */ }
      });
    }).catch(() => {if (!cancelled) setError('Chưa tải được dữ liệu đã xác minh. Mở danh sách dự án để thử lại.');});
    return () => {cancelled = true;};
  }, [gateway]);
  return <section className="home-featured home-panel" aria-labelledby="home-projects-title">
    <div className="home-panel-heading"><div><h2 id="home-projects-title"><Layers size={22}/>Dự án on-chain</h2><p>Dự án thực được ghi nhận trong Registry của TrustLaunch.</p></div><Link to="/sepolia/projects">Xem tất cả <ArrowRight size={16}/></Link></div>
    {!config ? <p>Registry chưa được cấu hình.</p> : error ? <p role="status">{error}</p> : !discovery ? <p role="status">Đang tải danh sách dự án…</p> : <>
      <p className="home-data-source" role="status">{discovery.source === 'rpc' ? 'Dữ liệu Sepolia' : 'Bản lưu lịch sử · dữ liệu có thể chưa phản ánh cập nhật mới nhất'} · block {discovery.page.snapshotBlock.toString()}</p>
      {discovery.page.projectIds.length ? <ul className="registry-card-grid">{discovery.page.projectIds.slice(0, 3).map(id => <li key={id}><RegistryProjectCard artwork project={discovery.projects.find(p => p.projectId === id) ?? {projectId: id}} summary={summaries[id]} network={chainLabel(config.chainId)}/></li>)}</ul> : <p>Chưa có dự án trong Registry này.</p>}
    </>}
  </section>;
}
