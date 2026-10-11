import {ActionIcon} from '../../components/ui/ActionIcon';
import {BeginnerGlossary,ActionExplanation, AdvancedDetails, BeginnerTooltip, StepProgress} from '../../features/guided/Guidance';
import {parseTokenAmount, tokenAmountError, UINT128_MAX} from '../../blockchain/tokenAmount';
import {loadCreateDraft, saveCreateDraft, clearCreateDraft, type CreateDraftFields} from './createDraft';
import {acknowledgeExternalWalletRequest, walletConnectionMessage, WALLET_SESSION_EVENT} from '../../blockchain/walletConnectionState';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {PublicMetadataUpload} from './PublicMetadataUpload';
import {useCallback, useEffect, useId, useMemo, useRef, useState} from 'react';
import {createWalletClient, custom, formatUnits, getAddress, isAddress, type Address} from 'viem';
import {Link} from 'react-router-dom';
import {ANVIL_CHAIN_ID, chainForId, chainLabel, explorerTransaction, readReviewerConfig, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, prepareProjectMetadata, projectIdFor, type ProjectMetadata} from '../../blockchain/registry';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {REVIEW_REWARD, reviewerBudget} from '../../blockchain/reviewPolicy';
import {coordinatorAbi} from '../../blockchain/coordinatorAbi';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readableError} from '../../blockchain/transactions';
import {inspectProvider, inspectSelectedWallet, selectWalletProvider, switchSelectedProviderToAnvil, switchSelectedProviderToSepolia, watchProviderChanges, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import type {TransactionUpdate} from '../../blockchain/types';

const textField = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

export function SepoliaCreateProjectPage() {
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readRegistryConfig(), []);
  const [stored] = useState(loadCreateDraft);
  const compatible = !!stored.draft && stored.draft.chainId === config?.chainId && stored.draft.registryAddress.toLowerCase() === config?.registryAddress.toLowerCase();
  const initial = compatible && !stored.draft?.account ? stored.draft?.fields : undefined;
  const [draftOwner, setDraftOwner] = useState(stored.draft?.account);
  const [draftAccepted, setDraftAccepted] = useState(!stored.draft || !!initial);
  const [draftNotice, setDraftNotice] = useState(stored.notice || (initial ? 'Đã khôi phục bản nháp chưa gửi; bản nháp chưa gắn với ví.' : stored.draft ? 'Có bản nháp đã lưu. Cần đúng mạng, Registry và ví trước khi khôi phục.' : ''));
  const [draftCleared, setDraftCleared] = useState(false);
  const [identity, setIdentity] = useState<{account?: Address; chainId?: number}>({});
  const identityVersion = useRef(0), identityRef = useRef(identity);
  const identityChanged = useCallback((account?: Address, chainId?: number) => {
    ++identityVersion.current;
    identityRef.current = {account, chainId};
    setIdentity({account, chainId});
  }, []);
  const [step, setStep] = useState(initial?.step ?? 0);
  const stages = ['Thông tin dự án', 'Gọi vốn', 'Cột mốc', 'Reviewer', 'Kiểm tra và tạo'];
  const stepHelp = ['Đây là thông tin người đóng góp sẽ nhìn thấy. Chuẩn bị thông tin chưa cần ký hoặc chuyển tiền.', 'Chọn mục tiêu và hạn huy động. Tiền đóng góp được giữ trong hợp đồng, không chuyển ngay cho Creator.', 'Dự án không nhận toàn bộ tiền ngay. Vốn được giải ngân theo cột mốc sau bằng chứng và xác minh.', 'Reviewer kiểm tra bằng chứng theo tiêu chí. Khoản bảo đảm giúp ràng buộc nghĩa vụ phản hồi.', 'Kiểm tra ví, mạng, mục tiêu, thời hạn và thông tin đã công bố trước khi tạo.'];
  const reviewerConfig = useMemo(() => readReviewerConfig(), []);
  const [phase3, setPhase3] = useState(initial?.phase3 ?? false);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [manualSlug, setManualSlug] = useState(!!initial?.slug);
  const [title, setTitle] = useState(initial?.title ?? '');

  const [description, setDescription] = useState(initial?.description ?? '');
  const [reviewer, setReviewer] = useState(initial?.reviewer ?? '');
  const [goal, setGoal] = useState(initial?.goal ?? '1000');
  const [fundingDeadline, setFundingDeadline] = useState(initial?.fundingDeadline ?? '');
  const [reviewPeriod, setReviewPeriod] = useState(initial?.reviewPeriod ?? '172800');
  const [retryPeriod, setRetryPeriod] = useState(initial?.retryPeriod ?? '259200');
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
  const hasSubmittedTransaction = Boolean(tx.hash && (tx.phase === 'pending' || tx.phase === 'confirmation_unknown' || tx.phase === 'confirmed'));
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
      applyDraft(stored.draft!.fields); setDraftAccepted(true);
      setDraftNotice('Đã khôi phục bản nháp chưa gửi cho đúng ví và mạng. Kiểm tra lại số tiền và thời hạn.');
    }
  }, [draftAccepted, compatible, stored, identity, config]);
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
    applyDraft({slug:'',title:'',description:'',reviewer:'',goal:'1000',fundingDeadline:'',reviewPeriod:'172800',retryPeriod:'259200',metadataURI:'',phase3:false,step:0,milestones:[{allocation:'1000',submissionDeadline:'',criteria:''}]});
    setDraftNotice('Đã xóa bản nháp.');
  };
  // Resume persistence only after a user edits the newly cleared form.
  useEffect(() => {if (draftCleared && (slug || title || description || reviewer || fundingDeadline || metadataURI || phase3 || reviewPeriod !== '172800' || retryPeriod !== '259200' || goal !== '1000' || milestones.length !== 1 || milestones[0].allocation !== '1000' || milestones[0].criteria || milestones[0].submissionDeadline)) setDraftCleared(false);}, [draftCleared,slug,title,description,reviewer,fundingDeadline,metadataURI,phase3,reviewPeriod,retryPeriod,goal,milestones]);
  const unsentFields = {slug,title,description,reviewer,goal,fundingDeadline,reviewPeriod,retryPeriod,metadataURI,phase3,milestones};
  const rawDraft = useRef(unsentFields); rawDraft.current = unsentFields;
  const rawAmounts = useRef({goal, allocations: milestones.map(item => item.allocation)});
  rawAmounts.current = {goal, allocations: milestones.map(item => item.allocation)};
  let allocationDisplay = 'Chưa hợp lệ';
  try {allocationDisplay = formatUnits(milestones.reduce((sum,item) => sum + parseTokenAmount(item.allocation,UINT128_MAX),0n),6);} catch {}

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
      const selected = await selectWalletProvider(config.chainId);
      const wallet = createWalletClient({chain: chainForId(config.chainId), transport: custom(selected.provider)});
      const {account} = await inspectProvider(selected, config.chainId);
      if (!account) throw new Error('Ví không trả về địa chỉ.');
      if (draftOwner && draftOwner.toLowerCase() !== account.toLowerCase()) throw new Error('Bản nháp thuộc ví khác. Chuyển về đúng ví hoặc xóa bản nháp trước khi tạo.');
      const chainId = await wallet.getChainId();
      if (chainId !== config.chainId) throw new Error(`Provider ${selected.label} trả chain ${chainId}; ứng dụng yêu cầu ${config.chainId} (${chainLabel(config.chainId)}). Chưa gửi giao dịch.`);
      setDraftOwner(account);
      if (phase3 && !reviewerConfig) throw new Error('Phase 3 chưa được cấu hình.');
      if (phase3) {
        const verified = await new ReviewerGateway(reviewerConfig!).read(account);
        const periods = await Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD', 'REWARD_PER_REVIEW'].map(functionName => gateway.publicClient.readContract({address: reviewerConfig!.coordinatorAddress, abi: coordinatorAbi, functionName, blockNumber: verified.blockNumber} as never)));
        if (periods[2] !== REVIEW_REWARD) throw new Error('Reward Coordinator không khớp policy 10 mUSDC.');
        if (periods.slice(0, 2).some(value => value !== 172800n)) throw new Error('Review/retry Coordinator không khớp policy 48 giờ.');
      }
      const chosenReviewer = phase3 ? reviewerConfig!.coordinatorAddress : reviewer;
      if (!isAddress(chosenReviewer)) throw new Error('Địa chỉ reviewer không hợp lệ.');
      const currentBlock = await gateway.publicClient.getBlock();
      const input = buildRegistryCreateInput(account as Address, {
        slug, reviewer: getAddress(chosenReviewer), fundingGoal,
        fundingDeadline: BigInt(fundingDeadline), reviewPeriod: phase3 ? 172800n : BigInt(reviewPeriod), retryPeriod: phase3 ? 172800n : BigInt(retryPeriod),
        milestones: milestones.map((item,index) => ({allocation: allocations[index], submissionDeadline: BigInt(item.submissionDeadline)})),
      }, metadata(), metadataURI.trim(), currentBlock.timestamp);
      const fetched = await fetchVerifiedProjectMetadata(input.metadataURI, input.metadataHash, config.chainId === ANVIL_CHAIN_ID);
      if (fetched.metadata.milestones.length !== input.milestones.length) throw new Error('Metadata không khớp milestone.');
      const expectedId = projectIdFor(account, input.slug);
      const details = `Chain: ${chainLabel(config.chainId)} (${config.chainId})\nCreator: ${account}\nRegistry: ${config.registryAddress}\nToken: ${config.mockUSDCAddress}\nProject ID dự kiến: ${expectedId}\nReviewer: ${input.reviewer}\nGoal: ${goal} mUSDC\nFunding deadline: ${input.fundingDeadline}\nReview period: ${input.reviewPeriod} giây\nRetry period: ${input.retryPeriod} giây\nMilestones:\n${input.milestones.map((item, index) => `  ${index + 1}. ${item.allocation} raw @ ${item.submissionDeadline}\n     Criteria: ${fetched.metadata.milestones[index].criteria}\n     Criteria hash: ${item.criteriaHash}`).join('\n')}\nMetadata: ${input.metadataURI}\nHash: ${input.metadataHash}\nTransaction value: 0 ETH\n\nXác nhận các điều khoản trước khi ví yêu cầu ký?`;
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
    } catch (cause) { setError(readableError(cause)); }
    finally { setBusy(false); }
  };

  if (!config) return <main className="tl-page-surface mx-auto max-w-3xl px-4 py-10"><h1 className="text-2xl font-bold">Tạo dự án gọi vốn</h1><BeginnerGlossary/><p className="mt-4">Registry chưa được cấu hình. Cần deployment thật trước khi tạo dự án.</p></main>;

  return <main className="tl-page-surface creation-workspace mx-auto max-w-3xl min-w-0 space-y-5 break-words px-4 py-10">
    <Link className="tl-action tl-action--secondary tl-link tl-link--action text-sm" to="/sepolia/projects">← Danh sách {chainLabel(config.chainId)}</Link>
    <h1 className="text-2xl font-bold">Tạo dự án gọi vốn</h1>
    <p>Thiết lập mục tiêu, milestone và người xác minh. Khoản đóng góp được giữ trong escrow và xử lý theo milestone.</p>
    {!advanced && <nav aria-label="Các bước tạo dự án" className="creation-steps">{stages.map((label, index) => <button key={label} aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)} className="tl-action tl-action--navigation"><span className="creation-step-number">{index + 1}.</span>{' '}<span>{label}</span></button>)}</nav>}
    <div className="creation-form space-y-5">{!advanced && <><StepProgress current={step+1} total={5} label={stages[step]}/><p>{stepHelp[step]}</p></>}
    <div className="guided-card"><p role="status">{draftNotice || 'Bản nháp được lưu trong phiên của tab này; tải lại không tự gửi giao dịch.'}</p>{ownerMismatch && <p role="alert">Bản nháp thuộc ví khác hoặc ví chưa được xác minh. Chuyển về đúng ví hoặc xóa bản nháp trước khi tạo.</p>}<button type="button" disabled={busy || (hasSubmittedTransaction && !createdId)} className="tl-action tl-action--destructive min-h-11" onClick={discardDraft}>Xóa bản nháp</button></div>
    <div hidden={!advanced && step !== 4}><WalletDiagnostics expectedChainId={config.chainId} rpcUrl={config.rpcUrl} onIdentity={identityChanged} /></div>
    <p hidden={!advanced} className="text-sm text-slate-600">Dự án mới sẽ có escrow riêng. Hãy tải file metadata, lưu ở một URL HTTPS hoặc IPFS có thể truy cập, rồi dán URI ở dưới. Trên Anvil local có thể dùng URL localhost. Ứng dụng đọc lại đúng byte và kiểm tra hash trước khi yêu cầu chữ ký.</p>
    <div hidden={!advanced && step !== 3}><h2 className="text-lg font-semibold">Reviewer và thời gian xác minh</h2><p>Reviewer kiểm tra bằng chứng trước khi cột mốc được hoàn tất. Với Phase 3, reviewer khóa 100 mUSDC khi nhận; nếu không quyết định đúng hạn sẽ bị phạt 10 mUSDC mỗi lần quá hạn được xử lý. Không phải phí Creator trả khi tạo.</p><label className="block"><input type="checkbox" checked={phase3} disabled={!reviewerConfig || busy || hasSubmittedTransaction} onChange={e => setPhase3(e.target.checked)}/> Dự án Phase 3 · reviewer staking</label>
    {phase3 && <p className="break-all">Đánh giá và gửi lại bằng chứng: 48 giờ mỗi kỳ. Ngân sách reviewer: {formatUnits(reviewerBudget(milestones.length), 6)} mUSDC. Bước 1 tạo dự án; bước 2 approve; bước 3 đăng ký trên trang dự án; bước 4 kích hoạt sau khi đủ vốn và đăng ký được xác minh.</p>}
    </div><p hidden={!advanced && step !== 0} className="text-sm text-slate-500">Tên, định danh và mô tả dự án là thông tin bắt buộc.</p><div className="grid gap-4 sm:grid-cols-2">
      <div hidden={!advanced && step !== 0}><AdvancedDetails><Field label="Slug" value={slug} onChange={value => {setManualSlug(true);setSlug(value);}}/><p>Định danh được tạo từ tên dự án; có thể sửa trước khi tạo. Định danh trùng sẽ không tạo được dự án.</p></AdvancedDetails></div>
      <Field hidden={!advanced && step !== 0} label={advanced ? "Tiêu đề" : "Tên dự án"} value={title} onChange={setTitle} />
      {!phase3 && <Field hidden={!advanced && step !== 3} label={advanced ? "Reviewer address" : "Địa chỉ ví Reviewer"} value={reviewer} onChange={setReviewer} />}
      <Field hidden={!advanced && step !== 1} label={advanced ? "Goal (mUSDC)" : "Mục tiêu gọi vốn (mUSDC)"} monetary value={goal} onChange={setGoal} />
      <Field hidden={!advanced && step !== 1} label={advanced ? "Funding deadline (Unix seconds)" : "Hạn gọi vốn (Unix seconds)"} value={fundingDeadline} onChange={setFundingDeadline} />
      {!phase3 && <Field hidden={!advanced && step !== 3} label={advanced ? "Review period (seconds)" : "Thời gian đánh giá (seconds)"} value={reviewPeriod} onChange={setReviewPeriod} />}
      {!phase3 && <Field hidden={!advanced && step !== 3} label={advanced ? "Retry period (seconds)" : "Thời gian nộp lại (seconds)"} value={retryPeriod} onChange={setRetryPeriod} />}
      <Field hidden={!advanced && step !== 4} label={advanced ? "Metadata URI" : "Đường dẫn thông tin dự án (HTTPS / IPFS)"} value={metadataURI} onChange={setMetadataURI} />
    </div>
    <label hidden={!advanced && step !== 0} className="block text-sm font-medium">Mô tả dự án<textarea className={`${textField} mt-1 min-h-24`} value={description} onChange={event => setDescription(event.target.value)} /></label>
    <section hidden={!advanced && step !== 2} className="space-y-4">
      <h2 className="text-lg font-semibold">Cột mốc</h2><p>Phân bổ vốn theo mục tiêu và thời hạn nộp bằng chứng. Tổng phân bổ phải khớp mục tiêu gọi vốn.</p><p role="status">Tổng phân bổ: {allocationDisplay} mUSDC · Mục tiêu dự án: {goal} mUSDC</p><p role="status">Chênh lệch: {(() => {try {return formatUnits(parseTokenAmount(goal,UINT128_MAX)-milestones.reduce((sum,item)=>sum+parseTokenAmount(item.allocation,UINT128_MAX),0n),6)+' mUSDC';}catch{return 'Chưa hợp lệ';}})()} · Tổng phân bổ phải bằng mục tiêu trước khi tạo.</p>
      {milestones.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800">
        <Field label={advanced ? `Milestone ${index + 1}: allocation (mUSDC)` : `Milestone ${index + 1}: phân bổ (mUSDC)`} monetary value={item.allocation} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, allocation: value} : entry))} />
        <Field label={advanced ? "Submission deadline (Unix seconds)" : "Hạn nộp bằng chứng (Unix seconds)"} value={item.submissionDeadline} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, submissionDeadline: value} : entry))} />
        <div className="sm:col-span-2"><Field label="Tiêu chí hoàn thành" value={item.criteria} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, criteria: value} : entry))} /></div>
        <button type="button" disabled={milestones.length === 1 || busy || hasSubmittedTransaction} onClick={() => setMilestones(current => current.filter((_, i) => i !== index))} className="tl-action tl-action--destructive">Xóa milestone {index + 1}</button>
      </div>)}
      <button type="button" disabled={busy || hasSubmittedTransaction} className="tl-action tl-action--secondary text-sm text-teal-700" onClick={() => setMilestones(current => [...current, {allocation: '', submissionDeadline: '', criteria: ''}])}>+ Thêm milestone</button>
    </section>
    <div hidden={!advanced && step !== 4}><ActionExplanation task="Tạo dự án và hợp đồng giữ vốn riêng." money="Không chuyển mUSDC vào dự án ở bước tạo. Ví trả phí gas để tạo hợp đồng." next={phase3 ? "Thiết lập ngân sách reviewer trên trang dự án, huy động đủ vốn rồi kích hoạt; mỗi bước cần xác nhận riêng." : "Huy động đủ vốn rồi kích hoạt dự án; đóng góp là giao dịch riêng."}/><BeginnerTooltip term="Escrow"/><AdvancedDetails><p className="break-all">Hợp đồng Registry: {config.registryAddress} · Ví: {identity.account ?? 'Chưa kết nối'}</p><p>Mạng: {chainLabel(config.chainId)} · Chain ID: {config.chainId} · Method: createProject · Native value: 0 wei</p><p>Mục tiêu raw: {(() => {try{return parseTokenAmount(goal,UINT128_MAX).toString();}catch{return 'Chưa hợp lệ';}})()}</p><pre>{JSON.stringify(unsentFields,null,2)}</pre></AdvancedDetails><section className="guided-card" aria-label="Tóm tắt dự án"><h2>Kiểm tra trước khi tới ví</h2><dl><dt>Dự án</dt><dd>{title || 'Chưa có tên'}</dd><dt>Mục tiêu gọi vốn</dt><dd>{goal} mUSDC · {milestones.length} milestone</dd><dt>Hạn gọi vốn</dt><dd>{fundingDeadline && Number.isFinite(Number(fundingDeadline)) ? new Date(Number(fundingDeadline) * 1000).toLocaleString('vi-VN') : 'Chưa chọn'}</dd><dt>Reviewer</dt><dd className="break-all">{phase3 ? 'Reviewer staking · 48 giờ đánh giá / nộp lại' : reviewer || 'Chưa chọn'}</dd><dt>Ngân sách reviewer</dt><dd>{phase3 ? `${formatUnits(reviewerBudget(milestones.length), 6)} mUSDC · tách biệt vốn dự án` : 'Theo thiết lập reviewer của dự án'}</dd></dl><p>Bước này cần 1 giao dịch tạo dự án. {phase3 && 'Sau đó, trên trang dự án: approve token, đăng ký reviewer, rồi kích hoạt khi đủ vốn và đăng ký được xác minh. Mỗi thao tác yêu cầu xác nhận riêng.'} Kiểm tra thông tin lưu trữ trước khi tiếp tục.</p></section>
    {config.chainId === SEPOLIA_CHAIN_ID && <PublicMetadataUpload metadata={metadata} onVerified={setMetadataURI} disabled={busy || hasSubmittedTransaction} />}
    <div className="flex flex-wrap gap-3">
      <button className="tl-action tl-action--secondary rounded-lg border border-slate-300 px-4 py-2" onClick={downloadMetadata}>Tải file metadata</button>
      {import.meta.env.DEV && config.chainId === ANVIL_CHAIN_ID && <button className="tl-action tl-action--secondary rounded-lg border border-teal-600 px-4 py-2 text-teal-700 disabled:opacity-50" disabled={uploadingMetadata || busy} onClick={() => void uploadLocalMetadata()}>{uploadingMetadata ? 'Đang lưu…' : 'Lưu metadata local và kiểm tra hash'}</button>}
      <button className="tl-action tl-action--primary rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || hasSubmittedTransaction || !draftAccepted || ownerMismatch || !identity.account || identity.chainId !== config.chainId} onClick={() => void submit()}>{busy ? 'Đang xử lý…' : hasSubmittedTransaction ? 'Đã gửi giao dịch' : 'Kiểm tra và tạo dự án'}</button>
    </div>
    </div>
    {!advanced && <div className="flex justify-between gap-3"><button className="tl-action tl-action--secondary min-h-11 rounded-lg border px-4" disabled={step === 0} onClick={() => setStep(value => value - 1)}>Quay lại</button>{step < 4 && <button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-600 px-4 text-white" onClick={() => setStep(value => value + 1)}>Tiếp tục</button>}</div>}
    {tx.hash && <p className="break-all text-sm">Transaction: {config.chainId === SEPOLIA_CHAIN_ID
      ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash} · {tx.phase}</p>}
    {hasSubmittedTransaction && !createdId && <p className="text-sm text-amber-700">Giao dịch đã được gửi. Nếu chưa thấy dự án được xác minh, hãy kiểm tra hash và trạng thái trên chain trước khi thử tạo lại slug này. {submittedId && <Link className="tl-action tl-action--secondary tl-link tl-link--action break-all" to={`/sepolia/projects/${submittedId}`}>Mở project ID dự kiến</Link>}</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {createdId && phase3 && <p>Chỉ bước tạo Registry đã hoàn tất. Mở dự án để approve và đăng ký reviewer; chưa được đăng ký hoặc kích hoạt.</p>}
    {createdId && <p className="text-sm text-emerald-700">Đã xác minh dự án: <Link className="tl-action tl-action--inline tl-link tl-link--inline break-all" to={`/sepolia/projects/${createdId}`}>{createdId}</Link></p>}
    </div>
  </main>;
}

function Field({label, value, onChange, hidden = false, monetary = false}: {label: string; value: string; onChange: (value: string) => void; hidden?: boolean; monetary?: boolean}) {
  const {advanced} = useGuidedMode();
  const errorId = useId();
  const amountError = monetary ? tokenAmountError(value,UINT128_MAX) : undefined;
  const deadlineError = /deadline.*Unix|deadline.*seconds|Hạn.*Unix/i.test(label) && value && (!/^\d+$/.test(value) || Number(value) <= Date.now()/1000) ? 'Thời hạn không hợp lệ hoặc đã hết hạn. Chọn thời hạn mới trước khi tạo.' : undefined;
  const deadline = !advanced && /deadline.*Unix|deadline.*seconds|Hạn.*Unix/i.test(label);
  if (!advanced && /Thời gian.*seconds/.test(label)) {
    return <label hidden={hidden} className="block text-sm font-medium">{label.replace(' (seconds)', '')} · giờ<input type="number" min="0" className={`${textField} mt-1`} value={value ? Number(value) / 3600 : ''} onChange={event => onChange(event.target.value ? String(Number(event.target.value) * 3600) : '')}/></label>;
  }
  if (deadline) {
    let display = '';
    if (value && Number.isFinite(Number(value))) {
      const date = new Date(Number(value) * 1000);
      if (Number.isFinite(date.getTime())) display = new Date(date.getTime() - date.getTimezoneOffset()*60000).toISOString().slice(0,16);
    }
    return <label hidden={hidden} className="block text-sm font-medium">{label.replace(/\s*\(.*\)/, '')} · giờ địa phương<input type="datetime-local" aria-invalid={!!deadlineError} aria-describedby={deadlineError ? errorId : undefined} className={`${textField} mt-1`} value={display} onChange={event => onChange(event.target.value ? String(Math.floor(new Date(event.target.value).getTime()/1000)) : '')}/>{deadlineError && <span id={errorId} role="alert">{deadlineError}</span>}</label>;
  }
  return <label hidden={hidden} className="block text-sm font-medium">{label}<input className={`${textField} mt-1`} value={value} aria-label={label} inputMode={monetary ? 'decimal' : undefined} aria-invalid={!!(amountError || deadlineError)} aria-describedby={amountError || deadlineError ? errorId : undefined} onChange={event => onChange(event.target.value)} />{(amountError || deadlineError) && <span id={errorId} role="alert" className="block text-sm text-rose-700">{amountError || deadlineError}</span>}</label>;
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
      <button type="button" className="tl-action tl-action--utility tl-action--refresh text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching} onClick={() => {acknowledgeExternalWalletRequest(); setRefreshKey(key => key + 1);}}><ActionIcon kind="refresh"/>Đọc lại ví</button></div>
    {selectedProvider.current?.isMetaMask && !diagnostic?.account && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching || !selectedProvider.current} onClick={() => void connect()}>{connecting ? 'Đang kết nối…' : 'Kết nối MetaMask'}</button>}
    {!advanced && <p>{diagnostic?.account ? `Ví ${diagnostic.account.slice(0,6)}…${diagnostic.account.slice(-4)}` : 'Chưa kết nối ví'} · {matched ? chainLabel(expectedChainId) : 'Kiểm tra mạng của ví trước khi tạo dự án'}</p>}
    <details hidden={!advanced} open={advanced}><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật ví</summary><p>Expected chain ID: {expectedChainId}</p>
    <p>Detected chain ID: {checking ? 'Đang đọc…' : diagnostic?.detectedChainId ?? 'Chưa đọc được'}</p>
    <p>Detected account: {diagnostic?.account ?? 'Chưa cấp quyền / chưa đọc được'}</p>
    <p>Provider: {diagnostic ? `${diagnostic.providerLabel} (${diagnostic.providerSource})` : 'Chưa xác định'}</p>
    <p>Provider candidates: {diagnostic?.candidateCount ?? 'Chưa đọc được'}{diagnostic?.providerUuid ? ` · EIP-6963 UUID: ${diagnostic.providerUuid}` : ''}</p>
    {connectionDiagnostic && <p>{connectionDiagnostic}</p>}<p>Provider connection: {diagnostic?.connected === undefined ? 'Không có tín hiệu isConnected()' : diagnostic.connected ? 'Đã kết nối' : 'Chưa kết nối'}</p></details>
    {!matched && expectedChainId === ANVIL_CHAIN_ID && rpcUrl && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchAnvil()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu MetaMask chuyển sang Anvil local'}</button>}
    {!matched && (advanced || diagnostic) && expectedChainId === SEPOLIA_CHAIN_ID && <button type="button" className="tl-action tl-action--wallet mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchSepolia()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu provider chuyển sang Sepolia'}</button>}
    {diagnostic && <p className={matched ? 'text-emerald-700' : 'text-rose-700'}>{matched ? 'Chain khớp cấu hình; chưa có giao dịch nào được gửi.' : 'Chain của provider ứng dụng đang dùng chưa khớp; chưa gửi giao dịch.'}</p>}
    {error && (!advanced && error.includes("Tab không có ví EIP-1193") ? <p role="status">Mở trang bằng trình duyệt có ví để tạo dự án. Bạn vẫn có thể chuẩn bị thông tin trước khi kết nối.</p> : <p role="alert" className="text-rose-700">{error}</p>)}
  </section>;
}
