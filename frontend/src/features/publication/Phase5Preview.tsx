import {useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {encodeFunctionData, type Address, type Hash} from 'viem';
import {VestingView, type VestingViewState} from '../vesting/VestingView';
import type {VestingSnapshot} from '../vesting/model';
import type {PreparedClaim} from '../vesting/gateway';
import {vestingVaultAbi} from '../vesting/bindings';
import {GovernanceView, type GovernanceViewState} from '../governance/GovernanceView';
import {MissingProposal} from '../governance/MissingProposal';
import type {Dashboard, Mode, Prepared, Proposal} from '../governance/model';
import {planGovernance} from '../governance/plan';
import {governanceContracts} from '../../indexer/governance/bindings';
import {messages} from '../../i18n';

const t = () => messages('sepolia').phase5Preview;

const addr = (digit: string) => `0x${digit.repeat(40)}` as Address;
const HASH = `0x${'a'.repeat(64)}` as Hash, UNIT = 10n ** 18n;
const SENDER = addr('1'), BENEFICIARY = addr('2'), VAULT = addr('3'), ASSET = addr('5'), SANDBOX = addr('6');
const governors: {address: Address; kind: Mode}[] = [{address: addr('7'), kind: 'ProtocolGovernor'}, {address: addr('8'), kind: 'TimelockedProtocolGovernor'}];
const scope = () => <p className="mx-auto max-w-6xl p-4">{t().scope(x => <Link className="underline" to="/phase5">{x}</Link>)}</p>;
const noop = async () => {};
const wallet = {account: SENDER, detectedChainId: 31337, expectedChainId: 31337, providerLabel: 'DEMO', providerSource: 'offline-fixture', candidateCount: 0};

/** Reuses the existing vesting renderer and contract ABI; no local gateway or injected provider. */
export function VestingPreview() {
  const [scenario, setScenario] = useState('partial'), [connected, setConnected] = useState(false), [preview, setPreview] = useState<PreparedClaim>();
  const allocation = 1000n * UNIT, vested = scenario === 'before' || scenario === 'unfunded' ? 0n : scenario === 'finished' ? allocation : 500n * UNIT;
  const released = scenario === 'finished' ? allocation : 0n;
  const snapshot: VestingSnapshot = {asset: ASSET, beneficiary: BENEFICIARY, allocation, start: 1000n, cliff: 1200n, end: 2000n,
    funded: scenario !== 'unfunded', fundedAllocation: scenario === 'unfunded' ? 0n : allocation, vested, released, releasable: vested - released,
    beneficiaryBalance: released, decimals: 18, name: 'Demo Project Token', symbol: 'DEMO', blockNumber: 10n, blockHash: HASH,
    timestamp: scenario === 'before' ? 1100n : scenario === 'finished' ? 2000n : scenario === 'unfunded' ? 900n : 1500n};
  const state: VestingViewState = {snapshot, wallet: connected ? wallet : undefined, preview, tx: {phase: 'idle'}, txSender: undefined, journal: undefined,
    error: '', loading: false, busy: false, reason: !connected ? t().connectToClaim : !snapshot.funded ? t().vaultUnfunded : snapshot.releasable === 0n ? t().nothingToClaim : '',
    connect: async () => {setConnected(true); setPreview(undefined);}, prepare: async () => {
      if (connected && snapshot.funded && snapshot.releasable > 0n) setPreview({sender: SENDER, snapshot, vault: VAULT, chainId: 31337,
        data: encodeFunctionData({abi: vestingVaultAbi, functionName: 'claim'})});
    }, confirm: noop, recheck: noop, refresh: async () => {setPreview(undefined); setConnected(false); setScenario('partial');}};
  return <>{scope()}<label className="demo-scenario mx-auto max-w-6xl px-4">{t().vestingScenario}<select aria-label="Vesting Demo scenario" value={scenario} onChange={e => {setPreview(undefined); setScenario(e.target.value);}}>
    <option value="partial">{t().partial}</option><option value="before">{t().beforeCliff}</option><option value="finished">{t().allClaimed}</option><option value="unfunded">{t().unfunded}</option></select></label>
    <VestingView state={state} vault={VAULT} demo/></>;
}

/** Hashed into the queue and execute calldata, so it is the same in every language. Visitors read a translation of it. */
const DESCRIPTION = 'Demo: đổi displayPageSize từ 20 thành 30';

export function GovernancePreview() {
  const params = useParams(), routeGovernor = params.governor;
  const [governor, setGovernor] = useState<Address>(governors[1].address), [connected, setConnected] = useState(false);
  const [scenario, setScenario] = useState<Proposal['state']>('Active'), [preview, setPreview] = useState<Prepared>(), [error, setError] = useState('');
  const selected = governors.find(g => g.address.toLowerCase() === (routeGovernor ?? governor).toLowerCase());
  if (!selected || params.proposalId && params.proposalId !== '1') return <MissingProposal/>;
  const states: Proposal['state'][] = selected.kind === 'ProtocolGovernor' ? ['Pending', 'Active', 'Succeeded', 'Defeated'] : ['Pending', 'Active', 'Succeeded', 'Queued', 'Defeated', 'Executed'];
  const displayState = states.includes(scenario) ? scenario : 'Active';
  const proposal: Proposal = {governor: selected.address, mode: selected.kind, id: '1', description: DESCRIPTION,
    proposer: SENDER, targets: [SANDBOX], values: [0n], calldatas: [encodeFunctionData({abi: governanceContracts.SandboxGovernanceConfig.abi, functionName: 'setDisplayPageSize', args: [30n]})],
    size: 30n, state: displayState, snapshot: 2n, deadline: 22n, votes: [0n, 600n * UNIT, 0n], quorum: 40n * UNIT, eta: displayState === 'Queued' ? 90n : 0n,
    operationId: selected.kind === 'TimelockedProtocolGovernor' ? HASH : null, ready: displayState === 'Queued', done: displayState === 'Executed', hasVoted: false, snapshotPower: connected ? 600n * UNIT : null};
  const data: Dashboard = {block: {number: 10n, hash: HASH, parentHash: HASH, timestamp: 100n}, apiBlock: 10n, proposals: [proposal], pageSize: displayState === 'Executed' ? 30n : 20n,
    minDelay: 60n, balance: 600n * UNIT, power: 600n * UNIT, delegate: SENDER, decimals: 18, symbol: 'DEMO', threshold: 0n, thresholdPower: 600n * UNIT};
  const clear = () => {setPreview(undefined); setError('');};
  const state: GovernanceViewState = {data, wallet: connected ? wallet : undefined, preview, error, loading: false, busy: false, tx: {phase: 'idle'}, journal: undefined,
    reason: connected ? '' : t().connectToTry, clearPreview: clear, connect: async () => {clear(); setConnected(true);},
    refresh: async () => {clear();}, confirm: noop, recheck: noop, prepare: async input => {
      clear(); if (!connected) return;
      try {const plan = planGovernance(governors, SANDBOX, ASSET, input); setPreview({input, sender: SENDER, to: plan.target, data: plan.data, blockNumber: '10', blockHash: HASH});}
      catch (cause) {setError(cause instanceof Error ? cause.message : t().invalidForm);}
    }};
  const display = {governors: () => governors, sandbox: () => SANDBOX, config: {manifest: {votingAsset: ASSET}}};
  return <>{scope()}<label className="demo-scenario mx-auto max-w-6xl px-4">{t().proposalState}<select aria-label="Governance Demo state" value={displayState} onChange={e => {clear(); setScenario(e.target.value as Proposal['state']);}}>
    {states.map(value => <option key={value}>{value}</option>)}</select></label>
    <GovernanceView gateway={display} governor={selected.address} setGovernor={value => {clear(); setGovernor(value);}} state={state}
      routeGovernor={routeGovernor as Address | undefined} proposalId={params.proposalId} demo describe={text => text === DESCRIPTION ? t().proposalDescription : text}/></>;
}
