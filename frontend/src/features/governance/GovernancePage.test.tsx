// @vitest-environment happy-dom
import React,{act} from 'react';import {createRoot,type Root} from 'react-dom/client';import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,it,expect,vi} from 'vitest';import type {Address} from 'viem';
import type {GovernanceGateway} from './gateway';import {GovernanceDashboard,GovernancePage} from './GovernancePage';
import {journalKey} from './useGovernance';import type {Dashboard,Proposal,Action,Prepared} from './model';
const mocks=vi.hoisted(()=>({wallet:{account:'0x0000000000000000000000000000000000000005' as string|undefined,detectedChainId:31337},change:()=>{},select:vi.fn(),inspect:vi.fn(),reconnect:vi.fn()}));
vi.mock('../../blockchain/walletProvider',()=>({selectWalletProvider:(...a:unknown[])=>mocks.select(...a),inspectProvider:()=>mocks.inspect(),watchProviderChanges:(_p:unknown,callback:()=>void)=>{mocks.change=callback;return()=>{};}}));
vi.mock('../../blockchain/walletReconnect',()=>({reconnectWallet:()=>mocks.reconnect()}));
vi.mock('./gateway',()=>({GovernanceGateway:vi.fn()}));
const addr=(n:number)=>`0x${String(n).padStart(40,'0')}` as Address;
const hash=`0x${'1'.repeat(64)}` as const,gov=addr(2),sender=addr(5),unit=10n**18n;
const manifest={chainId:31337 as const,deploymentBlock:'0',votingAsset:addr(9),contracts:[{address:addr(1),kind:'ProtocolGovernor' as const},{address:gov,kind:'TimelockedProtocolGovernor' as const},{address:addr(3),kind:'TimelockController' as const},{address:addr(4),kind:'SandboxGovernanceConfig' as const}]};
const proposal:Proposal={governor:gov,mode:'TimelockedProtocolGovernor',id:'1',description:'<script>injection</script>',proposer:sender,targets:[addr(4)],values:[0n],calldatas:['0x'],size:30n,
  state:'Active',snapshot:2n,deadline:22n,votes:[10n*unit,600n*unit,0n],quorum:40n*unit,eta:0n,operationId:hash,ready:false,done:false,hasVoted:false,snapshotPower:600n*unit};
const snapshot:Dashboard={block:{number:4n,hash,parentHash:hash,timestamp:100n},apiBlock:4n,proposals:[proposal],pageSize:20n,minDelay:3600n,balance:600n*unit,power:600n*unit,
  delegate:sender,decimals:18,symbol:'TESTVOTE',threshold:0n,thresholdPower:600n*unit};
let root:Root,host:HTMLDivElement,g:any;
const button=(name:string)=>Array.from(host.querySelectorAll('button')).find(b=>b.textContent===name)!;
async function click(name:string){await act(async()=>{button(name).click();await new Promise(r=>setTimeout(r,0));});}
async function mount(details=false){host=document.createElement('div');document.body.append(host);root=createRoot(host);await act(async()=>{root.render(<MemoryRouter><GovernanceDashboard gateway={g as GovernanceGateway} proposalId={details?'1':undefined}/></MemoryRouter>);await new Promise(r=>setTimeout(r,0));});}
beforeEach(()=>{
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});sessionStorage.clear();vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');
  mocks.wallet={account:sender,detectedChainId:31337};mocks.select.mockResolvedValue({provider:{}});mocks.inspect.mockImplementation(async()=>mocks.wallet);mocks.reconnect.mockResolvedValue(undefined);
  g={config:{manifest},governors:()=>manifest.contracts.filter(c=>c.kind.endsWith('Governor')),sandbox:()=>addr(4),
    read:vi.fn().mockResolvedValue({...snapshot,proposals:[{...proposal}]}),plan:(input:Action)=>({target:input.kind==='delegate'?addr(9):input.governor,data:'0x1234'}),
    prepare:vi.fn().mockImplementation(async(input:Action)=>({input,sender,to:input.kind==='delegate'?addr(9):input.governor,data:'0x1234',blockNumber:'4',blockHash:hash} satisfies Prepared)),
    send:vi.fn(),recheck:vi.fn().mockResolvedValue({status:'success'})};
});
afterEach(async()=>{if(root)await act(async()=>root.unmount());host?.remove();vi.clearAllMocks();vi.unstubAllEnvs();});

