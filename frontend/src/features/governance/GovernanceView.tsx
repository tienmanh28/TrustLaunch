import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '../../components/ui/Button';
import type {GovernanceGateway} from './gateway';
import type {useGovernance} from './useGovernance';
import {equal,remaining,tokenAmount,type Proposal} from './model';
import type {Address} from 'viem';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').governanceView;

const labels:Record<string,string>={get awaiting_signature() {return t().phaseAwaitingSignature;},pending:'Transaction pending',confirmed:'Receipt/event/canonical state verified',
  get reverted() {return t().phaseReverted;},user_rejected:'Wallet rejected transaction',get confirmation_unknown() {return t().phaseConfirmationUnknown;},get submission_unknown() {return t().phaseSubmissionUnknown;},get preparation_failed() {return t().phasePreparationFailed;},get simulation_failed() {return t().phaseSimulationFailed;},wrong_network:'Wrong chain'};
export type GovernanceViewState = ReturnType<typeof useGovernance>;
type DisplayGateway = Pick<GovernanceGateway, 'governors' | 'sandbox'> & {config: {manifest: {votingAsset: string}}};
export function GovernanceView({gateway,governor,setGovernor,state,routeGovernor,proposalId,demo=false,describe=text=>text}: {
  gateway: DisplayGateway; governor: Address; setGovernor: (value: Address) => void; state: GovernanceViewState;
  routeGovernor?: Address; proposalId?: string; demo?: boolean; describe?: (description: string) => string;
}) {
  const s = state.data;
  const [delegate,setDelegate]=useState(''),[size,setSize]=useState('30'),[description,setDescription]=useState('');
  const mode=gateway.governors().find(x=>equal(x.address,governor))!.kind;
  const selected=s?.proposals.find(p=>equal(p.governor,governor)&&p.id===proposalId);
  const amount=(value:bigint)=>s?`${tokenAmount(value,s.decimals)} ${s.symbol}`:'';
  const disabled=state.busy||!!state.reason;
  const proposalAction=(p:Proposal,kind:'vote'|'queue'|'execute',support?:0|1|2)=>void state.prepare(kind==='vote'
    ?{kind,governor:p.governor,proposalId:p.id,support}:{kind,governor:p.governor,proposalId:p.id,size:p.size?.toString(),description:p.description});
  function panel(p:Proposal,details=false){
    return <article key={`${p.governor}:${p.id}`} className="space-y-2 rounded-xl border p-4" aria-label={`Proposal ${p.id}`}>
      <h2 className="break-all font-semibold"><Link to={`/governance/proposals/${p.governor}/${p.id}`}>Proposal {p.id}</Link></h2>
      <p className="whitespace-pre-wrap break-words">{describe(p.description)}</p><p className="break-all">Proposer: {p.proposer}</p>
      <p>{p.mode==='ProtocolGovernor'?t().votingOnlyMode:'Timelock-enabled'}</p><p data-testid={`state-${p.id}`}>State: {p.state}</p>
      <p>Snapshot block {p.snapshot.toString()} · Deadline block {p.deadline.toString()}</p>
      <p>For {amount(p.votes[1])} · Against {amount(p.votes[0])} · Abstain {amount(p.votes[2])}</p>
      <p><Term termKey="quorum">Quorum</Term>: {p.quorum===null?<>{t().quorumPending(x => <Term termKey="vote-snapshot">{x}</Term>)}</>:`${amount(p.quorum)} · ${p.votes[1]+p.votes[2]>=p.quorum?t().quorumReached:t().quorumNotReached}`}</p>
      {details&&<><p className="break-all">Target: {p.targets.join(', ')}</p><p>Function: {p.size!==null?'setDisplayPageSize(uint256)':'Unsupported payload · read-only UI'}</p>
        <p>displayPageSize: {s!.pageSize.toString()} → {p.size?.toString()??'unsupported'} · {p.state==='Executed'?'canonical Executed':t().executionUnverified}</p>
        <p>Snapshot voting power: {p.snapshotPower===null?'not available yet':amount(p.snapshotPower)} · {p.hasVoted?'Already voted':'Not voted'}</p></>}
      {p.mode==='TimelockedProtocolGovernor'&&<><p className="break-all">Operation ID: {p.operationId}</p><p>{t().timelockDelay(x => <Term termKey="timelock">{x}</Term>, s!.minDelay.toString(), p.eta.toString(), remaining(p,s!.block))}</p>
        <p>{t().timelockReady(String(p.ready), String(p.done))}</p></>}
      {details&&<div className="flex flex-wrap gap-2">
        {([['Against',0],['For',1],['Abstain',2]] as const).map(([name,support])=><Button key={name} disabled={disabled||p.size===null||p.state!=='Active'||p.hasVoted||!p.snapshotPower} onClick={()=>proposalAction(p,'vote',support)}>Vote {name}</Button>)}
        {p.mode==='TimelockedProtocolGovernor'&&<><Button disabled={disabled||p.state!=='Succeeded'||p.size===null} onClick={()=>proposalAction(p,'queue')}>{t().queueProposal}</Button>
          <Button disabled={disabled||p.state!=='Queued'||!p.ready||p.done||p.size===null} onClick={()=>proposalAction(p,'execute')}>{t().executeProposal}</Button></>}
      </div>}
    </article>;
  }
  return <section className="governance-view mx-auto max-w-6xl space-y-4 p-4">
    <header><h1 className="text-2xl font-bold">Governance Dashboard</h1><p>{demo ? t().demoNote : 'Full DApp development · Anvil 31337 · sandbox non-financial. PROD-REPUTATION-001 OPEN.'}</p></header>
    <nav className="flex gap-3"><Link to="/governance">Overview</Link><Link to="/governance/proposals">Proposals</Link></nav>
    <label>Governor mode<select aria-label="Governor mode" value={governor} disabled={state.busy||!!routeGovernor||!!state.journal} onChange={e=>{state.clearPreview();setGovernor(e.target.value as Address);}}>
      {gateway.governors().map(g=><option key={g.address} value={g.address}>{g.kind==='ProtocolGovernor'?'Voting-only':'Timelock-enabled'}</option>)}</select></label>
    <p className="break-all">Governor: {governor} · {mode==='ProtocolGovernor'?t().votingOnlyGovernor:'Timelock-enabled'}</p>
    <p className="break-all">Voting asset: {gateway.config.manifest.votingAsset}</p>
    <div className="flex gap-2"><Button disabled={state.busy||state.loading} onClick={()=>void state.refresh()}>Refresh Governance</Button><Button disabled={state.busy} onClick={()=>void state.connect()}>{demo ? t().useDemoWallet : 'Connect local wallet'}</Button></div>
    <p role="status">{state.wallet?.account?`${demo ? t().demoWallet : 'Wallet'} ${state.wallet.account} · chain ${state.wallet.detectedChainId}`:t().walletDisconnected}</p>
    {state.loading&&<p role="status">Loading canonical Governance…</p>}{state.error&&<p role="alert" className="break-words">Unavailable: {state.error}</p>}
    {state.reason&&<p>{state.reason}</p>}
    {s&&<>
      <p>{demo ? t().demoFixture : 'Chain snapshot'} block {s.block.number.toString()} · {demo ? t().demoNoLiveData : t().apiAsOf(s.apiBlock.toString())}</p>
      <p data-testid="config-value">Current sandbox displayPageSize: {s.pageSize.toString()}</p>
      <p>Indexed proposals loaded: {s.proposals.length} · Active {s.proposals.filter(p=>p.state==='Active').length} · Queued {s.proposals.filter(p=>p.state==='Queued').length} · Executed {s.proposals.filter(p=>p.state==='Executed').length}</p>
      <section aria-label="Voting power" className="space-y-2 rounded-xl border p-4"><h2>{t().votingPowerTitle(x => <Term termKey="delegate">{x}</Term>)}</h2>
        <p>Token balance: {amount(s.balance)}</p><p>Current delegated voting power: {amount(s.power)}</p><p className="break-all">Delegate: {s.delegate}</p>
        <p>{t().votingPowerNote(amount(s.thresholdPower), amount(s.threshold))}</p>
        <label>Delegate address<input aria-label="Delegate address" disabled={state.busy||!!state.journal} value={delegate} onChange={e=>{state.clearPreview();setDelegate(e.target.value);}}/></label>
        <Button disabled={disabled} onClick={()=>void state.prepare({kind:'delegate',governor,delegate})}>Preview delegation</Button>
        <Button disabled={disabled} onClick={()=>void state.prepare({kind:'delegate',governor,delegate:state.wallet!.account!})}>Preview self-delegation</Button>
      </section>
      {!proposalId&&<section aria-label="Create proposal" className="space-y-2 rounded-xl border p-4"><h2>Create sandbox proposal</h2>
        <p className="break-all">{t().fixedTarget(gateway.sandbox())}</p>
        <label>Page size<input aria-label="Proposed page size" disabled={state.busy||!!state.journal} inputMode="numeric" value={size} onChange={e=>{state.clearPreview();setSize(e.target.value);}}/></label>
        <label>Description<textarea aria-label="Proposal description" disabled={state.busy||!!state.journal} value={description} onChange={e=>{state.clearPreview();setDescription(e.target.value);}}/></label>
        <Button disabled={disabled||s.thresholdPower<s.threshold} onClick={()=>void state.prepare({kind:'propose',governor,size,description})}>Preview proposal</Button>
      </section>}
      {proposalId?(selected?panel(selected,true):<p role="alert">{t().proposalNotIndexed}</p>):s.proposals.map(p=>panel(p))}
    </>}
    {state.preview&&<section aria-label="Governance preview" className="space-y-2 rounded-xl border border-teal-600 p-4"><h2>Governance preview</h2>
      <p>Action: {state.preview.input.kind} · Chain 31337 · Value 0 ETH</p><p className="break-all">Sender: {state.preview.sender}</p><p className="break-all">To: {state.preview.to}</p>
      {state.preview.input.delegate&&<p className="break-all">Delegate to: {state.preview.input.delegate}</p>}{state.preview.input.support!==undefined&&<p>Vote: {['Against','For','Abstain'][state.preview.input.support]}</p>}
      {state.preview.input.size&&<p>{t().notExecuted(s?.pageSize.toString(), state.preview.input.size)}</p>}
      {state.preview.input.description&&<p className="whitespace-pre-wrap break-words">{describe(state.preview.input.description)}</p>}
      <p className="break-all">Calldata: {state.preview.data}</p><p>{demo ? 'Fixture preview' : 'Simulation'} block {state.preview.blockNumber}; {demo ? t().noWalletRequest : t().recheckBeforeWallet}</p>
      <Button disabled={demo||state.busy} onClick={()=>void state.confirm()}>{demo ? t().previewOnly : 'Confirm Governance transaction'}</Button>
    </section>}
    {(state.tx.phase!=='idle'||state.journal)&&<section aria-label="Governance transaction" aria-live="polite" className="break-all rounded-xl border p-4">
      <p>{labels[state.tx.phase==='idle'?state.journal!.phase:state.tx.phase]??state.tx.phase}</p><p>Hash: {state.tx.hash??state.journal?.hash??t().noHash}</p>
      {state.journal?.hash&&<Button disabled={state.busy} onClick={()=>void state.recheck()}>Reconcile Governance receipt</Button>}
      {state.journal&&!state.journal.hash&&<p>{t().checkWalletHistory}</p>}
    </section>}
  </section>;
}
