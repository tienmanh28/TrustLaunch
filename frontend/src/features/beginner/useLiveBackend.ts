import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {Address, Hash} from 'viem';
import {isOwnerReview} from '../../app/presentation';
import {authorizeOwnerWalletReads} from '../../app/ownerWalletPolicy';
import {credentialIssueOutcome, escrowActionOutcome, projectCreationOutcome, reviewerActionOutcome, type OutcomeCheck} from '../../blockchain/actionOutcome';
import {ANVIL_CHAIN_ID, chainLabel, escrowConfigForProject, explorerTransaction, readRegistryConfig, readReviewerConfig} from '../../blockchain/config';
import {verifyCoordinatorTerms} from '../../blockchain/createPreflight';
import {credentialNftAbi, executeIssue, readCredentialConfig, readCredentialStatus} from '../../blockchain/credential';
import {SepoliaGateway} from '../../blockchain/gateway';
import {readPortfolio} from '../../blockchain/portfolio';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, projectIdFor, type ProjectMetadata} from '../../blockchain/registry';
import {RegistryGateway, type RegistryProject} from '../../blockchain/registryGateway';
import {discoverInvitations, type DiscoveryCursor} from '../../blockchain/reviewDiscovery';
import {readProjectReviewForDisplay} from '../../blockchain/reviewGateway';
import {invitationStatus, reviewerAddressReason, sameAddress, type ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import type {ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {countSent, recheckSubmission, sentSince} from '../../blockchain/submissionCheck';
import {TransactionFlowError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import {walletConnectionMessage} from '../../blockchain/walletConnectionState';
import {inspectProvider, selectWalletProvider, switchSelectedProviderToSepolia, watchProviderChanges, type SelectedWalletProvider, type WalletProviderChange} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {SIGNING_MARGIN} from '../../pages/SepoliaCreateProjectPage/createSchedule';
import {EvidenceRetrievalError, loadEvidencePreview} from '../evidence/evidenceViewer';
import {draftMetadata, draftTerms, slugFor} from './createTerms';
import {explain} from './flowErrors';
import {CREATE_DRAFT, forget} from './saved';
import type {Act, Backend, FlowError, FlowTx, ProjectInfo, ProjectItem, Role, World} from './types';

const POLL_MS = 20_000, LISTED = 40n;
const UNRESOLVED = new Set<FlowTx['phase']>(['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown']);
/** What was last handed to the wallet: how to prove that it happened, and how many transactions the wallet had sent before. */
interface Sent {act: Act; account: Address; outcome?: OutcomeCheck; makes?: Hash; before?: number}
const mineToReview = (card: ProjectReviewSnapshot, account: Address) => sameAddress(card.review.assignedReviewer, account) && card.review.state === 1 || sameAddress(card.proposal.proposedReviewer, account) && invitationStatus(card) === 'pending';

/** Reads the chain and signs only through the gateways that the expert pages use, so every check before a signature stays the same. */
export function useLiveBackend(role: Role, projectId: Hash | undefined, selectProject: (id?: Hash) => void): Backend {
  const services = useMemo(() => {
    const config = readRegistryConfig(), reviewer = readReviewerConfig();
    return config && reviewer ? {config, reviewer, registry: new RegistryGateway(config), staking: new ReviewerGateway(reviewer), credential: readCredentialConfig()} : undefined;
  }, []);
  const chainId = services?.config.chainId ?? 0;
  const [wallet, setWallet] = useState<{account?: Address; chainId?: number; ready: boolean}>({ready: false});
  const [read, setRead] = useState<{key: string; world: World}>({key: '', world: {}});
  const [mine, setMine] = useState<{key: string; items: ProjectItem[]}>(), [open, setOpen] = useState<ProjectItem[]>();
  const [loading, setLoading] = useState(true), [updating, setUpdating] = useState(false), [readError, setReadError] = useState('');
  const [tx, setTx] = useState<FlowTx>({phase: 'idle'}), [busy, setBusy] = useState(false), [connecting, setConnecting] = useState(false), [error, setError] = useState<FlowError>();
  const selected = useRef<SelectedWalletProvider | undefined>(undefined), unwatch = useRef<(() => void) | undefined>(undefined), mounted = useRef(true);
  const generation = useRef(0), inFlight = useRef<{version: number; promise: Promise<void>} | undefined>(undefined), minimum = useRef(0n), operation = useRef(false), unresolved = useRef<Hash | true | undefined>(undefined);
  const last = useRef<{account?: Address; chainId?: number}>({}), cursor = useRef<DiscoveryCursor | undefined>(undefined), created = useRef(new Set<string>()), createdBy = useRef<Address>(undefined), sent = useRef<Sent | undefined>(undefined), seen = useRef(0n);
  const records = useRef(new Map<string, RegistryProject>()), metadata = useRef(new Map<string, ProjectMetadata>());
  const target = useRef({projectId, role}); target.current = {projectId, role};
  const select = useRef(selectProject); select.current = selectProject;

  const describe = useCallback((record: RegistryProject): ProjectInfo => {
    const details = metadata.current.get(record.projectId);
    return {id: record.projectId, escrow: record.escrow, creator: record.creator, title: details?.title, description: details?.description, criteria: details?.milestones.map(item => item.criteria) ?? [], metadataURI: record.metadataURI, metadataHash: record.metadataHash};
  }, []);
  /** The description lives off chain and may be slow, so it never holds back the numbers. */
  const describeLater = useCallback((record: RegistryProject) => {
    if (!services || metadata.current.has(record.projectId)) return;
    void services.registry.readVerifiedMetadata(record).then(details => {
      metadata.current.set(record.projectId, details);
      if (!mounted.current) return;
      setRead(previous => previous.world.info?.id === record.projectId ? {...previous, world: {...previous.world, info: describe(record)}} : previous);
      const rename = (items?: ProjectItem[]) => items?.map(item => item.id === record.projectId ? {...item, title: details.title} : item);
      setOpen(rename); setMine(previous => previous && {...previous, items: rename(previous.items)!});
    }).catch(() => { /* Shown as "chưa đọc được mô tả"; the numbers do not depend on it. */ });
  }, [services, describe]);
  const item = useCallback((record: RegistryProject, state: ProjectItem['state']): ProjectItem => {
    describeLater(record);
    return {id: record.projectId, title: metadata.current.get(record.projectId)?.title ?? `Dự án ${record.projectId.slice(0, 8)}…`, state};
  }, [describeLater]);
  const record = useCallback(async (id: Hash) => {
    const known = records.current.get(id);
    if (known) return known;
    const found = await services!.registry.readProject(id);
    records.current.set(id, found);
    return found;
  }, [services]);

  const refresh = useCallback((visible = true): Promise<void> => {
    if (!services) return Promise.resolve();
    const version = generation.current;
    if (inFlight.current?.version === version) {if (visible) setUpdating(true); return inFlight.current.promise;}
    const current = () => mounted.current && generation.current === version;
    if (visible) setUpdating(true);
    const promise = (async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([(async () => {
          const {projectId: id, role: as} = target.current;
          let account: Address | undefined;
          if (selected.current) {
            const seen = await inspectProvider(selected.current, chainId);
            if (!current()) return;
            account = seen.account; last.current = {account, chainId: seen.detectedChainId};
            setWallet({account, chainId: seen.detectedChainId, ready: true});
          }
          const me = account ? await services.staking.readForDisplay(account, minimum.current) : undefined;
          const world: World = {me};
          if (id) {
            const entry = await record(id);
            const state = await new SepoliaGateway(escrowConfigForProject(services.config, entry.escrow)).read(account, me?.blockNumber);
            const [review, badge] = await Promise.all([
              readProjectReviewForDisplay(services.staking, id, account, entry.escrow, state, false),
              state.projectState === 3 && services.credential ? readCredentialStatus(services.registry.publicClient, services.credential, id, entry.escrow, {blockNumber: state.blockNumber, creator: entry.creator}) : undefined]);
            Object.assign(world, {project: state, review, info: describe(entry), badge: !badge ? services.credential ? undefined : 'none' : badge.kind === 'issued' ? 'issued' : badge.kind === 'eligible' ? 'eligible' : 'none'} satisfies World);
            describeLater(entry);
          }
          if (!current()) return;
          seen.current = (world.project?.blockNumber ?? me?.blockNumber) ?? 0n; setRead({key: `${id ?? ''}:${account ?? ''}`, world}); setReadError(''); setLoading(false); setUpdating(false);
          if (id || as === 'reviewer' && !account) return;
          await lists(as, account, me, current);
        })(), new Promise<never>((_, reject) => {timer = setTimeout(() => reject(new Error('read watchdog 45s')), 45_000);})]);
      } catch (cause) {
        if (current()) {setReadError(cause instanceof Error ? cause.message : 'read'); setLoading(false); setUpdating(false);}
      } finally {
        clearTimeout(timer);
        if (inFlight.current?.version === version) inFlight.current = undefined;
      }
    })();
    inFlight.current = {version, promise};
    return promise;
  }, [services]);
  /** Screens without a chosen project: my own projects, projects open for funding, or invitations sent to me. */
  const lists = async (as: Role, account: Address | undefined, me: ReviewerSnapshot | undefined, current: () => boolean) => {
    const {registry, config, staking} = services!;
    if (as === 'reviewer') {
      if (cursor.current && !sameAddress(cursor.current.account, account)) cursor.current = undefined;
      for (let round = 0; round < 50 && current(); round++) {
        const found = await discoverInvitations(staking, account!, cursor.current, 0, undefined, me?.blockNumber);
        cursor.current = found.cursor;
        const card = found.cards.find(entry => mineToReview(entry, account!));
        if (card && current()) {select.current(card.projectId); return;}
        if (found.complete) return;
      }
      return;
    }
    if (account) {
      const portfolio = await readPortfolio(registry, account);
      if (!current()) return;
      for (const entry of portfolio.created) created.current.add(entry.project.projectId.toLowerCase());
      createdBy.current = account;
      setMine({key: account, items: (as === 'creator' ? portfolio.created : portfolio.contributed).map(entry => item(entry.project, entry.state))});
    }
    if (as === 'creator') return;
    const first = await registry.listProjectIds(0n, 1n), start = first.total > LISTED ? first.total - LISTED : 0n, items: ProjectItem[] = [];
    for (let at = start; at < first.total && current(); at += 20n) {
      const page = await registry.listProjectIds(at, 20n, first.snapshotBlock);
      items.push(...await Promise.all(page.projectIds.map(async id => {
        const entry = await record(id);
        return item(entry, await new SepoliaGateway(escrowConfigForProject(config, entry.escrow)).read(undefined, first.snapshotBlock));
      })));
    }
    if (current()) setOpen(items.filter(({state}) => state.projectState === 0 && state.blockTimestamp <= state.fundingDeadline && state.totalContributed < state.fundingGoal && !sameAddress(state.creator, account)).reverse());
  };

  const invalidate = useCallback((change?: WalletProviderChange) => {
    ++generation.current;
    const same = change?.kind === 'accountsChanged' && Array.isArray(change.value) && sameAddress(change.value[0] as Address, last.current.account) || change?.kind === 'chainChanged' && Number(change.value) === last.current.chainId;
    if (!same && !unresolved.current) {setError(undefined); setTx({phase: 'idle'});}
    void refresh();
  }, [refresh]);
  const adopt = useCallback((provider: SelectedWalletProvider) => {
    selected.current = provider; unwatch.current?.(); unwatch.current = watchProviderChanges(provider.provider, invalidate);
  }, [invalidate]);
  useEffect(() => {
    mounted.current = true;
    if (!services) return;
    // Finds a wallet that already allowed this site. It never opens a permission window.
    void selectWalletProvider(chainId).then(provider => {if (mounted.current) adopt(provider);}).catch(() => {}).finally(() => {
      if (!mounted.current) return;
      ++generation.current; setWallet(previous => ({...previous, ready: true})); void refresh();
    });
    const timer = setInterval(() => {if (document.visibilityState === 'visible' && !operation.current) {void refresh(false); if (typeof unresolved.current === 'string') void recheck(true);}}, POLL_MS);
    const back = () => {if (document.visibilityState === 'visible' && !operation.current) void refresh();};
    window.addEventListener('focus', back); document.addEventListener('visibilitychange', back);
    return () => {mounted.current = false; ++generation.current; unwatch.current?.(); clearInterval(timer); window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back);};
  }, [services, adopt, refresh]);
  const firstTarget = useRef(true);
  useEffect(() => {
    if (firstTarget.current) {firstTarget.current = false; return;}
    ++generation.current; setLoading(true); void refresh();
  }, [projectId, role, refresh]);

  /** Learns which wallet is open, then reads the rest in the background: a long list must not make the next press do nothing. */
  const seeWallet = async () => {
    const {account, detectedChainId} = await inspectProvider(selected.current!, chainId);
    ++generation.current; last.current = {account, chainId: detectedChainId}; setWallet({account, chainId: detectedChainId, ready: true}); void refresh();
  };
  const connect = async () => {
    if (!services || operation.current) return;
    authorizeOwnerWalletReads();
    operation.current = true; setConnecting(true); setError(undefined);
    try {
      const provider = await selectWalletProvider(chainId, selected.current);
      adopt(provider);
      await reconnectWallet(async () => provider, chainId);
      await seeWallet();
    } catch (cause) {setError({title: 'Chưa kết nối được ví', text: `${walletConnectionMessage(cause)} Chưa có gì được gửi đi.`, phase: 'wallet_unavailable'});}
    finally {operation.current = false; setConnecting(false);}
  };
  const switchNetwork = async () => {
    if (!selected.current || operation.current) return;
    operation.current = true; setConnecting(true); setError(undefined);
    try {
      if (chainId === ANVIL_CHAIN_ID) await new SepoliaGateway(escrowConfigForProject(services!.config, services!.config.registryAddress)).switchToConfiguredChain();
      else await switchSelectedProviderToSepolia(selected.current, wallet.account);
      await seeWallet();
    } catch (cause) {setError({title: 'Chưa chuyển được mạng', text: `${walletConnectionMessage(cause)} Bạn có thể tự chuyển mạng trong ví.`, phase: 'wrong_network'});}
    finally {operation.current = false; setConnecting(false);}
  };

  const checkFile: Backend['checkFile'] = async (uri, expected) => {
    try {
      const found = await loadEvidencePreview(uri, new AbortController().signal);
      return found.hash.toLowerCase() === expected.toLowerCase() ? {status: 'match'} : {status: 'mismatch', found: found.hash as Hash};
    } catch (cause) {if (cause instanceof EvidenceRetrievalError || cause instanceof TypeError) return {status: 'missing'}; throw cause;}
  };
  const follow = (update: TransactionUpdate) => {
    if (update.phase === 'awaiting_signature' || update.phase === 'submission_unknown') unresolved.current = true;
    if (update.hash && (update.phase === 'pending' || update.phase === 'confirmation_unknown')) unresolved.current = update.hash;
    if (['user_rejected', 'confirmed', 'reverted', 'not_executed'].includes(update.phase)) unresolved.current = undefined;
    if (update.receiptBlockNumber !== undefined && update.receiptBlockNumber > minimum.current) minimum.current = update.receiptBlockNumber;
    if (mounted.current) setTx(previous => ({...update, hash: update.hash ?? previous.hash}));
  };
  const perform = async (current: Sent, sessionValid: () => boolean): Promise<Hash | undefined> => {
    const {act, account} = current;
    const {registry, config, reviewer, staking, credential} = services!, provider = selected.current!, id = target.current.projectId;
    current.before = await countSent(registry.publicClient, account);
    if (act.via === 'create') {
      const seen = await inspectProvider(provider, chainId);
      if (!sameAddress(seen.account, account) || seen.detectedChainId !== chainId) throw new Error('Ví đã đổi tài khoản hoặc mạng. Kiểm tra rồi bấm lại.');
      await verifyCoordinatorTerms(registry.publicClient, reviewer, account);
      const block = await registry.publicClient.getBlock();
      if (BigInt(act.draft.fundingDays) * 86_400n < SIGNING_MARGIN) throw new Error('Hạn góp vốn quá gần.');
      if (!sameAddress(createdBy.current, account)) for (const entry of (await readPortfolio(registry, account)).created) created.current.add(entry.project.projectId.toLowerCase());
      let attempt = 1;
      while (created.current.has(projectIdFor(account, slugFor(act.draft.title, attempt)).toLowerCase())) attempt++;
      const input = buildRegistryCreateInput(account, draftTerms(act.draft, reviewer.coordinatorAddress, block.timestamp, slugFor(act.draft.title, attempt)), draftMetadata(act.draft), act.uri.trim(), block.timestamp);
      const fetched = await fetchVerifiedProjectMetadata(input.metadataURI, input.metadataHash, chainId === ANVIL_CHAIN_ID);
      if (fetched.metadata.milestones.length !== input.milestones.length) throw new Error('File thông tin dự án không khớp số cột mốc.');
      if (!sessionValid()) throw new Error('Ví đã đổi phiên. Kiểm tra rồi bấm lại.');
      current.makes = projectIdFor(account, input.slug); current.outcome = projectCreationOutcome(config.registryAddress, current.makes, account);
      const {project} = await registry.createProject(account, input, follow, provider.provider, sessionValid);
      created.current.add(project.projectId.toLowerCase());
      return project.projectId;
    }
    if (act.via === 'review') {current.outcome = reviewerActionOutcome(reviewer, account, act.action); await staking.execute(provider, account, act.action, follow, sessionValid); return;}
    // The test token does not belong to a project. The gateway only needs one real escrow to check its setup against.
    const some = id ?? (await registry.listProjectIds(0n, 1n)).projectIds[0];
    if (!some) throw new Error('Mạng này chưa có dự án nào, nên trang chưa kiểm tra được token thử. Khi có dự án đầu tiên, bạn quay lại nhé.');
    const entry = await record(some);
    if (act.via === 'badge') {
      if (!credential) throw new Error('Chưa có cấu hình huy hiệu cho mạng này.');
      current.outcome = credentialIssueOutcome(credential.credentialAddress, credentialNftAbi, id!);
      await executeIssue(registry.publicClient, credential, provider, account, id!, entry.escrow, follow, sessionValid); return;
    }
    if (act.action.kind === 'submitEvidence') {
      const found = await checkFile(act.action.evidenceURI, act.action.evidenceHash);
      if (found.status !== 'match') throw new Error('File ở đường dẫn không còn khớp với file của bạn. Bấm Kiểm tra file lại.');
    }
    const terms = escrowConfigForProject(config, entry.escrow), gateway = new SepoliaGateway(terms), authorized = await gateway.authorizedAccount();
    if (!sameAddress(authorized.account, account) || authorized.chainId !== chainId || !sessionValid()) throw new Error('Ví đã đổi tài khoản hoặc mạng. Kiểm tra rồi bấm lại.');
    current.outcome = escrowActionOutcome(terms, account, act.action);
    await gateway.execute(account, act.action, follow);
  };
  const run: Backend['run'] = async act => {
    const account = wallet.account;
    if (!services || isOwnerReview() || !selected.current || !account || operation.current || unresolved.current) return false;
    const attempt: Sent = {act, account};
    operation.current = true; sent.current = attempt; setBusy(true); setError(undefined); setTx({phase: 'preparing'});
    const version = ++generation.current;
    let success = false;
    try {
      const made = await perform(attempt, () => mounted.current && generation.current === version);
      success = true; unresolved.current = undefined;
      setTx(previous => ({...previous, phase: 'confirmed'}));
      if (made) select.current(made);
    } catch (cause) {
      if (cause instanceof TransactionFlowError && cause.blockNumber !== undefined && cause.blockNumber > minimum.current) minimum.current = cause.blockNumber;
      if (mounted.current) {const reason = explain(cause, act.via === 'review' ? act.action : undefined); setError(reason); setTx(previous => ({...previous, phase: reason.phase}));}
    } finally {
      operation.current = false; ++generation.current;
      if (mounted.current) {await refresh(); if (mounted.current) setBusy(false);}
    }
    return success;
  };
  /** Reads the receipt again, with the same proof as the first time. The steps come from contract state, so a late success simply moves the screen forward. */
  const recheck = async (quiet = false) => {
    const hash = unresolved.current;
    if (!services || typeof hash !== 'string' || operation.current) return;
    operation.current = true; if (!quiet) setBusy(true);
    try {
      const before = sent.current;
      if (!before?.outcome) throw new Error('No action to compare the receipt with');
      const receipt = await recheckSubmission(services.registry.publicClient, hash, before.outcome);
      if (receipt.blockNumber > minimum.current) minimum.current = receipt.blockNumber;
      unresolved.current = undefined; ++generation.current;
      setTx({hash, phase: receipt.status === 'success' ? 'confirmed' : 'reverted'});
      setError(receipt.status === 'success' ? undefined : explain(new TransactionFlowError('reverted', new Error('revert'), hash)));
      if (before.makes && receipt.status === 'success') {forget(CREATE_DRAFT); select.current(before.makes);}
      await refresh();
    } catch (cause) {
      if (cause instanceof TransactionFlowError && cause.phase === 'not_executed') {unresolved.current = undefined; setTx({hash, phase: 'not_executed'}); setError(explain(cause)); ++generation.current; void refresh();}
      else if (!quiet) setError(explain(new TransactionFlowError('confirmation_unknown', cause, hash)));
    } finally {operation.current = false; if (mounted.current) setBusy(false);}
  };

  /** The wallet never said whether it sent. The visitor looked and found nothing; the account's own transaction count has to agree before a second signature is allowed. */
  const dismissError = async () => {
    if (unresolved.current !== true) {setError(undefined); if (!unresolved.current) setTx({phase: 'idle'}); return;}
    const before = sent.current;
    if (!services || operation.current || !before) return;
    const locked = (title: string, text: string) => {if (mounted.current) setError({phase: 'submission_unknown', title, text});};
    operation.current = true; setBusy(true);
    try {
      const client = services.registry.publicClient, found = before.before === undefined ? 'nothing' : await sentSince(client, before.account, before.before);
      if (found === 'waiting') return locked('Ví vừa gửi một giao dịch', 'Blockchain thấy ví này có một giao dịch đang chờ xác nhận. Đừng gửi lại. Đợi một chút rồi bấm nút bên dưới.');
      if (found === 'mined') {
        // Whatever was sent is on chain now, so the numbers must include it before the next step is offered.
        const block = await client.getBlockNumber(); if (block > minimum.current) minimum.current = block;
        ++generation.current; await refresh();
        if (seen.current < block) throw new Error('not read yet');
        if (before.makes && await services.registry.readProject(before.makes).then(() => true, () => false)) {forget(CREATE_DRAFT); select.current(before.makes);}
      }
      unresolved.current = undefined; if (mounted.current) {setError(undefined); setTx({phase: 'idle'});}
    } catch {locked('Chưa kiểm tra được', 'Trang chưa hỏi được blockchain xem ví đã gửi gì chưa. Để không gửi hai lần, bạn đợi một chút rồi bấm nút bên dưới.');}
    finally {operation.current = false; if (mounted.current) setBusy(false);}
  };

  const key = `${projectId ?? ''}:${wallet.account ?? ''}`, fresh = read.key === key;
  return {
    simulated: false, chainName: chainId ? chainLabel(chainId) : '', account: wallet.account, walletReady: wallet.ready, correctNetwork: wallet.chainId === chainId, connecting, connect, switchNetwork,
    projectId, selectProject, world: fresh ? read.world : {}, mine: role !== 'reviewer' && mine && sameAddress(mine.key as Address, wallet.account) ? mine.items : undefined, open,
    loading: !!services && (loading || !fresh && !readError), updating: updating || !fresh, readError: services ? readError : 'Chưa có cấu hình hợp đồng cho mạng này.', refresh: () => {++generation.current; return refresh();},
    tx, busy: busy || UNRESOLVED.has(tx.phase) && operation.current, error,
    dismissError,
    recheck: () => recheck(), run, checkFile,
    async loadText(uri) {const found = await loadEvidencePreview(uri, new AbortController().signal); return {text: found.text ?? '', hash: found.hash};},
    reviewerState: address => services!.staking.readForDisplay(address),
    reviewerReason: address => services && read.world.review ? reviewerAddressReason(address, read.world.review, services.reviewer) ?? '' : '',
    transactionUrl: hash => chainId === ANVIL_CHAIN_ID ? undefined : explorerTransaction(hash),
    projectPath: id => `/sepolia/projects/${id}`,
  };
}
