import {parseAbiItem, type Address, type Hash} from 'viem';
import type {ReviewerGateway} from './reviewerGateway';
import {readProjectReview} from './reviewGateway';
import type {ProjectReviewSnapshot} from './reviewModel';
import {sameAddress} from './reviewModel';
import {readReviewerHistory} from './reviewerHistoryGateway';
const proposed = parseAbiItem('event ReviewProposed(bytes32 indexed proposalId, bytes32 indexed reviewId, address indexed proposedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 nonce, uint256 acceptBy, uint256 reviewDeadline, bytes32 evidenceHash, bytes32 criteriaHash)');
const accepted = parseAbiItem('event ReviewAccepted(bytes32 indexed reviewId, bytes32 indexed proposalId, address indexed assignedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 deadline)');
export interface DiscoveryCursor {next: bigint; through: bigint; hash: Hash; candidates: Hash[]; account: Address}
export interface InvitationDiscovery {cursor: DiscoveryCursor; complete: boolean; cards: ProjectReviewSnapshot[]; total: number; page: number; historyDegraded?: boolean; historyError?: string}
const RECENT_BLOCKS = 10_000n;
const prunedHistory = (cause: unknown) => /pruned.*history|history.*pruned|history unavailable/i.test(cause instanceof Error ? cause.message : String(cause));
export async function discoverInvitations(gateway: ReviewerGateway, account: Address, previous?: DiscoveryCursor, page = 0, signal?: AbortSignal, pinnedBlock?: bigint): Promise<InvitationDiscovery> {
  const client = gateway.publicClient, blockNumber = pinnedBlock ?? await client.getBlockNumber();
  const block = await client.getBlock({blockNumber});
  if (!block.hash) throw new Error('Chưa đọc được block canonical.');
  let cursor = previous;
  if (cursor && (!sameAddress(cursor.account, account) || cursor.through > blockNumber || (await client.getBlock({blockNumber: cursor.through})).hash !== cursor.hash)) cursor = undefined;
  const fromBlock = gateway.config.coordinatorDeploymentBlock ?? gateway.config.registryDeploymentBlock;
  if (fromBlock > blockNumber) throw new Error('Cấu hình block triển khai vượt quá chain hiện tại.');
  const recentStart = blockNumber - RECENT_BLOCKS + 1n > fromBlock ? blockNumber - RECENT_BLOCKS + 1n : fromBlock;
  const candidates = new Set((cursor?.candidates ?? []).map(id => id.toLowerCase() as Hash));
  const historyErrors: string[] = [];
  // Discover the newest proposals first. Old gaps affect coverage, never the
  // authority of a candidate subsequently verified directly at this block.
  const scan = async (start: bigint, finish: bigint, reverse: boolean, scanSignal = signal) => {
    let position = reverse ? finish : start, calls = 0, window = 2000n;
    let lastFailure = '';
    while ((reverse ? position >= start : position <= finish) && calls < 20) {
      signal?.throwIfAborted();
      scanSignal?.throwIfAborted();
      const low = reverse ? (position - window + 1n > start ? position - window + 1n : start) : position;
      const high = reverse ? position : (position + window - 1n < finish ? position + window - 1n : finish);
      const results = await Promise.allSettled([
        client.getLogs({address: gateway.config.coordinatorAddress, event: proposed, args: {proposedReviewer: account}, fromBlock: low, toBlock: high, strict: true}),
        client.getLogs({address: gateway.config.coordinatorAddress, event: accepted, args: {assignedReviewer: account}, fromBlock: low, toBlock: high, strict: true}),
      ]);
      calls += 2;
      signal?.throwIfAborted(); scanSignal?.throwIfAborted();
      // Keep useful results even when the other event query fails.
      for (const result of results) if (result.status === 'fulfilled') for (const log of result.value) {
        const validIdentity = !log.removed && !!log.blockHash && !!log.transactionHash && log.logIndex !== null;
        if (validIdentity && log.args.projectId) candidates.add(log.args.projectId.toLowerCase() as Hash);
      }
      const failed = results.filter(r => r.status === 'rejected');
      if (failed.length) {
        const messages = failed.map(r => r.reason instanceof Error ? r.reason.message : String(r.reason));
        lastFailure = messages.join('\n');
        // Pruning is not a range-size limit. Do not repeatedly halve/retry it.
        if (failed.some(r => prunedHistory(r.reason)) || window === 1n) {
          historyErrors.push(...messages);
          return {next: position, complete: false};
        }
        window /= 2n; continue;
      }
      position = reverse ? low - 1n : high + 1n;
    }
    const complete = reverse ? position < start : position > finish;
    if (!complete) historyErrors.push(lastFailure || 'Invitation event coverage is partial; bounded scan budget reached.');
    return {next: position, complete};
  };
  const recent = await scan(recentStart, blockNumber, true);
  if (!cursor && recentStart > fromBlock) {
    // Prefix availability is optional and bounded independently from live reads.
    const abort = new AbortController();
    const cancel = () => abort.abort(signal?.reason);
    signal?.addEventListener('abort', cancel, {once: true});
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const history = await Promise.race([readReviewerHistory(gateway, abort.signal), new Promise<never>((_, reject) => {
        timer = setTimeout(() => {abort.abort(); reject(new Error('Historical prefix timeout: 3s'));}, 3000);
      })]);
      const through = BigInt(history.snapshot.throughBlock);
      if (through <= blockNumber) {
        const entries = history.entries.filter(e => (e.event === 'ReviewProposed' || e.event === 'ReviewAccepted') && sameAddress(e.reviewer, account));
        for (const entry of entries) if (entry.projectId) candidates.add(entry.projectId.toLowerCase() as Hash);
        cursor = {account, next: through + 1n, through, hash: history.snapshot.throughBlockHash, candidates: [...candidates]};
      }
    } catch {
      signal?.throwIfAborted();
    } finally {clearTimeout(timer); signal?.removeEventListener('abort', cancel);}
  }
  let next = cursor?.next ?? fromBlock;
  if (next < recentStart) {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([scan(next, recentStart - 1n, false, abort.signal), new Promise<never>((_, reject) => {
        timer = setTimeout(() => {abort.abort(); reject(new Error('Historical log scan timeout: 6s'));}, 6000);
      })]);
      next = result.next;
    } catch (cause) {
      signal?.throwIfAborted();
      historyErrors.push(cause instanceof Error ? cause.message : String(cause));
    } finally {clearTimeout(timer);}
  }
  const complete = recent.complete && next >= recentStart;
  if (complete) next = blockNumber + 1n;
  const ids = [...candidates].sort(), selected = ids.slice(page * 10, page * 10 + 10), cards: ProjectReviewSnapshot[] = [];
  for (let i = 0; i < selected.length; i += 4) {
    signal?.throwIfAborted();
    // Any failure here rejects discovery and blocks actions: current proposal,
    // escrow, milestone, attempt and reviewer stake must all be freshly verified.
    const group = await Promise.all(selected.slice(i, i + 4).map(id => readProjectReview(gateway, id, account, blockNumber)));
    for (const card of group) if (card.proposalHistoryError) historyErrors.push(card.proposalHistoryError);
    cards.push(...group.filter(s => sameAddress(s.proposal.proposedReviewer, account) || sameAddress(s.review.assignedReviewer, account) || s.attempts?.some(a => sameAddress(a.review.assignedReviewer, account))));
  }
  if ((await client.getBlock({blockNumber})).hash !== block.hash) throw new Error('Lịch sử lời mời đã thay đổi do reorg. Đọc lại chain.');
  signal?.throwIfAborted();
  // Budget-only partial coverage can continue automatically. Explicit old-log
  // failures remain visible but must not block a directly verified invitation.
  const historyDegraded = historyErrors.some(e => e !== 'Invitation event coverage is partial; bounded scan budget reached.');
  return {cursor: {next, through: blockNumber, hash: block.hash, candidates: ids, account}, complete, cards, total: ids.length, page,
    historyDegraded, historyError: historyErrors.join('\n')};
}
