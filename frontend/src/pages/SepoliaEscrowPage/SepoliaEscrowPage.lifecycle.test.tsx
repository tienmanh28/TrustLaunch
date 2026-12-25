// @vitest-environment happy-dom
import React, {StrictMode, act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {Address} from 'viem';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {AccountSnapshot, SepoliaGateway} from '../../blockchain/gateway';
import {REMEDIATED_STACK} from '../../blockchain/config';
import {notExecutedText, TransactionFlowError} from '../../blockchain/transactions';
import {GuidedModeProvider} from '../../features/guided/GuidedMode';
import {applyLocaleForTest, messages} from '../../i18n';
import {LocaleBoundary} from '../../i18n/LocaleBoundary';
import {SepoliaEscrowPage} from './SepoliaEscrowPage';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('../../blockchain/deploymentBundle.json', async () => ({default: (await import('../../blockchain/deployments.test-support')).v1TestBundle()}));

const mocks = vi.hoisted(() => ({gateway: undefined as unknown}));
vi.mock('../../blockchain/gateway', async importOriginal => ({
  ...await importOriginal<typeof import('../../blockchain/gateway')>(),
  SepoliaGateway: class { constructor() { return mocks.gateway as SepoliaGateway; } },
}));

const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce' as Address;
const reviewer = '0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69' as Address;
const escrow = '0x4358D56F29aEDb5Ddb630669D830594E16d54F51' as Address;
const token = '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609' as Address;
const config = {chainId: 11155111 as const, mockUSDCAddress: token, escrowAddress: escrow,
  escrowDeploymentBlock: 11793704n, rpcUrl: 'http://127.0.0.1:3000/api/sepolia-rpc'};

function snapshot(account: Address | undefined, blockNumber: bigint): OnchainSnapshot {
  return {
    blockNumber, blockTimestamp: 1790594208n, creator, reviewer, fundingToken: token,
    fundingGoal: 1000000000n, fundingDeadline: 1791244800n, reviewPeriod: 172800n, retryPeriod: 259200n,
    projectState: 1, currentMilestoneId: 0n, totalContributed: 1000000000n,
    totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n,
    remainingRefundPool: 0n, totalRefunded: 0n,
    milestones: [
      {allocation: 300000000n, submissionDeadline: 1792454400n, reviewDeadline: 1790728296n,
        retryDeadline: 0n, rejectionCount: 0, criteriaHash: `0x${'1'.repeat(64)}`,
        evidenceHash: `0x${'2'.repeat(64)}`, evidenceURI: 'ipfs://report', state: 3},
      {allocation: 700000000n, submissionDeadline: 0n, reviewDeadline: 0n,
        retryDeadline: 0n, rejectionCount: 0, criteriaHash: `0x${'3'.repeat(64)}`,
        evidenceHash: `0x${'0'.repeat(64)}`, evidenceURI: '', state: 0},
    ],
    account, accountEthBalance: account === reviewer ? 52_000_000_000_000_000n : 43_000_000_000_000_000n,
    accountTokenBalance: account === creator ? 900_000_000n : 0n,
    accountAllowance: 0n, accountContribution: account === reviewer ? 1000000000n : 0n,
    accountRefundClaimed: false,
  };
}

type WalletEvent = 'accountsChanged' | 'chainChanged' | 'disconnect';
function harness() {
  let currentAccount: Address | undefined = creator;
  let currentChain = 11155111;
  let block = 11800190n;
  let funding = false;
  const listeners = new Map<WalletEvent, Set<(value: unknown) => void>>();
  const request = vi.fn(async ({method}: {method: string}) => {
    if (method === 'eth_requestAccounts') return currentAccount ? [currentAccount] : [];
    if (method === 'eth_accounts') return currentAccount ? [currentAccount] : [];
    if (method === 'eth_chainId') return `0x${currentChain.toString(16)}`;
    throw Error(`Unexpected ${method}`);
  });
  const provider = {
    request,
    on: (event: WalletEvent, listener: (value: unknown) => void) => {
      const set = listeners.get(event) ?? new Set(); set.add(listener); listeners.set(event, set);
    },
    removeListener: (event: WalletEvent, listener: (value: unknown) => void) => listeners.get(event)?.delete(listener),
  };
  const diagnostic = () => ({expectedChainId: 11155111, detectedChainId: currentChain,
    account: currentAccount, providerLabel: 'MetaMask', providerSource: 'eip6963',
    providerUuid: 'selected-provider', candidateCount: 1});
  const gateway = {
    // Escrow without a Coordinator binding: enrollmentRegistry() is zero, so G2-H1 does not apply.
    publicClient: {readContract: vi.fn(async ({functionName}: {functionName: string}) => functionName === 'enrollmentRegistry' ? '0x0000000000000000000000000000000000000000' : true)},
    selectedProvider: vi.fn(() => provider),
    authorizedAccount: vi.fn(async () => ({account: currentAccount, chainId: currentChain, diagnostic: diagnostic()})),
    read: vi.fn(async (account?: Address) => {const s=snapshot(account,block);if(funding){s.projectState=0;s.totalContributed=0n;s.blockTimestamp=1700000000n;}return s;}),
    readAccount: vi.fn(async (account: Address) => {
      const value = snapshot(account, block);
      return {account: value.account, accountEthBalance: value.accountEthBalance,
        accountTokenBalance: value.accountTokenBalance, accountAllowance: value.accountAllowance,
        accountContribution: value.accountContribution, accountRefundClaimed: value.accountRefundClaimed};
    }),
    readEvents: vi.fn(async (snapshotBlock: bigint) => ({events: [], fromBlock: snapshotBlock,
      toBlock: snapshotBlock, nextToBlock: undefined})),
    connect: vi.fn(async ({onDiagnostic}: {onDiagnostic?: (value: unknown) => void}) => {
      const result = await provider.request({method: 'eth_requestAccounts'});
      onDiagnostic?.({stage: 'complete', requestStatus: 'resolved', returnedAccounts: result,
        readbackAccounts: result, startedAt: '2026-09-28T00:00:00Z', elapsedMs: 1,
        provider: {label: 'MetaMask', source: 'eip6963', uuid: 'selected-provider', candidateCount: 1}});
      return {account: result[0], chainId: currentChain, diagnostic: diagnostic()};
    }),
    execute: vi.fn(),
    switchToConfiguredChain: vi.fn(),
  };
  return {gateway, provider, request,
    funding: () => {funding=true;},
    setAccount: (account: Address) => { currentAccount = account; },
    setChain: (chain: number) => { currentChain = chain; },
    setBlock: (number: bigint) => { block = number; },
    emit: (event: WalletEvent, value: unknown) => { for (const listener of listeners.get(event) ?? []) listener(value); },
  };
}

let root: Root;
let view: ReturnType<typeof harness>;

function value(label: string) {
  const labelNode = [...document.querySelectorAll('span, div')].find(node => node.textContent === label);
  return labelNode?.nextElementSibling?.textContent;
}
function button(label: string) {
  const item = [...document.querySelectorAll('button')].find(node => node.textContent?.includes(label));
  if (!item) throw Error(`Missing button: ${label}`);
  return item;
}
async function click(label: string) {
  await act(async () => { button(label).dispatchEvent(new MouseEvent('click', {bubbles: true})); });
}

beforeEach(async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  sessionStorage.clear();
  view = harness();
  mocks.gateway = view.gateway;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  await act(async () => { root.render(<StrictMode><LocaleBoundary>{() => <SepoliaEscrowPage projectConfig={config}/>}</LocaleBoundary></StrictMode>); });
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('Sepolia project escrow lifecycle', () => {
  it('deduplicates StrictMode initial effects and ignores focus/blur/pageshow/MetaMask window changes', async () => {
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    const initialHistory = view.gateway.readEvents.mock.calls.length;
    const initialWalletReads = view.gateway.authorizedAccount.mock.calls.length;
    await act(async () => {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
      window.dispatchEvent(new Event('pageshow'));
      window.dispatchEvent(new Event('focus'));
    });
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.readEvents).toHaveBeenCalledTimes(initialHistory);
    expect(view.gateway.authorizedAccount).toHaveBeenCalledTimes(initialWalletReads);
    expect(value('Đọc tại block')).toBe('11800190');
    expect(document.body.textContent).not.toContain('Đang đồng bộ với Sepolia…');
    expect(view.request).not.toHaveBeenCalled();
  });

  it('ignores hidden → visible bursts without duplicate RPC or clearing the project', async () => {
    const initialWalletReads = view.gateway.authorizedAccount.mock.calls.length;
    await act(async () => {
      Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'visible'});
      document.dispatchEvent(new Event('visibilitychange'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.authorizedAccount).toHaveBeenCalledTimes(initialWalletReads);
    expect(value('Đọc tại block')).toBe('11800190');
  });

  it('retains unknown-confirmation hash and blocks resending even after a fresh manual read', async () => {
    const hash = `0x${'f'.repeat(64)}`;
    view.gateway.execute.mockImplementation(async (_account, _action, onUpdate) => {
      onUpdate({phase:'confirmation_unknown',hash}); throw new Error('receipt RPC timeout');
    });
    await click('Chốt milestone');
    expect(view.gateway.execute).not.toHaveBeenCalled();
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await click('Tiếp tục đến ví');
    expect(view.gateway.execute).toHaveBeenCalledTimes(1);
    expect(view.gateway.execute).toHaveBeenCalledWith(creator, {kind:'finalize',milestoneId:0n}, expect.any(Function));
    expect(document.querySelector(`a[href="https://sepolia.etherscan.io/tx/${hash}"]`)).not.toBeNull();
    await click('Đọc lại từ chain');
    expect(button('Chốt milestone').disabled).toBe(true);
    await click('Chốt milestone');
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(view.gateway.execute).toHaveBeenCalledTimes(1);
  });

  it('shows a wrapped transaction without the contract event as a failure, re-reads the chain and allows a retry after one more read', async () => {
    const hash = `0x${'f'.repeat(64)}` as const;
    view.gateway.execute.mockImplementation(async (_account, _action, onUpdate) => {
      onUpdate({phase:'pending',hash}); onUpdate({phase:'not_executed',hash,receiptBlockNumber:11800190n});
      throw new TransactionFlowError('not_executed', new Error(notExecutedText()), hash, 11800190n);
    });
    await click('Chốt milestone');
    expect(document.querySelector('[role="dialog"] [data-testid="wrapped-call-note"]')?.textContent).toContain('Redeem Delegations');
    const reads = view.gateway.read.mock.calls.length;
    await click('Tiếp tục đến ví');
    expect(document.body.textContent).toContain('thao tác chưa được thực hiện');
    expect(document.body.textContent).not.toContain('Đã xác nhận on-chain');
    expect(view.gateway.read.mock.calls.length).toBeGreaterThan(reads);
    // As after every failure, one explicit re-read unlocks the buttons again.
    expect(button('Chốt milestone').disabled).toBe(true);
    await click('Đọc lại từ chain');
    expect(button('Chốt milestone').disabled).toBe(false);
  });

  it('loads bounded recent history only after the visitor requests it', async () => {
    expect(view.gateway.readEvents).not.toHaveBeenCalled();
    await act(async () => { button('Tải sự kiện Sepolia gần đây').dispatchEvent(new MouseEvent('click', {bubbles: true})); });
    expect(view.gateway.readEvents).toHaveBeenCalledTimes(1);
    expect(document.body.textContent).toContain('có thể chưa đủ. Lịch sử chỉ tải khi bạn yêu cầu.');
  });

  it('updates Reviewer/Creator account metrics on accountsChanged without a full project read', async () => {
    view.setAccount(reviewer);
    await act(async () => { view.emit('accountsChanged', [reviewer]); });
    expect(value('Vai trò')).toBe('Reviewer');
    expect(value('Bạn đã góp')).toContain('1.000');
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.readAccount).toHaveBeenCalledTimes(1);
    view.setAccount(creator);
    await act(async () => { view.emit('accountsChanged', [creator]); });
    expect(value('Vai trò')).toBe('Creator');
    expect(view.gateway.readAccount).toHaveBeenCalledTimes(2);
    expect(view.gateway.readEvents).not.toHaveBeenCalled();
    expect(view.request).not.toHaveBeenCalled();
  });

  it('validates chainChanged and keeps project snapshot while disabling actions on wrong chain', async () => {
    view.setChain(1);
    await act(async () => { view.emit('chainChanged', '0x1'); });
    expect(value('Mạng')).toContain('Sai mạng');
    expect(value('Đọc tại block')).toBe('11800190');
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.readAccount).not.toHaveBeenCalled();
    view.setChain(11155111);
    await act(async () => { view.emit('chainChanged', '0xaa36a7'); });
    expect(value('Mạng')).toContain('Sepolia');
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.readAccount).toHaveBeenCalledTimes(1);
  });

  it('manual read keeps old project visible and deduplicates concurrent full reads', async () => {
    let resolve!: (snapshot: OnchainSnapshot) => void;
    view.gateway.read.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await act(async () => {
      button('Đọc lại từ chain').dispatchEvent(new MouseEvent('click', {bubbles: true}));
      button('Đọc lại từ chain').dispatchEvent(new MouseEvent('click', {bubbles: true}));
    });
    expect(view.gateway.read).toHaveBeenCalledTimes(2);
    expect(value('Đọc tại block')).toBe('11800190');
    expect(document.body.textContent).toContain('Đang đồng bộ với Sepolia…');
    await act(async () => { resolve(snapshot(creator, 11800210n)); });
    expect(value('Đọc tại block')).toBe('11800210');
    expect(view.gateway.readEvents).not.toHaveBeenCalled();
  });

  it('shows a cached snapshot immediately on remount but waits for fresh chain verification', async () => {
    expect(value('Đọc tại block')).toBe('11800190');
    await act(async () => { root.unmount(); });
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root')!);
    let resolve!: (value: OnchainSnapshot) => void;
    view.gateway.read.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await act(async () => { root.render(<SepoliaEscrowPage projectConfig={config} />); });
    expect(value('Đọc tại block')).toBe('11800190');
    expect(document.body.textContent).toContain('Đang đồng bộ với Sepolia…');
    expect(document.querySelector('[aria-label="Đang tải dữ liệu dự án"]')).toBeNull();
    expect(button('Chốt milestone').hasAttribute('disabled')).toBe(true);
    await act(async () => { resolve(snapshot(creator, 11800220n)); });
    expect(value('Đọc tại block')).toBe('11800220');
    expect(document.body.textContent).toContain('Đọc trực tiếp từ Sepolia · block 11800220');
  });

  it('uses a stable skeleton on a first visit without cached project data', async () => {
    await act(async () => { root.unmount(); });
    sessionStorage.clear();
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root')!);
    let resolve!: (value: OnchainSnapshot) => void;
    view.gateway.read.mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    await act(async () => { root.render(<SepoliaEscrowPage projectConfig={config} />); });
    expect(document.querySelector('[aria-label="Đang tải dữ liệu dự án"]')).not.toBeNull();
    expect(document.querySelector('.animate-spin.text-teal-600')).toBeNull();
    await act(async () => { resolve(snapshot(creator, 11800240n)); });
    expect(value('Đọc tại block')).toBe('11800240');
  });

  it('keeps the last good snapshot and shows a retry when refresh fails', async () => {
    view.gateway.read.mockRejectedValueOnce(new Error('RPC unavailable'));
    await click('Đọc lại từ chain');
    expect(value('Đọc tại block')).toBe('11800190');
    expect(document.body.textContent).toContain('Tạm không đọc được Sepolia. Đang hiện dữ liệu đã lưu tới block 11800190; các thao tác tạm khóa.');
    expect(button('Thử lại')).toBeTruthy();
    expect(button('Chốt milestone').hasAttribute('disabled')).toBe(true);
    view.setBlock(11800230n);
    await click('Thử lại');
    expect(value('Đọc tại block')).toBe('11800230');
    expect(document.body.textContent).toContain('Đọc trực tiếp từ Sepolia · block 11800230');
  });

  it('does not replace a newer snapshot with a lagging RPC block', async () => {
    view.setBlock(11800180n);
    await click('Đọc lại từ chain');
    expect(value('Đọc tại block')).toBe('11800190');
    expect(document.body.textContent).toContain('Dữ liệu nhận về (block 11800180) cũ hơn bản đang hiển thị (block 11800190)');
    expect(button('Chốt milestone').hasAttribute('disabled')).toBe(true);
  });

  it('drops an older full response after accountChanged invalidates it and a new manual read finishes', async () => {
    let resolveOld!: (snapshot: OnchainSnapshot) => void;
    view.gateway.read.mockImplementationOnce(() => new Promise(done => { resolveOld = done; }));
    await act(async () => { button('Đọc lại từ chain').dispatchEvent(new MouseEvent('click', {bubbles: true})); });
    view.setAccount(reviewer);
    await act(async () => { view.emit('accountsChanged', [reviewer]); });
    view.setBlock(11800220n);
    await click('Đọc lại từ chain');
    expect(value('Đọc tại block')).toBe('11800220');
    expect(value('Vai trò')).toBe('Reviewer');
    await act(async () => { resolveOld(snapshot(creator, 11800195n)); });
    expect(value('Đọc tại block')).toBe('11800220');
    expect(value('Vai trò')).toBe('Reviewer');
    expect(view.gateway.read).toHaveBeenCalledTimes(3);
  });

  it('reconnects explicitly through the selected EIP-6963 provider without clearing the project', async () => {
    view.setAccount(reviewer);
    await click('Kết nối lại MetaMask');
    expect(view.gateway.connect).toHaveBeenCalledTimes(1);
    expect(view.request).toHaveBeenCalledWith({method: 'eth_requestAccounts'});
    expect(view.request).toHaveBeenCalledTimes(1);
    expect(value('Đọc tại block')).toBe('11800190');
    expect(value('Vai trò')).toBe('Reviewer');
    expect(view.gateway.read).toHaveBeenCalledTimes(1);
    expect(view.gateway.readAccount).toHaveBeenCalledTimes(1);
  });
});

