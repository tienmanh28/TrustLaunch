// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {clientError} from '../../blockchain/clientError';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, afterEach, describe, expect, it, vi} from 'vitest';
import {SepoliaDashboardPage} from './SepoliaDashboardPage';
import {readPortfolio} from '../../blockchain/portfolio';
import {inspectSelectedWallet} from '../../blockchain/walletProvider';
import {readCredentialStatus} from '../../blockchain/credential';
const mocks = vi.hoisted(() => ({change: undefined as (() => void) | undefined, unwatch: vi.fn(), credentialConfig: null as unknown}));
vi.mock('../../blockchain/portfolio', () => ({readPortfolio:vi.fn()}));
vi.mock('../../blockchain/walletProvider', () => ({inspectSelectedWallet:vi.fn(), selectWalletProvider:async()=>({provider:{}}), inspectProvider:async()=> (await import('../../blockchain/walletProvider')).inspectSelectedWallet(11155111).then(r=>r.diagnostic), watchProviderChanges: (_provider:unknown, change:()=>void) => {mocks.change = change; return mocks.unwatch;}}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config={chainId:11155111}; publicClient={rpc:'portfolio'};}}));
vi.mock('../../blockchain/config', async importOriginal => ({...await importOriginal<typeof import('../../blockchain/config')>(), readRegistryConfig:()=>({chainId:11155111, registryAddress:'0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547'}), readLegacyRegistryConfig:()=>null}));
vi.mock('../../blockchain/credential', () => ({readCredentialConfig:()=>mocks.credentialConfig, readCredentialStatus:vi.fn()}));
const first = `0x${'a'.repeat(40)}` as const;
const second = `0x${'b'.repeat(40)}` as const;
const data = (account = first) => ({account, block:100n, ethBalance:1n, tokenBalance:2000000n, contributedTotal:0n, creatorWithdrawable:0n, refundClaimable:0n, created:[], contributed:[]});
let root:Root;
beforeEach(()=>{
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});document.body.innerHTML='<div id="root"></div>'; root=createRoot(document.getElementById('root')!);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:first,detectedChainId:11155111}} as never);
  vi.mocked(readPortfolio).mockResolvedValue(data());
});
afterEach(async()=>{await act(async()=>root.unmount());vi.resetAllMocks();});
it('uses the selected authorized account and discards old reads after account change',async()=>{
  let resolve:(value:ReturnType<typeof data>)=>void;
  vi.mocked(readPortfolio).mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(vi.mocked(readPortfolio).mock.calls[0][1]).toBe(first);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:second,detectedChainId:11155111}} as never);
  vi.mocked(readPortfolio).mockResolvedValue({...data(),account:second});
  await act(async()=>mocks.change!());
  await act(async()=>resolve!(data()));
  expect(document.body.textContent).toContain(second);expect(document.body.textContent).not.toContain(first);
  expect(mocks.unwatch).toHaveBeenCalled();
});
it('clears live balances on wrong chain and does not read Demo or request wallet permission',async()=>{
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(document.body.textContent).toContain(first);
  vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:first,detectedChainId:1}} as never);
  await act(async()=>mocks.change!());
  expect(document.body.textContent).not.toContain(first);expect(document.body.textContent).toContain('Ví cần ở mạng Sepolia');
  expect(readPortfolio).toHaveBeenCalledTimes(1);
});
it.each([
  ['no wallet in this tab', () => vi.mocked(inspectSelectedWallet).mockRejectedValueOnce(clientError('wallet_missing', 'Tab không có ví EIP-1193. Hãy mở bằng browser có MetaMask.'))],
  ['no account allowed', () => vi.mocked(inspectSelectedWallet).mockResolvedValueOnce({selected:{provider:{}},diagnostic:{account:undefined,detectedChainId:11155111}} as never)],
])('treats disconnected wallet as an intentional state: %s', async (_name, arrange) => {
  arrange();
  await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
  expect(document.body.textContent).toContain('Kết nối ví để xem dự án của bạn');
  expect(document.querySelector('[role="alert"]')).toBeNull();
  expect(readPortfolio).not.toHaveBeenCalled();
  expect([...document.querySelectorAll('button')].some(button => button.textContent === 'Kết nối ví')).toBe(true);
});
it('shows a creator-contributed project once in Guided while retaining portfolio totals and Creator action', async () => {
  const {GuidedModeProvider} = await import('../../features/guided/GuidedMode');
  localStorage.setItem('trustlaunch.presentation','guided');
  const id=`0x${'1'.repeat(64)}`;
  const entry={project:{projectId:id,creator:first},state:{creator:first,reviewer:second,account:first,projectState:3,currentMilestoneId:0n,milestones:[{state:5}],creatorWithdrawable:1_000_000n,accountContribution:1_000_000n,accountRefundClaimed:false},refundClaimable:0n};
  vi.mocked(readPortfolio).mockResolvedValue({...data(),contributedTotal:1_000_000n,creatorWithdrawable:1_000_000n,created:[entry],contributed:[entry]} as never);
  await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaDashboardPage/></GuidedModeProvider></MemoryRouter>));
  expect(document.querySelectorAll('li a[href="/sepolia/projects/'+id+'?from=portfolio"]').length).toBe(1);
  expect(document.body.textContent).toContain('Vai trò: Creator');expect(document.body.textContent).toContain('Rút 1 mUSDC');
  expect(document.body.textContent).toContain('Dự án khác đã góp (0)');
  expect([...document.querySelectorAll('dt')].find(node => node.textContent === 'Đã góp (lũy kế)')?.nextElementSibling?.textContent).toBe('1');
  localStorage.removeItem('trustlaunch.presentation');
});

