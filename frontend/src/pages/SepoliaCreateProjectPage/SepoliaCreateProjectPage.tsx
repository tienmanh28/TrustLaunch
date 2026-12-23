import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {CreateStepper} from '../../components/ui/CreateStepper';
import {CreateDeadlineField} from '../../components/ui/CreateDeadlineField';
import {formatDeadline} from '../../components/ui/createDeadline';
import {createTransactionMessage, humanCreateError} from './createCopy';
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
import {releaseInfo, SUPERSEDED_CREATE_TEXT} from '../../blockchain/releases';
import {registrySource} from '../../features/release/releaseRoute';
import {UnknownRegistrySource} from '../../features/release/ReleaseContext';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';
import {ANVIL_CHAIN_ID, chainForId, chainLabel, explorerTransaction, readReviewerConfig, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, prepareProjectMetadata, projectIdFor, type ProjectMetadata} from '../../blockchain/registry';
import {deadlineRanges, draftScheduleIssue, refreshSuggestions, SIGNING_MARGIN, suggestedDeadlines, withSigningMargin, type ScheduleField} from './createSchedule';
import {activationDeadlineFor, formatLimit, minimumFirstMilestoneDeadline, ScheduleError, scheduleIssueMessage} from '../../blockchain/v2Rules';
import {scheduleIssueFromError} from '../../blockchain/contractErrors';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {REVIEW_REWARD, reviewerBudget} from '../../blockchain/reviewPolicy';
import {coordinatorAbi} from '../../blockchain/coordinatorAbi';
import {readCreateTermsBlock} from '../../blockchain/contributionGuard';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readableError} from '../../blockchain/transactions';
import {inspectProvider, inspectSelectedWallet, selectWalletProvider, switchSelectedProviderToAnvil, switchSelectedProviderToSepolia, watchProviderChanges, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import type {TransactionUpdate} from '../../blockchain/types';

const textField = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

export function SepoliaCreateProjectPage() {
  const [query] = useSearchParams();
  const source = registrySource(query), config = source === 'v1' ? readRegistryConfig('v1') : null;
  if (source === 'unknown' || source === 'legacy') return <UnknownRegistrySource/>;
  if (config && releaseInfo(config).superseded) return <div className="tl-page-surface mx-auto max-w-3xl space-y-4 px-4 py-10">
    <h1 className="text-2xl font-bold">Tạo dự án gọi vốn</h1><ReleaseNotice info={releaseInfo(config)}/><p role="alert">{SUPERSEDED_CREATE_TEXT}</p>
    <Link className="tl-action tl-action--primary tl-solid" to="/sepolia/create">Tạo dự án trên bản v2</Link></div>;
  return <CreateProjectForm/>;
}

const POLICY_PERIOD = '172800'; // 48 hours: what the v2 Coordinator requires; the form shows the value read from the chain
const hours = (seconds: string | bigint) => {const value = Number(seconds) / 3600; return `${Number.isInteger(value) ? value : value.toFixed(1).replace('.', ',')} giờ`;};
const TOO_SOON = `Hạn huy động quá sát: cần còn ít nhất ${Number(SIGNING_MARGIN) / 60} phút để bạn đọc và ký. Hãy chọn thời điểm muộn hơn.`;
const OTHER_REVIEWER_WARNING = 'Dự án không đi qua Coordinator của TrustLaunch: trang này sẽ khóa góp vốn cho dự án, reviewer không có khoản bảo đảm và không bị phạt khi quá hạn. Không đổi lại được sau khi tạo.';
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
  const [draftNotice, setDraftNotice] = useState(stored.notice || (initial ? 'Đã khôi phục bản nháp chưa gửi; bản nháp chưa gắn với ví.' : stored.draft ? 'Có bản nháp đã lưu. Dùng đúng mạng và ví trước khi khôi phục.' : ''));
  const [draftCleared, setDraftCleared] = useState(false);
  const [identity, setIdentity] = useState<{account?: Address; chainId?: number}>({});
  const identityVersion = useRef(0), identityRef = useRef(identity);
  const identityChanged = useCallback((account?: Address, chainId?: number) => {
    ++identityVersion.current;
    identityRef.current = {account, chainId};
    setIdentity({account, chainId});
  }, []);
  const [step, setStep] = useState(initial?.step ?? 0);
  const stages = ['Thông tin dự án', 'Gọi vốn', 'Cột mốc', 'Reviewer', 'Kiểm tra & tạo'];
  const stepHelp = ['Đây là thông tin người đóng góp sẽ nhìn thấy. Chuẩn bị thông tin chưa cần ký hoặc chuyển tiền.', 'Chọn số tiền bạn muốn huy động và thời gian kết thúc đợt gọi vốn. Người ủng hộ sẽ thấy thông tin này trước khi tham gia.', 'Chia dự án thành các cột mốc. Tiền được giải ngân theo từng cột mốc sau khi bằng chứng được xác minh.', 'Reviewer kiểm tra bằng chứng theo tiêu chí. Khoản bảo đảm giúp ràng buộc nghĩa vụ phản hồi.', 'Kiểm tra ví, mạng, mục tiêu, thời hạn và thông tin đã công bố trước khi tạo.'];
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
  const [error, setError] = useState('');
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
      setDraftNotice('Đã khôi phục bản nháp chưa gửi cho đúng ví và mạng. Kiểm tra lại số tiền và thời hạn.');
    }
  }, [draftAccepted, compatible, stored, identity, config, reviewerConfig]);
  const ownerMismatch = !!draftOwner && identity.account?.toLowerCase() !== draftOwner.toLowerCase();
  useEffect(() => {
    if (!config || !draftAccepted || draftCleared || createdId) return;
    if (!saveCreateDraft({version:1,chainId:config.chainId,registryAddress:config.registryAddress,account:draftOwner,
      fields:{slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,step,milestones}})) {
      setDraftNotice('Trình duyệt không lưu được bản nháp. Giữ trang mở để tránh mất dữ liệu khi tải lại.');
    }
  }, [config,draftAccepted,draftCleared,createdId,draftOwner,slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,step,milestones]);
  const discardDraft = () => {
    if (!clearCreateDraft()) {setDraftNotice('Trình duyệt không xóa được bản nháp. Kiểm tra quyền lưu trữ trước khi tải lại.');return;}
    setDraftOwner(undefined); setDraftAccepted(true); setDraftCleared(true);
    applyDraft({slug:'',title:'',description:'',reviewer:'',goal:'1000',fundingDeadline:'',reviewPeriod:POLICY_PERIOD,retryPeriod:POLICY_PERIOD,metadataURI:'',phase3:!!reviewerConfig,step:0,milestones:[{allocation:'1000',submissionDeadline:'',criteria:''}]});
    setDraftNotice('Đã xóa bản nháp.');
  };
  // Resume persistence only after a user edits the newly cleared form.
  useEffect(() => {if (draftCleared && (slug || title || description || reviewer || fundingDeadline || metadataURI || phase3 !== !!reviewerConfig || reviewPeriod !== POLICY_PERIOD || retryPeriod !== POLICY_PERIOD || goal !== '1000' || milestones.length !== 1 || milestones[0].allocation !== '1000' || milestones[0].criteria || milestones[0].submissionDeadline)) setDraftCleared(false);}, [draftCleared,reviewerConfig,slug,title,description,reviewer,fundingDeadline,metadataURI,phase3,reviewPeriod,retryPeriod,goal,milestones]);
  const unsentFields = {slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,milestones};
  const rawDraft = useRef(unsentFields); rawDraft.current = unsentFields;
  const rawAmounts = useRef({goal, allocations: milestones.map(item => item.allocation)});
  rawAmounts.current = {goal, allocations: milestones.map(item => item.allocation)};
  let allocationDisplay = 'Chưa hợp lệ';
  try {allocationDisplay = formatTokenAmount(milestones.reduce((sum,item) => sum + parseTokenAmount(item.allocation,UINT128_MAX),0n));} catch {}

  const metadata = (): ProjectMetadata => ({
    version: 1,
    title,
    description,
    milestones: milestones.map(item => ({criteria: item.criteria})),
  });

  const downloadMetadata = () => {
    setError('');
    try {
      const prepared = prepareProjectMetadata(metadata());
      const url = URL.createObjectURL(new Blob([new Uint8Array(prepared.bytes)], {type: 'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug || 'project'}-metadata-v1.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(readableError(cause)); }
  };

  const uploadLocalMetadata = async () => {
    if (!import.meta.env.DEV || config?.chainId !== ANVIL_CHAIN_ID) return;
    setError('');
    setUploadingMetadata(true);
    try {
      const prepared = prepareProjectMetadata(metadata());
      const response = await fetch('/api/metadata', {
        method: 'POST', headers: {'content-type': 'application/json'}, body: new Blob([new Uint8Array(prepared.bytes)], {type: 'application/json'}),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error(`Lưu metadata local thất bại: HTTP ${response.status}.`);
      const result = await response.json() as {hash?: string; path?: string};
      if (result.hash?.toLowerCase() !== prepared.hash.toLowerCase()
        || result.path !== `/api/metadata/${prepared.hash}.json`) throw new Error('API metadata trả hash hoặc URI không khớp.');
      const uri = `${window.location.origin}${result.path}`;
      await fetchVerifiedProjectMetadata(uri, prepared.hash, true);
      setMetadataURI(uri);
    } catch (cause) { setError(readableError(cause)); }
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
    setError('');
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
      const verifySession = () => {if (!sessionValid()) throw new Error('Ví đã đổi phiên; kiểm tra và xác nhận lại dự án.');};
      const fundingGoal = parseTokenAmount(goal, UINT128_MAX);
      const allocations = milestones.map(item => parseTokenAmount(item.allocation, UINT128_MAX));
      if (!draftAccepted) throw new Error('Khôi phục đúng bản nháp hoặc xóa bản nháp trước khi tạo.');
      // Rules that do not depend on the clock are refused before the wallet is contacted at all.
      const fixedIssue = draftScheduleIssue(draftSchedule);
      if (fixedIssue) throw new ScheduleError(fixedIssue.issue);
      const selected = await selectWalletProvider(config.chainId);
      const wallet = createWalletClient({chain: chainForId(config.chainId), transport: custom(selected.provider)});
      const {account} = await inspectProvider(selected, config.chainId);
      if (!account) throw new Error('Ví không trả về địa chỉ.');
      if (draftOwner && draftOwner.toLowerCase() !== account.toLowerCase()) throw new Error('Bản nháp thuộc ví khác. Chuyển về đúng ví hoặc xóa bản nháp trước khi tạo.');
      const chainId = await wallet.getChainId();
      if (chainId !== config.chainId) throw new Error(`Ví ${selected.label} đang ở mạng ${chainId}; ứng dụng cần ${config.chainId} (${chainLabel(config.chainId)}). Chưa gửi giao dịch.`);
      setDraftOwner(account);
      if (phase3 && !reviewerConfig) throw new Error('Chưa có cấu hình Coordinator.');
      if (phase3) {
        const verified = await new ReviewerGateway(reviewerConfig!).read(account);
        const periods = await Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD', 'REWARD_PER_REVIEW'].map(functionName => gateway.publicClient.readContract({address: reviewerConfig!.coordinatorAddress, abi: coordinatorAbi, functionName, blockNumber: verified.blockNumber} as never)));
        if (periods[2] !== REVIEW_REWARD) throw new Error('Mức thưởng reviewer không đúng mức 10 mUSDC quy định.');
        if (periods.slice(0, 2).some(value => value !== 172800n)) throw new Error('Thời gian đánh giá và nộp lại của Coordinator không đúng 48 giờ.');
      }
      const chosenReviewer = phase3 ? reviewerConfig!.coordinatorAddress : reviewer;
      if (!isAddress(chosenReviewer)) throw new Error('Địa chỉ reviewer không hợp lệ.');
      const currentBlock = await gateway.publicClient.getBlock();
      if (!phase3) {
        // G2-H1 case B: a Coordinator typed as reviewer binds the escrow to enrollment; refuse terms it would reject.
        const termsBlock = await readCreateTermsBlock(gateway.publicClient, {registry: config.registryAddress, reviewer: getAddress(chosenReviewer), reviewPeriod: BigInt(reviewPeriod), retryPeriod: BigInt(retryPeriod), blockNumber: currentBlock.number ?? undefined});
        if (termsBlock) throw new Error(termsBlock);
      }
      const closesIn = BigInt(fundingDeadline) - currentBlock.timestamp;
      if (closesIn > 0n && closesIn < SIGNING_MARGIN) throw new Error(TOO_SOON);
      const input = buildRegistryCreateInput(account as Address, {
        slug, reviewer: getAddress(chosenReviewer), fundingGoal,
        fundingDeadline: BigInt(fundingDeadline), reviewPeriod: phase3 ? 172800n : BigInt(reviewPeriod), retryPeriod: phase3 ? 172800n : BigInt(retryPeriod),
        milestones: milestones.map((item,index) => ({allocation: allocations[index], submissionDeadline: BigInt(item.submissionDeadline)})),
      }, metadata(), metadataURI.trim(), currentBlock.timestamp);
      const fetched = await fetchVerifiedProjectMetadata(input.metadataURI, input.metadataHash, config.chainId === ANVIL_CHAIN_ID);
      if (fetched.metadata.milestones.length !== input.milestones.length) throw new Error('Metadata không khớp milestone.');
      const expectedId = projectIdFor(account, input.slug);
      const technicalDetails = `Mạng: ${chainLabel(config.chainId)} (${config.chainId})\nCreator: ${account}\nRegistry: ${config.registryAddress}\nToken: ${config.mockUSDCAddress}\nMã dự án dự kiến: ${expectedId}\nReviewer: ${input.reviewer}\nMục tiêu: ${displayAmount(goal)} mUSDC\nHạn huy động: ${formatDeadline(fundingDeadline)} (Unix ${input.fundingDeadline})\nThời hạn đánh giá: ${hours(input.reviewPeriod)}\nThời hạn gửi lại: ${hours(input.retryPeriod)}\nMilestones:\n${input.milestones.map((item, index) => `  ${index + 1}. ${item.allocation} (số gốc) · hạn nộp ${formatDeadline(item.submissionDeadline.toString())} (Unix ${item.submissionDeadline})\n     Tiêu chí: ${fetched.metadata.milestones[index].criteria}\n     Hash tiêu chí: ${item.criteriaHash}`).join('\n')}\nThông tin dự án (metadata): ${input.metadataURI}\nHash metadata: ${input.metadataHash}\nGiao dịch không gửi ETH (value: 0 ETH)${phase3 ? '' : `\n\nLƯU Ý: ${OTHER_REVIEWER_WARNING}`}\n\nXác nhận các điều khoản trước khi ví yêu cầu ký?`;
      const details = advanced ? technicalDetails : `Tạo dự án: ${title}
Mạng: ${chainLabel(config.chainId)} (môi trường thử nghiệm)
Ví của bạn: ${account}
Reviewer: ${input.reviewer}
Mục tiêu huy động: ${displayAmount(goal)} mUSDC (token thử nghiệm)
Kết thúc gọi vốn: ${formatDeadline(fundingDeadline)}
Thời gian đánh giá: ${hours(input.reviewPeriod)}
Thời gian nộp lại: ${hours(input.retryPeriod)}
Cột mốc:
${input.milestones.map((item, index) => `${index + 1}. ${formatTokenAmount(item.allocation)} mUSDC — ${formatDeadline(item.submissionDeadline.toString())}
Tiêu chí: ${fetched.metadata.milestones[index].criteria}`).join('\n')}
${phase3 ? '' : `\nLƯU Ý: ${OTHER_REVIEWER_WARNING}\n`}
Bước này tạo dự án, chưa chuyển mUSDC. Ví sẽ yêu cầu xác nhận; phí mạng tính riêng. Giao dịch đã xác nhận không thể hoàn tác.
Tiếp tục tới ví?`;
      verifySession();
      if (!window.confirm(details)) return;
      const currentAmounts = rawAmounts.current;
      const currentGoal = parseTokenAmount(currentAmounts.goal, UINT128_MAX);
      const currentAllocations = currentAmounts.allocations.map(value => parseTokenAmount(value, UINT128_MAX));
      if (currentGoal !== fundingGoal || currentAllocations.length !== allocations.length || currentAllocations.some((value,index) => value !== allocations[index])) throw new Error('Số tiền đã thay đổi. Kiểm tra và xác nhận lại trước khi tới ví.');
      setSubmittedId(expectedId);
      verifySession();
      if (JSON.stringify(rawDraft.current) !== submittedFields) throw new Error('Nội dung bản nháp đã thay đổi. Kiểm tra và xác nhận lại.');
      const submittedDraft = JSON.stringify(loadCreateDraft().draft);
      const result = await gateway.createProject(account, input, setTx, selected.provider, sessionValid);
      setCreatedId(result.project.projectId);
      if (sessionValid() && JSON.stringify(rawDraft.current) === submittedFields
        && JSON.stringify(loadCreateDraft().draft) === submittedDraft) {
        const cleared = clearCreateDraft(); setDraftCleared(true); setDraftNotice(cleared ? 'Dự án đã được xác minh; đã xóa bản nháp đã gửi.' : 'Dự án đã được xác minh nhưng trình duyệt không xóa được bản nháp. Xóa bản nháp trước khi tạo lại.');
      } else setDraftNotice('Dự án đã được xác minh. Đã giữ lại các thay đổi chưa gửi trong bản nháp.');
    } catch (cause) {
      const issue = scheduleIssueFromError(cause);
      setError(issue && !(cause instanceof ScheduleError) ? scheduleIssueMessage(issue) : readableError(cause));
    }
    finally { setBusy(false); }
  };

  if (!config) return <div className="tl-page-surface mx-auto max-w-3xl px-4 py-10"><h1 className="text-2xl font-bold">Tạo dự án gọi vốn</h1><BeginnerGlossary/><p className="mt-4">Dịch vụ tạo dự án chưa sẵn sàng. Hãy quay lại danh sách dự án và thử sau.</p></div>;

  return <div className="tl-page-surface create-flow creation-workspace mx-auto max-w-3xl min-w-0 space-y-5 break-words px-4 py-10">
    <Link className="tl-action tl-action--secondary tl-link tl-link--action text-sm" to="/sepolia/projects">← Danh sách {chainLabel(config.chainId)}</Link>
    <h1 className="text-2xl font-bold">Tạo dự án gọi vốn</h1>
    <p>Biến ý tưởng của bạn thành dự án có thể kiểm chứng, chỉ với vài bước đơn giản.</p>
    <ReleaseNotice info={releaseInfo(config)}/>
    {!advanced && <CreateStepper labels={stages} current={step} onStep={setStep}/>}
    <div className="creation-form space-y-5">{!advanced && <><StepProgress current={step+1} total={5} label={stages[step]}/><p>{stepHelp[step]}</p></>}
    <div className="guided-card create-draft-card"><p role="status">{draftNotice || 'Bản nháp được lưu trong tab này. Tải lại trang sẽ không tự tạo giao dịch.'}</p>{ownerMismatch && <p role="alert">Bản nháp thuộc ví khác hoặc ví chưa được xác minh. Chuyển về đúng ví hoặc xóa bản nháp trước khi tạo.</p>}<button type="button" disabled={busy || (hasSubmittedTransaction && !createdId)} className="tl-action tl-action--destructive min-h-11" onClick={discardDraft}>Xóa bản nháp</button></div>
    <div hidden={!advanced && step !== 4}><WalletDiagnostics expectedChainId={config.chainId} rpcUrl={config.rpcUrl} onIdentity={identityChanged} /></div>
    <p hidden={!advanced} className="text-sm text-slate-600">Dự án mới sẽ có escrow riêng. Hãy tải file metadata, lưu ở một URL HTTPS hoặc IPFS có thể truy cập, rồi dán URI ở dưới. Trên Anvil local có thể dùng URL localhost. Ứng dụng đọc lại đúng byte và kiểm tra hash trước khi yêu cầu chữ ký.</p>
    <div className="create-reviewer-step" hidden={!advanced && step !== 3}><h2 className="text-lg font-semibold">Reviewer và thời gian xác minh</h2><p>Reviewer kiểm tra bằng chứng trước khi cột mốc được hoàn tất. Reviewer khóa 100 mUSDC khi nhận nhiệm vụ; nếu không quyết định đúng hạn sẽ bị phạt 10 mUSDC mỗi lần quá hạn được xử lý. Đây không phải phí người tạo dự án trả khi tạo.</p>
    {phase3 && reviewerConfig && <div className="guided-card" data-testid="default-reviewer"><p><strong>Reviewer mặc định: Coordinator của TrustLaunch</strong></p><p className="break-all">{reviewerConfig.coordinatorAddress}</p>
      <dl className="create-locked-periods" data-testid="locked-periods">{chainPeriods === 'error' ? <div><dt>Thời gian đánh giá và nộp lại:</dt><dd>Chưa đọc được từ Coordinator; sẽ đọc lại và kiểm tra trước khi ví ký.</dd></div> : chainPeriods ? <><div><dt>Đánh giá:</dt><dd>{hours(chainPeriods.review)}</dd></div>{' '}<div><dt>Nộp lại:</dt><dd>{hours(chainPeriods.retry)}</dd></div></> : <div><dt>Thời gian đánh giá và nộp lại:</dt><dd>Đang đọc từ Coordinator…</dd></div>}</dl>
      <p>Hai thời gian này do Coordinator quy định và không sửa được.</p></div>}
    {!reviewerConfig && <p role="status">Chưa có cấu hình Coordinator cho mạng này, nên chưa dùng được reviewer mặc định.</p>}
    {advanced && reviewerConfig && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0" checked={!phase3} disabled={busy || hasSubmittedTransaction} onChange={e => setPhase3(!e.target.checked)}/> Dùng reviewer khác, không qua Coordinator</label>}
    {!phase3 && <div className="create-other-reviewer" data-testid="other-reviewer-warning" role="note"><p><strong>Hậu quả khi dùng reviewer khác</strong></p><p>{OTHER_REVIEWER_WARNING}</p>{!advanced && reviewerConfig && <button type="button" className="tl-action tl-action--secondary min-h-11" disabled={busy || hasSubmittedTransaction} onClick={() => setPhase3(true)}>Dùng reviewer mặc định</button>}</div>}
    <ReviewerTrustNotice/>
    {phase3 && <p className="break-all">Ngân sách reviewer: {formatTokenAmount(reviewerBudget(milestones.length))} mUSDC. Bước 1 tạo dự án; bước 2 cho phép sử dụng mUSDC; bước 3 đăng ký trên trang dự án; bước 4 kích hoạt sau khi đủ vốn và đăng ký được xác minh.</p>}
    </div><p hidden={!advanced && step !== 0} className="text-sm text-slate-500">Hãy nhập tên và mô tả để người ủng hộ hiểu dự án của bạn.</p><div className="grid items-start gap-4 sm:grid-cols-2">
      <Field hidden={!advanced && step !== 0} label={advanced ? "Tiêu đề" : "Tên dự án"} value={title} onChange={setTitle} />
      <div hidden={!advanced && step !== 0}><AdvancedDetails><Field label="Định danh (slug)" value={slug} onChange={value => {setManualSlug(true);setSlug(value);}}/><p className="mt-2">Định danh được tạo từ tên dự án; có thể sửa trước khi tạo. Định danh trùng sẽ không tạo được dự án.</p></AdvancedDetails></div>
      {!phase3 && advanced && <Field label="Địa chỉ ví reviewer" helper="Reviewer là người kiểm tra bằng chứng của dự án. Nhập địa chỉ ví của người bạn muốn mời." value={reviewer} onChange={setReviewer} />}
      <Field hidden={!advanced && step !== 1} label={advanced ? "Mục tiêu (mUSDC)" : "Mục tiêu huy động (mUSDC)"} helper="Đây là số tiền bạn muốn huy động từ cộng đồng." monetary value={goal} onChange={setGoal} />
      <div className="sm:col-span-2" hidden={!advanced && step !== 1}><CreateDeadlineField label="Hạn huy động" value={fundingDeadline} range={ranges.funding} onChange={value => reschedule({fundingDeadline: value})}/></div>
      <div className="sm:col-span-2" hidden={!advanced && step !== 1}>{tooSoon && <p role="alert" className="text-sm text-rose-700">{TOO_SOON}</p>}{scheduleNotice('funding')}{!tooSoon && !scheduleNotice('funding') && /^\d+$/.test(fundingDeadline) && <p className="create-field-help">Góp đủ vốn rồi thì phải kích hoạt trước {formatLimit(activationDeadlineFor(BigInt(fundingDeadline)))}. Cột mốc đầu tiên nộp sớm nhất {formatLimit(minimumFirstMilestoneDeadline(BigInt(fundingDeadline)), 'up')}; nên chọn muộn hơn vài ngày.</p>}</div>
      {!phase3 && advanced && <PeriodField label="Thời gian đánh giá (giờ)" helper="Khoảng thời gian Reviewer có để đánh giá bằng chứng." value={reviewPeriod} onChange={setReviewPeriod} />}
      {!phase3 && advanced && <PeriodField label="Thời gian nộp lại (giờ)" helper="Khoảng thời gian bạn có để sửa và gửi lại bằng chứng sau lần đầu bị từ chối." value={retryPeriod} onChange={setRetryPeriod} />}
      {!phase3 && <div className="sm:col-span-2" hidden={!advanced && step !== 3}>{scheduleNotice('periods')}</div>}
    </div>
    <label hidden={!advanced && step !== 0} className="block text-sm font-medium">Mô tả dự án<textarea className={`${textField} mt-2 min-h-24`} value={description} onChange={event => setDescription(event.target.value)} /></label>
    <section hidden={!advanced && step !== 2} className="space-y-4">
      <h2 className="text-lg font-semibold">Cột mốc</h2><p>Phân bổ vốn theo mục tiêu và thời hạn nộp bằng chứng. Tổng phân bổ phải khớp mục tiêu gọi vốn.</p><p role="status">Tổng phân bổ: {allocationDisplay} mUSDC · Mục tiêu dự án: {displayAmount(goal)} mUSDC</p><p role="status">Chênh lệch: {(() => {try {return formatTokenAmount(parseTokenAmount(goal,UINT128_MAX)-milestones.reduce((sum,item)=>sum+parseTokenAmount(item.allocation,UINT128_MAX),0n))+' mUSDC';}catch{return 'Chưa hợp lệ';}})()} · Tổng phân bổ phải bằng mục tiêu trước khi tạo.</p>
      {milestones.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800">
        <Field label={advanced ? `Milestone ${index + 1}: phân bổ (mUSDC)` : `Cột mốc ${index + 1}: số tiền (mUSDC)`} monetary value={item.allocation} onChange={value => editMilestone(index, {allocation: value})} />
        <div className="sm:col-span-2"><CreateDeadlineField label={`Cột mốc ${index + 1} · Hạn nộp bằng chứng`} presets={false} value={item.submissionDeadline} range={ranges.milestones[index]}
          help="Ngày được gợi ý sẵn sau hạn huy động; bạn có thể đổi trong khoảng bên dưới."
          onChange={value => reschedule({milestones: dates.current.milestones.map((entry, i) => i === index ? {...entry, submissionDeadline: value} : entry), edited: index})}/></div>
        <div className="sm:col-span-2"><Field label="Tiêu chí hoàn thành" value={item.criteria} onChange={value => editMilestone(index, {criteria: value})} /></div>
        <button type="button" disabled={milestones.length === 1 || busy || hasSubmittedTransaction} onClick={() => reschedule({milestones: dates.current.milestones.filter((_, i) => i !== index)})} className="tl-action tl-action--destructive">{advanced ? 'Xóa milestone' : 'Xóa cột mốc'} {index + 1}</button>
      </div>)}
      {scheduleNotice('milestones')}
      <button type="button" disabled={busy || hasSubmittedTransaction} className="tl-action tl-action--secondary text-sm text-teal-700" onClick={() => reschedule({milestones: [...dates.current.milestones, {allocation: '', submissionDeadline: '', criteria: ''}]})}>{advanced ? '+ Thêm milestone' : '+ Thêm cột mốc'}</button>
    </section>
    <div className="create-confirm-step" hidden={!advanced && step !== 4}><ActionExplanation task="Tạo dự án và hợp đồng giữ vốn riêng." money="Không chuyển mUSDC vào dự án ở bước tạo. Ví trả phí mạng để tạo hợp đồng." next={phase3 ? "Thiết lập ngân sách reviewer trên trang dự án, huy động đủ vốn rồi kích hoạt; mỗi bước cần xác nhận riêng." : "Huy động đủ vốn rồi kích hoạt dự án; đóng góp là giao dịch riêng."}/><BeginnerTooltip term="Escrow"/><AdvancedDetails><p className="break-all">Hợp đồng Registry: {config.registryAddress} · Ví: {identity.account ?? 'Chưa kết nối'}</p><p>Mạng: {chainLabel(config.chainId)} · Chain ID: {config.chainId} · Hàm: createProject · Không gửi ETH</p><p>Mục tiêu (số gốc): {(() => {try{return parseTokenAmount(goal,UINT128_MAX).toString();}catch{return 'Chưa hợp lệ';}})()}</p><ul data-testid="unix-deadlines"><li>Hạn huy động (Unix giây): {fundingDeadline || 'Chưa chọn'}</li>{milestones.map((item, index) => <li key={index}>Hạn cột mốc {index + 1} (Unix giây): {item.submissionDeadline || 'Chưa chọn'}</li>)}</ul><pre>{JSON.stringify(unsentFields,null,2)}</pre></AdvancedDetails><section className="guided-card create-review" aria-label="Tóm tắt dự án"><h2>Kiểm tra trước khi tới ví</h2><dl><dt>Dự án</dt><dd>{title || 'Chưa có tên'}</dd><dt>Mục tiêu gọi vốn</dt><dd>{displayAmount(goal)} mUSDC · {milestones.length} cột mốc</dd><dt>Hạn gọi vốn</dt><dd>{formatDeadline(fundingDeadline)}</dd><dt>Reviewer</dt><dd className="break-all">{phase3 ? 'Coordinator của TrustLaunch · reviewer có khoản bảo đảm' : `${reviewer || 'Chưa chọn'} · không qua Coordinator, trang này sẽ khóa góp vốn`}</dd><dt>Ngân sách reviewer</dt><dd>{phase3 ? `${formatTokenAmount(reviewerBudget(milestones.length))} mUSDC · tách biệt vốn dự án` : 'Theo thiết lập reviewer của dự án'}</dd></dl><p>Bước này cần 1 giao dịch tạo dự án. {phase3 && 'Sau đó, trên trang dự án: cho phép sử dụng mUSDC, đăng ký reviewer, rồi kích hoạt khi đủ vốn và đăng ký được xác minh. Mỗi thao tác yêu cầu xác nhận riêng.'} Kiểm tra thông tin lưu trữ trước khi tiếp tục.</p><dl><dt>Mạng</dt><dd>{chainLabel(config.chainId)} · Môi trường thử nghiệm, dùng token thử nghiệm.</dd><dt>Thời gian đánh giá</dt><dd>{hours(terms.reviewPeriod)}</dd><dt>Thời gian nộp lại</dt><dd>{hours(terms.retryPeriod)}</dd></dl><ul>{milestones.map((item, index) => <li key={index}><strong>Cột mốc {index + 1}: {displayAmount(item.allocation)} mUSDC</strong><p>Hạn nộp bằng chứng: {formatDeadline(item.submissionDeadline)}</p><p>Tiêu chí: {item.criteria || 'Chưa nhập'}</p></li>)}</ul></section>
    <p className="create-storage-note">Thông tin dự án sẽ được lưu để có thể kiểm chứng sau này. Hãy kiểm tra tình trạng lưu bên dưới trước khi tạo.</p>
    {metadataURI && <p role="status">Đã có đường dẫn lưu thông tin. TrustLaunch sẽ kiểm tra nội dung trước khi ví yêu cầu xác nhận.</p>}
    {config.chainId === SEPOLIA_CHAIN_ID && <PublicMetadataUpload metadata={metadata} onVerified={setMetadataURI} disabled={busy || hasSubmittedTransaction} onManualFallback={() => {if (storageDetails.current) {storageDetails.current.open = true;storageDetails.current.querySelector('summary')?.focus();}}} />}
    <details className="advanced-details create-storage-advanced" ref={storageDetails} open={advanced}><summary className="tl-action tl-action--disclosure">Tùy chọn nâng cao · Lưu thông tin dự án</summary>
    <Field label="Metadata URI" value={metadataURI} onChange={setMetadataURI}/>
    <p>Lưu đúng file metadata đã tải ở HTTPS hoặc IPFS có thể truy cập, rồi nhập URI. TrustLaunch đọc lại và kiểm tra byte/hash trước khi yêu cầu chữ ký.</p>
    <div className="flex flex-wrap gap-3">
      <button className="tl-action tl-action--secondary rounded-lg border border-slate-300 px-4 py-2" onClick={downloadMetadata}>Tải file metadata</button>
      {import.meta.env.DEV && config.chainId === ANVIL_CHAIN_ID && <button className="tl-action tl-action--secondary rounded-lg border border-teal-600 px-4 py-2 text-teal-700 disabled:opacity-50" disabled={uploadingMetadata || busy} onClick={() => void uploadLocalMetadata()}>{uploadingMetadata ? 'Đang lưu…' : 'Lưu metadata local và kiểm tra hash'}</button>}
    </div></details>
    <p>Bước tạo cần xác nhận trong ví. Chưa có mUSDC nào được chuyển vào dự án; phí mạng tính riêng.</p>
    <div className="flex flex-wrap gap-3">
      <button className="tl-action tl-action--primary rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || hasSubmittedTransaction || !draftAccepted || ownerMismatch || !identity.account || identity.chainId !== config.chainId} onClick={() => void submit()}>{busy ? createTransactionMessage(tx.phase, true) || 'Đang xử lý…' : hasSubmittedTransaction ? 'Đã gửi giao dịch' : 'Tạo dự án'}</button>
    </div>
    </div>
    {!advanced && <div className="flex justify-between gap-3"><button className="tl-action tl-action--secondary min-h-11 rounded-lg border px-4" disabled={step === 0} onClick={() => setStep(value => value - 1)}>Quay lại</button>{step < 4 && <button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-600 px-4 text-white" onClick={() => setStep(value => value + 1)}>Tiếp tục</button>}</div>}
    {tx.hash && <p className="break-all text-sm">Giao dịch: {config.chainId === SEPOLIA_CHAIN_ID
      ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash} · {advanced ? tx.phase : createTransactionMessage(tx.phase)}</p>}
    {hasSubmittedTransaction && !createdId && <p className="text-sm text-amber-700">Trạng thái gửi giao dịch cần được đối chiếu. Nếu chưa thấy dự án được xác minh, hãy kiểm tra mã giao dịch và trạng thái trước khi thử tạo lại dự án này. {submittedId && <Link className="tl-action tl-action--secondary tl-link tl-link--action break-all" to={`/sepolia/projects/${submittedId}`}>Mở dự án để kiểm tra</Link>}</p>}
    {error && <><p role="alert" className="text-sm text-rose-700">{advanced ? error : humanCreateError(error)}</p>{!advanced && <details><summary className="tl-action tl-action--disclosure">Chi tiết kỹ thuật</summary><p className="break-all">{error}</p></details>}</>}
    {createdId && phase3 && <p>Chỉ bước tạo Registry đã hoàn tất. Mở dự án để cho phép sử dụng mUSDC và đăng ký reviewer; chưa được đăng ký hoặc kích hoạt.</p>}
    {createdId && <p className="text-sm text-emerald-700">Đã xác minh dự án: <Link className="tl-action tl-action--inline tl-link tl-link--inline break-all" to={`/sepolia/projects/${createdId}`}>{createdId}</Link></p>}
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
  const message = !advanced && monetary && !value ? 'Hãy nhập số tiền bạn muốn huy động hoặc phân bổ.' : error;
  return <label hidden={hidden} className="block text-sm font-medium">{label}<input className={`${textField} mt-2`} value={value} aria-label={label} inputMode={monetary ? 'decimal' : undefined} aria-invalid={!!error} aria-describedby={message ? errorId : helper ? errorId + '-help' : undefined} onChange={event => onChange(event.target.value)} />{message && <span id={errorId} role="alert" className="block text-sm text-rose-700">{message}</span>}{helper && !advanced && <span id={errorId + '-help'} className="create-field-help">{helper}</span>}</label>;
}

function WalletDiagnostics({expectedChainId, rpcUrl, onIdentity}: {expectedChainId: number; rpcUrl?: string; onIdentity?: (account?: Address, chainId?: number) => void}) {
  const {advanced} = useGuidedMode();
  const [diagnostic, setDiagnostic] = useState<WalletDiagnostic>();
  const [connectionDiagnostic, setConnectionDiagnostic] = useState('');
  const [error, setError] = useState('');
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
      setError('');
    }).catch(cause => {
      if (!cancelled) { selectedProvider.current = undefined; setDiagnostic(undefined); onIdentity?.(); setError(readableError(cause)); }
    }).finally(() => { if (!cancelled) setChecking(false); });
    return () => {cancelled = true; unwatch?.();};
  }, [expectedChainId, refreshKey, onIdentity]);

  const connect = async () => {
    const selected = selectedProvider.current;
    if (!selected?.isMetaMask || diagnostic?.account || checking || switching || connectingRef.current) return;
    connectingRef.current = true;
    setConnecting(true);
    setError('');
    try {
      const result = await reconnectWallet(async () => selected, expectedChainId, {
        onDiagnostic: state => {
          if (state.error) {setError(walletConnectionMessage(state.error)); setConnectionDiagnostic(JSON.stringify(state));}
        },
      });
      setDiagnostic(result.diagnostic); onIdentity?.(result.diagnostic.account,result.diagnostic.detectedChainId);
    } catch (cause) { setError(walletConnectionMessage(cause)); }
    finally { connectingRef.current = false; setConnecting(false); }
  };

  const switchAnvil = async () => {
    if (!rpcUrl || expectedChainId !== ANVIL_CHAIN_ID) return;
    setError('');
    setSwitching(true);
    try {
      // Re-discover first, then switch and verify the same instance. Never trust the MetaMask popup label alone.
      const {selected} = await inspectSelectedWallet(expectedChainId);
      const updated = await switchSelectedProviderToAnvil(selected, expectedChainId, rpcUrl);
      setDiagnostic(updated);
      setRefreshKey(key => key + 1);
    } catch (cause) { setError(readableError(cause)); }
    finally { setSwitching(false); }
  };

  const switchSepolia = async () => {
    if (expectedChainId !== SEPOLIA_CHAIN_ID) return;
    setError('');
    setSwitching(true);
    try {
      const {selected, diagnostic: before} = await inspectSelectedWallet(expectedChainId);
      const updated = await switchSelectedProviderToSepolia(selected, before.account);
      setDiagnostic(updated);
      setRefreshKey(key => key + 1);
    } catch (cause) { setError(readableError(cause)); }
    finally { setSwitching(false); }
  };

  const matched = diagnostic?.detectedChainId === expectedChainId;
  return <section className="min-w-0 break-all rounded-xl border border-slate-200 p-4 text-sm dark:border-slate-700">
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Ví và mạng giao dịch</h2>
      <button type="button" className="tl-action tl-action--utility tl-action--refresh shrink-0 whitespace-nowrap text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching} onClick={() => {acknowledgeExternalWalletRequest(); setRefreshKey(key => key + 1);}}><ActionIcon kind="refresh"/>Đọc lại ví</button></div>
    {selectedProvider.current?.isMetaMask && !diagnostic?.account && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching || !selectedProvider.current} onClick={() => void connect()}>{connecting ? 'Đang kết nối…' : 'Kết nối MetaMask'}</button>}
    {!advanced && <p>{diagnostic?.account ? `Ví ${diagnostic.account.slice(0,6)}…${diagnostic.account.slice(-4)}` : 'Chưa kết nối ví'} · {matched ? chainLabel(expectedChainId) : 'Kiểm tra mạng của ví trước khi tạo dự án'}</p>}
    <details hidden={!advanced} open={advanced} className="mt-3 space-y-1"><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật ví</summary><p>Chain ID cần dùng: {expectedChainId}</p>
    <p>Chain ID của ví: {checking ? 'Đang đọc…' : diagnostic?.detectedChainId ?? 'Chưa đọc được'}</p>
    <p>Tài khoản của ví: {diagnostic?.account ?? 'Chưa cấp quyền / chưa đọc được'}</p>
    <p>Ví: {diagnostic ? `${diagnostic.providerLabel} (${diagnostic.providerSource})` : 'Chưa xác định'}</p>
    <p>Số ví tìm thấy: {diagnostic?.candidateCount ?? 'Chưa đọc được'}{diagnostic?.providerUuid ? ` · EIP-6963 UUID: ${diagnostic.providerUuid}` : ''}</p>
    {connectionDiagnostic && <p>{connectionDiagnostic}</p>}<p>Kết nối ví: {diagnostic?.connected === undefined ? 'Chưa phát hiện ví đã kết nối' : diagnostic.connected ? 'Đã kết nối' : 'Chưa kết nối'}</p></details>
    {!matched && expectedChainId === ANVIL_CHAIN_ID && rpcUrl && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchAnvil()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu MetaMask chuyển sang Anvil local'}</button>}
    {!matched && (advanced || diagnostic) && expectedChainId === SEPOLIA_CHAIN_ID && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchSepolia()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu ví chuyển sang Sepolia'}</button>}
    {diagnostic && <p className={matched ? 'text-emerald-700' : 'text-rose-700'}>{matched ? 'Ví đang dùng đúng mạng. Chưa có giao dịch nào được gửi.' : 'Ví đang dùng mạng khác. Hãy chuyển sang mạng của dự án trước khi tạo.'}</p>}
    {error && (!advanced && error.includes("Tab không có ví EIP-1193") ? <p role="status">Mở trang bằng trình duyệt có ví để tạo dự án. Bạn vẫn có thể chuẩn bị thông tin trước khi kết nối.</p> : <><p role="alert" className="text-rose-700">{advanced ? error : humanCreateError(error)}</p>{!advanced && <details><summary className="tl-action tl-action--disclosure">Chi tiết kỹ thuật</summary><p className="break-all">{error}</p></details>}</>)}
  </section>;
}
