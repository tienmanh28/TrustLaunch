import {isPortfolioPublic} from '../../app/presentation';
import {ContextualBack} from '../../features/taskFlow/ContextualBack';
import {EvidenceAction} from '../../features/evidence/EvidenceAction';
import {journeyProject,journeyEvidence} from '../DemoJourneyPage/journey';
import {RegistryProjectCard, RegistryEmptyState} from '../../features/registry/RegistryProjectCard';
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {HISTORICAL_PROJECT_D, escrowConfigForProject, projectIdentity, readLegacyRegistryConfig} from '../../blockchain/config';
import {RegistryGateway, type RegistryProject} from '../../blockchain/registryGateway';
import {SepoliaGateway} from '../../blockchain/gateway';
import type {OnchainSnapshot} from '../../blockchain/types';
import {loadHistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import {readableError} from '../../blockchain/transactions';
import {Term} from '../../components/ui/Term';
import {releaseInfo} from '../../blockchain/releases';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';

// Separate display-only tree: no wallet, transaction controls or reviewer panel.
export function LegacyRegistryView({projectId}: {projectId?: string}) {
  const [projects, setProjects] = useState<RegistryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<OnchainSnapshot>();
  const [notice, setNotice] = useState('Reading legacy Registry…');
  const config = readLegacyRegistryConfig();
  useEffect(() => {
    const config = readLegacyRegistryConfig();
    if (!config) {setNotice('Legacy Registry available only on Sepolia.'); setLoading(false); return;}
    const gateway = new RegistryGateway(config);
    let cancelled = false;
    let live = false;
    setProjects([]); setState(undefined); setLoading(true); setNotice('Reading legacy Registry…');
    void loadHistoricalSnapshot(config).then(snapshot => {
      if (!cancelled && !live) {
        setProjects(snapshot.projects.map(p => p.record).filter(p => !projectId || p.projectId.toLowerCase() === projectId.toLowerCase()));
        setNotice(`Bản lưu tại block ${snapshot.throughBlock} · đang kiểm tra dữ liệu mới`);
      }
    }).catch(() => {});
    void (async () => {
      const page = await gateway.listProjectIds();
      const ids = [...page.projectIds];
      for (let start = 20n; start < page.total; start += 20n)
        ids.push(...(await gateway.listProjectIds(start, 20n, page.snapshotBlock)).projectIds);
      const records = await Promise.all(ids.filter(id => !projectId || id.toLowerCase() === projectId.toLowerCase())
        .map(id => gateway.readProject(id, page.snapshotBlock)));
      const state = projectId && records[0]
        ? await new SepoliaGateway(escrowConfigForProject(config, records[0].escrow)).read(undefined, page.snapshotBlock) : undefined;
      live = true;
      if (!cancelled) {setProjects(records); setState(state); setNotice(`Live legacy Registry · block ${page.snapshotBlock} · read-only`);}
    })().catch(cause => {if (!cancelled) setNotice(`Live legacy read unavailable: ${readableError(cause)}; snapshot is historical only.`);}).finally(() => {if (!cancelled) setLoading(false);});
    return () => {cancelled = true;};
  }, [projectId]);
  return <section className="mx-auto max-w-4xl space-y-4 break-words px-4 py-8">
    <ContextualBack fallback={isPortfolioPublic() ? '/demo/journey' : '/sepolia/projects'} label={isPortfolioPublic() ? 'Hành trình Project B' : 'Danh sách dự án'}/>
    {projectId ? <h1 className="text-xl font-bold">Dự án lịch sử · chỉ đọc</h1> : <h2 className="text-xl font-bold">Danh sách dự án lịch sử · chỉ đọc</h2>}
    <p className="section-eyebrow">Legacy Registry · Phase 2</p>
    <p className="break-all">{config?.registryAddress}</p><p role="status">{notice}</p>
    {config && <ReleaseNotice info={releaseInfo(config)}/>}
    <p>A/B/C là dự án Phase 2 đời đầu. D cũ là dự án thử nghiệm đã được thay thế. Dự án Phase 3 hiện tại nằm ở một <Term termKey="registry"/> khác.</p>
    {!isPortfolioPublic() && <Link className="text-teal-700 underline" to="/sepolia/projects">REMEDIATED REGISTRY →</Link>}
    {projects.length === 0 ? loading ? <p role="status">Reading legacy projects…</p> : projectId ? <p>Không tìm thấy dự án trong Legacy Registry. Nếu live read không khả dụng, hãy thử lại sau.</p> : <RegistryEmptyState/> : <ul className="registry-card-grid">{projects.map(project => <li key={config ? projectIdentity(config, project.projectId) : project.projectId}>
      <RegistryProjectCard project={project} legacy historical={project.projectId.toLowerCase() === HISTORICAL_PROJECT_D} network={config?.chainId === 11155111 ? 'Sepolia' : undefined}/>
    </li>)}</ul>}
    {projectId?.toLowerCase() === journeyProject.id && <section aria-label="Báo cáo Project B đã lưu"><h3>Báo cáo nghiệm thu cột mốc 1</h3><p>Bằng chứng từ receipt Phase 2 đã kiểm chứng; đây là tài liệu lịch sử, không phải đánh giá mới.</p><EvidenceAction uri={journeyEvidence.uri} hash={journeyEvidence.hash} context={{title:'Báo cáo Project B · cột mốc 1',projectTitle:'Project B · Phase 2',milestone:'1',chain:'11155111',block:journeyEvidence.block,escrow:journeyProject.escrow,back:`/sepolia/projects/${journeyProject.id}?registry=legacy`,source:'chain'}}/></section>}
    {state && <p>Live project state: {['Funding', 'Active', 'Refunding', 'Completed'][state.projectState]} · milestones: {state.milestones.length} · contributed: {state.totalContributed.toString()} raw mUSDC</p>}
  </section>;
}
