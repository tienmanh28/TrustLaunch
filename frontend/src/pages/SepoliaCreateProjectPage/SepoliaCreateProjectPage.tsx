import {PublicMetadataUpload} from './PublicMetadataUpload';
import {useEffect, useMemo, useRef, useState} from 'react';
import {createWalletClient, custom, getAddress, isAddress, parseUnits, type Address} from 'viem';
import {Link} from 'react-router-dom';
import {ANVIL_CHAIN_ID, chainForId, chainLabel, explorerTransaction, readReviewerConfig, readRegistryConfig, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, prepareProjectMetadata, projectIdFor, type ProjectMetadata} from '../../blockchain/registry';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {coordinatorAbi} from '../../blockchain/coordinatorAbi';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readableError} from '../../blockchain/transactions';
import {inspectSelectedWallet, selectWalletProvider, switchSelectedProviderToAnvil, switchSelectedProviderToSepolia, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import type {TransactionUpdate} from '../../blockchain/types';

const textField = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

export function SepoliaCreateProjectPage() {
  const reviewerConfig = useMemo(() => readReviewerConfig(), []);
  const [phase3, setPhase3] = useState(false);
  const config = useMemo(() => readRegistryConfig(), []);
  const gateway = useMemo(() => config ? new RegistryGateway(config) : null, [config]);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [reviewer, setReviewer] = useState('');
  const [goal, setGoal] = useState('1000');
  const [fundingDeadline, setFundingDeadline] = useState('');
  const [reviewPeriod, setReviewPeriod] = useState('172800');
  const [retryPeriod, setRetryPeriod] = useState('259200');
  const [milestones, setMilestones] = useState([
    {allocation: '400', submissionDeadline: '', criteria: ''},
    {allocation: '600', submissionDeadline: '', criteria: ''},
  ]);
  const [metadataURI, setMetadataURI] = useState('');
  const [uploadingMetadata, setUploadingMetadata] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tx, setTx] = useState<TransactionUpdate>({phase: 'idle'});
  const [createdId, setCreatedId] = useState('');
  const [submittedId, setSubmittedId] = useState('');
  const hasSubmittedTransaction = Boolean(tx.hash && (tx.phase === 'pending' || tx.phase === 'confirmation_unknown' || tx.phase === 'confirmed'));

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
    if (hasSubmittedTransaction) return;
    setError('');
    setCreatedId('');
    setSubmittedId('');
    setTx({phase: 'idle'});
    setBusy(true);
    try {
      const selected = await selectWalletProvider(config.chainId);
      const wallet = createWalletClient({chain: chainForId(config.chainId), transport: custom(selected.provider)});
      const [account] = await wallet.requestAddresses();
      if (!account) throw new Error('Ví không trả về địa chỉ.');
      const chainId = await wallet.getChainId();
      if (chainId !== config.chainId) throw new Error(`Provider ${selected.label} trả chain ${chainId}; ứng dụng yêu cầu ${config.chainId} (${chainLabel(config.chainId)}). Chưa gửi giao dịch.`);
      if (phase3 && !reviewerConfig) throw new Error('Phase 3 chưa được cấu hình.');
      if (phase3) {
        const verified = await new ReviewerGateway(reviewerConfig!).read(account);
        const periods = await Promise.all(['REVIEW_PERIOD', 'RETRY_PERIOD'].map(functionName => gateway.publicClient.readContract({address: reviewerConfig!.coordinatorAddress, abi: coordinatorAbi, functionName, blockNumber: verified.blockNumber} as never)));
        if (periods.some(value => value !== 172800n)) throw new Error('Review/retry Coordinator không khớp policy 48 giờ.');
      }
      const chosenReviewer = phase3 ? reviewerConfig!.coordinatorAddress : reviewer;
      if (!isAddress(chosenReviewer)) throw new Error('Địa chỉ reviewer không hợp lệ.');
      const currentBlock = await gateway.publicClient.getBlock();
      const input = buildRegistryCreateInput(account as Address, {
        slug, reviewer: getAddress(chosenReviewer), fundingGoal: parseUnits(goal, 6),
        fundingDeadline: BigInt(fundingDeadline), reviewPeriod: phase3 ? 172800n : BigInt(reviewPeriod), retryPeriod: phase3 ? 172800n : BigInt(retryPeriod),
        milestones: milestones.map(item => ({allocation: parseUnits(item.allocation, 6), submissionDeadline: BigInt(item.submissionDeadline)})),
      }, metadata(), metadataURI.trim(), currentBlock.timestamp);
      const fetched = await fetchVerifiedProjectMetadata(input.metadataURI, input.metadataHash, config.chainId === ANVIL_CHAIN_ID);
      if (fetched.metadata.milestones.length !== input.milestones.length) throw new Error('Metadata không khớp milestone.');
      const expectedId = projectIdFor(account, input.slug);
      const details = `Chain: ${chainLabel(config.chainId)} (${config.chainId})\nCreator: ${account}\nRegistry: ${config.registryAddress}\nToken: ${config.mockUSDCAddress}\nProject ID dự kiến: ${expectedId}\nReviewer: ${input.reviewer}\nGoal: ${goal} mUSDC\nFunding deadline: ${input.fundingDeadline}\nReview period: ${input.reviewPeriod} giây\nRetry period: ${input.retryPeriod} giây\nMilestones:\n${input.milestones.map((item, index) => `  ${index + 1}. ${item.allocation} raw @ ${item.submissionDeadline}\n     Criteria: ${fetched.metadata.milestones[index].criteria}\n     Criteria hash: ${item.criteriaHash}`).join('\n')}\nMetadata: ${input.metadataURI}\nHash: ${input.metadataHash}\nTransaction value: 0 ETH\n\nXác nhận các điều khoản trước khi ví yêu cầu ký?`;
      if (!window.confirm(details)) return;
      setSubmittedId(expectedId);
      const result = await gateway.createProject(account, input, setTx, selected.provider);
      setCreatedId(result.project.projectId);
    } catch (cause) { setError(readableError(cause)); }
    finally { setBusy(false); }
  };

  if (!config) return <main className="mx-auto max-w-3xl px-4 py-10"><h1 className="text-2xl font-bold">Tạo dự án on-chain</h1><p className="mt-4">Registry chưa được cấu hình. Cần deployment thật trước khi tạo dự án.</p></main>;

  return <main className="mx-auto max-w-3xl min-w-0 space-y-5 break-words px-4 py-10">
    <Link className="text-sm text-teal-700 hover:underline" to="/sepolia/projects">← Danh sách {chainLabel(config.chainId)}</Link>
    <h1 className="text-2xl font-bold">Tạo dự án · {chainLabel(config.chainId)}</h1>
    <WalletDiagnostics expectedChainId={config.chainId} rpcUrl={config.rpcUrl} />
    <p className="text-sm text-slate-600">Dự án mới sẽ có escrow riêng. Hãy tải file metadata, lưu ở một URL HTTPS hoặc IPFS có thể truy cập, rồi dán URI ở dưới. Trên Anvil local có thể dùng URL localhost. Ứng dụng đọc lại đúng byte và kiểm tra hash trước khi yêu cầu chữ ký.</p>
    <label className="block"><input type="checkbox" checked={phase3} disabled={!reviewerConfig || busy || hasSubmittedTransaction} onChange={e => setPhase3(e.target.checked)}/> Dự án Phase 3 · reviewer staking</label>
    {phase3 && <p className="break-all">Reviewer = Coordinator {reviewerConfig?.coordinatorAddress}. Review/retry cố định 48 giờ. Ngân sách reviewer: {milestones.length * 20} mUSDC. Bước 1 tạo dự án; bước 2 approve; bước 3 đăng ký trên trang dự án; bước 4 kích hoạt sau khi đủ vốn và đăng ký được xác minh.</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Slug" value={slug} onChange={setSlug} />
      <Field label="Tiêu đề" value={title} onChange={setTitle} />
      {!phase3 && <Field label="Reviewer address" value={reviewer} onChange={setReviewer} />}
      <Field label="Goal (mUSDC)" value={goal} onChange={setGoal} />
      <Field label="Funding deadline (Unix seconds)" value={fundingDeadline} onChange={setFundingDeadline} />
      {!phase3 && <Field label="Review period (seconds)" value={reviewPeriod} onChange={setReviewPeriod} />}
      {!phase3 && <Field label="Retry period (seconds)" value={retryPeriod} onChange={setRetryPeriod} />}
      <Field label="Metadata URI" value={metadataURI} onChange={setMetadataURI} />
    </div>
    <label className="block text-sm font-medium">Mô tả dự án<textarea className={`${textField} mt-1 min-h-24`} value={description} onChange={event => setDescription(event.target.value)} /></label>
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Milestones</h2>
      {milestones.map((item, index) => <div key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2 dark:border-slate-800">
        <Field label={`Milestone ${index + 1}: allocation (mUSDC)`} value={item.allocation} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, allocation: value} : entry))} />
        <Field label="Submission deadline (Unix seconds)" value={item.submissionDeadline} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, submissionDeadline: value} : entry))} />
        <div className="sm:col-span-2"><Field label="Tiêu chí hoàn thành" value={item.criteria} onChange={value => setMilestones(current => current.map((entry, i) => i === index ? {...entry, criteria: value} : entry))} /></div>
      </div>)}
      <button className="text-sm text-teal-700 hover:underline" onClick={() => setMilestones(current => [...current, {allocation: '', submissionDeadline: '', criteria: ''}])}>+ Thêm milestone</button>
    </section>
    {config.chainId === SEPOLIA_CHAIN_ID && <PublicMetadataUpload metadata={metadata} onVerified={setMetadataURI} disabled={busy || hasSubmittedTransaction} />}
    <div className="flex flex-wrap gap-3">
      <button className="rounded-lg border border-slate-300 px-4 py-2" onClick={downloadMetadata}>Tải file metadata</button>
      {import.meta.env.DEV && config.chainId === ANVIL_CHAIN_ID && <button className="rounded-lg border border-teal-600 px-4 py-2 text-teal-700 disabled:opacity-50" disabled={uploadingMetadata || busy} onClick={() => void uploadLocalMetadata()}>{uploadingMetadata ? 'Đang lưu…' : 'Lưu metadata local và kiểm tra hash'}</button>}
      <button className="rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || hasSubmittedTransaction} onClick={() => void submit()}>{busy ? 'Đang xử lý…' : hasSubmittedTransaction ? 'Đã gửi giao dịch' : 'Kiểm tra và tạo dự án'}</button>
    </div>
    {tx.hash && <p className="break-all text-sm">Transaction: {config.chainId === SEPOLIA_CHAIN_ID
      ? <a className="text-teal-700 underline" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash} · {tx.phase}</p>}
    {hasSubmittedTransaction && !createdId && <p className="text-sm text-amber-700">Giao dịch đã được gửi. Nếu chưa thấy dự án được xác minh, hãy kiểm tra hash và trạng thái trên chain trước khi thử tạo lại slug này. {submittedId && <Link className="break-all underline" to={`/sepolia/projects/${submittedId}`}>Mở project ID dự kiến</Link>}</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {createdId && phase3 && <p>Chỉ bước tạo Registry đã hoàn tất. Mở dự án để approve và đăng ký reviewer; chưa được đăng ký hoặc kích hoạt.</p>}
    {createdId && <p className="text-sm text-emerald-700">Đã xác minh dự án: <Link className="break-all underline" to={`/sepolia/projects/${createdId}`}>{createdId}</Link></p>}
  </main>;
}

