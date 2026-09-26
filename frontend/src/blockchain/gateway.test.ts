import {encodeAbiParameters, encodeEventTopics} from 'viem';
import {describe, expect, it, vi} from 'vitest';
import {milestoneEscrowAbi} from './abi';
import {SepoliaGateway, WalletUnavailableError} from './gateway';

describe('SepoliaGateway wallet connection', () => {
  it('reports a missing browser wallet before requesting any account or transaction', async () => {
    vi.stubGlobal('window', {});
    try {
      const gateway = new SepoliaGateway({
        chainId: 11155111,
        mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`,
        escrowDeploymentBlock: 10n,
      });
      await expect(gateway.connect()).rejects.toBeInstanceOf(WalletUnavailableError);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('SepoliaGateway event history', () => {
  it('queries one bounded page and decodes real escrow logs', async () => {
    const contributor = `0x${'1'.repeat(40)}` as const;
    const transactionHash = `0x${'a'.repeat(64)}` as const;
    const gateway = new SepoliaGateway({
      chainId: 11155111,
      mockUSDCAddress: `0x${'2'.repeat(40)}`,
      escrowAddress: `0x${'3'.repeat(40)}`,
      escrowDeploymentBlock: 10n,
    });
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    const getLogs = vi.spyOn(gateway.publicClient, 'getLogs').mockResolvedValue([{
      topics: encodeEventTopics({abi: milestoneEscrowAbi, eventName: 'ContributionReceived', args: {contributor}}),
      data: encodeAbiParameters([{type: 'uint256'}, {type: 'uint256'}], [100_000_000n, 100_000_000n]),
      blockNumber: 3_000n,
      logIndex: 1,
      transactionHash,
    }] as never);

    const page = await gateway.readEvents(4_000n, 3_000n);

    expect(getLogs).toHaveBeenCalledWith({
      address: gateway.config.escrowAddress,
      fromBlock: 1_001n,
      toBlock: 3_000n,
    });
    expect(page.nextToBlock).toBe(1_000n);
    expect(page.events).toMatchObject([{
      eventName: 'ContributionReceived',
      blockNumber: 3_000n,
      transactionHash,
      args: {contributor, receivedAmount: 100_000_000n},
    }]);
  });
});
