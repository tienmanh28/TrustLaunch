import {describe, expect, it, vi} from 'vitest';
import {ContractFunctionExecutionError, ContractFunctionRevertedError, zeroAddress, type Address} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {contributionGuardMessage, readContributionGuard, readCreateTermsBlock, type ContributionGuard} from './contributionGuard';

// Known issue G2-H1 (docs/KNOWN_LIMITATIONS.md): contributing must stay closed unless the chain
// proves the escrow is enrolled with Coordinator-accepted terms. Every unreadable state blocks.
const escrow = '0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848' as Address;
const coordinator = '0x7526bDd1F33f98fb30FA60eaeA404A2023713555' as Address;
const registry = '0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547' as Address;
const legacyReviewer = '0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69' as Address;
const H48 = 172800n;
const snapshot = (over: Partial<{reviewer: Address; reviewPeriod: bigint; retryPeriod: bigint}> = {}) =>
  ({reviewer: coordinator, reviewPeriod: H48, retryPeriod: H48, blockNumber: 12354963n, ...over});
const missingGetter = () => new ContractFunctionExecutionError(
  new ContractFunctionRevertedError({abi: milestoneEscrowAbi, functionName: 'enrollmentRegistry', data: '0x'}),
  {abi: milestoneEscrowAbi, functionName: 'enrollmentRegistry', contractAddress: escrow});

function client(values: Record<string, unknown>) {
  return {readContract: vi.fn(async ({functionName}: {functionName: string}) => {
    const value = values[functionName];
    if (value instanceof Error) throw value;
    return value;
  })};
}
const phase3 = (enrolled: unknown, over: Record<string, unknown> = {}) =>
  client({enrollmentRegistry: registry, isEnrolledEscrow: enrolled, REVIEW_PERIOD: H48, RETRY_PERIOD: H48, ...over});

describe('readContributionGuard: blocked', () => {
  it('blocks a Phase 3 escrow that is not enrolled, reading every value at the snapshot block', async () => {
    const c = phase3(false);
    await expect(readContributionGuard(c as never, escrow, snapshot(), coordinator)).resolves.toEqual({status: 'blocked', reason: 'not-enrolled'});
    for (const [call] of c.readContract.mock.calls) expect(call).toMatchObject({blockNumber: 12354963n});
    expect(c.readContract).toHaveBeenCalledWith(expect.objectContaining({address: coordinator, functionName: 'isEnrolledEscrow', args: [escrow]}));
  });

  it('blocks terms the Coordinator rejects even before enrollment is attempted (PoC case B: 72 h review)', async () => {
    const guard = await readContributionGuard(phase3(false) as never, escrow, snapshot({reviewPeriod: 259200n}), coordinator);
    expect(guard).toEqual({status: 'blocked', reason: 'terms-mismatch', reviewPeriod: 259200n, retryPeriod: H48, policyReviewPeriod: H48, policyRetryPeriod: H48});
    expect(contributionGuardMessage(guard)).toContain('72 giờ / 48 giờ');
  });

  it('an unknown Coordinator binding (non-zero enrollmentRegistry) also requires enrollment', async () => {
    const other = '0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF' as Address;
    await expect(readContributionGuard(phase3(false) as never, escrow, snapshot({reviewer: other}), coordinator)).resolves.toMatchObject({reason: 'not-enrolled'});
  });
});

describe('readContributionGuard: allowed', () => {
  it('allows an enrolled Phase 3 escrow with 48 h / 48 h terms', async () => {
    await expect(readContributionGuard(phase3(true) as never, escrow, snapshot(), coordinator)).resolves.toEqual({status: 'allowed', enrollmentRequired: true});
  });

  it('allows an escrow without a Coordinator binding (zero enrollmentRegistry): activation never waits for enrollment', async () => {
    const c = client({enrollmentRegistry: zeroAddress});
    await expect(readContributionGuard(c as never, escrow, snapshot({reviewer: legacyReviewer, retryPeriod: 259200n}), coordinator)).resolves.toEqual({status: 'allowed', enrollmentRequired: false});
    expect(c.readContract).toHaveBeenCalledTimes(1);
  });

  it('allows Phase 2 bytecode that has no enrollmentRegistry getter (EVM revert)', async () => {
    const c = client({enrollmentRegistry: missingGetter()});
    await expect(readContributionGuard(c as never, escrow, snapshot({reviewer: legacyReviewer}), coordinator)).resolves.toEqual({status: 'allowed', enrollmentRequired: false});
  });
});