function Field({label, value, onChange}: {label: string; value: string; onChange: (value: string) => void}) {
  return <label className="block text-sm font-medium">{label}<input className={`${textField} mt-1`} value={value} onChange={event => onChange(event.target.value)} /></label>;
}

function WalletDiagnostics({expectedChainId, rpcUrl}: {expectedChainId: number; rpcUrl?: string}) {
  const [diagnostic, setDiagnostic] = useState<WalletDiagnostic>();
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const selectedProvider = useRef<Awaited<ReturnType<typeof selectWalletProvider>> | undefined>(undefined);
  const connectingRef = useRef(false);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let provider: Awaited<ReturnType<typeof selectWalletProvider>>['provider'] | undefined;
    const refresh = () => { if (!connectingRef.current) setRefreshKey(key => key + 1); };
    setChecking(true);
    void inspectSelectedWallet(expectedChainId).then(result => {
      if (cancelled) return;
      selectedProvider.current = result.selected;
      provider = result.selected.provider;
      setDiagnostic(result.diagnostic);
      setError('');
      provider.on?.('chainChanged', refresh);
      provider.on?.('accountsChanged', refresh);
    }).catch(cause => {
      if (!cancelled) { selectedProvider.current = undefined; setDiagnostic(undefined); setError(readableError(cause)); }
    }).finally(() => { if (!cancelled) setChecking(false); });
    return () => {
      cancelled = true;
      provider?.removeListener?.('chainChanged', refresh);
      provider?.removeListener?.('accountsChanged', refresh);
    };
  }, [expectedChainId, refreshKey]);

  const connect = async () => {
    const selected = selectedProvider.current;
    if (!selected?.isMetaMask || diagnostic?.account || checking || switching || connectingRef.current) return;
    connectingRef.current = true;
    setConnecting(true);
    setError('');
    try {
      const result = await reconnectWallet(async () => selected, expectedChainId, {
        onDiagnostic: state => {
          if (state.error) setError(state.error.code === 4001
            ? 'Bạn đã từ chối yêu cầu kết nối MetaMask.' : state.error.message);
        },
      });
      setDiagnostic(result.diagnostic);
    } catch { /* Shared reconnect diagnostics supply the wallet error, including plain provider rejections. */ }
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
    <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Chẩn đoán ví đang dùng trong ứng dụng</h2>
      <button type="button" className="text-teal-700 underline disabled:opacity-50" disabled={connecting || checking || switching} onClick={() => setRefreshKey(key => key + 1)}>Đọc lại ví</button></div>
    {selectedProvider.current?.isMetaMask && !diagnostic?.account && <button type="button" className="mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={connecting || checking || switching || !selectedProvider.current} onClick={() => void connect()}>{connecting ? 'Đang kết nối…' : 'Kết nối MetaMask'}</button>}
    <p>Expected chain ID: {expectedChainId}</p>
    <p>Detected chain ID: {checking ? 'Đang đọc…' : diagnostic?.detectedChainId ?? 'Chưa đọc được'}</p>
    <p>Detected account: {diagnostic?.account ?? 'Chưa cấp quyền / chưa đọc được'}</p>
    <p>Provider: {diagnostic ? `${diagnostic.providerLabel} (${diagnostic.providerSource})` : 'Chưa xác định'}</p>
    <p>Provider candidates: {diagnostic?.candidateCount ?? 'Chưa đọc được'}{diagnostic?.providerUuid ? ` · EIP-6963 UUID: ${diagnostic.providerUuid}` : ''}</p>
    <p>Provider connection: {diagnostic?.connected === undefined ? 'Không có tín hiệu isConnected()' : diagnostic.connected ? 'Đã kết nối' : 'Chưa kết nối'}</p>
    {!matched && expectedChainId === ANVIL_CHAIN_ID && rpcUrl && <button type="button" className="mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchAnvil()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu MetaMask chuyển sang Anvil local'}</button>}
    {!matched && expectedChainId === SEPOLIA_CHAIN_ID && <button type="button" className="mt-2 rounded-lg border border-teal-600 px-3 py-2 text-teal-700 disabled:opacity-50" disabled={switching || checking || connecting} onClick={() => void switchSepolia()}>{switching ? 'Đang yêu cầu ví…' : 'Yêu cầu provider chuyển sang Sepolia'}</button>}
    {diagnostic && <p className={matched ? 'text-emerald-700' : 'text-rose-700'}>{matched ? 'Chain khớp cấu hình; chưa có giao dịch nào được gửi.' : 'Chain của provider ứng dụng đang dùng chưa khớp; chưa gửi giao dịch.'}</p>}
    {error && <p role="alert" className="text-rose-700">{error}</p>}
  </section>;
}
