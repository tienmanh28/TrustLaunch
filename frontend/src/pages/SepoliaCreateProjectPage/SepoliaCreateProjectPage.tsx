import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {CreateStepper} from '../../components/ui/CreateStepper';
import {CreateDeadlineField} from '../../components/ui/CreateDeadlineField';
import {formatDeadline} from '../../components/ui/createDeadline';
import {createTransactionMessage, humanCreateError} from './createCopy';
import {CreateFlowError} from './createErrors';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {BeginnerGlossary,ActionExplanation, AdvancedDetails, BeginnerTooltip, StepProgress} from '../../features/guided/Guidance';
import {formatTokenAmount, parseTokenAmount, tokenAmountError, UINT128_MAX} from '../../blockchain/tokenAmount';
import {loadCreateDraft, saveCreateDraft, clearCreateDraft, type CreateDraftFields} from './createDraft';
import {acknowledgeExternalWalletRequest, walletConnectionMessage, WALLET_SESSION_EVENT} from '../../blockchain/walletConnectionState';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {PublicMetadataUpload} from './PublicMetadataUpload';
import {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import {createWalletClient, custom, getAddress, isAddress, type Address} from 'viem';
import {Link, useSearchParams} from 'react-router-dom';
import {releaseInfo, supersededCreateText} from '../../blockchain/releases';
import {registrySource} from '../../features/release/releaseRoute';
import {UnknownRegistrySource} from '../../features/release/ReleaseContext';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';
import {ANVIL_CHAIN_ID, chainForId, chainLabel, explorerTransaction, readReviewerConfig, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, prepareProjectMetadata, projectIdFor, type ProjectMetadata} from '../../blockchain/registry';
import {deadlineRanges, draftScheduleIssue, refreshSuggestions, SIGNING_MARGIN, suggestedDeadlines, withSigningMargin, type ScheduleField} from './createSchedule';
import {activationDeadlineFor, formatLimit, minimumFirstMilestoneDeadline, ScheduleError, scheduleIssueMessage} from '../../blockchain/v2Rules';
import {scheduleIssueFromError} from '../../blockchain/contractErrors';
import {verifyCoordinatorTerms} from '../../blockchain/createPreflight';
import {reviewerBudget} from '../../blockchain/reviewPolicy';
import {coordinatorAbi} from '../../blockchain/coordinatorAbi';
import {readCreateTermsBlock} from '../../blockchain/contributionGuard';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {hasErrorCode} from '../../blockchain/clientError';
import {readableError} from '../../blockchain/transactions';
import {inspectProvider, inspectSelectedWallet, selectWalletProvider, switchSelectedProviderToAnvil, switchSelectedProviderToSepolia, watchProviderChanges, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import type {TransactionUpdate} from '../../blockchain/types';
import {messages} from '../../i18n';

const t = () => messages('full').sepoliaCreateProjectPage;

const textField = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

export function SepoliaCreateProjectPage() {
  const [query] = useSearchParams();
  const source = registrySource(query), config = source === 'v1' ? readRegistryConfig('v1') : null;
  if (source === 'unknown' || source === 'legacy') return <UnknownRegistrySource/>;
  if (config && releaseInfo(config).superseded) return <div className="tl-page-surface mx-auto max-w-3xl space-y-4 px-4 py-10">
    <h1 className="text-2xl font-bold">{t().title}</h1><ReleaseNotice info={releaseInfo(config)}/><p role="alert">{supersededCreateText()}</p>
    <Link className="tl-action tl-action--primary tl-solid" to="/sepolia/create">{t().createOnV2}</Link></div>;
  return <CreateProjectForm/>;
}

const POLICY_PERIOD = '172800'; // 48 hours: what the v2 Coordinator requires; the form shows the value read from the chain
const hours = (seconds: string | bigint) => t().hours(Number(seconds) / 3600);
const tooSoonText = () => t().tooSoon(Number(SIGNING_MARGIN) / 60);
/** The error itself is kept, so its text can follow the language. */
interface Failure {cause: unknown; read: (cause: unknown) => string}
const submitErrorText = (cause: unknown) => {
  const issue = scheduleIssueFromError(cause);
  return issue && !(cause instanceof ScheduleError) ? scheduleIssueMessage(issue) : readableError(cause);
};
const isNoWallet = (cause: unknown) => hasErrorCode(cause, 'wallet_missing');
/** Older drafts left "reviewer staking" off by default. Nobody chose a reviewer there, so use the Coordinator. */
const upgradeDraft = (fields: CreateDraftFields | undefined, hasCoordinator: boolean) =>
  fields && hasCoordinator && !fields.phase3 && !fields.reviewer.trim() ? {...fields, phase3: true} : fields;

/** New projects always go to the current release. */
function CreateProjectForm() {
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readRegistryConfig(), []);
  const storageDetails = useRef<HTMLDetailsElement>(null);
  const [stored] = useState(loadCreateDraft);
  const compatible = !!stored.draft && stored.draft.chainId === config?.chainId && stored.draft.registryAddress.toLowerCase() === config?.registryAddress.toLowerCase();
  const reviewerConfig = useMemo(() => readReviewerConfig(), []);
  const initial = upgradeDraft(compatible && !stored.draft?.account ? stored.draft?.fields : undefined, !!reviewerConfig);
  const [draftOwner, setDraftOwner] = useState(stored.draft?.account);
  const [draftAccepted, setDraftAccepted] = useState(!stored.draft || !!initial);
  const [draftNotice, setDraftNotice] = useState(stored.notice || (initial ? t().draftRestoredNoWallet : stored.draft ? t().draftSaved : ''));
  const [draftCleared, setDraftCleared] = useState(false);
  const [identity, setIdentity] = useState<{account?: Address; chainId?: number}>({});
  const identityVersion = useRef(0), identityRef = useRef(identity);
  const identityChanged = useCallback((account?: Address, chainId?: number) => {
    ++identityVersion.current;
    identityRef.current = {account, chainId};
    setIdentity({account, chainId});
  }, []);
  const [step, setStep] = useState(initial?.step ?? 0);
  const stages = [t().stageInfo, t().stageFunding, t().milestones, 'Reviewer', t().stageReview];
  const stepHelp = [t().helpInfo, t().helpFunding, t().helpMilestones, t().helpReviewer, t().helpCheck];
  const [phase3, setPhase3] = useState(initial?.phase3 ?? !!reviewerConfig);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [manualSlug, setManualSlug] = useState(!!initial?.slug);
  const [title, setTitle] = useState(initial?.title ?? '');

  const [description, setDescription] = useState(initial?.description ?? '');
  const [reviewer, setReviewer] = useState(initial?.reviewer ?? '');
  const [goal, setGoal] = useState(initial?.goal ?? '1000');
  const [fundingDeadline, setFundingDeadline] = useState(initial?.fundingDeadline ?? '');
  const [reviewPeriod, setReviewPeriod] = useState(initial?.reviewPeriod ?? POLICY_PERIOD);
  const [retryPeriod, setRetryPeriod] = useState(initial?.retryPeriod ?? POLICY_PERIOD);
  const [milestones, setMilestones] = useState(initial?.milestones ?? [
    {allocation: '1000', submissionDeadline: '', criteria: ''},
  ]);
  const [metadataURI, setMetadataURI] = useState(initial?.metadataURI ?? '');
  const [uploadingMetadata, setUploadingMetadata] = useState(false);
  const [error, setError] = useState<Failure>();
  const errorText = error ? error.read(error.cause) : '';
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<TransactionUpdate>({phase: 'idle'});
  const [createdId, setCreatedId] = useState('');
  const [submittedId, setSubmittedId] = useState('');
  const hasSubmittedTransaction = Boolean(tx.phase === 'submission_unknown' || tx.hash && (tx.phase === 'pending' || tx.phase === 'confirmation_unknown' || tx.phase === 'confirmed'));
  useEffect(() => {if (!manualSlug && !busy && !hasSubmittedTransaction) setSlug(title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,64));}, [title, manualSlug, busy, hasSubmittedTransaction]);

  const applyDraft = (f: CreateDraftFields) => {
    setManualSlug(!!f.slug); setSlug(f.slug); setTitle(f.title); setDescription(f.description); setReviewer(f.reviewer);
    setGoal(f.goal); setFundingDeadline(f.fundingDeadline); setReviewPeriod(f.reviewPeriod);
    setRetryPeriod(f.retryPeriod); setMetadataURI(f.metadataURI); setPhase3(f.phase3);
    setMilestones(f.milestones); setStep(f.step);
  };
  useEffect(() => {
    if (!draftAccepted && compatible && stored.draft?.account?.toLowerCase() === identity.account?.toLowerCase()
      && identity.chainId === config?.chainId) {
      applyDraft(upgradeDraft(stored.draft!.fields, !!reviewerConfig)!); setDraftAccepted(true);
      setDraftNotice(t().draftRestored);
    }
  }, [draftAccepted, compatible, stored, identity, config, reviewerConfig]);
  const ownerMismatch = !!draftOwner && identity.account?.toLowerCase() !== draftOwner.toLowerCase();
  useEffect(() => {
    if (!config || !draftAccepted || draftCleared || createdId) return;
    if (!saveCreateDraft({version:1,chainId:config.chainId,registryAddress:config.registryAddress,account:draftOwner,
      fields:{slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,step,milestones}})) {
      setDraftNotice(t().draftNotSaved);
    }
  }, [config,draftAccepted,draftCleared,createdId,draftOwner,slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,step,milestones]);
  const discardDraft = () => {
    if (!clearCreateDraft()) {setDraftNotice(t().draftNotDeleted);return;}
    setDraftOwner(undefined); setDraftAccepted(true); setDraftCleared(true);
    applyDraft({slug:'',title:'',description:'',reviewer:'',goal:'1000',fundingDeadline:'',reviewPeriod:POLICY_PERIOD,retryPeriod:POLICY_PERIOD,metadataURI:'',phase3:!!reviewerConfig,step:0,milestones:[{allocation:'1000',submissionDeadline:'',criteria:''}]});
    setDraftNotice(t().draftDeleted);
  };
  // Resume persistence only after a user edits the newly cleared form.
  useEffect(() => {if (draftCleared && (slug || title || description || reviewer || fundingDeadline || metadataURI || phase3 !== !!reviewerConfig || reviewPeriod !== POLICY_PERIOD || retryPeriod !== POLICY_PERIOD || goal !== '1000' || milestones.length !== 1 || milestones[0].allocation !== '1000' || milestones[0].criteria || milestones[0].submissionDeadline)) setDraftCleared(false);}, [draftCleared,reviewerConfig,slug,title,description,reviewer,fundingDeadline,metadataURI,phase3,reviewPeriod,retryPeriod,goal,milestones]);
  const unsentFields = {slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,milestones};
  const rawDraft = useRef(unsentFields); rawDraft.current = unsentFields;
  const rawAmounts = useRef({goal, allocations: milestones.map(item => item.allocation)});
  rawAmounts.current = {goal, allocations: milestones.map(item => item.allocation)};
  let allocationDisplay = t().notValid;
  try {allocationDisplay = formatTokenAmount(milestones.reduce((sum,item) => sum + parseTokenAmount(item.allocation,UINT128_MAX),0n));} catch {}

  const metadata = (): ProjectMetadata => ({
    version: 1,
    title,
    description,
    milestones: milestones.map(item => ({criteria: item.criteria})),
  });

  const downloadMetadata = () => {
    setError(undefined);
    try {
      const prepared = prepareProjectMetadata(metadata());
      const url = URL.createObjectURL(new Blob([new Uint8Array(prepared.bytes)], {type: 'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug || 'project'}-metadata-v1.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError({cause, read: readableError}); }
  };

  const uploadLocalMetadata = async () => {
    if (!import.meta.env.DEV || config?.chainId !== ANVIL_CHAIN_ID) return;
    setError(undefined);
    setUploadingMetadata(true);
    try {
      const prepared = prepareProjectMetadata(metadata());
      const response = await fetch('/api/metadata', {
        method: 'POST', headers: {'content-type': 'application/json'}, body: new Blob([new Uint8Array(prepared.bytes)], {type: 'application/json'}),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new CreateFlowError('unknown', t().localSaveFailed(response.status));
      const result = await response.json() as {hash?: string; path?: string};
      if (result.hash?.toLowerCase() !== prepared.hash.toLowerCase()
        || result.path !== `/api/metadata/${prepared.hash}.json`) throw new CreateFlowError('storedMismatch', t().localMismatch);
      const uri = `${window.location.origin}${result.path}`;
      await fetchVerifiedProjectMetadata(uri, prepared.hash, true);
      setMetadataURI(uri);
    } catch (cause) { setError({cause, read: readableError}); }
    finally { setUploadingMetadata(false); }
  };

  // Same periods the submit path sends (Phase 3 forces the Coordinator policy). This early hint uses the
  // machine clock; submit checks again with the timestamp of the latest block before any signature.
  const [clock, setClock] = useState(() => BigInt(Math.floor(Date.now() / 1000)));
  useEffect(() => {const timer = setInterval(() => setClock(BigInt(Math.floor(Date.now() / 1000))), 30_000); return () => clearInterval(timer);}, []);
  // Display and date limits only: submit reads the periods again at the block it verifies.
  const [chainPeriods, setChainPeriods] = useState<{review: bigint; retry: bigint} | 'error'>();
  useEffect(() => {
    if (!gateway || !reviewerConfig) return;
    let cancelled = false;
    Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD'].map(functionName => gateway.publicClient.readContract({address: reviewerConfig.coordinatorAddress, abi: coordinatorAbi, functionName} as never) as Promise<bigint>))
      .then(([review, retry]) => {if (!cancelled) setChainPeriods({review, retry});}, () => {if (!cancelled) setChainPeriods('error');});
    return () => {cancelled = true;};
  }, [gateway, reviewerConfig]);
  const locked = typeof chainPeriods === 'object' ? {review: chainPeriods.review.toString(), retry: chainPeriods.retry.toString()} : {review: POLICY_PERIOD, retry: POLICY_PERIOD};
  const terms = {reviewPeriod: phase3 ? locked.review : reviewPeriod, retryPeriod: phase3 ? locked.retry : retryPeriod};
  const draftSchedule = useMemo(() => ({fundingDeadline, deadlines: milestones.map(item => item.submissionDeadline), reviewPeriod: terms.reviewPeriod, retryPeriod: terms.retryPeriod}),
    [fundingDeadline, milestones, terms.reviewPeriod, terms.retryPeriod]);
  const ranges = useMemo(() => deadlineRanges(draftSchedule, clock), [draftSchedule, clock]);
  // Events can arrive before the next render, so date edits start from the latest values, not the rendered ones.
  const dates = useRef({fundingDeadline, milestones}); dates.current = {fundingDeadline, milestones};
  /** One edit of a date or of the milestone list; dates that are still suggestions follow it. */
  const reschedule = (next: {fundingDeadline?: string; milestones?: typeof milestones; edited?: number}) => {
    const before = dates.current, list = next.milestones ?? before.milestones, funding = next.fundingDeadline ?? before.fundingDeadline;
    const suggested = new Map(suggestedDeadlines({...terms, fundingDeadline: before.fundingDeadline, deadlines: before.milestones.map(item => item.submissionDeadline)}).map((value, index) => [before.milestones[index], value]));
    const deadlines = refreshSuggestions({...terms, fundingDeadline: funding, deadlines: list.map(item => item.submissionDeadline)}, list.map((item, index) => index !== next.edited && (suggested.get(item) ?? true)));
    const updated = list.map((item, index) => ({...item, submissionDeadline: deadlines[index]}));
    dates.current = {fundingDeadline: funding, milestones: updated}; setFundingDeadline(funding); setMilestones(updated);
  };
  const editMilestone = (index: number, change: Partial<(typeof milestones)[number]>) => {
    const updated = dates.current.milestones.map((entry, i) => i === index ? {...entry, ...change} : entry); dates.current = {...dates.current, milestones: updated}; setMilestones(updated);
  };
  const tooSoon = /^\d+$/.test(fundingDeadline) && BigInt(fundingDeadline) > clock && BigInt(fundingDeadline) < clock + SIGNING_MARGIN;
  const scheduleIssue = useMemo(() => draftScheduleIssue(draftSchedule, clock), [draftSchedule, clock]);
  const scheduleNotice = (...fields: ScheduleField[]) => scheduleIssue && fields.includes(scheduleIssue.field) && scheduleIssue.issue.kind !== 'funding-deadline-past' // the field itself says so
    ? <p role="alert" className="text-sm text-rose-700">{scheduleIssueMessage(withSigningMargin(scheduleIssue.issue))}</p> : null;

  const submit = async () => {
    if (!gateway || !config) return;
    if (busy || hasSubmittedTransaction || !identity.account || identity.chainId !== config.chainId || ownerMismatch || !draftAccepted) return;
    setError(undefined);
    setCreatedId('');
    setSubmittedId('');
    setTx({phase: 'idle'});
    setBusy(true);
    try {
      const submittedFields = JSON.stringify(unsentFields);
      const version = identityVersion.current;
      const sessionValid = () => identityVersion.current === version
        && identityRef.current.account?.toLowerCase() === identity.account?.toLowerCase()
        && identityRef.current.chainId === config.chainId;
      const verifySession = () => {if (!sessionValid()) throw new CreateFlowError('changed', t().sessionChanged);};
      const fundingGoal = parseTokenAmount(goal, UINT128_MAX);
      const allocations = milestones.map(item => parseTokenAmount(item.allocation, UINT128_MAX));
      if (!draftAccepted) throw new CreateFlowError('unknown', t().restoreOrDelete);
      // Rules that do not depend on the clock are refused before the wallet is contacted at all.
      const fixedIssue = draftScheduleIssue(draftSchedule);
      if (fixedIssue) throw new ScheduleError(fixedIssue.issue);
      const selected = await selectWalletProvider(config.chainId);
      const wallet = createWalletClient({chain: chainForId(config.chainId), transport: custom(selected.provider)});
      const {account} = await inspectProvider(selected, config.chainId);
      if (!account) throw new CreateFlowError('unknown', t().noAddress);
      if (draftOwner && draftOwner.toLowerCase() !== account.toLowerCase()) throw new CreateFlowError('otherWalletDraft', t().otherWalletDraft);
      const chainId = await wallet.getChainId();
      if (chainId !== config.chainId) throw new CreateFlowError('wrongNetwork', t().walletWrongNetwork(selected.label, chainId, config.chainId, chainLabel(config.chainId)));
      setDraftOwner(account);
      if (phase3 && !reviewerConfig) throw new CreateFlowError('unknown', t().noCoordinatorConfig);
      if (phase3) await verifyCoordinatorTerms(gateway.publicClient, reviewerConfig!, account);
      const chosenReviewer = phase3 ? reviewerConfig!.coordinatorAddress : reviewer;
      if (!isAddress(chosenReviewer)) throw new CreateFlowError('reviewerInvalid', t().invalidReviewer);
      const currentBlock = await gateway.publicClient.getBlock();
      if (!phase3) {
        // G2-H1 case B: a Coordinator typed as reviewer binds the escrow to enrollment; refuse terms it would reject.
        const termsBlock = await readCreateTermsBlock(gateway.publicClient, {registry: config.registryAddress, reviewer: getAddress(chosenReviewer), reviewPeriod: BigInt(reviewPeriod), retryPeriod: BigInt(retryPeriod), blockNumber: currentBlock.number ?? undefined});
        if (termsBlock) throw new CreateFlowError('raw', termsBlock);
      }
      const closesIn = BigInt(fundingDeadline) - currentBlock.timestamp;
      if (closesIn > 0n && closesIn < SIGNING_MARGIN) throw new CreateFlowError('raw', tooSoonText());
      const input = buildRegistryCreateInput(account as Address, {
        slug, reviewer: getAddress(chosenReviewer), fundingGoal,
        fundingDeadline: BigInt(fundingDeadline), reviewPeriod: phase3 ? 172800n : BigInt(reviewPeriod), retryPeriod: phase3 ? 172800n : BigInt(retryPeriod),
        milestones: milestones.map((item,index) => ({allocation: allocations[index], submissionDeadline: BigInt(item.submissionDeadline)})),
      }, metadata(), metadataURI.trim(), currentBlock.timestamp);
      const fetched = await fetchVerifiedProjectMetadata(input.metadataURI, input.metadataHash, config.chainId === ANVIL_CHAIN_ID);
      if (fetched.metadata.milestones.length !== input.milestones.length) throw new CreateFlowError('storedMismatch', t().metadataMilestones);
      const expectedId = projectIdFor(account, input.slug);
      const technicalDetails = t().confirmTechnical(chainLabel(config.chainId), config.chainId, account, config.registryAddress, config.mockUSDCAddress, expectedId, input.reviewer, displayAmount(goal), formatDeadline(fundingDeadline), input.fundingDeadline, hours(input.reviewPeriod), hours(input.retryPeriod), input.milestones.map((item, index) => t().confirmTechnicalMilestone(index + 1, item.allocation, formatDeadline(item.submissionDeadline.toString()), item.submissionDeadline, fetched.metadata.milestones[index].criteria, item.criteriaHash)).join('\n'), input.metadataURI, input.metadataHash, phase3 ? '' : t().confirmTechnicalWarning(t().otherReviewerWarning));
      const details = advanced ? technicalDetails : t().confirmText(title, chainLabel(config.chainId), account, input.reviewer, displayAmount(goal), formatDeadline(fundingDeadline), hours(input.reviewPeriod), hours(input.retryPeriod), input.milestones.map((item, index) => t().confirmMilestone(index + 1, formatTokenAmount(item.allocation), formatDeadline(item.submissionDeadline.toString()), fetched.metadata.milestones[index].criteria)).join('\n'), phase3 ? '' : t().confirmWarning(t().otherReviewerWarning));
      verifySession();
      if (!window.confirm(details)) return;
      const currentAmounts = rawAmounts.current;
      const currentGoal = parseTokenAmount(currentAmounts.goal, UINT128_MAX);
      const currentAllocations = currentAmounts.allocations.map(value => parseTokenAmount(value, UINT128_MAX));
      if (currentGoal !== fundingGoal || currentAllocations.length !== allocations.length || currentAllocations.some((value,index) => value !== allocations[index])) throw new CreateFlowError('changed', t().amountsChanged);
      setSubmittedId(expectedId);
      verifySession();
      if (JSON.stringify(rawDraft.current) !== submittedFields) throw new CreateFlowError('changed', t().draftChanged);
      const submittedDraft = JSON.stringify(loadCreateDraft().draft);
      const result = await gateway.createProject(account, input, setTx, selected.provider, sessionValid);
      setCreatedId(result.project.projectId);
      if (sessionValid() && JSON.stringify(rawDraft.current) === submittedFields
        && JSON.stringify(loadCreateDraft().draft) === submittedDraft) {
        const cleared = clearCreateDraft(); setDraftCleared(true); setDraftNotice(cleared ? t().verifiedDraftDeleted : t().verifiedDraftKept);
      } else setDraftNotice(t().verifiedChangesKept);
    } catch (cause) { setError({cause, read: submitErrorText}); }
    finally { setBusy(false); }
  };

  if (!config) return <div className="tl-page-surface mx-auto max-w-3xl px-4 py-10"><h1 className="text-2xl font-bold">{t().title}</h1><BeginnerGlossary/><p className="mt-4">{t().unavailable}</p></div>;

  return <div className="tl-page-surface create-flow creation-workspace mx-auto max-w-3xl min-w-0 space-y-5 break-words px-4 py-10">
    <Link className="tl-action tl-action--secondary tl-link tl-link--action text-sm" to="/sepolia/projects">{t().backToList(chainLabel(config.chainId))}</Link>
    <h1 className="text-2xl font-bold">{t().title}</h1>
    <p>{t().intro}</p>
    <ReleaseNotice info={releaseInfo(config)}/>
    {!advanced && <CreateStepper labels={stages} current={step} onStep={setStep}/>}
    <div className="creation-form space-y-5">{!advanced && <><StepProgress current={step+1} total={5} label={stages[step]}/><p>{stepHelp[step]}</p></>}
    <div className="guided-card create-draft-card"><p role="status">{draftNotice || t().draftInfo}</p>{ownerMismatch && <p role="alert">{t().ownerMismatch}</p>}<button type="button" disabled={busy || (hasSubmittedTransaction && !createdId)} className="tl-action tl-action--destructive min-h-11" onClick={discardDraft}>{t().deleteDraft}</button></div>
    <div hidden={!advanced && step !== 4}><WalletDiagnostics expectedChainId={config.chainId} rpcUrl={config.rpcUrl} onIdentity={identityChanged} /></div>
    <p hidden={!advanced} className="text-sm text-slate-600">{t().expertIntro}</p>
    <div className="create-reviewer-step" hidden={!advanced && step !== 3}><h2 className="text-lg font-semibold">{t().reviewerHeading}</h2><p>{t().reviewerIntro}</p>
    {phase3 && reviewerConfig && <div className="guided-card" data-testid="default-reviewer"><p><strong>{t().defaultReviewer}</strong></p><p className="break-all">{reviewerConfig.coordinatorAddress}</p>
      <dl className="create-locked-periods" data-testid="locked-periods">{chainPeriods === 'error' ? <div><dt>{t().periodsLabel}</dt><dd>{t().periodsUnread}</dd></div> : chainPeriods ? <><div><dt>{t().reviewShort}</dt><dd>{hours(chainPeriods.review)}</dd></div>{' '}<div><dt>{t().retryShort}</dt><dd>{hours(chainPeriods.retry)}</dd></div></> : <div><dt>{t().periodsLabel}</dt><dd>{t().periodsLoading}</dd></div>}</dl>
      <p>{t().periodsLocked}</p></div>}
    {!reviewerConfig && <p role="status">{t().noDefaultReviewer}</p>}
    {advanced && reviewerConfig && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0" checked={!phase3} disabled={busy || hasSubmittedTransaction} onChange={e => setPhase3(!e.target.checked)}/>{t().useOtherReviewer}</label>}
    {!phase3 && <div className="create-other-reviewer" data-testid="other-reviewer-warning" role="note"><p><strong>{t().otherReviewerHeading}</strong></p><p>{t().otherReviewerWarning}</p>{!advanced && reviewerConfig && <button type="button" className="tl-action tl-action--secondary min-h-11" disabled={busy || hasSubmittedTransaction} onClick={() => setPhase3(true)}>{t().useDefaultReviewer}</button>}</div>}
    <ReviewerTrustNotice/>
    {phase3 && <p className="break-all">{t().budgetSteps(formatTokenAmount(reviewerBudget(milestones.length)))}</p>}
    </div><p hidden={!advanced && step !== 0} className="text-sm text-slate-500">{t().infoHint}</p><div className="grid items-start gap-4 sm:grid-cols-2">
      <Field hidden={!advanced && step !== 0} label={advanced ? t().titleLabel : t().nameLabel} value={title} onChange={setTitle} />
      <div hidden={!advanced && step !== 0}><AdvancedDetails><Field label={t().slugLabel} value={slug} onChange={value => {setManualSlug(true);setSlug(value);}}/><p className="mt-2">{t().slugHelp}</p></AdvancedDetails></div>
      {!phase3 && advanced && <Field label={t().reviewerLabel} helper={t().reviewerHelp} value={reviewer} onChange={setReviewer} />}
      <Field hidden={!advanced && step !== 1} label={advanced ? t().goalShort : t().goalLabel} helper={t().goalHelp} monetary value={goal} onChange={setGoal} />
      <div className="sm:col-span-2" hidden={!advanced && step !== 1}><CreateDeadlineField label={t().fundingDeadline} value={fundingDeadline} range={ranges.funding} onChange={value => reschedule({fundingDeadline: value})}/></div>
      <div className="sm:col-span-2" hidden={!advanced && step !== 1}>{tooSoon && <p role="alert" className="text-sm text-rose-700">{tooSoonText()}</p>}{scheduleNotice('funding')}{!tooSoon && !scheduleNotice('funding') && /^\d+$/.test(fundingDeadline) && <p className="create-field-help">{t().activationHint(formatLimit(activationDeadlineFor(BigInt(fundingDeadline))), formatLimit(minimumFirstMilestoneDeadline(BigInt(fundingDeadline)), 'up'))}</p>}</div>
      {!phase3 && advanced && <PeriodField label={t().reviewHours} helper={t().reviewHoursHelp} value={reviewPeriod} onChange={setReviewPeriod} />}
      {!phase3 && advanced && <PeriodField label={t().retryHours} helper={t().retryHoursHelp} value={retryPeriod} onChange={setRetryPeriod} />}
      {!phase3 && <div className="sm:col-span-2" hidden={!advanced && step !== 3}>{scheduleNotice('periods')}</div>}
    </div>
    <label hidden={!advanced && step !== 0} className="block text-sm font-medium">{t().description}<textarea className={`${textField} mt-2 min-h-24`} value={description} onChange={event => setDescription(event.target.value)} /></label>
    <section hidden={!advanced && step !== 2} className="space-y-4">
      <h2 className="text-lg font-semibold">{t().milestones}</h2><p>{t().allocationIntro}</p><p role="status">{t().allocationTotal(allocationDisplay, displayAmount(goal))}</p><p role="status">{t().allocationDifference((() => {try {return formatTokenAmount(parseTokenAmount(goal,UINT128_MAX)-milestones.reduce((sum,item)=>sum+parseTokenAmount(item.allocation,UINT128_MAX),0n))+' mUSDC';}catch{return t().notValid;}})())}</p>
      {milestones.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800">
        <Field label={advanced ? t().milestoneAllocation(index + 1) : t().milestoneAmount(index + 1)} monetary value={item.allocation} onChange={value => editMilestone(index, {allocation: value})} />
        <div className="sm:col-span-2"><CreateDeadlineField label={t().milestoneDeadline(index + 1)} presets={false} value={item.submissionDeadline} range={ranges.milestones[index]}
          help={t().suggestedDate}
          onChange={value => reschedule({milestones: dates.current.milestones.map((entry, i) => i === index ? {...entry, submissionDeadline: value} : entry), edited: index})}/></div>
        <div className="sm:col-span-2"><Field label={t().criteria} value={item.criteria} onChange={value => editMilestone(index, {criteria: value})} /></div>
        <button type="button" disabled={milestones.length === 1 || busy || hasSubmittedTransaction} onClick={() => reschedule({milestones: dates.current.milestones.filter((_, i) => i !== index)})} className="tl-action tl-action--destructive">{advanced ? t().removeMilestoneExpert : t().removeMilestone} {index + 1}</button>
      </div>)}
      {scheduleNotice('milestones')}
      <button type="button" disabled={busy || hasSubmittedTransaction} className="tl-action tl-action--secondary text-sm text-teal-700" onClick={() => reschedule({milestones: [...dates.current.milestones, {allocation: '', submissionDeadline: '', criteria: ''}]})}>{advanced ? t().addMilestoneExpert : t().addMilestone}</button>
    </section>
    <div className="create-confirm-step" hidden={!advanced && step !== 4}><ActionExplanation task={t().task} money={t().money} next={phase3 ? t().nextCoordinator : t().nextOther}/><BeginnerTooltip term="Escrow"/><AdvancedDetails><p className="break-all">{t().registryLine(config.registryAddress, identity.account ?? t().notConnected)}</p><p>{t().callLine(chainLabel(config.chainId), config.chainId)}</p><p>{t().goalBase((() => {try{return parseTokenAmount(goal,UINT128_MAX).toString();}catch{return t().notValid;}})())}</p><ul data-testid="unix-deadlines"><li>{t().fundingUnix(fundingDeadline || t().notChosen)}</li>{milestones.map((item, index) => <li key={index}>{t().milestoneUnix(index + 1, item.submissionDeadline || t().notChosen)}</li>)}</ul><pre>{JSON.stringify(unsentFields,null,2)}</pre></AdvancedDetails><section className="guided-card create-review" aria-label={t().summaryLabel}><h2>{t().summaryHeading}</h2><dl><dt>{t().project}</dt><dd>{title || t().noName}</dd><dt>{t().fundingGoal}</dt><dd>{t().goalMilestones(displayAmount(goal), milestones.length)}</dd><dt>{t().fundingEnds}</dt><dd>{formatDeadline(fundingDeadline)}</dd><dt>Reviewer</dt><dd className="break-all">{phase3 ? t().coordinatorReviewer : t().otherReviewer(reviewer || t().notChosen)}</dd><dt>{t().reviewerBudget}</dt><dd>{phase3 ? t().budgetSeparate(formatTokenAmount(reviewerBudget(milestones.length))) : t().budgetByProject}</dd></dl><p>{t().oneTransaction(phase3 && t().afterwards)}</p><dl><dt>{t().network}</dt><dd>{t().testNetwork(chainLabel(config.chainId))}</dd><dt>{t().reviewPeriod}</dt><dd>{hours(terms.reviewPeriod)}</dd><dt>{t().retryPeriod}</dt><dd>{hours(terms.retryPeriod)}</dd></dl><ul>{milestones.map((item, index) => <li key={index}><strong>{t().milestoneLine(index + 1, displayAmount(item.allocation))}</strong><p>{t().evidenceDue(formatDeadline(item.submissionDeadline))}</p><p>{t().criteriaLine(item.criteria || t().notEntered)}</p></li>)}</ul></section>
    <p className="create-storage-note">{t().storageNote}</p>
    {metadataURI && <p role="status">{t().storageReady}</p>}
    {config.chainId === SEPOLIA_CHAIN_ID && <PublicMetadataUpload metadata={metadata} onVerified={setMetadataURI} disabled={busy || hasSubmittedTransaction} onManualFallback={() => {if (storageDetails.current) {storageDetails.current.open = true;storageDetails.current.querySelector('summary')?.focus();}}} />}
    <details className="advanced-details create-storage-advanced" ref={storageDetails} open={advanced}><summary className="tl-action tl-action--disclosure">{t().storageAdvanced}</summary>
    <Field label="Metadata URI" value={metadataURI} onChange={setMetadataURI}/>
    <p>{t().storageHelp}</p>
    <div className="flex flex-wrap gap-3">
      <button className="tl-action tl-action--secondary rounded-lg border border-slate-300 px-4 py-2" onClick={downloadMetadata}>{t().downloadMetadata}</button>
      {import.meta.env.DEV && config.chainId === ANVIL_CHAIN_ID && <button className="tl-action tl-action--secondary rounded-lg border border-teal-600 px-4 py-2 text-teal-700 disabled:opacity-50" disabled={uploadingMetadata || busy} onClick={() => void uploadLocalMetadata()}>{uploadingMetadata ? t().saving : t().saveLocal}</button>}
    </div></details>
    <p>{t().confirmNote}</p>
    <div className="flex flex-wrap gap-3">
      <button className="tl-action tl-action--primary rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || hasSubmittedTransaction || !draftAccepted || ownerMismatch || !identity.account || identity.chainId !== config.chainId} onClick={() => void submit()}>{busy ? createTransactionMessage(tx.phase, true) || t().processing : hasSubmittedTransaction ? t().sent : t().create}</button>
    </div>
    </div>
    {!advanced && <div className="flex justify-between gap-3"><button className="tl-action tl-action--secondary min-h-11 rounded-lg border px-4" disabled={step === 0} onClick={() => setStep(value => value - 1)}>{t().back}</button>{step < 4 && <button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-600 px-4 text-white" onClick={() => setStep(value => value + 1)}>{t().next}</button>}</div>}
    {tx.hash && <p className="break-all text-sm">{t().transaction}{config.chainId === SEPOLIA_CHAIN_ID
      ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash} · {advanced ? tx.phase : createTransactionMessage(tx.phase)}</p>}
    {hasSubmittedTransaction && !createdId && <p className="text-sm text-amber-700">{t().reconcile}{submittedId && <Link className="tl-action tl-action--secondary tl-link tl-link--action break-all" to={`/sepolia/projects/${submittedId}`}>{t().openToCheck}</Link>}</p>}
    {error && <><p role="alert" className="text-sm text-rose-700">{advanced ? errorText : humanCreateError(errorText, error.cause)}</p>{!advanced && <details><summary className="tl-action tl-action--disclosure">{t().technicalDetails}</summary><p className="break-all">{errorText}</p></details>}</>}
    {createdId && phase3 && <p>{t().registryDone}</p>}
    {createdId && <p className="text-sm text-emerald-700">{t().verified(<Link className="tl-action tl-action--inline tl-link tl-link--inline break-all" to={`/sepolia/projects/${createdId}`}>{createdId}</Link>)}</p>}
    </div>
  </div>;
}

function PeriodField({label, value, onChange, helper}: {label: string; value: string; onChange: (value: string) => void; helper: string}) {
  const id = useId();
  return <label className="block text-sm font-medium">{label}<input type="number" min="0" aria-label={label} aria-describedby={id} className={`${textField} mt-2`} value={value ? Number(value) / 3600 : ''} onChange={event => onChange(event.target.value ? String(Math.round(Number(event.target.value) * 3600)) : '')}/><span id={id} className="create-field-help">{helper}</span></label>;
}

/** What the user typed, in the site's number style (1.000); text that is not an amount is shown as typed. */
function displayAmount(value: string): string {try {return formatTokenAmount(parseTokenAmount(value, UINT128_MAX));} catch {return value;}}

function Field({label, value, onChange, hidden = false, monetary = false, helper}: {label: string; value: string; onChange: (value: string) => void; hidden?: boolean; monetary?: boolean; helper?: string}) {
  const {advanced} = useGuidedMode();
  const errorId = useId();
  const error = monetary ? tokenAmountError(value,UINT128_MAX) : undefined;
  const message = !advanced && monetary && !value ? t().enterAmount : error;
  return <label hidden={hidden} className="block text-sm font-medium">{label}<input className={`${textField} mt-2`} value={value} aria-label={label} inputMode={monetary ? 'decimal' : undefined} aria-invalid={!!error} aria-describedby={message ? errorId : helper ? errorId + '-help' : undefined} onChange={event => onChange(event.target.value)} />{message && <span id={errorId} role="alert" className="block text-sm text-rose-700">{message}</span>}{helper && !advanced && <span id={errorId + '-help'} className="create-field-help">{helper}</span>}</label>;
}

function WalletDiagnostics({expectedChainId, rpcUrl, onIdentity}: {expectedChainId: number; rpcUrl?: string; onIdentity?: (account?: Address, chainId?: number) => void}) {
  const {advanced} = useGuidedMode();
  const [diagnostic, setDiagnostic] = useState<WalletDiagnostic>();
  const [connectionDiagnostic, setConnectionDiagnostic] = useState('');
  const [error, setError] = useState<Failure>();
  const errorText = error ? error.read(error.cause) : '';
  const [checking, setChecking] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const selectedProvider = useRef<Awaited<ReturnType<typeof selectWalletProvider>> | undefined>(undefined);
  const connectingRef = useRef(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unwatch: (() => void) | undefined;
    const refresh = () => {
      setDiagnostic(undefined); onIdentity?.();
      setRefreshKey(key => key + 1);
    };
    setChecking(true); setDiagnostic(undefined); onIdentity?.();
    void selectWalletProvider(expectedChainId, selectedProvider.current).then(async selected => {
      if (cancelled) return;
      selectedProvider.current = selected;
      // Invalidate first, then read: events during inspection cannot be lost.
      unwatch = watchProviderChanges(selected.provider, refresh);
      const diagnostic = await inspectProvider(selected, expectedChainId);
      if (cancelled) return;
      setDiagnostic(diagnostic); onIdentity?.(diagnostic.account, diagnostic.detectedChainId);
      setError(undefined);
    }).catch(cause => {
      if (!cancelled) { selectedProvider.current = undefined; setDiagnostic(undefined); onIdentity?.(); setError({cause, read: readableError}); }
    }).finally(() => { if (!cancelled) setChecking(false); });
    return () => {cancelled = true; unwatch?.();};
  }, [expectedChainId, refreshKey, onIdentity]);

  const connect = async () => {
    const selected = selectedProvider.current;
    if (!selected?.isMetaMask || diagnostic?.account || checking || switching || connectingRef.current) return;
    connectingRef.current = true;
    setConnecting(true);
    setError(undefined);
    try {
      const result = await reconnectWallet(async () => selected, expectedChainId, {
        onDiagnostic: state => {
          if (state.error) {setError({cause: state.error, read: walletConnectionMessage}); setConnectionDiagnostic(JSON.stringify(state));}
        },
      });
      setDiagnostic(result.diagnostic); onIdentity?.(result.diagnostic.account,result.diagnostic.detectedChainId);
    } catch (cause) { setError({cause, read: walletConnectionMessage}); }
    finally { connectingRef.current = false; setConnecting(false); }
  };

  const switchAnvil = async () => {
    if (!rpcUrl || expectedChainId !== ANVIL_CHAIN_ID) return;
    setError(undefined);
    setSwitching(true);
    try {
      // Re-discover first, then switch and verify the same instance. Never trust the MetaMask popup label alone.
      const {selected} = await inspectSelectedWallet(expectedChainId);
      const updated = await switchSelectedProviderToAnvil(selected, expectedChainId, rpcUrl);
      setDiagnostic(updated);
      setRefreshKey(key => key + 1);
    } catch (cause) { setError({cause, read: readableError}); }
    finally { setSwitching(false); }
  };

  const switchSepolia = async () => {
    if (expectedChainId !== SEPOLIA_CHAIN_ID) return;
    setError(undefined);
    setSwitching(true);
    try {
      const {selected, diagnostic: before} = await inspectSelectedWallet(expectedChainId);
      const updated = await switchSelectedProviderToSepolia(selected, before.account);
      setDiagnostic(updated);
      setRefreshKey(key => key + 1);
    } catch (cause) { setError({cause, read: readableError}); }
    finally { setSwitching(false); }
  };

  const matched = diagnostic?.detectedChainId === expectedChainId;
  return <section className="min-w-0 break-all rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">{t().walletHeading}</h2>
      <button type="button" className="tl-action tl-action--utility tl-action--refresh shrink-0 whitespace-nowrap text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching} onClick={() => {acknowledgeExternalWalletRequest(); setRefreshKey(key => key + 1);}}><ActionIcon kind="refresh"/>{t().refreshWallet}</button></div>
    {selectedProvider.current?.isMetaMask && !diagnostic?.account && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching || !selectedProvider.current} onClick={() => void connect()}>{connecting ? t().connecting : t().connectMetaMask}</button>}
    {!advanced && <p>{diagnostic?.account ? t().walletShort(diagnostic.account.slice(0,6), diagnostic.account.slice(-4)) : t().walletNotConnected} · {matched ? chainLabel(expectedChainId) : t().checkNetwork}</p>}
    <details hidden={!advanced} open={advanced} className="mt-3 space-y-1"><summary className="tl-action tl-action--disclosure">{t().walletTechnical}</summary><p>{t().chainNeeded(expectedChainId)}</p>
    <p>{t().chainWallet(checking ? t().reading : diagnostic?.detectedChainId ?? t().unread)}</p>
    <p>{t().walletAccount(diagnostic?.account ?? t().noPermission)}</p>
    <p>{t().walletName(diagnostic ? `${diagnostic.providerLabel} (${diagnostic.providerSource})` : t().unknown)}</p>
    <p>{t().walletsFound(diagnostic?.candidateCount ?? t().unread, diagnostic?.providerUuid ? ` · EIP-6963 UUID: ${diagnostic.providerUuid}` : '')}</p>
    {connectionDiagnostic && <p>{connectionDiagnostic}</p>}<p>{t().walletConnection(diagnostic?.connected === undefined ? t().noConnected : diagnostic.connected ? t().connected : t().notConnected)}</p></details>
    {!matched && expectedChainId === ANVIL_CHAIN_ID && rpcUrl && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchAnvil()}>{switching ? t().askingWallet : t().switchAnvil}</button>}
    {!matched && (advanced || diagnostic) && expectedChainId === SEPOLIA_CHAIN_ID && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchSepolia()}>{switching ? t().askingWallet : t().switchSepolia}</button>}
    {diagnostic && <p className={matched ? 'text-emerald-700' : 'text-rose-700'}>{matched ? t().networkRight : t().networkWrong}</p>}
    {error && (!advanced && error.read === readableError && isNoWallet(error.cause) ? <p role="status">{t().noWalletTab}</p> : <><p role="alert" className="text-rose-700">{advanced ? errorText : humanCreateError(errorText, error.cause, error.read === walletConnectionMessage ? 'unknown' : undefined)}</p>{!advanced && <details><summary className="tl-action tl-action--disclosure">{t().technicalDetails}</summary><p className="break-all">{errorText}</p></details>}</>)}
  </section>;
}
