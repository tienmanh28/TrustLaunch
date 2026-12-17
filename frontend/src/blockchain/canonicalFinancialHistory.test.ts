import {encodeEventTopics,encodeAbiParameters} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {beforeEach, expect, it, vi} from 'vitest';
import {readCanonicalReviewerHistory, scanCanonicalHistory, projectFinancialHistory} from './canonicalFinancialHistory';
import {readReviewerHistory} from './reviewerHistoryGateway';
import {projectReviewerHistory, reviewerHistoryFor, reviewerHistoryTotals, type ReviewerHistorySnapshot} from './reviewerHistory';
import type {ReviewerGateway} from './reviewerGateway';
import captured from './financialHistory.fixture.json';
vi.mock('./reviewerHistoryGateway', () => ({readReviewerHistory: vi.fn()}));
const snapshot = captured.snapshot as ReviewerHistorySnapshot;
// Freeze a historical prefix from this captured fixture. The shipped pin may
// advance beyond the fixture and must never redefine this tail-replay scenario.
const prefixLogs = snapshot.logs.filter(l => BigInt(l.blockNumber) <= 11861021n);
const prefix: ReviewerHistorySnapshot = {...snapshot, throughBlock: '11861021',
 throughBlockHash: snapshot.blockHashes['11861021'], logs: prefixLogs,
 blockHashes: Object.fromEntries(Object.entries(snapshot.blockHashes).filter(([n]) => BigInt(n) <= 11861021n))};