it.each([false, true, 'unavailable'])('R4 activation requires fresh enrollment acknowledgement: %s', async enrolled => {
  await act(async () => root.unmount());
  const readContract = enrolled === 'unavailable' ? vi.fn().mockRejectedValue(new Error('RPC unavailable')) : vi.fn().mockResolvedValue(enrolled);
  const phase3Gateway = {...view.gateway, publicClient:{readContract},
    read: vi.fn(async (account?:Address) => ({...snapshot(account,11852600n),
      reviewer:'0x7526bDd1F33f98fb30FA60eaeA404A2023713555' as Address,projectState:0,retryPeriod:172800n}))};
  mocks.gateway=phase3Gateway;
  root=createRoot(document.getElementById('root')!);
  await act(async () => root.render(<SepoliaEscrowPage projectConfig={config}/>));
  expect(button('Kích hoạt dự án').disabled).toBe(enrolled !== true);
  expect(readContract).toHaveBeenCalledWith(expect.objectContaining({functionName:'isEnrolledEscrow',args:[escrow],blockNumber:11852600n}));
  expect(document.body.textContent).toContain('Hợp đồng kiểm tra đăng ký và đủ vốn');
  expect(view.gateway.execute).not.toHaveBeenCalled();
});


it('reads the contribution the same way after a switch to English',async()=>{
  view.funding();await click('Đọc lại từ chain');
  const input=document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
  const fill=async(value:string)=>{await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});};
  await fill('1000.5');
  try {
    await act(async()=>applyLocaleForTest('en'));
    expect(document.querySelector('input[inputmode="decimal"]')).toBe(input);expect(input.value).toBe('1000.5');
    const page=messages('sepolia').sepoliaEscrowPage;
    for(const unclear of ['1.000','1,000','12.345','1.000,5']){await fill(unclear);expect(button(page.contributeButton).disabled).toBe(true);}
    await fill('1000.5');await click(page.approveButton);await click(messages('sepolia').transactionPreview.continue);
    expect(view.gateway.execute).toHaveBeenCalledTimes(1);
    expect(view.gateway.execute).toHaveBeenCalledWith(creator,{kind:'approve',amount:1_000_500_000n},expect.any(Function));
  } finally {await act(async()=>applyLocaleForTest('vi'));}
});

