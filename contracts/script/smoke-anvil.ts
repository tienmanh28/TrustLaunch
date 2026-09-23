import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

type Deployment = {
  address: string;
  constructorArguments: unknown[];
};

type Manifest = {
  chainId: number;
  contracts: {
    mockUSDC: Deployment;
    milestoneEscrow: Deployment;
  };
};

type Receipt = {
  status: string;
  transactionHash: string;
  blockNumber: string;
};

const contractsRoot = resolve(import.meta.dirname, '..');
const rpcUrl = process.env.ANVIL_RPC_URL?.trim() || 'http://127.0.0.1:8545';
const manifestPath = resolve(contractsRoot, 'deployments', 'anvil', 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Manifest;
if (manifest.chainId !== 31337) throw new Error(`Expected Anvil chain 31337, received ${manifest.chainId}`);

function cast(args: string[]): string {
  return execFileSync('cast', [...args, '--rpc-url', rpcUrl], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

const accounts = JSON.parse(cast(['rpc', 'eth_accounts'])) as string[];
const escrowArguments = manifest.contracts.milestoneEscrow.constructorArguments;
const creator = String(escrowArguments[1]);
const reviewer = String(escrowArguments[2]);
const fundingGoal = BigInt(String(escrowArguments[3]));
const contributor = accounts.find(account =>
  account.toLowerCase() !== creator.toLowerCase() && account.toLowerCase() !== reviewer.toLowerCase()
);
if (!contributor) throw new Error('Anvil must expose a third unlocked account for the contributor');

const token = manifest.contracts.mockUSDC.address;
const escrow = manifest.contracts.milestoneEscrow.address;
const transactions: Array<{action: string; transactionHash: string; blockNumber: number}> = [];

function send(action: string, from: string, to: string, signature: string, args: string[] = []) {
  const result = JSON.parse(cast(['send', '--unlocked', '--from', from, to, signature, ...args, '--json'])) as Receipt;
  if (result.status !== '0x1') throw new Error(`${action} reverted`);
  transactions.push({
    action,
    transactionHash: result.transactionHash,
    blockNumber: Number(BigInt(result.blockNumber)),
  });
}

function call(to: string, signature: string, args: string[] = []): bigint {
  return BigInt(cast(['call', to, signature, ...args]).split(/\s+/)[0]);
}

if (call(escrow, 'projectState()(uint8)') !== 0n) {
  throw new Error('Smoke test requires a fresh escrow in Funding state');
}

send('faucet', contributor, token, 'faucet()');
const contributorBalance = call(token, 'balanceOf(address)(uint256)', [contributor]);
if (contributorBalance < fundingGoal) throw new Error('Faucet amount is smaller than the configured funding goal');
send('approve', contributor, token, 'approve(address,uint256)', [escrow, fundingGoal.toString()]);
send('contribute', contributor, escrow, 'contribute(uint256)', [fundingGoal.toString()]);
send('activate', contributor, escrow, 'activateProject()');

for (let milestoneId = 0; milestoneId < 2; milestoneId += 1) {
  const hash = milestoneId === 0 ? `0x${'a'.repeat(64)}` : `0x${'b'.repeat(64)}`;
  send(
    `submit-evidence-${milestoneId}`,
    creator,
    escrow,
    'submitEvidence(uint256,bytes32,string)',
    [String(milestoneId), hash, `ipfs://trustlaunch-anvil-milestone-${milestoneId + 1}`],
  );
  send(`approve-milestone-${milestoneId}`, reviewer, escrow, 'approveMilestone(uint256)', [String(milestoneId)]);
  send(`finalize-milestone-${milestoneId}`, contributor, escrow, 'finalizeMilestone(uint256)', [String(milestoneId)]);
  send(`withdraw-${milestoneId}`, creator, escrow, 'withdrawReleasedFunds()');
}

const finalState = call(escrow, 'projectState()(uint8)');
const totalContributed = call(escrow, 'totalContributed()(uint256)');
const totalCreatorWithdrawn = call(escrow, 'totalCreatorWithdrawn()(uint256)');
const escrowBalance = call(token, 'balanceOf(address)(uint256)', [escrow]);
if (finalState !== 3n) throw new Error(`Expected Completed state (3), received ${finalState}`);
if (totalContributed !== fundingGoal || totalCreatorWithdrawn !== fundingGoal || escrowBalance !== 0n) {
  throw new Error('Final accounting assertions failed');
}

const report = {
  status: 'passed',
  chainId: manifest.chainId,
  creator,
  reviewer,
  contributor,
  contracts: {mockUSDC: token, milestoneEscrow: escrow},
  transactions,
  finalState: Number(finalState),
  totalContributed: totalContributed.toString(),
  totalCreatorWithdrawn: totalCreatorWithdrawn.toString(),
  escrowBalance: escrowBalance.toString(),
  testedAt: new Date().toISOString(),
};
const outputDirectory = resolve(contractsRoot, 'deployments', 'anvil');
mkdirSync(outputDirectory, {recursive: true});
writeFileSync(resolve(outputDirectory, 'smoke-report.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
