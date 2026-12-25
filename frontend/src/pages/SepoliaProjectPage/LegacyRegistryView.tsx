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
import {messages} from '../../i18n';

const t = () => messages('sepolia').legacyRegistryView;

// Separate display-only tree: no wallet, transaction controls or reviewer panel.
export function LegacyRegistryView({projectId}: {projectId?: string}) {
  const [projects, setProjects] = useState<RegistryProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<OnchainSnapshot>();
  const [notice, setNotice] = useState(t().reading);
  const config = readLegacyRegistryConfig();
  useEffect(() => {
    const config = readLegacyRegistryConfig();
    if (!config) {setNotice(t().sepoliaOnly); setLoading(false); return;}
    const gateway = new RegistryGateway(config);
    let cancelled = false;
    let live = false;
    setProjects([]); setState(undefined); setLoading(true); setNotice(t().reading);
    void loadHistoricalSnapshot(config).then(snapshot => {
      if (!cancelled && !live) {
        setProjects(snapshot.projects.map(p => p.record).filter(p => !projectId || p.projectId.toLowerCase() === projectId.toLowerCase()));
        setNotice(t().snapshotNotice(snapshot.throughBlock));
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
      if (!cancelled) {setProjects(records); setState(state); setNotice(t().liveNotice(page.snapshotBlock));}
    })().catch(cause => {if (!cancelled) setNotice(t().liveFailed(readableError(cause)));}).finally(() => {if (!cancelled) setLoading(false);});
    return () => {cancelled = true;};
  }, [projectId]);
  return <section className="mx-auto max-w-4xl space-y-4 break-words px-4 py-8">
    <ContextualBack fallback={isPortfolioPublic() ? '/demo/journey' : '/sepolia/projects'} label={isPortfolioPublic() ? t().backToJourney : t().backToList}/>
    {projectId ? <h1 className="text-xl font-bold">{t().projectTitle}</h1> : <h2 className="text-xl font-bold">{t().listTitle}</h2>}
    <p className="section-eyebrow">{t().eyebrow}</p>
    <p className="break-all">{config?.registryAddress}</p><p role="status">{notice}</p>
    {config && <ReleaseNotice info={releaseInfo(config)}/>}
    <p>{t().intro(<Term termKey="registry"/>)}</p>
    {!isPortfolioPublic() && <Link className="text-teal-700 underline" to="/sepolia/projects">{t().openCurrent}</Link>}
    {projects.length === 0 ? loading ? <p role="status">{t().loading}</p> : projectId ? <p>{t().notFound}</p> : <RegistryEmptyState/> : <ul className="registry-card-grid">{projects.map(project => <li key={config ? projectIdentity(config, project.projectId) : project.projectId}>
      <RegistryProjectCard project={project} legacy historical={project.projectId.toLowerCase() === HISTORICAL_PROJECT_D} network={config?.chainId === 11155111 ? 'Sepolia' : undefined}/>
    </li>)}</ul>}
    {projectId?.toLowerCase() === journeyProject.id && <section aria-label={t().reportLabel}><h3>{t().reportHeading}</h3><p>{t().reportNote}</p><EvidenceAction uri={journeyEvidence.uri} hash={journeyEvidence.hash} context={{title:t().reportTitle,projectTitle:t().reportProject,milestone:'1',chain:'11155111',block:journeyEvidence.block,escrow:journeyProject.escrow,back:`/sepolia/projects/${journeyProject.id}?registry=legacy`,source:'chain'}}/></section>}
    {state && <p>{t().state(PROJECT_LABELS[state.projectState], state.milestones.length, formatTokenAmount(state.totalContributed))}</p>}
  </section>;
}
