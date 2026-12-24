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
import {PROJECT_LABELS} from '../../features/escrow/projectLabels';
import {formatTokenAmount} from '../../blockchain/tokenAmount';
import {releaseInfo} from '../../blockchain/releases';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';

// Separate display-only tree: no wallet, transaction controls or reviewer panel.
export function LegacyRegistryView({projectId}: {projectId?: string}) {
  const [projects, setProjects] = useState<RegistryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<OnchainSnapshot>();
  const [notice, setNotice] = useState('Đang đọc Registry cũ…');
  const config = readLegacyRegistryConfig();
  useEffect(() => {
    const config = readLegacyRegistryConfig();
    if (!config) {setNotice('Registry cũ chỉ có trên Sepolia.'); setLoading(false); return;}
    const gateway = new RegistryGateway(config);
    let cancelled = false;
    let live = false;
    setProjects([]); setState(undefined); setLoading(true); setNotice('Đang đọc Registry cũ…');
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
      if (!cancelled) {setProjects(records); setState(state); setNotice(`Registry cũ · đọc trực tiếp tại block ${page.snapshotBlock} · chỉ đọc`);}
    })().catch(cause => {if (!cancelled) setNotice(`Chưa đọc trực tiếp được: ${readableError(cause)}. Đang hiển thị bản lưu cũ.`);}).finally(() => {if (!cancelled) setLoading(false);});
    return () => {cancelled = true;};
  }, [projectId]);
  return <section className="mx-auto max-w-4xl space-y-4 break-words px-4 py-8">
    <ContextualBack fallback={isPortfolioPublic() ? '/demo/journey' : '/sepolia/projects'} label={isPortfolioPublic() ? 'Hành trình Project B' : 'Danh sách dự án'}/>
    {projectId ? <h1 className="text-xl font-bold">Dự án lịch sử · chỉ đọc</h1> : <h2 className="text-xl font-bold">Danh sách dự án lịch sử · chỉ đọc</h2>}
    <p className="section-eyebrow">Registry cũ · bản đời đầu</p>
    <p className="break-all">{config?.registryAddress}</p><p role="status">{notice}</p>
    {config && <ReleaseNotice info={releaseInfo(config)}/>}
    <p>A/B/C là các dự án đời đầu. D cũ là dự án thử nghiệm đã được thay thế. Các dự án hiện tại nằm ở một <Term termKey="registry"/> khác.</p>
    {!isPortfolioPublic() && <Link className="text-teal-700 underline" to="/sepolia/projects">Mở Registry hiện tại →</Link>}
    {projects.length === 0 ? loading ? <p role="status">Đang đọc các dự án cũ…</p> : projectId ? <p>Không tìm thấy dự án trong Registry cũ. Nếu đang không đọc trực tiếp được, hãy thử lại sau.</p> : <RegistryEmptyState/> : <ul className="registry-card-grid">{projects.map(project => <li key={config ? projectIdentity(config, project.projectId) : project.projectId}>
      <RegistryProjectCard project={project} legacy historical={project.projectId.toLowerCase() === HISTORICAL_PROJECT_D} network={config?.chainId === 11155111 ? 'Sepolia' : undefined}/>
    </li>)}</ul>}
    {projectId?.toLowerCase() === journeyProject.id && <section aria-label="Báo cáo Project B đã lưu"><h3>Báo cáo nghiệm thu cột mốc 1</h3><p>Bằng chứng từ giao dịch đã kiểm chứng của bản đời đầu; đây là tài liệu lịch sử, không phải đánh giá mới.</p><EvidenceAction uri={journeyEvidence.uri} hash={journeyEvidence.hash} context={{title:'Báo cáo Project B · cột mốc 1',projectTitle:'Project B · bản đời đầu',milestone:'1',chain:'11155111',block:journeyEvidence.block,escrow:journeyProject.escrow,back:`/sepolia/projects/${journeyProject.id}?registry=legacy`,source:'chain'}}/></section>}
    {state && <p>Trạng thái dự án: {PROJECT_LABELS[state.projectState]} · Số milestone: {state.milestones.length} · Đã góp: {formatTokenAmount(state.totalContributed)} mUSDC</p>}
  </section>;
}