it('rejects invalid contribution amounts and revalidates at final confirmation', async()=>{
  view.funding();await click('Đọc lại từ chain');
  const input=document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
  const fill=async(value:string)=>{await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});};
  for(const value of ['1000.0000005','1e3','-1','1,000','NaN','Infinity','']){await fill(value);expect(button('2. Đóng góp').disabled).toBe(true);await click('2. Đóng góp');expect(view.gateway.execute).not.toHaveBeenCalled();expect(input.value).toBe(value);}
  await fill('1000.000001');await click('1. Cấp quyền token');
  await fill('1000.0000005');await click('Tiếp tục đến ví');expect(view.gateway.execute).not.toHaveBeenCalled();
  await click('Đọc lại từ chain');await fill('1000.000001');await click('1. Cấp quyền token');await click('Tiếp tục đến ví');
  expect(view.gateway.execute).toHaveBeenCalledWith(creator,{kind:'approve',amount:1000000001n},expect.any(Function));
});

it('does not merge a delayed account-only result into a newer full snapshot block', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof view.gateway.readAccount>>) => void;
  view.gateway.readAccount.mockImplementationOnce(() => new Promise(done => {resolve = done;}));
  view.setAccount(reviewer);
  await act(async () => {view.emit('accountsChanged', [reviewer]);});
  view.setBlock(11800250n);
  await click('Đọc lại từ chain');
  expect(value('Đọc tại block')).toBe('11800250');
  const stale = {account: reviewer, accountEthBalance: 0n, accountTokenBalance: 0n, accountAllowance: 0n, accountContribution: 123000000n, accountRefundClaimed: false};
  await act(async () => resolve(stale));
  expect(value('Đọc tại block')).toBe('11800250');
  expect(value('Bạn đã góp')).not.toContain('123');
});

