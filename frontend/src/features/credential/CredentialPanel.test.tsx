// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {getAddress, type Hash, type PublicClient} from 'viem';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {CredentialPanel} from './CredentialPanel';
import type {CredentialConfig, CredentialStatus} from '../../blockchain/credential';
import {notExecutedText, TransactionFlowError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import type {SelectedWalletProvider} from '../../blockchain/walletProvider';

const NFT = getAddress('0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9');
const ESCROW = getAddress('0xCafac3dD18aC6c6e92c921884f9E4176737C052c');
const CREATOR = getAddress('0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
const CALLER = getAddress('0x90F79bf6EB2c4f870365E785982E1f101E93b906');
const PROJECT = '0xee6e17d45243eb0bc303bac577a8f39de01e378b3255ffdac38a5d894e52162e' as Hash;
const config: CredentialConfig = {chainId: 31337, credentialAddress: NFT, registryAddress: NFT, coordinatorAddress: NFT};
const client = {} as PublicClient;
const issued: CredentialStatus = {kind: 'issued', tokenId: 99n, blockNumber: 38n,
  credential: {projectId: PROJECT, escrow: ESCROW, creator: CREATOR, fundingGoal: 100_000_000n, milestoneCount: 2, issuedAtBlock: 38n}};
const eligible: CredentialStatus = {kind: 'eligible', tokenId: 99n, blockNumber: 36n};

let root: Root;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount());});

const render = async (props: Partial<Parameters<typeof CredentialPanel>[0]>) => {
  await act(async () => root.render(<CredentialPanel config={config} client={client} projectId={PROJECT} escrow={ESCROW} creator={CREATOR} {...props}/>));
};
const text = () => document.body.textContent ?? '';
const button = (label: string) => [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === label);

it('issued: shows the badge with funding goal, milestone count and the scale caveat; no Mint button', async () => {
  await render({read: vi.fn().mockResolvedValue(issued)});
  expect(text()).toContain('✓ Dự án đã hoàn tất · Credential đã cấp');
  expect(text()).toContain('100 mUSDC');
  expect(text()).toMatch(/Số milestone\s*2/);
  expect(text()).toContain('không chứng minh chất lượng');
  expect(text()).toContain('Token ID: 99');
  expect(text()).toContain(NFT); // no live deployment: raw contract address, not an explorer link
  expect(document.querySelector('a[href*="etherscan"]')).toBeNull();
  expect(button('Mint credential')).toBeUndefined();
});

it('eligible: Mint connects only on click, confirms recipient and caller, runs issue, then re-reads to the badge', async () => {
  const read = vi.fn().mockResolvedValueOnce(eligible).mockResolvedValue(issued);
  const connect = vi.fn().mockResolvedValue({selected: {} as SelectedWalletProvider, account: CALLER});
  const issue = vi.fn(async (_wallet: unknown, onUpdate: (u: {phase: 'awaiting_signature' | 'pending' | 'confirmed'; hash?: Hash}) => void) => {
    onUpdate({phase: 'awaiting_signature'});
    onUpdate({phase: 'pending', hash: `0x${'ab'.repeat(32)}` as Hash});
    onUpdate({phase: 'confirmed', hash: `0x${'ab'.repeat(32)}` as Hash});
  });
  await render({read, connect, issue});
  expect(text()).toContain('Credential chưa được mint');
  expect(connect).not.toHaveBeenCalled(); // no wallet permission request on render
  await act(async () => button('Mint credential')!.click());
  expect(connect).toHaveBeenCalledWith(31337, undefined);
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.textContent).toContain(`Creator ${CREATOR}`);
  expect(dialog.textContent).toContain(CALLER);
  expect(issue).not.toHaveBeenCalled();
  // This button sends a real transaction, so the shared demo wording must not appear.
  expect(dialog.textContent).toContain('giao dịch thật'); expect(dialog.textContent).not.toContain('mô phỏng');
  await act(async () => [...dialog.querySelectorAll('button')].find(b => b.textContent?.includes('Mint credential'))!.click());
  expect(issue).toHaveBeenCalledTimes(1);
  expect(issue.mock.calls[0][0]).toMatchObject({account: CALLER});
  expect(read).toHaveBeenCalledTimes(2);
  expect(text()).toContain('✓ Dự án đã hoàn tất · Credential đã cấp');
});

it('eligible: a failed connect shows an error and never opens the confirmation', async () => {
  const connect = vi.fn().mockRejectedValue(new Error('Wallet on another network'));
  const issue = vi.fn();
  await render({read: vi.fn().mockResolvedValue(eligible), connect, issue});
  await act(async () => button('Mint credential')!.click());
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('Wallet on another network');
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(issue).not.toHaveBeenCalled();
});

