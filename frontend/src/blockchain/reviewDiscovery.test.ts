import {beforeEach, expect, it, vi} from 'vitest';
import {discoverInvitations} from './reviewDiscovery';
import {readProjectReview} from './reviewGateway';
import type {ReviewerGateway} from './reviewerGateway';
import {reviewConfig, reviewFixture} from './reviewFixtures.test-support';
vi.mock('./reviewGateway', () => ({readProjectReview: vi.fn()}));
const client = {getBlockNumber: vi.fn(), getBlock: vi.fn(), getLogs: vi.fn()};
const gateway = {config: reviewConfig, publicClient: client} as unknown as ReviewerGateway;
const s = reviewFixture();
const log = (projectId = s.projectId) => ({args: {projectId}, blockHash: s.blockHash, transactionHash: s.blockHash, logIndex: 1, removed: false});
beforeEach(() => {vi.resetAllMocks(); client.getBlockNumber.mockResolvedValue(100n); client.getBlock.mockResolvedValue({hash: s.blockHash}); client.getLogs.mockResolvedValue([log()]); vi.mocked(readProjectReview).mockResolvedValue(reviewFixture());});
it('targets both reviewer topics, dedupes candidates, hydrates at one B and reports complete coverage', async () => {
  const data = await discoverInvitations(gateway, s.account!.account);
  expect(client.getLogs).toHaveBeenCalledTimes(2); expect(client.getLogs.mock.calls[0][0].args).toEqual({proposedReviewer: s.account!.account}); expect(client.getLogs.mock.calls[1][0].args).toEqual({assignedReviewer: s.account!.account});
  expect(data.complete).toBe(true); expect(data.cards).toHaveLength(1); expect(readProjectReview).toHaveBeenCalledWith(gateway, s.projectId, s.account!.account, 100n);
});
it('yields after 20 calls with <=2000-block windows; continue resumes the cursor', async () => {
  client.getBlockNumber.mockResolvedValue(50000n); client.getLogs.mockResolvedValue([]);
  const first = await discoverInvitations(gateway, s.account!.account); expect(first.complete).toBe(false); expect(first.cursor.next).toBe(20001n); expect(client.getLogs).toHaveBeenCalledTimes(20);
  for (const [request] of client.getLogs.mock.calls) expect(request.toBlock - request.fromBlock).toBeLessThan(2000n);
  client.getLogs.mockClear(); await discoverInvitations(gateway, s.account!.account, first.cursor); expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(20001n);
});
it('provider range limits reduce windows without unbounded retries or false empty', async () => {
  client.getBlockNumber.mockResolvedValue(5000n); client.getLogs.mockRejectedValueOnce(new Error('range')); const data = await discoverInvitations(gateway, s.account!.account);
  expect(client.getLogs.mock.calls[2][0].toBlock).toBe(1000n); expect(data.complete).toBe(true);
  client.getLogs.mockRejectedValue(new Error('RPC')); await expect(discoverInvitations(gateway, s.account!.account)).rejects.toThrow('lịch sử'); expect(client.getLogs.mock.calls.length).toBeLessThan(40);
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
