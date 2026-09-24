import type {OnchainEvent} from './types';

export const EVENT_BLOCK_WINDOW = 2_000n;

export interface OnchainEventPage {
  events: OnchainEvent[];
  fromBlock: bigint;
  toBlock: bigint;
  nextToBlock?: bigint;
}

export function eventRange(deploymentBlock: bigint, snapshotBlock: bigint, toBlock = snapshotBlock) {
  if (deploymentBlock < 0n || toBlock < deploymentBlock || toBlock > snapshotBlock) {
    throw new Error('Invalid escrow event block range');
  }

  const fromBlock = toBlock - deploymentBlock < EVENT_BLOCK_WINDOW
    ? deploymentBlock
    : toBlock - EVENT_BLOCK_WINDOW + 1n;

  return {
    fromBlock,
    toBlock,
    nextToBlock: fromBlock > deploymentBlock ? fromBlock - 1n : undefined,
  };
}