it('reads Phase3 enrollment only while funding; activated projects avoid the duplicate RPC and never relax activation preflight', async () => {
  view.gateway.read.mockImplementation(async account => ({...snapshot(account,11800191n),reviewer:REMEDIATED_STACK.coordinator}));
  await click('Đọc lại từ chain');
  expect(view.gateway.publicClient.readContract).not.toHaveBeenCalled();
  expect(document.body.textContent).not.toContain('Trước khi nhận góp vốn, Creator cần');
  view.gateway.read.mockImplementation(async account => ({...snapshot(account,11800192n),reviewer:REMEDIATED_STACK.coordinator,projectState:0}));
  await click('Đọc lại từ chain');
  expect(view.gateway.publicClient.readContract).toHaveBeenCalledWith(expect.objectContaining({functionName:'isEnrolledEscrow',blockNumber:11800192n}));
  expect(view.gateway.execute).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain('Trước khi nhận góp vốn, Creator cần');
});

describe('G2-H1 contribution guard (known issue, docs/KNOWN_LIMITATIONS.md)', () => {
  const phase3Registry = '0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547';
  async function renderPhase3(answers: Record<string, unknown>) {
    const readContract = vi.fn(async ({functionName}: {functionName: string}) => {
      const answer = answers[functionName];
      if (answer instanceof Error) throw answer;
      return answer;
    });
    act(() => root.unmount());
    mocks.gateway = {...view.gateway, publicClient: {readContract},
      read: vi.fn(async (account?: Address) => ({...snapshot(account, 11852600n), reviewer: REMEDIATED_STACK.coordinator,
        projectState: 0, totalContributed: 0n, blockTimestamp: 1700000000n, retryPeriod: 172800n}))};
    root = createRoot(document.getElementById('root')!);
    await act(async () => root.render(<SepoliaEscrowPage projectConfig={config}/>));
    return readContract;
  }
  const guardText = () => document.querySelector('[data-contribution-guard]')?.textContent ?? '';

  it('blocks Approve and Contribute while the escrow is not enrolled, and explains why', async () => {
    const readContract = await renderPhase3({enrollmentRegistry: phase3Registry, isEnrolledEscrow: false, REVIEW_PERIOD: 172800n, RETRY_PERIOD: 172800n});
    expect(button('1. Cấp quyền token').disabled).toBe(true);
    expect(document.querySelector('[data-contribution-guard]')?.getAttribute('data-contribution-guard')).toBe('not-enrolled');
    expect(guardText()).toContain('Chưa thể góp vốn');
    expect(guardText()).toContain('chưa đăng ký với Coordinator');
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'isEnrolledEscrow', args: [escrow], blockNumber: 11852600n}));
    await click('1. Cấp quyền token');
    expect(view.gateway.execute).not.toHaveBeenCalled();
  });

  it('allows contributing once the chain shows the escrow enrolled with 48 h terms', async () => {
    await renderPhase3({enrollmentRegistry: phase3Registry, isEnrolledEscrow: true, REVIEW_PERIOD: 172800n, RETRY_PERIOD: 172800n});
    expect(document.querySelector('[data-contribution-guard]')).toBeNull();
    expect(button('1. Cấp quyền token').disabled).toBe(false);
  });

  it('fails closed when the enrollment read fails over RPC', async () => {
    await renderPhase3({enrollmentRegistry: phase3Registry, isEnrolledEscrow: new Error('HTTP request failed: 503'), REVIEW_PERIOD: 172800n, RETRY_PERIOD: 172800n});
    expect(button('1. Cấp quyền token').disabled).toBe(true);
    expect(document.querySelector('[data-contribution-guard]')?.getAttribute('data-contribution-guard')).toBe('read-failed');
    expect(guardText()).toContain('Chưa đọc được trạng thái đăng ký');
  });
});

