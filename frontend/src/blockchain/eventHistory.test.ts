import {describe, expect, it} from 'vitest';
import {EVENT_BLOCK_WINDOW, eventRange} from './eventHistory';

describe('eventRange', () => {
  it('covers every block exactly once while paging back to deployment', () => {
    const deploymentBlock = 10n;
    const snapshotBlock = deploymentBlock + EVENT_BLOCK_WINDOW * 2n;
    const first = eventRange(deploymentBlock, snapshotBlock);
    const second = eventRange(deploymentBlock, snapshotBlock, first.nextToBlock);
    const third = eventRange(deploymentBlock, snapshotBlock, second.nextToBlock);

    expect(first.toBlock - first.fromBlock + 1n).toBe(EVENT_BLOCK_WINDOW);
    expect(second.toBlock).toBe(first.fromBlock - 1n);
    expect(third.toBlock).toBe(second.fromBlock - 1n);
    expect(third.fromBlock).toBe(deploymentBlock);
    expect(third.nextToBlock).toBeUndefined();
  });

  it('rejects a range outside the deployment-to-snapshot interval', () => {
    expect(() => eventRange(100n, 99n)).toThrow('Invalid escrow event block range');
    expect(() => eventRange(100n, 110n, 111n)).toThrow('Invalid escrow event block range');
  });
});
