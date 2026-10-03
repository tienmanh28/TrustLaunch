import {createPublicClient, getAddress, http, isAddress, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

const rpc = process.argv[process.argv.indexOf('--rpc-url') + 1];
if (!rpc?.startsWith('https://')) throw new Error('Provide --rpc-url <Sepolia HTTPS RPC>');
const contributorInput = process.argv.includes('--contributor') ? process.argv[process.argv.indexOf('--contributor') + 1] : undefined;
if (contributorInput && !isAddress(contributorInput)) throw new Error('Invalid --contributor address');
const client = createPublicClient({chain: sepolia, transport: http(rpc, {timeout: 15000, retryCount: 1})});
const registry = getAddress('0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e');
const token = getAddress('0xB6e887c91aEE5bF543545ccdF2Df717844ECd609');
const creator = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce');
const reviewer = getAddress('0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69');
const contributor = contributorInput ? getAddress(contributorInput) : creator;
const ids = [
  '0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b',
  '0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435',
] as const;
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
if (chainId !== 11155111) throw new Error(`Wrong chain ${chainId}`);
const at = block.number;
const readRegistry = (functionName: string, args?: readonly unknown[]) => client.readContract({address: registry, abi: projectRegistryAbi, functionName, args, blockNumber: at} as never);
const readToken = (functionName: string, args?: readonly unknown[]) => client.readContract({address: token, abi: mockUSDCAbi, functionName, args, blockNumber: at} as never);
const [registryCode, tokenCode, registryToken, count, idA, idB, decimals] = await Promise.all([
  client.getCode({address: registry, blockNumber: at}), client.getCode({address: token, blockNumber: at}),
  readRegistry('fundingToken'), readRegistry('projectCount'), readRegistry('projectIdAt', [0n]), readRegistry('projectIdAt', [1n]), readToken('decimals'),
]);
if (!registryCode || !tokenCode || registryToken !== token || count !== 2n || idA !== ids[0] || idB !== ids[1] || decimals !== 6) {
  throw new Error('Registry/token/ID/decimals mismatch');
}
const wallets = await Promise.all([...new Set([creator, reviewer, contributor])].map(async address => ({
  address, ethWei: String(await client.getBalance({address, blockNumber: at})),
  tokenRaw: String(await readToken('balanceOf', [address])),
  latestNonce: await client.getTransactionCount({address, blockTag: 'latest'}),
  pendingNonce: await client.getTransactionCount({address, blockTag: 'pending'}),
  code: (await client.getCode({address, blockNumber: at})) ? 'contract' : 'EOA',
})));
const fields = ['creator', 'reviewer', 'fundingToken', 'fundingGoal', 'fundingDeadline', 'reviewPeriod', 'retryPeriod', 'projectState', 'currentMilestoneId', 'totalContributed', 'totalReleaseCredited', 'creatorWithdrawable', 'totalCreatorWithdrawn', 'refundPool', 'remainingRefundPool', 'remainingRefundPrincipal', 'totalRefunded', 'milestoneCount'] as const;
const projects = await Promise.all(ids.map(async (id, index) => {
  const record = await readRegistry('getProject', [id]) as {creator: Address; escrow: Address; metadataHash: string; metadataURI: string};
  const escrow = getAddress(record.escrow);
  const reverse = await readRegistry('projectIdByEscrow', [escrow]);
  const code = await client.getCode({address: escrow, blockNumber: at});
  if (reverse !== id || !code || record.creator.toLowerCase() !== creator.toLowerCase()) throw new Error(`Project ${index} registry mismatch`);
  const read = (functionName: string, args?: readonly unknown[]) => client.readContract({address: escrow, abi: milestoneEscrowAbi, functionName, args, blockNumber: at} as never);
  const values = await Promise.all(fields.map(name => read(name)));
  const state = Object.fromEntries(fields.map((name, i) => [name, String(values[i])])) as Record<string, string>;
  if (state.creator.toLowerCase() !== creator.toLowerCase() || state.reviewer.toLowerCase() !== reviewer.toLowerCase() || state.fundingToken.toLowerCase() !== token.toLowerCase()) throw new Error(`Project ${index} roles/token mismatch`);
  const milestones = await Promise.all(Array.from({length: Number(state.milestoneCount)}, (_, i) => read('getMilestone', [BigInt(i)]))) as Record<string, unknown>[];
  const balance = await readToken('balanceOf', [escrow]);
  const contribution = await read('contributions', [contributor]);
  const allowance = await readToken('allowance', [contributor, escrow]);
  const output = {id, escrow, metadataHash: record.metadataHash, metadataURI: record.metadataURI, state,
    escrowTokenRaw: String(balance), contributorContributionRaw: String(contribution), contributorAllowanceRaw: String(allowance),
    milestones: milestones.map(m => Object.fromEntries(Object.entries(m).map(([k,v]) => [k, String(v)])))};
  return output;
}));
const faucetAbi = [{type: 'function', name: 'faucet', stateMutability: 'nonpayable', inputs: [], outputs: [{type: 'uint256'}]}] as const;
const faucetStateAbi = [{type: 'function', name: 'faucetMinted', stateMutability: 'view', inputs: [{name: 'account', type: 'address'}], outputs: [{type: 'uint256'}]},
  {type: 'function', name: 'lastFaucetAt', stateMutability: 'view', inputs: [{name: 'account', type: 'address'}], outputs: [{type: 'uint256'}]}] as const;
const [faucetMinted, lastFaucetAt, gasPrice] = await Promise.all([
  client.readContract({address: token, abi: faucetStateAbi, functionName: 'faucetMinted', args: [contributor], blockNumber: at}),
  client.readContract({address: token, abi: faucetStateAbi, functionName: 'lastFaucetAt', args: [contributor], blockNumber: at}),
  client.getGasPrice(),
]);
async function simulation(label: string, fn: () => Promise<unknown>) {
  try { const result = await fn(); return {label, status: 'PASS', result: String(result)}; }
  catch (e) { return {label, status: 'REVERT_OR_UNAVAILABLE', reason: e instanceof Error ? e.message.split('\n')[0] : String(e)}; }
}
const selectedEscrow = projects[1].escrow;
const simulations = [
  await simulation('reviewer faucet', () => client.simulateContract({account: contributor, address: token, abi: faucetAbi, functionName: 'faucet', blockNumber: at}).then(x => x.result)),
  await simulation('approve exactly 1000 mUSDC to B escrow', () => client.simulateContract({account: contributor, address: token, abi: mockUSDCAbi, functionName: 'approve', args: [selectedEscrow, 1_000_000_000n], blockNumber: at}).then(x => x.result)),
  await simulation('contribute B before token/allowance', () => client.simulateContract({account: contributor, address: selectedEscrow, abi: milestoneEscrowAbi, functionName: 'contribute', args: [1_000_000_000n], blockNumber: at}).then(x => x.result)),
  await simulation('activate B before funding', () => client.simulateContract({account: contributor, address: selectedEscrow, abi: milestoneEscrowAbi, functionName: 'activateProject', blockNumber: at}).then(x => x.result)),
];
const gasEstimates = [
  await simulation('faucet direct-call gas estimate', () => client.estimateContractGas({account: contributor, address: token, abi: faucetAbi, functionName: 'faucet', blockNumber: at})),
  await simulation('approve direct-call gas estimate', () => client.estimateContractGas({account: contributor, address: token, abi: mockUSDCAbi, functionName: 'approve', args: [selectedEscrow, 1_000_000_000n], blockNumber: at})),
  await simulation('activate direct-call gas estimate after goal (currently reverts)', () => client.estimateContractGas({account: contributor, address: selectedEscrow, abi: milestoneEscrowAbi, functionName: 'activateProject', blockNumber: at})),
];
console.log(JSON.stringify({chainId, blockNumber: String(at), blockTimestamp: String(block.timestamp), registry, token, creator, reviewer, contributor, wallets, projects,
  faucet: {mintedRaw: String(faucetMinted), lastFaucetAt: String(lastFaucetAt)}, gasPriceWei: String(gasPrice), simulations, gasEstimates}, null, 2));
