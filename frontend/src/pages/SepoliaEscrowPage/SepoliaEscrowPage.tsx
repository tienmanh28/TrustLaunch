import {isOwnerReview} from '../../app/presentation';
import {hasOwnerWalletReadConsent} from '../../app/ownerWalletPolicy';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {EvidenceAction} from '../../features/evidence/EvidenceAction';
import type {EvidenceContext} from '../../features/evidence/evidenceViewer';
import {milestoneEscrowAbi} from '../../blockchain/abi';
import {ContributorGuide} from '../../features/guided/ContributorGuide';
import {BeginnerTooltip, DataStateGuide, recoveryMessage} from '../../features/guided/Guidance';
import {Term} from '../../components/ui/Term';
import {formatTokenAmount, parseTokenAmount, tokenAmountError} from '../../blockchain/tokenAmount';
import {formatPeriod} from '../../utils/duration';
import {formatChainTime} from '../../utils/chainTime';
import {walletConnectionMessage} from '../../blockchain/walletConnectionState';
import {resourceLink} from '../../utils/resourceLink';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {GuidedProject} from '../../features/guided/GuidedProject';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from '../../features/reviewer/usePrepared';
import {TransactionPreviewDialog} from '../../features/guided/TransactionPreview';
import {EvidenceIntegrityCard} from '../../components/ui/EvidenceIntegrityCard';
import {ProjectFundingOverview} from '../../components/ui/ProjectFundingOverview';
import {coordinatorAbi} from '../../blockchain/coordinatorAbi';
import {readReleaseContributionGuard, type ContributionGuard} from '../../blockchain/contributionGuard';
import {REMEDIATED_STACK} from '../../blockchain/config';
import {releaseInfo, reviewerWarning} from '../../blockchain/releases';
import {ProjectSchedule, keyDeadline} from '../../features/escrow/ProjectSchedule';
import {MILESTONE_LABELS, PROJECT_LABELS} from '../../features/escrow/projectLabels';
import {ReleaseNotice} from '../../features/release/ReleaseNotice';
import {useReleasePath} from '../../features/release/ReleaseContext';
import {ContributionGuardNotice} from '../../features/guided/ContributionGuardNotice';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {formatEther, type Address, type EIP1193Provider, type Hash} from 'viem';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {Input} from '../../components/ui/Input';
import {Textarea} from '../../components/ui/Textarea';
import {ANVIL_CHAIN_ID, chainLabel, explorerAddress, explorerTransaction, readOnchainConfig, SEPOLIA_CHAIN_ID, type OnchainConfig} from '../../blockchain/config';
import {emptyAccountSnapshot, SepoliaGateway, type ContractAction} from '../../blockchain/gateway';
import type {WalletDiagnostic} from '../../blockchain/walletProvider';
import type {WalletReconnectDiagnostic} from '../../blockchain/walletReconnect';
import {fundingActionAvailability, milestoneActionAvailability} from '../../blockchain/actionAvailability';
import type {OnchainEventPage} from '../../blockchain/eventHistory';
import {TransactionFlowError, contributionStep, readableError} from '../../blockchain/transactions';
import {watchProviderChanges, type WalletProviderChange} from '../../blockchain/walletProvider';
import {MAX_EVIDENCE_FILE_BYTES, prepareEvidenceFile, type EvidenceFile} from '../../blockchain/evidenceFile';
import type {OnchainEvent, OnchainSnapshot, TransactionPhase, TransactionUpdate} from '../../blockchain/types';
import {truncateAddress} from '../../utils/format';
import {WalletRecoveryControls} from './WalletRecoveryControls';
import {WalletReconnectStatus} from './WalletReconnectStatus';
import {readCachedSnapshot, writeCachedSnapshot} from '../../blockchain/readCache';

const milestoneLabel = (state: number) => MILESTONE_LABELS[state] ?? `Chưa xác định (${state})`;
const MAX_EMPTY_EVENT_PAGES_PER_SEARCH = 12;

function token(value: bigint): string {
  return formatTokenAmount(value);
}

function date(timestamp: bigint): string {
  if (timestamp === 0n) return '—';
  return formatChainTime(timestamp);
}

function phaseText(phase: TransactionPhase): string {
  return {
    idle: 'Sẵn sàng',
    wallet_unavailable: 'Ví không khả dụng trong tab này',
    wrong_network: 'Sai mạng',
    awaiting_signature: 'Đang chờ ký trong ví',
    pending: 'Đã gửi, đang chờ xác nhận',
    submission_unknown: 'Chưa rõ giao dịch đã được gửi; kiểm tra hoạt động trong ví, không gửi lại.', simulation_failed: 'Chạy thử giao dịch thất bại; chưa gửi giao dịch.', preparation_failed: 'Kiểm tra trước khi gửi thất bại; chưa gửi giao dịch.', confirmation_unknown: 'Chưa xác định kết quả · kiểm tra trên Etherscan',
    confirmed: 'Đã xác nhận on-chain',
    not_executed: 'Ví đã gửi nhưng thao tác chưa được thực hiện',
    user_rejected: 'Người dùng đã từ chối ký',
    reverted: 'Giao dịch thất bại',
  }[phase];
}

