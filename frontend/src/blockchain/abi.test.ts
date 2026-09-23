import {decodeFunctionResult, encodeFunctionResult} from 'viem';
import {describe, expect, it} from 'vitest';
import {milestoneEscrowAbi} from './abi';

describe('MilestoneEscrow ABI', () => {
  it('decodes the deployed getMilestone struct shape used by the UI', () => {
    const milestone = {
      allocation: 400_000_000n,
      submissionDeadline: 2_000_000_000n,
      reviewDeadline: 2_000_100_000n,
      retryDeadline: 0n,
      rejectionCount: 0,
      criteriaHash: `0x${'1'.repeat(64)}` as const,
      evidenceHash: `0x${'2'.repeat(64)}` as const,
      evidenceURI: 'ipfs://evidence',
      state: 2,
    };
    const data = encodeFunctionResult({
      abi: milestoneEscrowAbi,
      functionName: 'getMilestone',
      result: milestone,
    });

    expect(decodeFunctionResult({
      abi: milestoneEscrowAbi,
      functionName: 'getMilestone',
      data,
    })).toEqual(milestone);
  });
});