it('unbound (address is not a CredentialNFT for this Registry/Coordinator): renders nothing', async () => {
  await render({read: vi.fn().mockResolvedValue({kind: 'unbound'} satisfies CredentialStatus)});
  expect(document.getElementById('root')!.innerHTML).toBe('');
});

it.each<[string, CredentialStatus, string]>([
  ['Funding', {kind: 'ineligible', blockNumber: 1n, reason: 'not-completed', projectState: 0}, 'Đang gọi vốn'],
  ['Active', {kind: 'ineligible', blockNumber: 1n, reason: 'not-completed', projectState: 1}, 'Đang thực hiện'],
  ['Refundable', {kind: 'ineligible', blockNumber: 1n, reason: 'not-completed', projectState: 2}, 'không bao giờ đủ điều kiện'],
  ['non-Coordinator reviewer', {kind: 'ineligible', blockNumber: 1n, reason: 'reviewer-not-coordinator', projectState: 3}, 'không phải ReviewCoordinator'],
])('ineligible (%s): states "Không đủ điều kiện" with the reason (spec §12 step 5); no Mint, no badge', async (_label, value, reason) => {
  await render({read: vi.fn().mockResolvedValue(value)});
  const note = document.querySelector('[data-testid="credential-ineligible"]')!;
  expect(note.textContent).toContain('Không đủ điều kiện.');
  expect(note.textContent).toContain(reason);
  expect(button('Mint credential')).toBeUndefined();
  expect(text()).not.toContain('Credential đã cấp');
});

it('reads with the Registry creator so an issued snapshot for anyone else is never shown', async () => {
  const read = vi.fn().mockResolvedValue(issued);
  await render({read});
  expect(read).toHaveBeenCalledWith(client, config, PROJECT, ESCROW, {creator: CREATOR});
});

it.each<[string, CredentialStatus]>([['issued', issued], ['eligible', eligible]])(
  '%s: points to the event-derived completion block and labels issuedAtBlock as an upper bound', async (_label, value) => {
    await render({read: vi.fn().mockResolvedValue(value)});
    const note = document.querySelector('[data-testid="credential-completion-note"]')!;
    expect(note.textContent).toContain('MilestoneFinalized');
    expect(note.textContent).toContain('chậm nhất');
    expect(note.querySelector('a')?.getAttribute('href')).toBe('#project-history');
  });

it('not configured (no deployment): renders nothing and never reads the chain', async () => {
  const read = vi.fn();
  await render({config: null, read});
  expect(document.getElementById('root')!.innerHTML).toBe('');
  expect(read).not.toHaveBeenCalled();
});

it('read failure degrades to nothing instead of crashing the page', async () => {
  await render({read: vi.fn().mockRejectedValue(new Error('RPC down'))});
  expect(document.getElementById('root')!.innerHTML).toBe('');
});

it('says so when the wallet transaction succeeded but the contract did not mint, and lets the user retry', async () => {
  const hash = `0x${'ab'.repeat(32)}` as Hash, read = vi.fn().mockResolvedValue(eligible);
  const connect = vi.fn().mockResolvedValue({selected: {} as SelectedWalletProvider, account: CALLER});
  const issue = vi.fn(async (_wallet: unknown, onUpdate: (u: TransactionUpdate) => void) => {
    onUpdate({phase: 'pending', hash}); onUpdate({phase: 'not_executed', hash});
    throw new TransactionFlowError('not_executed', new Error(notExecutedText()), hash);
  });
  await render({read, connect, issue});
  await act(async () => button('Mint credential')!.click());
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.querySelector('[data-testid="wrapped-call-note"]')?.textContent).toContain('Redeem Delegations');
  await act(async () => [...dialog.querySelectorAll('button')].find(b => b.textContent?.includes('Mint credential'))!.click());
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('chưa được thực hiện');
  expect(text()).toContain(hash); expect(text()).not.toContain('✓'); expect(text()).not.toContain('Đã xác nhận');
  expect(button('Mint credential')!.disabled).toBe(false);
});

it('a failed background re-read keeps the open mint confirmation', async () => {
  const read = vi.fn().mockResolvedValueOnce(eligible).mockRejectedValue(new Error('HTTP 503'));
  const connect = vi.fn().mockResolvedValue({selected: {} as SelectedWalletProvider, account: CALLER});
  await render({read, connect, refreshVersion: 0});
  await act(async () => button('Mint credential')!.click());
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await render({read, connect, refreshVersion: 1});
  expect(read).toHaveBeenCalledTimes(2);
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
});
