import {beforeEach, expect, it, vi} from 'vitest';
import {discoverInvitations} from './reviewDiscovery';
import {readReviewerHistory} from './reviewerHistoryGateway';
import {readProjectReview} from './reviewGateway';
import type {ReviewerGateway} from './reviewerGateway';
import {reviewConfig, reviewFixture} from './reviewFixtures.test-support';
import {invitationStatus} from './reviewModel';
vi.mock('./reviewerHistoryGateway', () => ({readReviewerHistory: vi.fn()}));
vi.mock('./reviewGateway', () => ({readProjectReview: vi.fn()}));
const client = {getBlockNumber: vi.fn(), getBlock: vi.fn(), getLogs: vi.fn()};
const gateway = {config: reviewConfig, publicClient: client} as unknown as ReviewerGateway;
const s = reviewFixture();
const log = (projectId = s.projectId) => ({args: {projectId}, blockHash: s.blockHash, transactionHash: s.blockHash, logIndex: 1, removed: false});
beforeEach(() => {vi.resetAllMocks(); vi.mocked(readReviewerHistory).mockRejectedValue(new Error('No snapshot')); client.getBlockNumber.mockResolvedValue(100n); client.getBlock.mockResolvedValue({hash: s.blockHash}); client.getLogs.mockResolvedValue([log()]); vi.mocked(readProjectReview).mockResolvedValue(reviewFixture());});
it('targets both reviewer topics, dedupes candidates, hydrates at one B and reports complete coverage', async () => {
  const data = await discoverInvitations(gateway, s.account!.account);
  expect(client.getLogs).toHaveBeenCalledTimes(2); expect(client.getLogs.mock.calls[0][0].args).toEqual({proposedReviewer: s.account!.account}); expect(client.getLogs.mock.calls[1][0].args).toEqual({assignedReviewer: s.account!.account});
  expect(data.complete).toBe(true); expect(data.cards).toHaveLength(1); expect(readProjectReview).toHaveBeenCalledWith(gateway, s.projectId, s.account!.account, 100n);
});
it('bounds recent plus historical calls with <=2000-block windows; continuation resumes old coverage', async () => {
  client.getBlockNumber.mockResolvedValue(50000n); client.getLogs.mockResolvedValue([]);
  const first = await discoverInvitations(gateway, s.account!.account); expect(first.complete).toBe(false); expect(first.cursor.next).toBe(20001n); expect(client.getLogs).toHaveBeenCalledTimes(30);
  for (const [request] of client.getLogs.mock.calls) expect(request.toBlock - request.fromBlock).toBeLessThan(2000n);
  client.getLogs.mockClear(); await discoverInvitations(gateway, s.account!.account, first.cursor); expect(client.getLogs.mock.calls.some(([r]) => r.fromBlock === 20001n)).toBe(true);
});
it('provider range limits reduce windows without unbounded retries or false empty', async () => {
  client.getBlockNumber.mockResolvedValue(5000n); client.getLogs.mockRejectedValueOnce(new Error('range')); const data = await discoverInvitations(gateway, s.account!.account);
  expect(BigInt(client.getLogs.mock.calls[2][0].toBlock) - BigInt(client.getLogs.mock.calls[2][0].fromBlock) + 1n).toBe(1000n); expect(data.complete).toBe(true);
  client.getLogs.mockClear(); client.getLogs.mockRejectedValue(new Error('RPC')); const failed = await discoverInvitations(gateway, s.account!.account); expect(failed.complete).toBe(false); expect(failed.historyDegraded).toBe(true); expect(failed.cards).toHaveLength(0); expect(client.getLogs.mock.calls.length).toBeLessThanOrEqual(20);
});
it('canonical cursor mismatch resets orphaned candidates; unrelated latest reviewer is filtered', async () => {
  const first = await discoverInvitations(gateway, s.account!.account); client.getBlock.mockResolvedValue({hash: `0x${'7'.repeat(64)}`}); client.getLogs.mockResolvedValue([]); client.getLogs.mockClear();
  const data = await discoverInvitations(gateway, s.account!.account, first.cursor); expect(data.cards).toHaveLength(0); expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(1n);
  client.getLogs.mockResolvedValue([log()]); const other = reviewFixture(); other.proposal.proposedReviewer = reviewConfig.registryAddress; vi.mocked(readProjectReview).mockResolvedValue(other);
  expect((await discoverInvitations(gateway, s.account!.account)).cards).toHaveLength(0);
});
it('never silently hides hydration RPC failure and supports cancellation', async () => {
  vi.mocked(readProjectReview).mockRejectedValue(new Error('RPC')); await expect(discoverInvitations(gateway, s.account!.account)).rejects.toThrow('RPC');
  const controller = new AbortController(); controller.abort(); await expect(discoverInvitations(gateway, s.account!.account, undefined, 0, controller.signal)).rejects.toThrow();
});
it('caps hydration at 10 cards/page and batches concurrency at most 4', async () => {
  client.getLogs.mockResolvedValue(Array.from({length: 12}, (_, i) => log(`0x${(i + 1).toString(16).padStart(64, '0')}`)));
  let active = 0, max = 0; vi.mocked(readProjectReview).mockImplementation(async () => {active++; max = Math.max(max, active); await new Promise(resolve => setTimeout(resolve, 1)); active--; return reviewFixture();});
  const data = await discoverInvitations(gateway, s.account!.account); expect(data.total).toBe(12); expect(data.cards).toHaveLength(10); expect(max).toBe(4);
});
it('starts at configured coordinator deployment block, rejects a future block, and keeps the safe Registry fallback', async () => {
  const configured = {...gateway, config: {...reviewConfig, coordinatorDeploymentBlock: 50n}} as ReviewerGateway;
  await discoverInvitations(configured, s.account!.account); expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(50n);
  configured.config.coordinatorDeploymentBlock = 101n; await expect(discoverInvitations(configured, s.account!.account)).rejects.toThrow('triển khai');
});
it('post-receipt discovery pins every card to the same block as the refreshed dashboard account', async () => {
  client.getBlockNumber.mockResolvedValue(101n); await discoverInvitations(gateway, s.account!.account, undefined, 0, undefined, 100n);
  expect(client.getBlockNumber).not.toHaveBeenCalled(); expect(client.getLogs.mock.calls[0][0].toBlock).toBe(100n); expect(readProjectReview).toHaveBeenCalledWith(gateway, s.projectId, s.account!.account, 100n);
});