describe('readContributionGuard: RPC read errors fail closed', () => {
  const rpcDown = () => new Error('HTTP request failed: 503');
  const cases: [string, ReturnType<typeof client>, Address][] = [
    ['escrow getter RPC failure', client({enrollmentRegistry: rpcDown()}), legacyReviewer],
    ['isEnrolledEscrow RPC failure', phase3(rpcDown()), coordinator],
    ['policy constant RPC failure', phase3(true, {RETRY_PERIOD: rpcDown()}), coordinator],
    ['malformed enrollment answer', phase3('yes'), coordinator],
    ['malformed escrow getter answer', client({enrollmentRegistry: true}), legacyReviewer],
  ];
  for (const [name, c, reviewer] of cases) it(name, async () => {
    const guard = await readContributionGuard(c as never, escrow, snapshot({reviewer}), coordinator);
    expect(guard).toEqual({status: 'blocked', reason: 'read-failed'});
    expect(contributionGuardMessage(guard)).toContain('chưa đọc được');
  });

  it('a revert from the known Coordinator escrow still requires enrollment (cannot downgrade to legacy)', async () => {
    const c = client({enrollmentRegistry: missingGetter(), isEnrolledEscrow: rpcDown(), REVIEW_PERIOD: H48, RETRY_PERIOD: H48});
    await expect(readContributionGuard(c as never, escrow, snapshot(), coordinator)).resolves.toEqual({status: 'blocked', reason: 'read-failed'});
  });
});

it('messages: checking and blocked have text; allowed has none', () => {
  const checking: ContributionGuard = {status: 'checking'};
  expect(contributionGuardMessage(checking)).toContain('Chưa thể góp vốn');
  expect(contributionGuardMessage({status: 'blocked', reason: 'not-enrolled'})).toContain('chưa đăng ký với Coordinator');
  expect(contributionGuardMessage({status: 'allowed', enrollmentRequired: true})).toBeUndefined();
});

describe('readCreateTermsBlock (create page, G2-H1 case B)', () => {
  const creating = (code: unknown, values: Record<string, unknown>) => ({
    getCode: vi.fn(async () => { if (code instanceof Error) throw code; return code; }),
    ...client(values),
  });
  const input = (over: Partial<{reviewPeriod: bigint; retryPeriod: bigint}> = {}) =>
    ({registry, reviewer: coordinator, reviewPeriod: H48, retryPeriod: 259200n, blockNumber: 12354963n, ...over});

  it('blocks a Coordinator reviewer bound to this Registry when periods differ from its policy', async () => {
    const c = creating('0x6080', {registry, REVIEW_PERIOD: H48, RETRY_PERIOD: H48});
    const reason = await readCreateTermsBlock(c as never, input());
    expect(reason).toContain('48 giờ / 72 giờ');
    expect(c.getCode).toHaveBeenCalledWith({address: coordinator, blockNumber: 12354963n});
    for (const [call] of c.readContract.mock.calls) expect(call).toMatchObject({blockNumber: 12354963n});
  });

  it('allows a Coordinator reviewer when periods match its policy', async () => {
    await expect(readCreateTermsBlock(creating('0x6080', {registry, REVIEW_PERIOD: H48, RETRY_PERIOD: H48}) as never, input({retryPeriod: H48}))).resolves.toBeUndefined();
  });

  it('allows an EOA reviewer with any periods without further reads', async () => {
    const c = creating('0x', {});
    await expect(readCreateTermsBlock(c as never, input())).resolves.toBeUndefined();
    expect(c.readContract).not.toHaveBeenCalled();
  });

  it('allows a contract reviewer without the registry getter or bound to another Registry', async () => {
    const legacy = creating('0x6080', {registry: missingGetter()});
    await expect(readCreateTermsBlock(legacy as never, input())).resolves.toBeUndefined();
    const other = creating('0x6080', {registry: legacyReviewer});
    await expect(readCreateTermsBlock(other as never, input())).resolves.toBeUndefined();
  });

  it.each([
    ['code read fails', creating(new Error('HTTP 503'), {})],
    ['registry read fails with an RPC error', creating('0x6080', {registry: new Error('HTTP 429')})],
    ['policy read fails', creating('0x6080', {registry, REVIEW_PERIOD: new Error('timeout'), RETRY_PERIOD: H48})],
    ['registry is malformed', creating('0x6080', {registry: 1n})],
    ['policy is malformed', creating('0x6080', {registry, REVIEW_PERIOD: '172800', RETRY_PERIOD: H48})],
  ])('fails closed when %s', async (_label, c) => {
    await expect(readCreateTermsBlock(c as never, input())).resolves.toContain('chưa đọc được reviewer');
  });
});