it.each([[creator, true], [reviewer, false]])('offers activation only to the wallet that the page lets activate: %s', async (wallet, allowed) => {
  await act(async () => root.unmount());
  view.setAccount(wallet);
  mocks.gateway = {...view.gateway, publicClient: {readContract: vi.fn().mockResolvedValue(true)},
    read: vi.fn(async (account?: Address) => ({...snapshot(account, 11852600n), reviewer: '0x7526bDd1F33f98fb30FA60eaeA404A2023713555' as Address, projectState: 0, retryPeriod: 172800n}))};
  root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<SepoliaEscrowPage projectConfig={config}/>));
  expect(button('Kích hoạt dự án').disabled).toBe(!allowed);
  expect(document.body.textContent!.includes('Trang này chỉ cho ví Creator kích hoạt dự án')).toBe(!allowed);
});

describe('a background re-read never interrupts what the visitor is doing', () => {
  const inProgress = (block: bigint, patch: Partial<OnchainSnapshot['milestones'][number]> = {}) => {
    const base = snapshot(creator, block);
    return {...base, milestones: base.milestones.map((m, i) => i === 0 ? {...m, state: 1, evidenceURI: '', ...patch} : m)} as OnchainSnapshot;
  };
  const type = async (label: string, next: string) => {
    const input = [...document.querySelectorAll<HTMLInputElement>('input')].find(i => i.labels?.[0]?.textContent?.includes(label))!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, next);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    return input;
  };
  const slowRead = async () => {
    let finish!: (value: OnchainSnapshot) => void;
    view.gateway.read.mockImplementationOnce(() => new Promise(done => {finish = done;}));
    await click('Đọc lại từ chain');
    return (value: OnchainSnapshot) => act(async () => finish(value));
  };
  async function renderEvidence(guided: boolean) {
    await act(async () => root.unmount());
    view.gateway.read.mockImplementation(async () => inProgress(11800190n));
    root = createRoot(document.getElementById('root')!);
    const page = <SepoliaEscrowPage projectConfig={config}/>;
    await act(async () => root.render(guided ? <GuidedModeProvider>{page}</GuidedModeProvider> : page));
  }
  const fileInput = () => document.querySelector<HTMLInputElement>('input[type=file]')!;
  async function fillEvidence() {
    Object.defineProperty(fileInput(), 'files', {configurable: true, value: [new File(['# Bằng chứng\n'], 'evidence.md')]});
    await act(async () => {fileInput().dispatchEvent(new Event('change', {bubbles: true}));});
    await act(async () => {await new Promise(done => setTimeout(done, 10));});
    return type('Đường dẫn bằng chứng', 'ipfs://bafy-draft');
  }

  it.each([false, true])('evidence: file and link stay usable while reading and after a newer block (guided %s)', async guided => {
    await renderEvidence(guided);
    if (guided) await act(async () => {document.querySelector<HTMLButtonElement>('.task-primary')!.click();});
    const link = await fillEvidence();
    expect(button('Nộp bằng chứng').disabled).toBe(false);
    const finish = await slowRead();
    expect(link.isConnected).toBe(true);
    expect(link.disabled).toBe(false);
    expect(fileInput().disabled).toBe(false);
    expect(button('Nộp bằng chứng').disabled).toBe(true);
    expect(document.body.textContent).toContain('Đang cập nhật, chờ vài giây');
    await type('Đường dẫn bằng chứng', 'ipfs://bafy-draft-2');
    await finish(inProgress(11800210n));
    expect(link.isConnected).toBe(true);
    expect(link.value).toBe('ipfs://bafy-draft-2');
    expect(document.body.textContent).toContain('evidence.md');
    expect(button('Nộp bằng chứng').disabled).toBe(false);
    expect(document.body.textContent).not.toContain('Đang cập nhật, chờ vài giây');
  });

  it('the confirmation dialog survives a newer block, waits to send, and closes with a reason when the milestone changes', async () => {
    await renderEvidence(false);
    await fillEvidence();
    await click('Nộp bằng chứng');
    const dialog = () => document.querySelector('[role="dialog"]');
    expect(dialog()).not.toBeNull();
    let finish = await slowRead();
    expect(dialog()).not.toBeNull();
    expect(button('Tiếp tục đến ví').disabled).toBe(true);
    expect(dialog()!.textContent).toContain('Đang cập nhật, chờ vài giây');
    await finish(inProgress(11800210n));
    expect(dialog()).not.toBeNull();
    expect(button('Tiếp tục đến ví').disabled).toBe(false);
    finish = await slowRead();
    await finish(inProgress(11800220n, {state: 2}));
    expect(dialog()).toBeNull();
    expect(document.body.textContent).toContain('Dữ liệu trên chain đã đổi nên cửa sổ xác nhận đã đóng');
    expect(view.gateway.execute).not.toHaveBeenCalled();
  });

  it('a wallet change closes the confirmation dialog', async () => {
    await renderEvidence(false);
    await fillEvidence();
    await click('Nộp bằng chứng');
    view.setAccount(reviewer);
    await act(async () => {view.emit('accountsChanged', [reviewer]);});
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(view.gateway.execute).not.toHaveBeenCalled();
  });
});
