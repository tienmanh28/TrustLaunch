import {parseAbiItem, type Address, type Hash} from 'viem';
import type {ReviewerGateway} from './reviewerGateway';
import {readProjectReview} from './reviewGateway';
import type {ProjectReviewSnapshot} from './reviewModel';
import {sameAddress} from './reviewModel';
const proposed = parseAbiItem('event ReviewProposed(bytes32 indexed proposalId, bytes32 indexed reviewId, address indexed proposedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 nonce, uint256 acceptBy, uint256 reviewDeadline, bytes32 evidenceHash, bytes32 criteriaHash)');
const accepted = parseAbiItem('event ReviewAccepted(bytes32 indexed reviewId, bytes32 indexed proposalId, address indexed assignedReviewer, bytes32 projectId, uint256 milestoneId, uint8 attempt, uint256 deadline)');
export interface DiscoveryCursor {next: bigint; through: bigint; hash: Hash; candidates: Hash[]; account: Address}
export interface InvitationDiscovery {cursor: DiscoveryCursor; complete: boolean; cards: ProjectReviewSnapshot[]; total: number; page: number}
export async function discoverInvitations(gateway: ReviewerGateway, account: Address, previous?: DiscoveryCursor, page = 0, signal?: AbortSignal, pinnedBlock?: bigint): Promise<InvitationDiscovery> {
  const client = gateway.publicClient, blockNumber = pinnedBlock ?? await client.getBlockNumber();
  const block = await client.getBlock({blockNumber});
  if (!block.hash) throw new Error('Chưa đọc được block canonical.');
  let cursor = previous;
  if (cursor && (!sameAddress(cursor.account, account) || cursor.through > blockNumber || (await client.getBlock({blockNumber: cursor.through})).hash !== cursor.hash)) cursor = undefined;
  const fromBlock = gateway.config.coordinatorDeploymentBlock ?? gateway.config.registryDeploymentBlock;
  if (fromBlock > blockNumber) throw new Error('Cấu hình block triển khai vượt quá chain hiện tại.');
  let next = cursor?.next ?? fromBlock;
  const initialNext = next;
  const candidates = new Set(cursor?.candidates ?? []);
  let calls = 0, window = 2000n;
  while (next <= blockNumber && calls < 20) {
    signal?.throwIfAborted();
    const end = next + window - 1n < blockNumber ? next + window - 1n : blockNumber;
    calls += 2;
    const results = await Promise.allSettled([
      client.getLogs({address: gateway.config.coordinatorAddress, event: proposed, args: {proposedReviewer: account}, fromBlock: next, toBlock: end, strict: true}),
      client.getLogs({address: gateway.config.coordinatorAddress, event: accepted, args: {assignedReviewer: account}, fromBlock: next, toBlock: end, strict: true}),
    ]);
    signal?.throwIfAborted();
    if (results.some(result => result.status === 'rejected')) {
      if (window === 1n) throw new Error('Chưa đọc được lịch sử lời mời; mở dự án bằng Project ID hoặc thử lại.');
      window = window / 2n; continue;
    }
    for (const result of results) if (result.status === 'fulfilled') for (const log of result.value) {
      if (log.removed || !log.blockHash || !log.transactionHash || log.logIndex === null) continue;
      if (log.args.projectId) candidates.add(log.args.projectId);
    }
    next = end + 1n;
  }
  if (calls >= 20 && next === initialNext) throw new Error('Chưa đọc được lịch sử lời mời; thử lại hoặc mở dự án bằng Project ID.');
  const ids = [...candidates], selected = ids.slice(page * 10, page * 10 + 10), cards: ProjectReviewSnapshot[] = [];
  for (let i = 0; i < selected.length; i += 4) {
    signal?.throwIfAborted();
    const group = await Promise.all(selected.slice(i, i + 4).map(id => readProjectReview(gateway, id, account, blockNumber)));
    cards.push(...group.filter(s => sameAddress(s.proposal.proposedReviewer, account) || sameAddress(s.review.assignedReviewer, account) || s.attempts?.some(a => sameAddress(a.review.assignedReviewer, account))));
  }
  if ((await client.getBlock({blockNumber})).hash !== block.hash) throw new Error('Lịch sử lời mời đã thay đổi do reorg. Đọc lại chain.');
  return {cursor: {next, through: blockNumber, hash: block.hash, candidates: ids, account}, complete: next > blockNumber, cards, total: ids.length, page};
}
