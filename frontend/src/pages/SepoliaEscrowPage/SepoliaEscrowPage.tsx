import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {formatEther, formatUnits, keccak256, parseUnits, toBytes, type Address, type Hash} from 'viem';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {Input} from '../../components/ui/Input';
import {Textarea} from '../../components/ui/Textarea';
import {ANVIL_CHAIN_ID, chainLabel, explorerAddress, explorerTransaction, readOnchainConfig, SEPOLIA_CHAIN_ID, type OnchainConfig} from '../../blockchain/config';
import {SepoliaGateway, WalletUnavailableError, type ContractAction} from '../../blockchain/gateway';
import {fundingActionAvailability, milestoneActionAvailability} from '../../blockchain/actionAvailability';
import type {OnchainEventPage} from '../../blockchain/eventHistory';
import {contributionStep, isUserRejected, readableError} from '../../blockchain/transactions';
import type {OnchainEvent, OnchainSnapshot, TransactionPhase, TransactionUpdate} from '../../blockchain/types';
import {truncateAddress} from '../../utils/format';

const PROJECT_STATES = ['Funding', 'Active', 'Refundable', 'Completed'];
const MILESTONE_STATES = ['Pending', 'In progress', 'Submitted', 'Approved', 'Rejected', 'Released', 'Failed'];
const MAX_EMPTY_EVENT_PAGES_PER_SEARCH = 12;

function token(value: bigint): string {
  return Number(formatUnits(value, 6)).toLocaleString('vi-VN', {maximumFractionDigits: 6});
}

function date(timestamp: bigint): string {
  if (timestamp === 0n) return '—';
  return new Date(Number(timestamp) * 1000).toLocaleString('vi-VN');
}

function phaseText(phase: TransactionPhase): string {
  return {
    idle: 'Sẵn sàng',
    wallet_unavailable: 'Ví không khả dụng trong tab này',
    wrong_network: 'Sai mạng',
    awaiting_signature: 'Đang chờ ký trong ví',
    pending: 'Đã gửi, đang chờ xác nhận',
    confirmation_unknown: 'Chưa xác định kết quả · kiểm tra explorer',
    confirmed: 'Đã xác nhận on-chain',
    user_rejected: 'Người dùng đã từ chối ký',
    reverted: 'Giao dịch thất bại',
  }[phase];
}