it('subscribes before identity inspection and ignores an old account captured before a switch',async()=>{
 let resolve!:(value:Awaited<ReturnType<typeof inspectSelectedWallet>>)=>void;
 vi.mocked(inspectSelectedWallet).mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
 await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
 expect(mocks.change).toBeDefined();
 vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:second,detectedChainId:11155111}} as never);
 vi.mocked(readPortfolio).mockResolvedValue(data(second));
 await act(async()=>mocks.change!());
 await act(async()=>resolve({selected:{provider:{}},diagnostic:{account:first,detectedChainId:11155111}} as never));
 expect(readPortfolio).toHaveBeenCalledTimes(1);expect(vi.mocked(readPortfolio).mock.calls[0][1]).toBe(second);
 expect(document.body.textContent).not.toContain(first);
});

describe('creator credential badge (CredentialNFT spec §12 step 5)', () => {
  const credential = {chainId:11155111, credentialAddress:'0xF4AC81A27e1112130D11d332b80D065742deC9a5', registryAddress:'0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547', coordinatorAddress:'0x7526bDd1F33f98fb30FA60eaeA404A2023713555'};
  const own=`0x${'1'.repeat(64)}`, backed=`0x${'2'.repeat(64)}`, escrow=`0x${'e'.repeat(40)}`;
  const entry=(projectId:string, creator:string)=>({project:{projectId,creator,escrow},state:{creator,reviewer:second,account:first,projectState:3,currentMilestoneId:0n,milestones:[{state:5}],creatorWithdrawable:0n,accountContribution:1n,accountRefundClaimed:false},refundClaimable:0n});
  const portfolio=()=>({...data(), block:123n, created:[entry(own, first)], contributed:[entry(own, first), entry(backed, second)]});
  afterEach(()=>{mocks.credentialConfig=null;});
  it('reads only the creator\'s own projects, pinned to the portfolio block and Registry creator, and shows the issued badge', async () => {
    mocks.credentialConfig=credential;
    vi.mocked(readPortfolio).mockResolvedValue(portfolio() as never);
    vi.mocked(readCredentialStatus).mockResolvedValue({kind:'issued', tokenId:1n, blockNumber:123n, credential:{projectId:own, escrow, creator:first, fundingGoal:1_000_000n, milestoneCount:1, issuedAtBlock:120n}} as never);
    await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
    expect(readCredentialStatus).toHaveBeenCalledTimes(1);
    expect(vi.mocked(readCredentialStatus).mock.calls[0].slice(1)).toEqual([credential, own, escrow, {blockNumber:123n, creator:first}]);
    expect(vi.mocked(readCredentialStatus).mock.calls[0][0]).toEqual({rpc:'portfolio'});
    expect(document.querySelectorAll('[data-testid="creator-credential-issued"]')).toHaveLength(1);
    expect(document.body.textContent).toContain('Mục tiêu vốn 1 mUSDC');
  });
  it('without a CredentialNFT configured for this build there is no badge and no credential read', async () => {
    vi.mocked(readPortfolio).mockResolvedValue(portfolio() as never);
    await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
    expect(document.body.textContent).toContain('Dự án của bạn (1)');
    expect(readCredentialStatus).not.toHaveBeenCalled();
    expect(document.querySelector('[aria-label="Credential hoàn tất dự án"]')).toBeNull();
  });
  it.each([['another chain', {chainId:31337}], ['another Registry', {registryAddress:'0x0000000000000000000000000000000000000001'}]])('a credential bound to %s is ignored', async (_label, change) => {
    mocks.credentialConfig={...credential, ...change};
    vi.mocked(readPortfolio).mockResolvedValue(portfolio() as never);
    await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
    expect(readCredentialStatus).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Dự án của bạn (1)');
    expect(document.querySelector('[aria-label="Credential hoàn tất dự án"]')).toBeNull();
  });
  it('a wrong-network wallet shows no portfolio and therefore no credential reads', async () => {
    mocks.credentialConfig=credential;
    vi.mocked(inspectSelectedWallet).mockResolvedValue({selected:{provider:{}},diagnostic:{account:first,detectedChainId:1}} as never);
    await act(async()=>root.render(<MemoryRouter><SepoliaDashboardPage/></MemoryRouter>));
    expect(document.body.textContent).toContain('Ví đang ở mạng khác');
    expect(readCredentialStatus).not.toHaveBeenCalled();
  });
});