it('shows overview, canonical counts, voting power and proposal list',async()=>{await mount();expect(host.textContent).toContain('Indexed proposals loaded: 1');expect(host.textContent).toContain('Current delegated voting power: 600 TESTVOTE');expect(host.textContent).toContain('Threshold past votes: 600 TESTVOTE');expect(host.querySelector('a[href*="/governance/proposals/0x"]')).not.toBeNull();});
it('details render descriptions as escaped text, diff/quorum/snapshot and vote controls',async()=>{await mount(true);expect(host.querySelector('script')).toBeNull();expect(host.textContent).toContain('<script>injection</script>');expect(host.textContent).toContain('displayPageSize: 20 → 30');expect(host.textContent).toContain(': 40 TESTVOTE · ');expect(button('Vote For').disabled).toBe(false);expect(button('Thực thi đề xuất (execute)').disabled).toBe(true);});
it.each([{state:'Pending',power:600n,voted:false},{state:'Active',power:0n,voted:false},{state:'Active',power:600n,voted:true},{state:'Defeated',power:600n,voted:false}])('disables voting for $state / power$voted',async c=>{
  g.read.mockResolvedValue({...snapshot,proposals:[{...proposal,state:c.state,snapshotPower:c.power,hasVoted:c.voted}]});await mount(true);expect(button('Vote For').disabled).toBe(true);
});
it('disconnected/wrong chain cannot prepare; connect is explicit',async()=>{
  mocks.wallet.account=undefined;await mount();expect(button('Preview proposal').disabled).toBe(true);expect(mocks.reconnect).not.toHaveBeenCalled();
  mocks.wallet.account=sender;mocks.wallet.detectedChainId=11155111;await click('Connect local wallet');expect(host.textContent).toContain('Wrong chain');expect(button('Preview self-delegation').disabled).toBe(true);
});
it('self delegation simulates/previews before sending anything',async()=>{await mount();await click('Preview self-delegation');expect(g.prepare).toHaveBeenCalledWith({kind:'delegate',governor:gov,delegate:sender},expect.anything(),sender,expect.any(Function));expect(host.textContent).toContain('Governance preview');expect(g.send).not.toHaveBeenCalled();});
it('propose preview passes bounded form input; gateway error remains visible',async()=>{
  await mount();const input=host.querySelector('[aria-label="Proposed page size"]') as HTMLInputElement;
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'101');input.dispatchEvent(new Event('input',{bubbles:true}));});
  g.prepare.mockRejectedValue(new Error('Page size phải từ1 đến100.'));await click('Preview proposal');expect(host.textContent).toContain('Page size phải');expect(g.send).not.toHaveBeenCalled();
});
it('vote preview shows intended support without sending',async()=>{await mount(true);await click('Vote For');expect(g.prepare.mock.calls[0][0]).toEqual({kind:'vote',governor:gov,proposalId:'1',support:1});expect(host.textContent).toContain('Vote: For');expect(g.send).not.toHaveBeenCalled();});
it('queue and execute use canonical state/ready, not browser time',async()=>{
  g.read.mockResolvedValue({...snapshot,block:{...snapshot.block,timestamp:100n},proposals:[{...proposal,state:'Queued',eta:200n,ready:false}]});await mount(true);
  expect(host.textContent).toContain('còn 100 giây');expect(button('Thực thi đề xuất (execute)').disabled).toBe(true);
  g.read.mockResolvedValue({...snapshot,proposals:[{...proposal,state:'Queued',eta:100n,ready:true}]});await click('Refresh Governance');expect(button('Thực thi đề xuất (execute)').disabled).toBe(false);
});
it('voting-only details have no queue or execute controls',async()=>{g.read.mockResolvedValue({...snapshot,proposals:[{...proposal,mode:'ProtocolGovernor'}]});await mount(true);expect(button('Xếp hàng đề xuất (queue)')).toBeUndefined();expect(button('Thực thi đề xuất (execute)')).toBeUndefined();});
it.each(['user_rejected','reverted','confirmed'] as const)('transaction UI respects %s outcome and refreshes only observed state',async phase=>{
  g.send.mockImplementation(async(_p:unknown,_s:unknown,update:(u:unknown)=>void)=>{update({phase:'awaiting_signature'});update({phase,hash});if(phase!=='confirmed')throw new Error(phase);return{status:'success'};});
  await mount();await click('Preview self-delegation');await click('Confirm Governance transaction');expect(g.send).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain(phase==='confirmed'?'Receipt/event/canonical state verified':phase==='reverted'?'Receipt reverted':'Wallet rejected');
  if(phase!=='confirmed')expect(host.textContent).not.toContain('Receipt/event/canonical state verified');
});
it('no-hash unknown persists across remount and cannot automatically resubmit',async()=>{
  g.send.mockImplementation(async(_p:unknown,_s:unknown,update:(u:unknown)=>void)=>{update({phase:'awaiting_signature'});update({phase:'submission_unknown'});throw new Error('unknown');});
  await mount();await click('Preview self-delegation');await click('Confirm Governance transaction');await act(async()=>root.unmount());host.remove();await mount();
  expect(button('Preview proposal').disabled).toBe(true);expect(button('Reconcile Governance receipt')).toBeUndefined();expect(g.send).toHaveBeenCalledTimes(1);
});
it('corrupt persisted context blocks writes instead of silently forgetting uncertainty',async()=>{sessionStorage.setItem(journalKey(g),'{bad');await mount();expect(button('Preview proposal').disabled).toBe(true);});
it('pending hash remains visible and cannot dispatch a second operation',async()=>{
  g.send.mockImplementation((_p:unknown,_s:unknown,update:(u:unknown)=>void)=>{update({phase:'awaiting_signature'});update({phase:'pending',hash});return new Promise(()=>{});});
  await mount();await click('Preview self-delegation');await click('Confirm Governance transaction');expect(host.textContent).toContain('Transaction pending');expect(host.textContent).toContain(hash);
  expect(button('Preview proposal').disabled).toBe(true);expect(g.send).toHaveBeenCalledTimes(1);
});
it('API503 removes stale content and disables actions',async()=>{await mount();g.read.mockRejectedValue(new Error('Indexer unavailable503'));await click('Refresh Governance');expect(host.querySelector('[data-testid="config-value"]')).toBeNull();expect(host.textContent).toContain('unavailable503');});
it('account switch invalidates a prepared preview with zero sends',async()=>{await mount();await click('Preview self-delegation');await act(async()=>{mocks.wallet.account=addr(6);mocks.change();await new Promise(r=>setTimeout(r,0));});expect(host.textContent).not.toContain('Governance preview');expect(g.send).not.toHaveBeenCalled();});