export function SepoliaEscrowPage({projectConfig, registryVerified = true, registryUpdating = false, onSnapshotReady, onSnapshotInvalidated, onSnapshotFailed, refreshVersion = 0, currentReview, evidenceContext}: {
  projectConfig?: OnchainConfig; registryVerified?: boolean; onSnapshotReady?: (snapshot: OnchainSnapshot) => void;
  onSnapshotInvalidated?: () => void; onSnapshotFailed?: () => void; registryUpdating?: boolean; refreshVersion?: number; currentReview?: ProjectReviewSnapshot;
  evidenceContext?: EvidenceContext;
}) {
  const {advanced} = useGuidedMode(), releasePath = useReleasePath();
  const [guidedForm, setGuidedForm] = useState<string>();
  const config = useMemo(() => projectConfig ?? readOnchainConfig(), [projectConfig]);
  const gateway = useMemo(() => config ? new SepoliaGateway(config) : null, [config]);
  const [account, setAccount] = useState<Address>();
  const [chainId, setChainId] = useState<number>();
  const [walletDiagnostic, setWalletDiagnostic] = useState<WalletDiagnostic>();
  // Reconnect evidence is independent of explicit chain reads and wallet events.
  const [reconnectDiagnostic, setReconnectDiagnostic] = useState<WalletReconnectDiagnostic>();
  const reconnectAttempt = useRef(0);
  const reconnecting = useRef(false);
  const [snapshot, setSnapshot] = useState<OnchainSnapshot | undefined>(() => readCachedSnapshot(config));
  const snapshotRef = useRef<OnchainSnapshot | undefined>(snapshot);
  const [snapshotVerified, setSnapshotVerified] = useState(false);
  const walletRef = useRef<{account?: Address; chainId?: number}>({});
  const [selectedProvider, setSelectedProvider] = useState<EIP1193Provider>();
  const walletSyncVersion = useRef(0);
  const walletSyncPromise = useRef<Promise<void> | undefined>(undefined);
  const readPromise = useRef<{gateway: SepoliaGateway; promise: Promise<void>} | undefined>(undefined);
  const mountedGateway = useRef<SepoliaGateway | null>(null);
  const [accountReading, setAccountReading] = useState(false);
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
  const [evidenceFile, setEvidenceFile] = useState<EvidenceFile>();
  const [evidenceFileError, setEvidenceFileError] = useState('');
  const evidenceFileRequest = useRef(0);

  const [enrollmentVerified, setEnrollmentVerified] = useState<string>();
  const release = useMemo(() => config ? releaseInfo(config) : undefined, [config]);
  // Same fallback as the contribution guard: a missing local configuration must not hide the enrollment step.
  const coordinator = release?.coordinator ?? REMEDIATED_STACK.coordinator;
  const needsEnrollment = snapshot?.reviewer.toLowerCase() === coordinator.toLowerCase();
  const enrollmentKey = config && snapshot ? `${config.escrowAddress}:${snapshot.blockNumber}` : undefined;
  useEffect(() => {
    let cancelled = false;
    setEnrollmentVerified(undefined);
    if (needsEnrollment && gateway && config && snapshot && snapshot.projectState === 0 && snapshotVerified) {
      void gateway.publicClient.readContract({address: coordinator, abi: coordinatorAbi,
        functionName: 'isEnrolledEscrow', args: [config.escrowAddress], blockNumber: snapshot.blockNumber})
        .then(enrolled => {if (!cancelled && enrolled) setEnrollmentVerified(enrollmentKey);}).catch(() => {});
    }
    return () => {cancelled = true;};
  }, [needsEnrollment, coordinator, gateway, config, snapshot?.projectState, snapshot?.blockNumber, snapshotVerified, enrollmentKey]);
  // G2-H1: contributing stays closed until the chain proves enrollment at this snapshot (fail-closed).
  const [contributionGuardState, setContributionGuardState] = useState<{key: string; guard: ContributionGuard}>();
  useEffect(() => {
    let cancelled = false;
    setContributionGuardState(undefined);
    if (gateway && config && snapshot && enrollmentKey && snapshot.projectState === 0 && snapshotVerified) {
      void readReleaseContributionGuard(gateway.publicClient, config, snapshot)
        .catch((): ContributionGuard => ({status: 'blocked', reason: 'read-failed'}))
        .then(guard => {if (!cancelled) setContributionGuardState({key: enrollmentKey, guard});});
    }
    return () => {cancelled = true;};
  }, [gateway, config, snapshot?.projectState, snapshot?.blockNumber, snapshotVerified, enrollmentKey]);
  const contributionGuard: ContributionGuard = contributionGuardState && contributionGuardState.key === enrollmentKey ? contributionGuardState.guard : {status: 'checking'};
  const contributionBlocked = contributionGuard.status !== 'allowed';
  useEffect(() => { snapshotRef.current = snapshot; }, [snapshot]);
  // A newer block alone must not interrupt the visitor: only a different wallet, network or project step closes a form or dialog.
  const openMilestone = snapshot?.milestones[Number(snapshot.currentMilestoneId)];
  const step = [account, chainId, snapshot?.projectState, snapshot?.currentMilestoneId, openMilestone?.state, openMilestone?.rejectionCount].join(':');
  const {prepared: previewAction, prepare: setPreviewAction, close: closePreview, changed: previewChanged} = usePrepared<ContractAction>(`${step}:${snapshot?.creatorWithdrawable}`);
  useEffect(() => {setGuidedForm(undefined);}, [step]);

  const clearAccount = useCallback(() => {
    walletRef.current = {};
    setAccount(undefined);
    setChainId(undefined);
    setWalletDiagnostic(undefined);
    setSnapshot(current => current ? {...current, ...emptyAccountSnapshot()} : current);
  }, []);

  useEffect(() => {
    evidenceFileRequest.current += 1;
    setEvidenceFile(undefined);
    setEvidenceFileError('');
    setEvidenceURI('');
  }, [config?.escrowAddress, snapshot?.currentMilestoneId]);

  const loadEvidenceFile = async (file?: File) => {
    const request = ++evidenceFileRequest.current;
    setEvidenceFile(undefined);
    setEvidenceFileError('');
    if (!file) return;
    try {
      if (file.size > MAX_EVIDENCE_FILE_BYTES) throw new Error('File bằng chứng vượt quá 1 MB.');
      const loaded = prepareEvidenceFile(file.name, new Uint8Array(await file.arrayBuffer()));
      if (request === evidenceFileRequest.current) setEvidenceFile(loaded);
    } catch (cause) {
      if (request === evidenceFileRequest.current) setEvidenceFileError(readableError(cause));
    }
  };

  const refresh = useCallback(async () => {
    if (!gateway || reconnecting.current) return;
    if (readPromise.current?.gateway === gateway) return readPromise.current.promise;
    const request = ++snapshotRequest.current;
    const walletVersion = walletSyncVersion.current;
    const startedAt = performance.now();
    const rpcBefore = gateway.rpcDiagnostics?.();
    let completedBlock: bigint | undefined;
    setLoading(true);
    setError('');
    onSnapshotInvalidated?.();
    const task = (async () => {
      let walletMismatch = false;
      try {
        // Escrow state is public: before the visitor clicks Connect, read it without touching any wallet.
        const walletReads = hasOwnerWalletReadConsent();
        const wallet: Awaited<ReturnType<typeof gateway.authorizedAccount>> = walletReads ? await gateway.authorizedAccount() : {};
        if (request !== snapshotRequest.current) return;
        const providerBeforeRead = gateway.selectedProvider();
        const next = await gateway.read(wallet.account);
        if (snapshotRef.current && next.blockNumber < snapshotRef.current.blockNumber) {
          throw new Error(`Dữ liệu nhận về (block ${next.blockNumber}) cũ hơn bản đang hiển thị (block ${snapshotRef.current.blockNumber}). Hãy thử lại.`);
        }
        const afterRead = walletReads ? await gateway.authorizedAccount() : wallet;
        if (afterRead.account?.toLowerCase() !== wallet.account?.toLowerCase()
          || afterRead.chainId !== wallet.chainId
          || gateway.selectedProvider() !== providerBeforeRead) {
          walletMismatch = true;
          throw new Error('Ví, tài khoản hoặc mạng đã đổi khi đọc dữ liệu. Hãy Đọc lại từ chain.');
        }
        if (request !== snapshotRequest.current || walletVersion !== walletSyncVersion.current) return;
        walletRef.current = {account: wallet.account, chainId: wallet.chainId};
        setAccount(wallet.account);
        setChainId(wallet.chainId);
        setWalletDiagnostic(afterRead.diagnostic);
        setSelectedProvider(providerBeforeRead);
        setSnapshot(next);
        completedBlock = next.blockNumber;
        setSnapshotVerified(true);
        writeCachedSnapshot(config!, next);
        onSnapshotReady?.(next);
      } catch (cause) {
        if (request === snapshotRequest.current) {
          onSnapshotFailed?.();
          if (walletMismatch && walletVersion === walletSyncVersion.current) clearAccount();
          if (walletVersion === walletSyncVersion.current) setError(readableError(cause));
        }
      } finally {
        if (request === snapshotRequest.current) setLoading(false);
        if (import.meta.env.DEV) {
          const rpcAfter = gateway.rpcDiagnostics?.();
          console.info('[Sepolia refresh]', {durationMs: Math.round(performance.now() - startedAt),
            snapshotBlock: completedBlock?.toString(), totalRpcCalls: rpcAfter?.total,
            criticalRpcCalls: rpcAfter && rpcBefore ? rpcAfter.critical - rpcBefore.critical : undefined,
            historyRpcCalls: rpcAfter?.history});
        }
      }
    })();
    const promise = task.finally(() => {
      if (readPromise.current?.promise === promise) readPromise.current = undefined;
    });
    readPromise.current = {gateway, promise};
    return promise;
  }, [gateway, clearAccount, config, onSnapshotReady, onSnapshotInvalidated, onSnapshotFailed]);

  const syncWallet = useCallback(() => {
    if (!gateway || reconnecting.current) return Promise.resolve();
    walletSyncVersion.current += 1;
    if (walletSyncPromise.current) return walletSyncPromise.current;
    const task = (async () => {
      setAccountReading(true);
      try {
        while (true) {
          const version = walletSyncVersion.current;
          try {
            const wallet = await gateway.authorizedAccount();
            if (version !== walletSyncVersion.current) continue;
            const provider = gateway.selectedProvider();
            const previous = walletRef.current;
            const sameAccount = previous.account?.toLowerCase() === wallet.account?.toLowerCase()
              && previous.chainId === wallet.chainId;
            if (!sameAccount || snapshotRef.current?.account?.toLowerCase() !== wallet.account?.toLowerCase()) {
              setSnapshot(current => current ? {...current, ...emptyAccountSnapshot()} : current);
            }
            walletRef.current = {account: wallet.account, chainId: wallet.chainId};
            setAccount(wallet.account);
            setChainId(wallet.chainId);
            setWalletDiagnostic(wallet.diagnostic);
            setSelectedProvider(provider);
            if (wallet.account && wallet.chainId === config?.chainId && snapshotRef.current
              && (!sameAccount || snapshotRef.current.account?.toLowerCase() !== wallet.account.toLowerCase())) {
              const pinnedSnapshot = snapshotRef.current;
              const values = await gateway.readAccount(wallet.account, pinnedSnapshot.blockNumber);
              const after = await gateway.authorizedAccount();
              if (version !== walletSyncVersion.current) continue;
              if (after.account?.toLowerCase() !== wallet.account.toLowerCase()
                || after.chainId !== wallet.chainId || gateway.selectedProvider() !== provider) {
                throw new Error('Tài khoản, mạng hoặc ví đã đổi khi đọc số dư. Hãy Đọc lại từ chain.');
              }
              // A full refresh may have advanced the project while this read waited.
              // Keep account metrics pinned to the public snapshot they describe.
              if (snapshotRef.current?.blockNumber !== pinnedSnapshot.blockNumber) continue;
              setSnapshot(current => current?.blockNumber === pinnedSnapshot.blockNumber ? {...current, ...values} : current);
            }
          } catch (cause) {
            if (version === walletSyncVersion.current) {
              clearAccount();
              setError(readableError(cause));
            }
          }
          if (version === walletSyncVersion.current) break;
        }
      } finally {
        setAccountReading(false);
      }
    })();
    const promise = task.finally(() => {
      if (walletSyncPromise.current === promise) walletSyncPromise.current = undefined;
    });
    walletSyncPromise.current = promise;
    return promise;
  }, [gateway, config?.chainId, clearAccount]);

  const snapshotBlock = snapshot?.blockNumber;
  useEffect(() => {
    if (!gateway || snapshotBlock === undefined || !snapshotVerified || historyRetry === 0) return;
    const request = ++historyRequest.current;
    setHistory(undefined);
    setHistoryError('');
    setHistoryLoading(true);
    const startedAt = performance.now();
    const rpcBefore = gateway.rpcDiagnostics?.();
    void gateway.readEvents(snapshotBlock)
      .then(page => {
        if (request === historyRequest.current) setHistory({...page, snapshotBlock});
      })
      .catch(cause => {
        if (request === historyRequest.current) setHistoryError(readableError(cause));
      })
      .finally(() => {
        if (request === historyRequest.current) setHistoryLoading(false);
        if (import.meta.env.DEV) {
          const rpcAfter = gateway.rpcDiagnostics?.();
          console.info('[Sepolia history]', {durationMs: Math.round(performance.now() - startedAt),
            snapshotBlock: snapshotBlock.toString(), historyRpcCalls: rpcAfter && rpcBefore
              ? rpcAfter.history - rpcBefore.history : undefined, totalRpcCalls: rpcAfter?.total});
        }
      });
    return () => { historyRequest.current += 1; };
  }, [gateway, snapshotBlock, snapshotVerified, historyRetry]);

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
    if (mountedGateway.current !== gateway) {
      const previousGateway = mountedGateway.current;
      mountedGateway.current = gateway;
      snapshotRequest.current += 1;
      readPromise.current = undefined;
      walletSyncVersion.current += 1;
      if (previousGateway) {
        setSnapshot(readCachedSnapshot(config));
        setSnapshotVerified(false);
        clearAccount();
        setSelectedProvider(undefined);
        setReconnectDiagnostic(undefined);
        setBusy(false);
      }
    }
    // StrictMode repeats mount effects in development. refresh() shares the
    // in-flight read for this gateway, so only one full RPC read is started.
    void refresh();
  }, [gateway, refresh, clearAccount, config, refreshVersion]);

  useEffect(() => {
    if (!selectedProvider) return;
    const onChange = (change: WalletProviderChange) => {
      // Only real provider events may invalidate the signer. Browser focus,
      // visibility and pageshow do not imply account or chain changes.
      const current = walletRef.current;
      const nextAccount = change.kind === 'accountsChanged' && Array.isArray(change.value)
        ? change.value[0] : undefined;
      const nextChain = change.kind === 'chainChanged' && typeof change.value === 'string'
        ? Number.parseInt(change.value, 16) : undefined;
      const changed = change.kind === 'disconnect'
        || change.kind === 'accountsChanged' && (typeof nextAccount !== 'string'
          || nextAccount.toLowerCase() !== current.account?.toLowerCase())
        || change.kind === 'chainChanged' && (nextChain === undefined || nextChain !== current.chainId);
      if (changed) {
        snapshotRequest.current += 1;
        readPromise.current = undefined;
        setLoading(false);
        clearAccount();
      }
      const pending = syncWallet();
      if (changed && !snapshotRef.current) void pending.then(() => refresh());
    };
    return watchProviderChanges(selectedProvider, onChange);
  }, [selectedProvider, syncWallet, clearAccount, refresh]);

  const connect = async () => {
    if (!gateway || busy || reconnecting.current) return;
    const attempt = ++reconnectAttempt.current;
    reconnecting.current = true;
    snapshotRequest.current += 1;
    readPromise.current = undefined;
    walletSyncVersion.current += 1;
    clearAccount();
    setBusy(true);
    setLoading(false);
    setError('');
    setTx({phase: 'idle'});
    try {
      const wallet = await gateway.connect({
        previousAccount: account,
        origin: window.location.origin,
        onDiagnostic: diagnostic => {
          if (attempt === reconnectAttempt.current) setReconnectDiagnostic(diagnostic);
        },
      });
      if (attempt !== reconnectAttempt.current) return;
      walletRef.current = {account: wallet.account, chainId: wallet.chainId};
      setAccount(wallet.account);
      setChainId(wallet.chainId);
      setWalletDiagnostic(wallet.diagnostic);
      setSelectedProvider(gateway.selectedProvider());
      setTx({phase: wallet.chainId === config?.chainId ? 'idle' : 'wrong_network'});
      reconnecting.current = false;
      if (snapshotRef.current) {
        // Reconnect changes signer context, not the project terms or history.
        walletRef.current = {};
        await syncWallet();
      } else await refresh();
    } catch (cause) {
      setError(walletConnectionMessage(cause));
      if (attempt !== reconnectAttempt.current) return;
      snapshotRequest.current += 1;
      clearAccount();
      setLoading(false);
      // The reconnect diagnostic holds the original provider error/code.
      // Connection rejection is not a failed contract transaction.
    } finally {
      if (attempt === reconnectAttempt.current) {
        reconnecting.current = false;
        setBusy(false);
      }
    }
  };

  const switchNetwork = async () => {
    if (!gateway) return;
    setError('');
    try {
      await gateway.switchToConfiguredChain();
      await syncWallet();
      if (!snapshotRef.current) await refresh();
    } catch (cause) {
      setError(readableError(cause));
    }
  };

  const validateAmountAction = (action: ContractAction) => {
    if (action.kind === 'approve' || action.kind === 'contribute') {
      const amount = parseTokenAmount(contributionAmount);
      if (amount !== action.amount) throw new Error('Số tiền đã thay đổi. Kiểm tra lại trước khi tiếp tục.');
    }
  };
  const execute = (action: ContractAction) => {try {validateAmountAction(action); setPreviewAction(action);} catch (cause) {setError(readableError(cause));}};
  const executeConfirmed = async (action: ContractAction) => {
    closePreview();
    if (!gateway || !account || tx.phase === 'submission_unknown' || tx.phase === 'confirmation_unknown' || tx.phase === 'pending') return;
    setBusy(true);
    setError('');
    setTx({phase: 'idle'});
    try {
      validateAmountAction(action);
      await gateway.execute(account, action, setTx);
      setGuidedForm(undefined);
      await refresh();
    } catch (cause) {
      // The chain moved on without this action, so the page must show the current state next to the failure.
      if (cause instanceof TransactionFlowError && cause.phase === 'not_executed') await refresh();
      setError(readableError(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!config || !gateway) {
    return (
      <div className="tl-page-surface max-w-4xl mx-auto px-4 py-12">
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
      </div>
    );
  }

  const correctNetwork = chainId === config.chainId;
  const currentMilestone = snapshot?.milestones[Number(snapshot.currentMilestoneId)];
  let requestedAmount = 0n;
  try { requestedAmount = parseTokenAmount(contributionAmount); } catch { requestedAmount = 0n; }
  const nextContributionStep = snapshot ? contributionStep(snapshot.accountAllowance, requestedAmount) : 'approve';
  const isCreator = Boolean(account && snapshot && account.toLowerCase() === snapshot.creator.toLowerCase());
  const isReviewer = Boolean(account && snapshot && account.toLowerCase() === snapshot.reviewer.toLowerCase());
  const milestoneActions = snapshot ? milestoneActionAvailability(snapshot, isCreator, isReviewer) : undefined;
  const actionDisabled = isOwnerReview() || tx.phase === 'submission_unknown' || tx.phase === 'confirmation_unknown' || tx.phase === 'pending' || mountedGateway.current !== gateway || !registryVerified || !snapshotVerified || !account || !correctNetwork || busy || loading || accountReading || Boolean(error) || !snapshot
    || snapshot.account?.toLowerCase() !== account.toLowerCase();
  const fundingActions = snapshot ? fundingActionAvailability(snapshot) : undefined;
  // Waiting only because a read is in flight: every other blocker keeps its own message.
  const updating = !busy && !error && Boolean(account && correctNetwork && snapshot) && !isOwnerReview()
    && !['submission_unknown', 'confirmation_unknown', 'pending'].includes(tx.phase)
    && (loading || accountReading || registryUpdating || Boolean(fundingActions?.canFund) && contributionGuard.status === 'checking');
  const ContextHeading = projectConfig ? 'h2' : 'h1';
  const trustWarning = snapshot && release ? reviewerWarning(snapshot, release) : undefined;
  const deadline = snapshot ? keyDeadline(snapshot) : undefined;

  return (
    <div className="tl-page-surface escrow-workspace max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {advanced && <ModeBanner chainId={config.chainId} />}
      {!projectConfig && release && <ReleaseNotice info={release}/>}
      {!advanced && loading && !snapshot && <DataStateGuide state="loading"/>}{!advanced && error && <DataStateGuide state="error" detail={recoveryMessage(error)} onRetry={() => void refresh()}/>}
      {previewChanged && !previewAction && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">{account ? TERMS_CHANGED : 'Ví đã ngắt kết nối nên cửa sổ xác nhận đã đóng. Chưa có gì được gửi đi.'}</p>}
      <TransactionPreviewDialog action={previewAction} snapshot={snapshot} wallet={account} network={chainLabel(config.chainId)} target={previewAction?.kind === 'approve' || previewAction?.kind === 'faucet' ? config.mockUSDCAddress : config.escrowAddress} spender={config.escrowAddress} disabled={actionDisabled} updating={updating} onCancel={closePreview} onContinue={action => void executeConfirmed(action)}/>
      {!advanced && snapshot && <details><summary className="tl-action tl-action--disclosure">Hiểu khoản đóng góp và hoàn tiền</summary><ContributorGuide source={config.escrowAddress} readRefundPrincipal={() => gateway!.publicClient.readContract({address:config.escrowAddress,abi:milestoneEscrowAbi,functionName:'remainingRefundPrincipal',blockNumber:snapshot.blockNumber}) as Promise<bigint>} snapshot={snapshot} amount={requestedAmount} approvalNeeded={nextContributionStep === 'approve'}/></details>}
      {!isOwnerReview() && !advanced && snapshot && <GuidedProject actionOpen={!!guidedForm} review={currentReview} snapshot={snapshot} wallet={account} correctNetwork={correctNetwork} verified={!actionDisabled && !(fundingActions?.canActivate && needsEnrollment && enrollmentVerified !== enrollmentKey)} fundBlocked={fundingActions?.canFund && contributionBlocked ? <ContributionGuardNotice guard={contributionGuard}/> : undefined} onAction={type => {
        if (type === 'assignedReview') document.getElementById('review')?.scrollIntoView({behavior:'auto'});
        else if (type === 'reward') window.location.assign(releasePath('/sepolia/reviewer'));
        else if (type === 'connect') void connect();
        else if (type === 'network') void switchNetwork();
        else if (['fund','evidence','review'].includes(type)) {setGuidedForm(type); requestAnimationFrame(() => document.getElementById('guided-form')?.scrollIntoView({behavior:'auto', block:'start'}));}
        else if (['finalize','processTimeout'].includes(type)) execute({kind:type as 'finalize' | 'processTimeout', milestoneId:snapshot.currentMilestoneId});
        else execute({kind:type as 'withdraw' | 'claimRefund' | 'activate' | 'triggerFundingRefund'});
      }}/>}
      {tx.phase === 'confirmed' && <section className="guided-card" role="status"><h2>✓ Thao tác đã xác nhận</h2><p>{snapshotVerified ? 'Trạng thái mới đã được đọc từ chain. Xem bước tiếp theo phía trên.' : 'Đang xác minh trạng thái mới; chưa thể tiếp tục.'}</p></section>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <ContextHeading className="text-2xl font-bold">{advanced ? `${projectConfig ? 'Escrow của dự án' : 'Escrow demo ban đầu'} · ${chainLabel(config.chainId)}` : 'Tiến độ và khoản đóng góp'}</ContextHeading>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Trạng thái được xác minh từ Sepolia; dữ liệu đã lưu chỉ hiển thị trong lúc đồng bộ.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(advanced || account || !snapshot) && <WalletRecoveryControls account={account} reading={loading} transactionBusy={busy}
              reconnecting={busy && !!reconnectDiagnostic && !['complete', 'failed'].includes(reconnectDiagnostic.stage)}
              onReconnect={() => { void connect(); }} onRefresh={() => { void refresh(); }} />}
            {account && !correctNetwork && (isOwnerReview() ? <p>Ví đang ở mạng khác. Chuyển sang Sepolia trong ứng dụng ví để đọc dữ liệu account; website không yêu cầu đổi mạng hoặc gửi giao dịch.</p> : <Button disabled={busy} onClick={switchNetwork}>Chuyển sang {chainLabel(config.chainId)}</Button>)}
          </div>
        </div>

        <div hidden={!advanced} className="mt-5 grid gap-x-10 gap-y-1 xl:grid-cols-3">
          <Info label="Ví" value={<span className="break-all font-mono text-xs">{account ?? 'Chưa kết nối'}</span>} />
          <Info label="Mạng" value={chainId ? `${chainId}${correctNetwork ? ` · ${chainLabel(config.chainId)}` : ' · Sai mạng'}` : 'Chưa xác định'} danger={Boolean(chainId && !correctNetwork)} />
          <Info label="Giao dịch" value={phaseText(tx.phase)} danger={tx.phase === 'reverted' || tx.phase === 'not_executed' || tx.phase === 'user_rejected' || tx.phase === 'wrong_network' || tx.phase === 'wallet_unavailable'} />
        </div>
        {advanced && walletDiagnostic && <p className="mt-2 break-all text-xs text-slate-500">Ứng dụng ví: {walletDiagnostic.providerLabel} ({walletDiagnostic.providerSource}){walletDiagnostic.providerUuid ? ` · ${walletDiagnostic.providerUuid}` : ''} · tìm thấy {walletDiagnostic.candidateCount} ví</p>}
        <p hidden={!advanced} role="status" className="mt-2 text-xs text-slate-500">{loading
          ? 'Đang đồng bộ với Sepolia…'
          : error && snapshot ? `Tạm không đọc được Sepolia. Đang hiện dữ liệu đã lưu tới block ${snapshot.blockNumber}; các thao tác tạm khóa.`
            : snapshotVerified && snapshot ? `Đọc trực tiếp từ Sepolia · block ${snapshot.blockNumber}`
              : snapshot ? `Dữ liệu đã lưu · block ${snapshot.blockNumber} · đang xác minh` : 'Đang chờ dữ liệu từ blockchain'}</p>
        {accountReading && <p role="status" className="mt-2 text-xs text-slate-500">Đang kiểm tra tài khoản và mạng của ví…</p>}
        {advanced && <WalletReconnectStatus diagnostic={reconnectDiagnostic} />}
        {advanced && account && snapshot && account.toLowerCase() !== snapshot.reviewer.toLowerCase() && !needsEnrollment && <p role="status" className="mt-2 break-words text-sm text-amber-700">Ví đang kết nối khác Reviewer {snapshot.reviewer}. Kiểm tra account trong MetaMask trước khi ký.</p>}
        {tx.hash && config.chainId === SEPOLIA_CHAIN_ID && (
          <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external mt-3 inline-flex items-center gap-1 text-sm font-medium" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">
            Xem giao dịch trên Etherscan <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        {tx.hash && config.chainId !== SEPOLIA_CHAIN_ID && <p className="mt-3 break-all text-xs">Giao dịch trên máy: {tx.hash}</p>}
        {error && <div className="mt-4 flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800"><AlertCircle className="h-5 w-5 shrink-0" />{error}<Button variant="outline" onClick={() => { void refresh(); }} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Thử lại</Button></div>}
      </section>

      {loading && !snapshot ? (
        <ProjectSkeleton />
      ) : snapshot && (
        <>
          <div id="project-progress"><ProjectFundingOverview state={PROJECT_LABELS[snapshot.projectState] ?? `Chưa xác định (${snapshot.projectState})`}
            funded={token(snapshot.totalContributed)} goal={token(snapshot.fundingGoal)}
            percentage={snapshot.fundingGoal > 0n ? Number(snapshot.totalContributed * 10000n / snapshot.fundingGoal) / 100 : 0}
            milestone={`${Number(snapshot.currentMilestoneId)+1} / ${snapshot.milestones.length}`} milestoneState={currentMilestone ? milestoneLabel(currentMilestone.state) : '—'}
            evidence={Boolean(currentMilestone?.evidenceURI)} deadline={deadline!.value} deadlineLabel={deadline!.label}
            credit={token(snapshot.totalReleaseCredited)} refund={token(snapshot.remainingRefundPool)}/></div>
          {trustWarning && <p role="note" className="guided-card" data-testid="reviewer-warning">{trustWarning}</p>}
          <ProjectSchedule snapshot={snapshot}/>
          {fundingActions?.canFund && contributionBlocked && (isOwnerReview() || advanced) && <div id="contribution-guard"><ContributionGuardNotice guard={contributionGuard}/></div>}
          <details className="snapshot-details"><summary className="tl-action tl-action--disclosure">{advanced ? `Dữ liệu đọc tại block ${snapshot.blockNumber.toString()}` : 'Thông tin kỹ thuật · xác minh tiến độ'}</summary>
            <Metric label="Đọc tại block" value={snapshot.blockNumber.toString()} />
            <Metric label="Đã ghi nhận cho Creator" value={`${token(snapshot.totalReleaseCredited)} mUSDC`} />
            <Metric label="Quỹ hoàn tiền còn lại" value={`${token(snapshot.remainingRefundPool)} mUSDC`} />
          </details>

          {advanced && <section className="grid gap-6 lg:grid-cols-2">
            <Panel title="Hợp đồng và vai trò">
              <AddressRow label="MockUSDC" address={config.mockUSDCAddress} chainId={config.chainId} />
              <AddressRow label="Escrow" address={config.escrowAddress} chainId={config.chainId} />
              <AddressRow label="Creator" address={snapshot.creator} active={isCreator} chainId={config.chainId} />
              <AddressRow label="Reviewer" address={snapshot.reviewer} active={isReviewer} chainId={config.chainId} />
              <Info label="Hạn góp vốn" value={date(snapshot.fundingDeadline)} />
              <Info label={<Term termKey="activation-window"/>} value={typeof snapshot.activationDeadline === 'bigint' ? date(snapshot.activationDeadline) : snapshot.activationDeadline === null ? 'Không có trong bản hợp đồng này' : 'Chưa đọc được'} />
              <Info label="Thời gian đánh giá / nộp lại" value={`${formatPeriod(snapshot.reviewPeriod)} / ${formatPeriod(snapshot.retryPeriod)}`} />
            </Panel>

            <Panel title="Ví đang kết nối">
              <Info label={`${chainLabel(config.chainId)} ETH`} value={account ? `${Number(formatEther(snapshot.accountEthBalance)).toLocaleString('vi-VN', {maximumFractionDigits: 5})} ETH` : '—'} />
              <Info label="Số dư mUSDC" value={account ? `${token(snapshot.accountTokenBalance)} mUSDC` : '—'} />
              <Info label={<Term termKey="allowance">Hạn mức đã cấp</Term>} value={account ? `${token(snapshot.accountAllowance)} mUSDC` : '—'} />
              <Info label="Bạn đã góp" value={account ? `${token(snapshot.accountContribution)} mUSDC` : '—'} />
              <Info label="Vai trò" value={isCreator ? 'Creator' : isReviewer ? 'Reviewer' : account ? 'Người góp vốn hoặc người xem' : 'Chỉ xem'} />
            </Panel>
          </section>}

          {(advanced || guidedForm === 'fund') && <div id="guided-form"><Panel title="Thao tác gọi vốn">
            {!advanced && <p role="status">{nextContributionStep === 'approve' ? 'Bước 1 / 2 · Cấp quyền token trước; đóng góp cần xác nhận riêng sau đó.' : 'Bước đóng góp · Quyền token đã đủ. Tiền sẽ chuyển vào escrow.'}</p>}
            {!updating && actionDisabled && <p>Đang chờ xác minh chain hoặc ví/mạng, hoặc giao dịch trước chưa hoàn tất. Chưa thể tiếp tục.</p>}
            {needsEnrollment && snapshot.projectState === 0 && <p className="mt-2 text-sm">Trước khi kích hoạt, Creator cần cấp quyền và nạp ngân sách reviewer bằng giao dịch riêng. Hợp đồng kiểm tra đăng ký và đủ vốn.</p>}
            <div className="contribution-controls mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_auto] md:items-end">
              <Input label="Số mUSDC" errorMessage={tokenAmountError(contributionAmount)} value={contributionAmount} onChange={event => setContributionAmount(event.target.value)} inputMode="decimal" />
              {advanced && <Button variant="outline" disabled={actionDisabled} isLoading={busy && tx.phase === 'awaiting_signature'} onClick={() => execute({kind: 'faucet'})}>Nhận 1.000 mUSDC thử</Button>}
              {nextContributionStep === 'approve' ? (
                <Button disabled={actionDisabled || contributionBlocked || !fundingActions?.canFund || requestedAmount <= 0n} onClick={() => execute({kind: 'approve', amount: requestedAmount})} className="tl-action tl-action--primary">1. Cấp quyền token</Button>
              ) : (
                <Button disabled={actionDisabled || contributionBlocked || !fundingActions?.canFund || requestedAmount <= 0n} onClick={() => execute({kind: 'contribute', amount: requestedAmount})} className="tl-action tl-action--primary">2. Đóng góp</Button>
              )}
            </div>
            <SendStatus blocked={updating} updating/>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Cấp quyền token <span className="whitespace-nowrap">(<Term termKey="approve"/>)</span> chỉ cho phép escrow dùng tối đa số <Term termKey="musdc"/> bạn nhập; đóng góp là giao dịch riêng sau đó.</p>
            {advanced && <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">Hoàn tiền chỉ mở khi dự án chuyển sang trạng thái <Term termKey="refundable"/>: gọi vốn không đủ, quá <Term termKey="activation-window">hạn kích hoạt</Term>, hoặc một milestone không hoàn thành. Mỗi ví chỉ nhận hoàn tiền một lần.</p>}
            {advanced && <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="outline" disabled={actionDisabled || !isCreator || !fundingActions?.canActivate || (needsEnrollment && enrollmentVerified !== enrollmentKey)} onClick={() => execute({kind: 'activate'})}>Kích hoạt dự án</Button>
              <Button variant="outline" disabled={actionDisabled || !fundingActions?.canTriggerRefund} onClick={() => execute({kind: 'triggerFundingRefund'})}>Mở hoàn tiền gọi vốn</Button>
              <Button variant="outline" disabled={actionDisabled || !fundingActions?.canClaimRefund} onClick={() => execute({kind: 'claimRefund'})}>Nhận hoàn tiền</Button>
              <Button variant="outline" disabled={actionDisabled || !isCreator || snapshot.creatorWithdrawable === 0n} onClick={() => execute({kind: 'withdraw'})}>Creator rút tiền ({token(snapshot.creatorWithdrawable)})</Button>
            </div>}
            {advanced && account && !isCreator && fundingActions?.canActivate && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Trang này chỉ cho ví Creator kích hoạt dự án. Hãy đổi sang ví Creator trong MetaMask.</p>}
            {snapshot.projectState === 2 && snapshot.accountRefundClaimed && (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Ví này đã nhận hoàn tiền. Mỗi ví chỉ nhận được một lần.
              </p>
            )}
          </Panel></div>}

          {(advanced || guidedForm === 'evidence' || guidedForm === 'review') && <div id="guided-form"><Panel title="Milestone hiện tại">
            {currentMilestone ? (
              <div className="space-y-4">
                <div className="grid gap-x-10 gap-y-1 lg:grid-cols-2">
                  <Info label="Trạng thái" value={`Milestone ${Number(snapshot.currentMilestoneId) + 1} · ${milestoneLabel(currentMilestone.state)}`} />
                  <Info label="Vốn phân bổ" value={`${token(currentMilestone.allocation)} mUSDC`} />
                  <Info label="Hạn nộp bằng chứng" value={date(currentMilestone.submissionDeadline)} />
                  <Info label="Hạn đánh giá" value={date(currentMilestone.reviewDeadline)} />
                </div>
                {(advanced || guidedForm === 'evidence') && <><p>Bằng chứng là tài liệu hoặc dữ liệu chứng minh cột mốc đã hoàn thành. Hợp đồng lưu hash và đường dẫn, không lưu toàn bộ tệp.</p><BeginnerTooltip term="Evidence hash"/></>}
                {(advanced || guidedForm === 'evidence') && <Input key={`${config.escrowAddress}:${snapshot.currentMilestoneId}`} type="file" label="Nạp file bằng chứng gốc (UTF-8)" accept=".md,.txt,.json,text/plain,text/markdown,application/json" disabled={busy}
                  onChange={event => { void loadEvidenceFile(event.target.files?.[0]); }} />}
                {evidenceFileError && <p role="alert" className="text-sm text-rose-500">{evidenceFileError}</p>}
                {evidenceFile && (
                  <EvidenceIntegrityCard source="file" fileName={evidenceFile.name} bytes={evidenceFile.byteLength} hash={evidenceFile.hash}
                    uri={evidenceURI || undefined} state={milestoneLabel(currentMilestone.state)} deadline={date(currentMilestone.reviewDeadline)}>
                    <p className="mt-2 text-xs">Hash được tính từ bytes gốc của file. Đối chiếu hash và URI với bản đã công bố trước khi ký.</p>
                  </EvidenceIntegrityCard>
                )}
                {(advanced || guidedForm === 'evidence') && <div className="grid gap-4 lg:grid-cols-2">
                  <Textarea label="Nội dung file bằng chứng (chỉ đọc)" value={evidenceFile?.preview ?? ''} readOnly rows={5}
                    helperText="Nạp file gốc để giữ nguyên xuống dòng và nội dung; không gõ hoặc sửa nội dung trong ô này." />
                  <Input label="Đường dẫn bằng chứng (URI)" value={evidenceURI} onChange={event => setEvidenceURI(event.target.value)} placeholder="ipfs://... hoặc https://..." />
                </div>}
                {!advanced && guidedForm === 'evidence' && (!evidenceFile || !evidenceURI.trim()) && <p>Nạp file gốc và đường dẫn công bố để có thể nộp bằng chứng.</p>}
                <SendStatus blocked={updating} updating/>
                <div className="flex flex-wrap gap-2">
                  {(advanced || guidedForm === 'evidence') && <Button disabled={actionDisabled || !milestoneActions?.canSubmitEvidence || !evidenceFile || !evidenceURI.trim()} onClick={() => evidenceFile && execute({
                    kind: 'submitEvidence',
                    milestoneId: snapshot.currentMilestoneId,
                    evidenceHash: evidenceFile.hash,
                    evidenceURI: evidenceURI.trim(),
                  })}>Nộp bằng chứng</Button>}
                  {(advanced || guidedForm === 'review') && <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canReview} onClick={() => execute({kind: 'approveMilestone', milestoneId: snapshot.currentMilestoneId})}>Reviewer duyệt</Button>}
                  {(advanced || guidedForm === 'review') && <Button variant="destructive" disabled={actionDisabled || !milestoneActions?.canReview} onClick={() => execute({kind: 'rejectMilestone', milestoneId: snapshot.currentMilestoneId})}>Reviewer từ chối</Button>}
                  {advanced && <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canProcessTimeout} onClick={() => execute({kind: 'processTimeout', milestoneId: snapshot.currentMilestoneId})}>Xử lý quá hạn</Button>}
                  {advanced && <Button variant="outline" disabled={actionDisabled || !milestoneActions?.canFinalize} onClick={() => execute({kind: 'finalize', milestoneId: snapshot.currentMilestoneId})}>Chốt milestone</Button>}
                </div>
                {advanced && <p className="text-xs text-slate-600 dark:text-slate-400">Xử lý quá hạn <span className="whitespace-nowrap">(<Term termKey="timeout"/>)</span> và chốt milestone <span className="whitespace-nowrap">(<Term termKey="finalize"/>)</span> chỉ bật khi trạng thái hợp đồng cho phép.</p>}
                {currentMilestone.evidenceURI && (
                  <EvidenceIntegrityCard source="chain" hash={currentMilestone.evidenceHash} uri={currentMilestone.evidenceURI}
                    state={milestoneLabel(currentMilestone.state)} deadline={date(currentMilestone.reviewDeadline)} context={{...evidenceContext, milestone: String(Number(snapshot.currentMilestoneId) + 1), chain: String(config.chainId), block: snapshot.blockNumber.toString(), escrow: config.escrowAddress, reviewer: snapshot.reviewer, source: "chain", status: milestoneLabel(currentMilestone.state)}}/>
                )}
              </div>
            ) : <p className="text-sm text-slate-500">Hợp đồng không có milestone hiện tại.</p>}
          </Panel></div>}

          {!advanced && currentMilestone?.evidenceURI && <section className="guided-card"><h2>Bằng chứng milestone</h2><p>Bằng chứng đã được ghi nhận on-chain. Đối chiếu nội dung với tiêu chí hoàn thành và quyết định đánh giá.</p><EvidenceAction uri={currentMilestone.evidenceURI} hash={currentMilestone.evidenceHash} context={{...evidenceContext, milestone: String(Number(snapshot.currentMilestoneId) + 1), chain: String(config.chainId), block: snapshot.blockNumber.toString(), escrow: config.escrowAddress, reviewer: snapshot.reviewer, source: 'chain', status: milestoneLabel(currentMilestone.state)}}/><details><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật bằng chứng</summary><EvidenceIntegrityCard source="chain" hash={currentMilestone.evidenceHash} uri={currentMilestone.evidenceURI} state={milestoneLabel(currentMilestone.state)}/></details></section>}

          <details open={advanced} className="spaced-details"><summary>Lịch sử on-chain · thông tin kỹ thuật</summary><Panel title="Lịch sử on-chain">
            <p className="mb-3 text-xs text-amber-700">Danh sách sự kiện <span className="whitespace-nowrap">(<Term termKey="event"/>)</span> có thể chưa đủ. Lịch sử chỉ tải khi bạn yêu cầu.</p>
            {!history && !historyLoading && !historyError && <Button variant="outline" disabled={!snapshotVerified} onClick={() => setHistoryRetry(v => v + 1)} className="tl-action tl-action--secondary">Tải sự kiện Sepolia gần đây</Button>}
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
                      ? <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external inline-flex items-center gap-1 text-xs font-medium" href={explorerTransaction(event.transactionHash)} target="_blank" rel="noreferrer">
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
                <Button variant="outline" disabled={historyLoading} onClick={loadOlderEvents} className="tl-action tl-action--secondary">Tìm sự kiện cũ hơn</Button>
              )}
              {!history && historyError && (
                <Button variant="outline" onClick={() => setHistoryRetry(value => value + 1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Thử lại lịch sử</Button>
              )}
              {historyLoading && <span className="self-center text-sm text-slate-500">Đang đọc lịch sử…</span>}
            </div>
          </Panel></details>
        </>
      )}
    </div>
  );
}

/** Milestones are numbered from 1 on screen and from 0 in the contract. */
const eventMilestone = (event: OnchainEvent) => typeof event.args.milestoneId === 'bigint' ? String(event.args.milestoneId + 1n) : '—';

function eventTitle(event: OnchainEvent): string {
  const amount = (key: string) => typeof event.args[key] === 'bigint' ? `${token(event.args[key] as bigint)} mUSDC` : '—';
  switch (event.eventName) {
    case 'ContributionReceived': return `Đóng góp ${amount('receivedAmount')}`;
    case 'ProjectActivated': return `Dự án đã kích hoạt · ${amount('fundedAmount')}`;
    case 'EvidenceSubmitted': return `Milestone ${eventMilestone(event)} · nộp bằng chứng lần ${String(event.args.attempt)}`;
    case 'MilestoneDecisionRecorded': return `Milestone ${eventMilestone(event)} · ${event.args.approved ? 'đã duyệt' : 'bị từ chối'}`;
    case 'MilestoneFinalized': return `Milestone ${eventMilestone(event)} · đã chốt · ${amount('releaseCredit')}`;
    case 'ProjectMadeRefundable': return `Đã mở hoàn tiền · quỹ hoàn ${amount('refundPool')}`;
    case 'CreatorWithdrawal': return `Creator đã rút ${amount('amount')}`;
    case 'RefundClaimed': return `Đã nhận hoàn tiền ${amount('amount')}`;
    default: return event.eventName;
  }
}

function ModeBanner({chainId = SEPOLIA_CHAIN_ID}: {chainId?: number}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
      <div><strong>Chế độ {chainLabel(chainId)} · {chainId === ANVIL_CHAIN_ID ? 'blockchain thử nghiệm trên máy' : 'dữ liệu blockchain Sepolia'}</strong><p className="mt-1 text-sm">{chainId === ANVIL_CHAIN_ID ? 'Dữ liệu Anvil sẽ mất khi khởi động lại chain. Chỉ dùng ví phát triển trên mạng 31337.' : 'Địa chỉ và giao dịch đến từ hợp đồng đã triển khai trên Sepolia.'} Bản demo mô phỏng nằm ở các trang riêng.</p></div>
    </div>
  );
}

function Panel({title, children}: {title: string; children: React.ReactNode}) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><h2 className="mb-4 text-lg font-bold">{title}</h2>{children}</section>;
}

function ProjectSkeleton() {
  return <div role="status" aria-label="Đang tải dữ liệu dự án" className="space-y-6 animate-pulse">
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({length: 5}, (_, index) => <div key={index} className="h-28 rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}
    </section>
    <section className="grid gap-6 lg:grid-cols-2">
      {[0, 1].map(index => <div key={index} className="h-72 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />)}
    </section>
    <section className="h-64 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
    <section className="h-96 rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800/70" />
  </div>;
}

function Metric({label, value}: {label: string; value: string}) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div><div className="mt-2 text-lg font-bold">{value}</div></div>;
}

function Info({label, value, danger = false}: {label: React.ReactNode; value: React.ReactNode; danger?: boolean}) {
  return <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0 dark:border-slate-800"><span className="max-w-[60%] shrink-0 text-slate-500">{label}</span><span className={`text-right font-medium ${danger ? 'text-rose-600' : ''}`}>{value}</span></div>;
}

function AddressRow({label, address, chainId, active = false}: {label: string; address: Address; chainId: number; active?: boolean}) {
  const content = <>{truncateAddress(address, 8, 6)}{active && <CheckCircle2 className="h-3.5 w-3.5" />}</>;
  return <Info label={label} value={chainId === SEPOLIA_CHAIN_ID
    ? <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external inline-flex items-center gap-1 font-mono text-xs" href={explorerAddress(address)} target="_blank" rel="noreferrer">{content}<ExternalLink className="h-3 w-3" /></a>
    : <span className="inline-flex items-center gap-1 font-mono text-xs" title={address}>{content}</span>} />;
}