export function SepoliaEscrowPage({projectConfig}: {projectConfig?: OnchainConfig}) {
  const config = useMemo(() => projectConfig ?? readOnchainConfig(), [projectConfig]);
  const gateway = useMemo(() => config ? new SepoliaGateway(config) : null, [config]);
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [snapshot, setSnapshot] = useState<OnchainSnapshot>();
  const [history, setHistory] = useState<OnchainEventPage & {snapshotBlock: bigint}>();
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyRetry, setHistoryRetry] = useState(0);
  const historyRequest = useRef(0);
  const snapshotRequest = useRef(0);
  const [loading, setLoading] = useState(Boolean(config));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tx, setTx] = useState<TransactionUpdate>({phase: 'idle'});
  const [contributionAmount, setContributionAmount] = useState('100');
  const [evidenceURI, setEvidenceURI] = useState('');
  const [evidenceContent, setEvidenceContent] = useState('');

  const refresh = useCallback(async (selectedAccount?: Address) => {
    if (!gateway) return;
    const request = ++snapshotRequest.current;
    setLoading(true);
    setError('');
    setSnapshot(undefined);
    try {
      const next = await gateway.read(selectedAccount);
      if (request === snapshotRequest.current) setSnapshot(next);
    } catch (cause) {
      if (request === snapshotRequest.current) setError(readableError(cause));
    } finally {
      if (request === snapshotRequest.current) setLoading(false);
    }
  }, [gateway]);

  const snapshotBlock = snapshot?.blockNumber;
  useEffect(() => {
    if (!gateway || snapshotBlock === undefined) return;
    const request = ++historyRequest.current;
    setHistory(undefined);
    setHistoryError('');
    setHistoryLoading(true);
    void gateway.readEvents(snapshotBlock)
      .then(page => {
        if (request === historyRequest.current) setHistory({...page, snapshotBlock});
      })
      .catch(cause => {
        if (request === historyRequest.current) setHistoryError(readableError(cause));
      })
      .finally(() => {
        if (request === historyRequest.current) setHistoryLoading(false);
      });
    return () => { historyRequest.current += 1; };
  }, [gateway, snapshotBlock, historyRetry]);

  const loadOlderEvents = async () => {
    if (!gateway || snapshotBlock === undefined || history?.snapshotBlock !== snapshotBlock
      || history.nextToBlock === undefined || historyLoading) return;
    const nextToBlock = history.nextToBlock;
    const request = ++historyRequest.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      let cursor: bigint | undefined = nextToBlock;
      let page: OnchainEventPage | undefined;
      // Public RPCs limit log ranges. Skip empty bounded pages in one click so
      // an old project does not require repeated manual paging to find activity.
      for (let read = 0; read < MAX_EMPTY_EVENT_PAGES_PER_SEARCH && cursor !== undefined; read += 1) {
        page = await gateway.readEvents(snapshotBlock, cursor);
        cursor = page.nextToBlock;
        if (page.events.length > 0) break;
      }
      if (request === historyRequest.current) {
        setHistory(current => current?.snapshotBlock === snapshotBlock && current.nextToBlock === nextToBlock
          && page
          ? {...current, fromBlock: page.fromBlock, nextToBlock: cursor, events: [...current.events, ...page.events]}
          : current);
      }
    } catch (cause) {
      if (request === historyRequest.current) setHistoryError(readableError(cause));
    } finally {
      if (request === historyRequest.current) setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (!gateway) return;
    let cancelled = false;
    void gateway.authorizedAccount()
      .then(async wallet => {
        if (cancelled) return;
        setAccount(wallet.account);
        setChainId(wallet.chainId);
        await refresh(wallet.account);
      })
      .catch(cause => {
        if (!cancelled) setError(readableError(cause));
      });
    return () => { cancelled = true; };
  }, [gateway, refresh]);

  useEffect(() => {
    if (!window.ethereum) return;
    const handleAccounts = (accounts: unknown) => {
      const next = Array.isArray(accounts) && typeof accounts[0] === 'string'
        ? accounts[0] as Address
        : undefined;
      setAccount(next);
      void refresh(next);
    };
    const handleChain = (value: unknown) => {
      const next = typeof value === 'string' ? Number.parseInt(value, 16) : undefined;
      setChainId(next);
      if (next === config?.chainId) void refresh(account);
    };
    window.ethereum.on?.('accountsChanged', handleAccounts);
    window.ethereum.on?.('chainChanged', handleChain);
    return () => {
      window.ethereum?.removeListener?.('accountsChanged', handleAccounts);
      window.ethereum?.removeListener?.('chainChanged', handleChain);
    };
  }, [account, config?.chainId, refresh]);

  const connect = async () => {
    if (!gateway) return;
    setError('');
    setTx({phase: 'idle'});
    try {
      if (!window.ethereum) throw new WalletUnavailableError();
      setTx({phase: 'awaiting_signature'});
      const wallet = await gateway.connect();
      setAccount(wallet.account);
      setChainId(wallet.chainId);
      setTx({phase: wallet.chainId === config?.chainId ? 'idle' : 'wrong_network'});
      await refresh(wallet.account);
    } catch (cause) {
      setTx({phase: cause instanceof WalletUnavailableError ? 'wallet_unavailable' : isUserRejected(cause) ? 'user_rejected' : 'reverted'});
      setError(readableError(cause));
    }
  };

  const switchNetwork = async () => {
    if (!gateway) return;
    setError('');
    try {
      await gateway.switchToConfiguredChain();
      setChainId(config!.chainId);
      await refresh(account);
    } catch (cause) {
      setError(readableError(cause));
    }
  };

  const execute = async (action: ContractAction) => {
    if (!gateway || !account) return;
    setBusy(true);
    setError('');
    setTx({phase: 'idle'});
    try {
      await gateway.execute(account, action, setTx);
      await refresh(account);
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!config || !gateway) {
    return (
      <main className="max-w-4xl mx-auto px-4 py-12">
        <ModeBanner />
        <div className="mt-8 rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950">
          <h1 className="text-xl font-bold">Sepolia chưa được cấu hình</h1>
          <p className="mt-2 text-sm leading-6">
            Frontend không sử dụng địa chỉ giả. Hãy deploy contract thật rồi đặt
            {' '}<code>VITE_SEPOLIA_MOCK_USDC_ADDRESS</code>, <code>VITE_SEPOLIA_ESCROW_ADDRESS</code>
            {' '}và <code>VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK</code>
            {' '}trong <code>frontend/.env.local</code>.
          </p>
        </div>
      </main>
    );
  }

  const correctNetwork = chainId === config.chainId;
  const currentMilestone = snapshot?.milestones[Number(snapshot.currentMilestoneId)];
  let requestedAmount = 0n;
  try { requestedAmount = parseUnits(contributionAmount || '0', 6); } catch { requestedAmount = 0n; }
  const nextContributionStep = snapshot ? contributionStep(snapshot.accountAllowance, requestedAmount) : 'approve';
  const isCreator = Boolean(account && snapshot && account.toLowerCase() === snapshot.creator.toLowerCase());
  const isReviewer = Boolean(account && snapshot && account.toLowerCase() === snapshot.reviewer.toLowerCase());
  const milestoneActions = snapshot ? milestoneActionAvailability(snapshot, isCreator, isReviewer) : undefined;
  const actionDisabled = !account || !correctNetwork || busy || loading || !snapshot
    || snapshot.account?.toLowerCase() !== account.toLowerCase();
  const fundingActions = snapshot ? fundingActionAvailability(snapshot) : undefined;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <ModeBanner chainId={config.chainId} />

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Phase 1 Escrow · {chainLabel(config.chainId)}</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Mọi số dư và trạng thái bên dưới được đọc trực tiếp từ contract, không dùng localStorage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!account && <Button onClick={connect} leftIcon={<Wallet className="h-4 w-4" />}>Kết nối ví thật</Button>}
            {account && !correctNetwork && <Button onClick={switchNetwork}>Chuyển sang {chainLabel(config.chainId)}</Button>}
            <Button variant="outline" onClick={() => refresh(account)} isLoading={loading} leftIcon={<RefreshCw className="h-4 w-4" />}>Đọc lại từ chain</Button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          <Info label="Wallet" value={account ? truncateAddress(account, 8, 6) : 'Chưa kết nối'} />
          <Info label="Network" value={chainId ? `${chainId}${correctNetwork ? ` · ${chainLabel(config.chainId)}` : ' · Sai mạng'}` : 'Chưa xác định'} danger={Boolean(chainId && !correctNetwork)} />
          <Info label="Transaction" value={phaseText(tx.phase)} danger={tx.phase === 'reverted' || tx.phase === 'user_rejected' || tx.phase === 'wrong_network' || tx.phase === 'wallet_unavailable'} />
        </div>
        {tx.hash && config.chainId === SEPOLIA_CHAIN_ID && (
          <a className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:underline" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">
            Xem transaction thật <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        {tx.hash && config.chainId !== SEPOLIA_CHAIN_ID && <p className="mt-3 break-all text-xs">Local transaction: {tx.hash}</p>}
        {error && <div className="mt-4 flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="h-5 w-5 shrink-0" />{error}</div>}
      </section>

      {loading && !snapshot ? (
        <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-teal-600" /></div>
      ) : snapshot && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Snapshot block" value={snapshot.blockNumber.toString()} />
            <Metric label="Project state" value={PROJECT_STATES[snapshot.projectState] ?? `Unknown (${snapshot.projectState})`} />
            <Metric label="Đã góp / Goal" value={`${token(snapshot.totalContributed)} / ${token(snapshot.fundingGoal)} mUSDC`} />
            <Metric label="Đã credit creator" value={`${token(snapshot.totalReleaseCredited)} mUSDC`} />
            <Metric label="Refund pool còn lại" value={`${token(snapshot.remainingRefundPool)} mUSDC`} />
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <Panel title="Contract và vai trò">
              <AddressRow label="MockUSDC" address={config.mockUSDCAddress} chainId={config.chainId} />
              <AddressRow label="Escrow" address={config.escrowAddress} chainId={config.chainId} />
              <AddressRow label="Creator" address={snapshot.creator} active={isCreator} chainId={config.chainId} />
              <AddressRow label="Reviewer" address={snapshot.reviewer} active={isReviewer} chainId={config.chainId} />
              <Info label="Funding deadline" value={date(snapshot.fundingDeadline)} />
              <Info label="Review / retry" value={`${snapshot.reviewPeriod}s / ${snapshot.retryPeriod}s`} />
            </Panel>

            <Panel title="Ví đang kết nối">
              <Info label={`${chainLabel(config.chainId)} ETH`} value={`${Number(formatEther(snapshot.accountEthBalance)).toFixed(5)} ETH`} />
              <Info label="MockUSDC" value={`${token(snapshot.accountTokenBalance)} mUSDC`} />
              <Info label="Allowance" value={`${token(snapshot.accountAllowance)} mUSDC`} />
              <Info label="Contribution" value={`${token(snapshot.accountContribution)} mUSDC`} />
              <Info label="Vai trò" value={isCreator ? 'Creator' : isReviewer ? 'Reviewer' : account ? 'Contributor / permissionless caller' : 'Read-only'} />
            </Panel>
          </section>

          <Panel title="Funding actions">
            <div className="grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
              <Input label="Số mUSDC" value={contributionAmount} onChange={event => setContributionAmount(event.target.value)} inputMode="decimal" />
              <Button variant="outline" disabled={actionDisabled} isLoading={busy && tx.phase === 'awaiting_signature'} onClick={() => execute({kind: 'faucet'})}>Faucet 1,000</Button>
              {nextContributionStep === 'approve' ? (
                <Button disabled={actionDisabled || !fundingActions?.canFund || requestedAmount <= 0n} onClick={() => execute({kind: 'approve', amount: requestedAmount})}>1. Approve</Button>
              ) : (
                <Button disabled={actionDisabled || !fundingActions?.canFund || requestedAmount <= 0n} onClick={() => execute({kind: 'contribute', amount: requestedAmount})}>2. Contribute</Button>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" disabled={actionDisabled || !fundingActions?.canActivate} onClick={() => execute({kind: 'activate'})}>Activate</Button>
              <Button variant="outline" disabled={actionDisabled || !fundingActions?.canTriggerRefund} onClick={() => execute({kind: 'triggerFundingRefund'})}>Trigger funding refund</Button>
              <Button variant="outline" disabled={actionDisabled || !fundingActions?.canClaimRefund} onClick={() => execute({kind: 'claimRefund'})}>Claim refund</Button>
              <Button variant="outline" disabled={actionDisabled || !isCreator || snapshot.creatorWithdrawable === 0n} onClick={() => execute({kind: 'withdraw'})}>Creator withdraw ({token(snapshot.creatorWithdrawable)})</Button>
            </div>
            {snapshot.projectState === 2 && snapshot.accountRefundClaimed && (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Ví này đã nhận hoàn tiền. Bạn không thể claim lần thứ hai.
              </p>
            )}
          </Panel>

          <Panel title="Milestone hiện tại">
            {currentMilestone ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Info label="ID / State" value={`${snapshot.currentMilestoneId} · ${MILESTONE_STATES[currentMilestone.state] ?? currentMilestone.state}`} />
                  <Info label="Allocation" value={`${token(currentMilestone.allocation)} mUSDC`} />
                  <Info label="Submission deadline" value={date(currentMilestone.submissionDeadline)} />
                  <Info label="Review deadline" value={date(currentMilestone.reviewDeadline)} />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <Textarea label="Nội dung evidence để hash trong trình duyệt" value={evidenceContent} onChange={event => setEvidenceContent(event.target.value)} rows={3} />
                  <Input label="Evidence URI" value={evidenceURI} onChange={event => setEvidenceURI(event.target.value)} placeholder="ipfs://... hoặc https://..." />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button disabled={actionDisabled || !milestoneActions?.canSubmitEvidence || !evidenceContent.trim() || !evidenceURI.trim()} onClick={() => execute({
                    kind: 'submitEvidence',
                    milestoneId: snapshot.currentMilestoneId,
                    evidenceHash: keccak256(toBytes(evidenceContent)),
                    evidenceURI: evidenceURI.trim(),
                  })}>Submit evidence</Button>
                  <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canReview} onClick={() => execute({kind: 'approveMilestone', milestoneId: snapshot.currentMilestoneId})}>Reviewer approve</Button>
                  <Button variant="destructive" disabled={actionDisabled || !milestoneActions?.canReview} onClick={() => execute({kind: 'rejectMilestone', milestoneId: snapshot.currentMilestoneId})}>Reviewer reject</Button>
                  <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canProcessTimeout} onClick={() => execute({kind: 'processTimeout', milestoneId: snapshot.currentMilestoneId})}>Process timeout</Button>
                  <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canFinalize} onClick={() => execute({kind: 'finalize', milestoneId: snapshot.currentMilestoneId})}>Finalize</Button>
                </div>
                {currentMilestone.evidenceURI && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-950">
                    <div><strong>Evidence URI:</strong> {currentMilestone.evidenceURI}</div>
                    <div className="mt-1 break-all font-mono"><strong>Hash:</strong> {currentMilestone.evidenceHash}</div>
                  </div>
                )}
              </div>
            ) : <p className="text-sm text-slate-500">Contract không có milestone hiện tại.</p>}
          </Panel>

          <Panel title="Tất cả milestone">
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {snapshot.milestones.map((milestone, index) => (
                <div key={index} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm">
                  <span className="font-medium">Milestone {index}</span>
                  <span>{MILESTONE_STATES[milestone.state] ?? `Unknown (${milestone.state})`} · {token(milestone.allocation)} mUSDC</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Lịch sử on-chain">
            {history?.snapshotBlock === snapshot.blockNumber && (
              <p className="mb-3 text-xs text-slate-500">Đã đọc block {history.fromBlock.toString()}–{history.toBlock.toString()}.</p>
            )}
            {history?.snapshotBlock === snapshot.blockNumber && history.events.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.events.map(event => (
                  <div key={`${event.transactionHash}-${event.logIndex}`} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="text-sm font-semibold">{eventTitle(event)}</div>
                      <div className="mt-0.5 text-xs text-slate-500">Block {event.blockNumber.toString()} · log {event.logIndex}</div>
                    </div>
                    {config.chainId === SEPOLIA_CHAIN_ID
                      ? <a className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline" href={explorerTransaction(event.transactionHash)} target="_blank" rel="noreferrer">
                        {truncateAddress(event.transactionHash, 10, 8)} <ExternalLink className="h-3 w-3" />
                      </a>
                      : <span className="break-all font-mono text-xs">{event.transactionHash}</span>}
                  </div>
                ))}
              </div>
            )}
            {history?.snapshotBlock === snapshot.blockNumber && history.events.length === 0 && (
              <p className="text-sm text-slate-500">Chưa có sự kiện trong khoảng block đã đọc.</p>
            )}
            {historyError && <p role="alert" className="mt-3 text-sm text-rose-600">Không tải được lịch sử: {historyError}</p>}
            <div className="mt-4 flex gap-2">
              {history?.snapshotBlock === snapshot.blockNumber && history.nextToBlock !== undefined && (
                <Button variant="outline" disabled={historyLoading} onClick={loadOlderEvents}>Tìm sự kiện cũ hơn</Button>
              )}
              {!history && historyError && (
                <Button variant="outline" onClick={() => setHistoryRetry(value => value + 1)}>Thử lại lịch sử</Button>
              )}
              {historyLoading && <span className="self-center text-sm text-slate-500">Đang đọc lịch sử…</span>}
            </div>
          </Panel>
        </>
      )}
    </main>
  );
}

