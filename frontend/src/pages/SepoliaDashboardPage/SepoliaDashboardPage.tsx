import {ActionIcon} from '../../components/ui/ActionIcon';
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
import {formatEther} from 'viem';
import {formatTokenAmount} from '../../blockchain/tokenAmount';
import {PROJECT_LABELS} from '../../features/escrow/projectLabels';
import {readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readPortfolio, type PortfolioEntry} from '../../blockchain/portfolio';
import {inspectProvider, selectWalletProvider, watchProviderChanges, type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {numberLocale} from '../../utils/format';
import {hasOwnerWalletReadConsent} from '../../app/ownerWalletPolicy';
import {readableError} from '../../blockchain/transactions';
import {readCredentialConfig, type CredentialConfig, type CredentialReadClient} from '../../blockchain/credential';
import {CreatorCredentialBadge} from '../../features/credential/CreatorCredentialBadge';
import {readPublishedCredentialConfig} from '../../features/publication/credentialPublication';
import {hasErrorCode} from '../../blockchain/clientError';
import {messages} from '../../i18n';

const t = () => messages('sepolia').sepoliaDashboardPage;

/** Why the portfolio could not be read. The screen branches on this code, never on the displayed text. */
type ReadProblem = 'noAccount' | 'wrongNetwork' | 'other';
class PortfolioReadError extends Error {constructor(readonly problem: ReadProblem, message: string) {super(message);}}
/** Without consent to read the wallet, the published site stops before any wallet call: the same screen asks to connect. */
const readProblem = (cause: unknown): ReadProblem => cause instanceof PortfolioReadError ? cause.problem
  : !hasOwnerWalletReadConsent() || hasErrorCode(cause, 'wallet_missing') ? 'noAccount' : 'other';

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
  const [problem, setProblem] = useState<ReadProblem>('other');
  const [loading, setLoading] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const generation = useRef(0);
  const selectedProvider = useRef<SelectedWalletProvider | undefined>(undefined);
  useEffect(() => {
    if (!gateway) { setError(t().registryMissing); return; }
    const current = ++generation.current;
    let unwatch: (() => void) | undefined;
    const refresh = () => { ++generation.current; setPortfolio(undefined); setRevision(v => v + 1); };
    setPortfolio(undefined); setError(''); setProblem('other'); setLoading(true);
    void (async () => {
      const selected = await selectWalletProvider(gateway.config.chainId, selectedProvider.current);
      if (generation.current !== current) return;
      selectedProvider.current = selected;
      unwatch = watchProviderChanges(selected.provider, refresh);
      const diagnostic = await inspectProvider(selected, gateway.config.chainId);
      if (generation.current !== current) return;
      if (!diagnostic.account) throw new PortfolioReadError('noAccount', t().noAccount);
      if (diagnostic.detectedChainId !== gateway.config.chainId) throw new PortfolioReadError('wrongNetwork', t().needSepolia);
      const result = await readPortfolio(gateway, diagnostic.account);
      if (generation.current === current) setPortfolio(result);
    })().catch(cause => { if (generation.current === current) {setError(readableError(cause)); setProblem(readProblem(cause));} })
      .finally(() => { if (generation.current === current) setLoading(false); });
    return () => { ++generation.current; unwatch?.(); };
  }, [gateway, revision]);
  const disconnected = problem === 'noAccount' && !!error;
  return <div className="tl-page-surface dashboard-workspace mx-auto max-w-6xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-bold">{t().title}</h1>
    <ReleaseSwitch path="/sepolia/dashboard" release={release}/>
    {config && releaseInfo(config).superseded && <ReleaseNotice info={releaseInfo(config)}/>}
    <p>{t().intro}</p>
    <div className="flex flex-wrap items-center gap-3">
      <Link className="tl-action tl-action--secondary tl-link" to={releasePath('/sepolia/projects')}>{t().projectList}</Link>
      <Link className="tl-action tl-action--secondary tl-link" to={releasePath('/sepolia/reviewer')}>{t().reviewerTasks}</Link>
      <button className="tl-action tl-action--utility tl-action--refresh" disabled={loading} onClick={() => {acknowledgeExternalWalletRequest(); setRevision(v => v + 1);}}><ActionIcon kind="refresh"/>{t().refresh}</button>
    </div>
    {loading && <p role="status">{t().loading}</p>}
    {disconnected ? <section className="guided-card"><h2>{t().connectTitle}</h2><p>{t().connectIntro}</p><button className="tl-action tl-action--primary tl-solid my-3" disabled={!config || loading || connecting} onClick={() => {if (config) {setConnecting(true); setConnectionError(''); void reconnectWallet(() => selectWalletProvider(config.chainId, selectedProvider.current), config.chainId).then(() => setRevision(v => v + 1)).catch(cause => setConnectionError(walletConnectionMessage(cause))).finally(() => setConnecting(false));}}}>{t().connect}</button>{connectionError && <p role="alert">{connectionError}</p>}<p className="text-sm">{t().connectHint}</p>{advanced && <details className="mt-3"><summary>{t().walletDetails}</summary><p>{error}</p></details>}</section> : error && <p role="alert" className="text-rose-700">{problem === 'wrongNetwork' ? t().wrongNetwork : t().refreshFailed} {advanced && error}</p>}
    {portfolio && <>
      <div className="task-account-context" aria-label={t().contextLabel}><span>{t().space}</span><span>{t().network(config?.chainId === 11155111 ? 'Sepolia' : config?.chainId ?? t().networkUnknown)}</span><span title={portfolio.account}>{t().wallet(portfolio.account.slice(0,6), portfolio.account.slice(-4))}</span><span>{t().walletRead}</span></div>
      {!advanced && <section className="guided-card"><h2>{t().attention}</h2>{(() => {const entries=[...portfolio.created,...portfolio.contributed];const next=entries.find(entry => !['wait','connect','network'].includes(getProjectNextAction(entry.state,portfolio.account).type));return next ? <><p>{getProjectNextAction(next.state,portfolio.account).title}</p><p>{getProjectNextAction(next.state,portfolio.account).description}</p><Link className="tl-action tl-action--primary tl-solid mt-3" to={releasePath(`/sepolia/projects/${next.project.projectId}?from=portfolio#current-task`)}>{t().continueAction}</Link></> : <p>{t().nothingToDo}</p>;})()}</section>}
      <p hidden={!advanced} className="break-all">{t().walletAtBlock(portfolio.account, portfolio.block.toString())}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {([['ETH', advanced ? formatEther(portfolio.ethBalance) : Number(formatEther(portfolio.ethBalance)).toLocaleString(numberLocale(), {maximumFractionDigits: 5})], ['mUSDC', formatTokenAmount(portfolio.tokenBalance)],
          [t().contributedTotal, formatTokenAmount(portfolio.contributedTotal)], [t().creatorWithdrawable, formatTokenAmount(portfolio.creatorWithdrawable)],
          [t().refundClaimable, formatTokenAmount(portfolio.refundClaimable)]] satisfies [string, string][]).map(([label, value]) => <div key={label} className="rounded-xl border p-4"><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <Projects title={t().createdProjects} entries={portfolio.created}
        credential={credentialConfig && gateway ? {config: credentialConfig, client: gateway.publicClient, blockNumber: portfolio.block} : undefined} />
      <Projects others={!advanced} title={advanced ? t().backedProjects : t().otherBackedProjects} entries={advanced ? portfolio.contributed : portfolio.contributed.filter(entry => !portfolio.created.some(created => created.project.projectId.toLowerCase() === entry.project.projectId.toLowerCase()))} />
    </>}
    {advanced && import.meta.env.DEV && config?.chainId === 11155111 && <details><summary>{t().oldRegistry}</summary><LegacyRegistryView/></details>}
  </div>;
}
/** credential: only for the creator's own list; each badge is pinned to the portfolio block. */
function Projects({title, entries, others = false, credential}: {title: string; others?: boolean; entries: PortfolioEntry[];
  credential?: {config: CredentialConfig; client: CredentialReadClient; blockNumber: bigint}}) {
  const {advanced} = useGuidedMode(), releasePath = useReleasePath();
  const ordered = advanced ? entries : [...entries].sort((a, b) => {
    const priority = (entry: PortfolioEntry) => !['wait', 'connect', 'network'].includes(getProjectNextAction(entry.state, entry.state.account).type) ? 0 : entry.state.projectState >= 2 ? 2 : 1;
    return priority(a) - priority(b);
  });
  return <section><h2 className="text-lg font-semibold">{title} ({entries.length})</h2>
    {!entries.length && <p>{others ? t().noOtherBacked : t().emptyList}</p>}
    <ul className="space-y-3">{ordered.map(({project, state}) => <li key={project.projectId} className="break-all rounded-xl border p-4">
      <Link className="text-teal-700 underline" to={releasePath(`/sepolia/projects/${project.projectId}?from=portfolio`)}>{advanced ? project.projectId : getProjectDisplayMetadata(project.projectId, {title: t().projectNumber(project.projectId.slice(2,8))}).displayTitle}</Link>
      {advanced ? <p>{t().entryExpert(project.escrow, PROJECT_LABELS[state.projectState], formatTokenAmount(state.accountContribution))}</p> : <p>{t().entryBeginner([t().stateFunding, t().stateActive, t().stateRefund, t().stateCompleted][state.projectState], formatTokenAmount(state.accountContribution))}</p>}
      <p>{t().entryWithdrawable(formatTokenAmount(state.creatorWithdrawable))}{(advanced || state.projectState === 2) && <>{t().refundStatus(state.accountRefundClaimed ? t().refundReceived : t().refundNotReceived)}</>}</p>
      {!advanced && <p className="font-semibold">{!['wait', 'connect', 'network'].includes(getProjectNextAction(state, state.account).type) ? t().actionNeeded : state.projectState >= 2 ? t().ended : t().waiting}</p>}
      {!advanced && <p>{t().role(getProjectNextAction(state, state.account).role, getProjectNextAction(state, state.account).title)}</p>}
      {credential && <CreatorCredentialBadge config={credential.config} client={credential.client} projectId={project.projectId}
        escrow={project.escrow} creator={project.creator} blockNumber={credential.blockNumber}/>}
    </li>)}</ul>
  </section>;
}
