// v1 (Phase 1 single escrow) only. It does not know the v2 limits (activation window, one-day milestone buffer,
// duration caps) and it reads PRIVATE_KEY from the environment. For v2 use `bun run v2:deploy` in frontend/.
import {execFileSync} from 'node:child_process';

const SEPOLIA_CHAIN_ID = 11155111;
const UINT64_MAX = (1n << 64n) - 1n;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function integer(name: string, fallback: bigint): bigint {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${name} must be an unsigned integer`);
  return BigInt(value);
}

function cast(args: string[]): string {
  try {
    return execFileSync('cast', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
  } catch {
    throw new Error('A cast command failed during preflight; secret command arguments were suppressed');
  }
}

function address(value: string, label: string): string {
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) throw new Error(`${label} is not a valid EVM address`);
  return cast(['to-check-sum-address', value]);
}

function checkedTimestamp(base: bigint, duration: bigint, label: string): bigint {
  if (duration === 0n) throw new Error(`${label} must be greater than zero`);
  const result = base + duration;
  if (result > UINT64_MAX) throw new Error(`${label} produces a timestamp larger than uint64`);
  return result;
}

const rpcUrl = required('SEPOLIA_RPC_URL');
const privateKey = required('PRIVATE_KEY');
const reviewer = address(required('REVIEWER_ADDRESS'), 'REVIEWER_ADDRESS');
const deployer = address(cast(['wallet', 'address', '--private-key', privateKey]), 'deployer');
const creator = address(process.env.CREATOR_ADDRESS?.trim() || deployer, 'CREATOR_ADDRESS');

const chainId = Number(cast(['chain-id', '--rpc-url', rpcUrl]));
if (chainId !== SEPOLIA_CHAIN_ID) {
  throw new Error(`Wrong RPC chain: expected ${SEPOLIA_CHAIN_ID}, received ${chainId}`);
}
if (creator.toLowerCase() === reviewer.toLowerCase()) {
  throw new Error('Creator and reviewer must be different addresses');
}

const balanceWei = BigInt(cast(['balance', deployer, '--rpc-url', rpcUrl]));
if (balanceWei === 0n) throw new Error('Deployer has no Sepolia ETH');

const latestBlock = JSON.parse(cast(['block', 'latest', '--json', '--rpc-url', rpcUrl])) as {timestamp: string};
const latestTimestamp = BigInt(latestBlock.timestamp);
const fundingGoal = integer('FUNDING_GOAL', 1_000_000_000n);
const firstAllocation = integer('MILESTONE_ONE_ALLOCATION', 400_000_000n);
if (fundingGoal === 0n || fundingGoal > (1n << 128n) - 1n) throw new Error('FUNDING_GOAL is outside contract bounds');
if (firstAllocation === 0n || firstAllocation >= fundingGoal) {
  throw new Error('MILESTONE_ONE_ALLOCATION must be between zero and FUNDING_GOAL');
}

const fundingDeadline = checkedTimestamp(
  latestTimestamp,
  integer('FUNDING_DURATION_SECONDS', 604_800n),
  'FUNDING_DURATION_SECONDS',
);
const firstDeadline = checkedTimestamp(
  fundingDeadline,
  integer('MILESTONE_ONE_DURATION_SECONDS', 1_209_600n),
  'MILESTONE_ONE_DURATION_SECONDS',
);
const secondDeadline = checkedTimestamp(
  firstDeadline,
  integer('MILESTONE_TWO_DURATION_SECONDS', 1_209_600n),
  'MILESTONE_TWO_DURATION_SECONDS',
);
const reviewPeriod = integer('REVIEW_PERIOD_SECONDS', 172_800n);
const retryPeriod = integer('RETRY_PERIOD_SECONDS', 259_200n);
if (reviewPeriod === 0n || reviewPeriod > UINT64_MAX || retryPeriod === 0n || retryPeriod > UINT64_MAX) {
  throw new Error('Review and retry periods must fit uint64 and be nonzero');
}

console.log(JSON.stringify({
  status: 'ready',
  chainId,
  deployer,
  creator,
  reviewer,
  deployerBalanceWei: balanceWei.toString(),
  explorerApiKeyConfigured: Boolean(process.env.ETHERSCAN_API_KEY?.trim()),
  fundingGoal: fundingGoal.toString(),
  allocations: [firstAllocation.toString(), (fundingGoal - firstAllocation).toString()],
  fundingDeadline: fundingDeadline.toString(),
  milestoneDeadlines: [firstDeadline.toString(), secondDeadline.toString()],
  reviewPeriod: reviewPeriod.toString(),
  retryPeriod: retryPeriod.toString(),
}, null, 2));