function eventTitle(event: OnchainEvent): string {
  const amount = (key: string) => typeof event.args[key] === 'bigint' ? `${token(event.args[key] as bigint)} mUSDC` : '—';
  switch (event.eventName) {
    case 'ContributionReceived': return `Đóng góp ${amount('receivedAmount')}`;
    case 'ProjectActivated': return `Project activated · ${amount('fundedAmount')}`;
    case 'EvidenceSubmitted': return `Milestone ${String(event.args.milestoneId)} · evidence attempt ${String(event.args.attempt)}`;
    case 'MilestoneDecisionRecorded': return `Milestone ${String(event.args.milestoneId)} · ${event.args.approved ? 'approved' : 'rejected'}`;
    case 'MilestoneFinalized': return `Milestone ${String(event.args.milestoneId)} finalized · ${amount('releaseCredit')}`;
    case 'ProjectMadeRefundable': return `Project refundable · pool ${amount('refundPool')}`;
    case 'CreatorWithdrawal': return `Creator withdrew ${amount('amount')}`;
    case 'RefundClaimed': return `Refund claimed ${amount('amount')}`;
    default: return event.eventName;
  }
}

function ModeBanner({chainId = SEPOLIA_CHAIN_ID}: {chainId?: number}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
      <div><strong>{chainLabel(chainId)} Mode · {chainId === ANVIL_CHAIN_ID ? 'blockchain thử nghiệm trên máy' : 'dữ liệu blockchain Sepolia'}</strong><p className="mt-1 text-sm">{chainId === ANVIL_CHAIN_ID ? 'Dữ liệu Anvil sẽ mất khi khởi động lại chain. Chỉ dùng ví phát triển trên mạng 31337.' : 'Địa chỉ và giao dịch đến từ deployment Sepolia đã cấu hình.'} Demo Mode vẫn nằm ở các trang còn lại.</p></div>
    </div>
  );
}

function Panel({title, children}: {title: string; children: React.ReactNode}) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><h2 className="mb-4 text-lg font-bold">{title}</h2>{children}</section>;
}

function Metric({label, value}: {label: string; value: string}) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="mt-2 text-lg font-bold">{value}</div></div>;
}

function Info({label, value, danger = false}: {label: string; value: React.ReactNode; danger?: boolean}) {
  return <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"><span className="text-slate-500">{label}</span><span className={`text-right font-medium ${danger ? 'text-rose-600' : ''}`}>{value}</span></div>;
}

function AddressRow({label, address, chainId, active = false}: {label: string; address: Address; chainId: number; active?: boolean}) {
  const content = <>{truncateAddress(address, 8, 6)}{active && <CheckCircle2 className="h-3.5 w-3.5" />}</>;
  return <Info label={label} value={chainId === SEPOLIA_CHAIN_ID
    ? <a className="inline-flex items-center gap-1 font-mono text-xs text-teal-700 hover:underline" href={explorerAddress(address)} target="_blank" rel="noreferrer">{content}<ExternalLink className="h-3 w-3" /></a>
    : <span className="inline-flex items-center gap-1 font-mono text-xs" title={address}>{content}</span>} />;
}
