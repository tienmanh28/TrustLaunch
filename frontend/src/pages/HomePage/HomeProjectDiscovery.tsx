import {releaseInfo} from '../../blockchain/releases';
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
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {RegistryProjectCard} from '../../features/registry/RegistryProjectCard';
import {messages} from '../../i18n';

const t = () => messages('sepolia').homeProjectDiscovery;

// Uses the same verified, read-only discovery path as the existing project directory.
export function HomeProjectDiscovery() {
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : undefined, [config]);
  const [discovery, setDiscovery] = useState<DiscoveryResult>();
  const [summaries, setSummaries] = useState<Record<string, {state?: OnchainSnapshot; metadata?: ProjectMetadata}>>({});
  const [failed, setFailed] = useState(false);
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
    }).catch(() => {if (!cancelled) setFailed(true);});
    return () => {cancelled = true;};
  }, [gateway]);
  return <section className="home-featured home-panel" aria-labelledby="home-projects-title">
    <div className="home-panel-heading"><div><h2 id="home-projects-title"><Layers size={22}/>{t().title}</h2><p>{t().intro}</p></div><Link to="/sepolia/projects" className="tl-action tl-action--secondary tl-link tl-link--action">{t().viewAll}<ArrowRight size={16}/></Link></div>
    {!config ? <p>{t().notConfigured}</p> : failed ? <p role="status">{t().loadFailed}</p> : !discovery ? <p role="status">{t().loading}</p> : <>
      <p className="home-data-source" role="status">{discovery.source === 'rpc' ? t().sepoliaData : t().historicalData}<span hidden={!advanced}> · block {discovery.page.snapshotBlock.toString()}</span></p>
      {discovery.page.projectIds.length ? <ul className="registry-card-grid">{discovery.page.projectIds.slice(0, 3).map(id => <li key={id}><RegistryProjectCard artwork release={releaseInfo(config)} project={discovery.projects.find(p => p.projectId === id) ?? {projectId: id}} summary={summaries[id]} network={chainLabel(config.chainId)}/></li>)}</ul> : <p>{t().empty}</p>}
    </>}
  </section>;
}