const tail = snapshot.logs.filter(l => BigInt(l.blockNumber) > BigInt(prefix.throughBlock));
const reviewer = '0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
const d2 = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
const d2m = '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840';
const escrow = '0xbAbc80760486Bd170580Cedb21E36883d338ee43';
const client = {getBlock: vi.fn(), getLogs: vi.fn()};
const gateway = {config: {coordinatorAddress: snapshot.identity.coordinator, stakingAddress: snapshot.identity.staking, registryDeploymentBlock: 11852376n}, publicClient: client} as unknown as ReviewerGateway;
const signal = () => new AbortController().signal;
const rpcLogs = () => tail.map(l => ({...l, blockNumber: BigInt(l.blockNumber), removed: false}));
beforeEach(() => {
 vi.resetAllMocks(); vi.mocked(readReviewerHistory).mockResolvedValue({snapshot: prefix, entries: projectReviewerHistory(prefix.identity, prefix.logs)});
 client.getBlock.mockImplementation(async ({blockNumber, blockTag}) => ({number: blockTag ? BigInt(snapshot.throughBlock) : blockNumber,
 hash: blockTag ? snapshot.throughBlockHash : snapshot.blockHashes[String(blockNumber)]}));
 client.getLogs.mockImplementation(async ({fromBlock, toBlock}) => rpcLogs().filter(l => l.blockNumber >= fromBlock && l.blockNumber <= toBlock));
});
it('reconstructs actual D2 lock/release, earned/claimed reward and closed/refunded budget past the shipped cutoff', async () => {
 const data = await readCanonicalReviewerHistory(gateway, signal());
 expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(BigInt(prefix.throughBlock) + 1n);
 expect(data.snapshot.throughBlock).toBe(snapshot.throughBlock);
 const project = data.entries.filter(e => e.projectId === d2);
 expect(project.find(e => e.category === 'STAKE_LOCKED')?.amount).toBe('100000000');
 expect(project.find(e => e.category === 'STAKE_RELEASED')?.amount).toBe('100000000');
 expect(project.find(e => e.category === 'REWARD_EARNED')?.amount).toBe('10000000');
 expect(project.find(e => e.category === 'BUDGET_CLOSED')?.amount).toBe('10000000');
 expect(project.find(e => e.category === 'BUDGET_REFUNDED')?.amount).toBe('10000000');
 expect(reviewerHistoryTotals(data.entries, reviewer)).toMatchObject({earned: 10_000_000n, claimed: 10_000_000n});
});
it('fresh reload and duplicated reversed RPC logs yield identical sorted unique rows', async () => {
 const a = await readCanonicalReviewerHistory(gateway, signal());
 client.getLogs.mockImplementation(async ({fromBlock, toBlock}) => [...rpcLogs(), ...rpcLogs()].reverse().filter(l => l.blockNumber >= fromBlock && l.blockNumber <= toBlock));
 const b = await readCanonicalReviewerHistory(gateway, signal()); expect(b.entries).toEqual(a.entries);
 expect(new Set(b.entries.map(e => e.id)).size).toBe(b.entries.length);
});
it('reward claim stays wallet-global and is scoped only to its proven reviewer', async () => {
 const data = await readCanonicalReviewerHistory(gateway, signal());
 const claim = data.entries.find(e => e.category === 'REWARD_CLAIMED')!;
 expect(claim.scope).toBe('wallet'); expect(claim.projectId).toBeUndefined(); expect(claim.reviewId).toBeUndefined();
 expect(reviewerHistoryFor(data.entries, '0x000000000000000000000000000000000000beef')).toEqual([]);
 expect(reviewerHistoryFor(data.entries, creator)).not.toContain(claim);
 expect(reviewerHistoryFor(data.entries, reviewer)).toContain(claim);
});
it.each(['fork', 'removed', 'outside', 'foreign', 'malformed'])('fails closed for %s tail evidence', async kind => {
 const bad = rpcLogs()[0];
 if (kind === 'fork') bad.blockHash = `0x${'f'.repeat(64)}`;
 if (kind === 'removed') bad.removed = true;
 if (kind === 'outside') bad.blockNumber = BigInt(snapshot.throughBlock) + 1n;
 if (kind === 'foreign') bad.address = '0x000000000000000000000000000000000000beef';
 if (kind === 'malformed') bad.data = '0x';
 client.getLogs.mockResolvedValue([bad]); await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toThrow();
});
it('rejects a changing finalized cutoff', async () => {
 const original = client.getBlock.getMockImplementation()!;
 client.getBlock.mockImplementation(async args => args.blockNumber === BigInt(snapshot.throughBlock) ? {hash: `0x${'f'.repeat(64)}`} : original(args));
 await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toThrow('thay đổi');
});
it('rejects a finalized cutoff older than the pinned prefix', async () => {
 client.getBlock.mockResolvedValue({number: BigInt(prefix.throughBlock) - 1n, hash: prefix.throughBlockHash});
 await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toThrow('finalized');
});
it('adaptive bounded scanning does not promote RPC failure to empty history', async () => {
 client.getLogs.mockRejectedValueOnce(new Error('range')).mockResolvedValue([]);
 await scanCanonicalHistory(gateway, [escrow], 1n, 2001n, signal()); expect(client.getLogs.mock.calls[1][0].toBlock).toBe(1000n);
 client.getLogs.mockRejectedValue(new Error('offline')); await expect(scanCanonicalHistory(gateway, [escrow], 1n, 2001n, signal())).rejects.toThrow('offline');
});
it('caps RPC calls rather than claim successful partial coverage', async () => {
 // 101 windows can never fit the 100-call limit: same error, but no wasted requests.
 client.getLogs.mockResolvedValue([]); await expect(scanCanonicalHistory(gateway, [escrow], 1n, 202000n, signal())).rejects.toThrow('giới hạn');
 expect(client.getLogs).toHaveBeenCalledTimes(0);
 await expect(scanCanonicalHistory(gateway, [escrow], 1n, 200001n, signal())).rejects.toThrow('giới hạn');
 expect(client.getLogs).toHaveBeenCalledTimes(0);
});
it('a range of exactly 100 windows is still scanned in full', async () => {
 client.getLogs.mockResolvedValue([]); await expect(scanCanonicalHistory(gateway, [escrow], 1n, 200000n, signal())).resolves.toEqual([]);
 expect(client.getLogs).toHaveBeenCalledTimes(100);
 expect(client.getLogs.mock.calls[99][0]).toMatchObject({fromBlock: 198001n, toBlock: 200000n});
});
it('the 100-call limit still applies when RPC errors shrink the window', async () => {
 client.getLogs.mockRejectedValueOnce(new Error('range')).mockResolvedValue([]);
 await expect(scanCanonicalHistory(gateway, [escrow], 1n, 200000n, signal())).rejects.toThrow('giới hạn');
 expect(client.getLogs).toHaveBeenCalledTimes(100);
});
it('canceling an account read prevents a late tail response', async () => {
 const controller = new AbortController(); client.getLogs.mockImplementation(async () => {controller.abort(); return [];});
 await expect(readCanonicalReviewerHistory(gateway, controller.signal)).rejects.toThrow();
});
it('actual D2 escrow history includes withdrawal/contribution/finalization and strictly excludes global reward claims', async () => {
 const history = await readCanonicalReviewerHistory(gateway, signal());
 const a = projectFinancialHistory(history, d2, escrow, captured.escrowLogs as never);
 expect(a.find(e => e.category === 'CreatorWithdrawal')).toMatchObject({amount: '1000000', transactionHash: '0xa9054e858afd1eb4ee5e4cf9ecb5cac85ebb543af32c7cf9a93cfdd0879f1519'});
 expect(a.map(e => e.category)).toContain('ContributionReceived'); expect(a.map(e => e.category)).toContain('MilestoneFinalized');
 expect(a.map(e => e.category)).toContain('BUDGET_REFUNDED'); expect(a.map(e => e.category)).not.toContain('REWARD_CLAIMED');
 expect(a.every(e => e.projectId === d2)).toBe(true);
 expect(projectFinancialHistory(history, d2, escrow, [...captured.escrowLogs, ...captured.escrowLogs].reverse() as never)).toEqual(a);
});
it('project attribution rejects a foreign escrow and malformed known events', async () => {
 const history = await readCanonicalReviewerHistory(gateway, signal());
 expect(() => projectFinancialHistory(history, d2, '0x000000000000000000000000000000000000beef', captured.escrowLogs as never)).toThrow('liên kết');
 expect(() => projectFinancialHistory(history, d2, escrow, [{...captured.escrowLogs[0], data: '0x'}] as never)).toThrow();
});
it('active D2-M has canonical acceptance and lock without fabricated reward/release/timeout', async () => {
 const data = await readCanonicalReviewerHistory(gateway, signal()); const own = data.entries.filter(e => e.projectId === d2m);
 expect(own.map(e => e.category)).toContain('STAKE_LOCKED'); expect(own.map(e => e.category)).toContain('REVIEW_ACCEPTED');
 expect(own.map(e => e.category)).not.toContain('REWARD_EARNED'); expect(own.map(e => e.category)).not.toContain('STAKE_RELEASED'); expect(own.map(e => e.category)).not.toContain('REVIEW_TIMED_OUT');
});

it('refund uses its emitted amount and contributor without inferring it from the principal or balance',async()=>{
 const history=await readCanonicalReviewerHistory(gateway,signal());
 const event=milestoneEscrowAbi.find(a=>a.type==='event'&&a.name==='RefundClaimed') as any;
 const args={contributor:creator,principal:1_000_000n,amount:500_000n};
 const log={address:escrow,blockNumber:history.snapshot.throughBlock,blockHash:history.snapshot.throughBlockHash,transactionHash:`0x${'a'.repeat(64)}`,logIndex:999,
 topics:encodeEventTopics({abi:[event],eventName:'RefundClaimed',args} as never),data:encodeAbiParameters(event.inputs.filter((i:any)=>!i.indexed),[args.principal,args.amount])};
 const rows=projectFinancialHistory(history,d2,escrow,[log] as never);
 expect(rows.find(e=>e.category==='RefundClaimed')).toMatchObject({amount:'500000',beneficiary:creator,projectId:d2,scope:'project'});
});
