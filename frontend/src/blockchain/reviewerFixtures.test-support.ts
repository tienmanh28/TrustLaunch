import type {ReviewerSnapshot} from './reviewerModel';
export const reviewerFixture = (): ReviewerSnapshot => ({account: `0x${'a'.repeat(40)}`, blockNumber: 100n,
  blockHash: `0x${'1'.repeat(64)}`, timestamp: 1000n, principal: 300_000_000n, locked: 100_000_000n,
  pending: 0n, readyAt: 0n, active: 1n, available: 200_000_000n, capacity: 2n, eligible: true,
  balance: 500_000_000n, allowance: 0n, minimum: 100_000_000n, bond: 100_000_000n, max: 4n, delay: 172800n});