it('uses the verified D3 prefix and scans the entire live tail, never the stale cutoff alone', async () => {
  client.getBlockNumber.mockResolvedValue(30000n);
  vi.mocked(readReviewerHistory).mockResolvedValue({snapshot: {throughBlock: '29990', throughBlockHash: s.blockHash}, entries: [{event: 'ReviewProposed', reviewer: s.account!.account, projectId: s.projectId}]} as never);
  client.getLogs.mockResolvedValue([]);
  const data = await discoverInvitations(gateway, s.account!.account);
  expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(28001n);
  expect(client.getLogs.mock.calls[0][0].toBlock).toBe(30000n);
  expect(data.cards).toHaveLength(1); expect(data.complete).toBe(true);
});
it('discovers recent invitations before historical continuation, not after reaching the old cursor', async () => {
  client.getBlockNumber.mockResolvedValue(21050n);
  client.getLogs.mockImplementation(async ({toBlock}) => toBlock > 20000n ? [log(), log()] : []);
  const first = await discoverInvitations(gateway, s.account!.account);
  expect(first.cards).toHaveLength(1);
  const second = await discoverInvitations(gateway, s.account!.account, first.cursor);
  expect(second.complete).toBe(true); expect(second.cards).toHaveLength(1);
  expect(second.cursor.candidates).toEqual([s.projectId]);
});
it('ignores a future D3 cutoff and resumes scanning recent blocks after a completed cursor', async () => {
  vi.mocked(readReviewerHistory).mockResolvedValue({snapshot: {throughBlock: '101'}, entries: []} as never);
  const first = await discoverInvitations(gateway, s.account!.account);
  expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(1n);
  client.getBlockNumber.mockResolvedValue(110n); client.getLogs.mockClear();
  await discoverInvitations(gateway, s.account!.account, first.cursor);
  expect(client.getLogs.mock.calls[0][0].toBlock).toBe(110n);
});
it('excludes a candidate assigned only to another reviewer', async () => {
  const other = reviewFixture(); other.proposal.proposedReviewer = reviewConfig.registryAddress;
  vi.mocked(readProjectReview).mockResolvedValue(other);
  const result = await discoverInvitations(gateway, s.account!.account);
  expect(result.cards).toHaveLength(0);
});
it('discovers and directly verifies attempt2 before a pruned old range, preserving its candidate on the next refresh', async () => {
  client.getBlockNumber.mockResolvedValue(50000n);
  const current = reviewFixture(); current.proposal.snapshot.attempt = 2; current.milestone.rejectionCount = 1;
  const old = reviewFixture(); old.projectId = `0x${'7'.repeat(64)}`; old.proposal.open = false;
  vi.mocked(readReviewerHistory).mockResolvedValue({snapshot: {throughBlock: '10000', throughBlockHash: s.blockHash},
    entries: [{event: 'ReviewProposed', reviewer: s.account!.account, projectId: old.projectId}]} as never);
  client.getLogs.mockImplementation(async ({fromBlock, toBlock, event}) => {
    if (fromBlock < 40001n) throw new Error('pruned history unavailable');
    return toBlock === 50000n && event.name === 'ReviewProposed' ? [log()] : [];
  });
  vi.mocked(readProjectReview).mockImplementation(async (_, id) => id === old.projectId ? old : current);
  const first = await discoverInvitations(gateway, s.account!.account);
  expect(first.complete).toBe(false); expect(first.historyDegraded).toBe(true);
  expect(first.historyError).toContain('pruned history unavailable');
  expect(first.cursor.next).toBe(10001n); expect(first.cursor.candidates).toContain(current.projectId);
  expect(first.cards.filter(card => invitationStatus(card) === 'pending').map(card => card.proposal.id)).toEqual([current.proposal.id]);
  expect(client.getLogs.mock.calls.filter(([r]) => r.fromBlock < 40001n)).toHaveLength(2);
  client.getLogs.mockClear(); client.getLogs.mockRejectedValue(new Error('pruned history unavailable'));
  const second = await discoverInvitations(gateway, s.account!.account, first.cursor);
  expect(second.cards.some(card => card.proposal.id === current.proposal.id && invitationStatus(card) === 'pending')).toBe(true);
  expect(readProjectReview).toHaveBeenCalledWith(gateway, current.projectId, s.account!.account, 50000n);
});
it('never uses a previously discovered proposal when its fresh direct read fails', async () => {
  const first = await discoverInvitations(gateway, s.account!.account);
  vi.mocked(readProjectReview).mockRejectedValue(new Error('getProposal fresh read unavailable'));
  await expect(discoverInvitations(gateway, s.account!.account, first.cursor)).rejects.toThrow('getProposal fresh read unavailable');
});
