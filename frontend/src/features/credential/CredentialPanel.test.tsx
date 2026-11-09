// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {getAddress, type Hash, type PublicClient} from 'viem';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {CredentialPanel} from './CredentialPanel';
import type {CredentialConfig, CredentialStatus} from '../../blockchain/credential';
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
  expect(text()).toContain('✓ Project Completed — Credential Issued');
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
  await act(async () => [...dialog.querySelectorAll('button')].find(b => b.textContent?.includes('Mint credential'))!.click());
  expect(issue).toHaveBeenCalledTimes(1);
  expect(issue.mock.calls[0][0]).toMatchObject({account: CALLER});
  expect(read).toHaveBeenCalledTimes(2);
  expect(text()).toContain('✓ Project Completed — Credential Issued');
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

it.each<[string, CredentialStatus]>([
  ['ineligible (Funding/Active/Refundable or non-Coordinator reviewer)', {kind: 'ineligible', blockNumber: 1n}],
  ['unbound (address is not a CredentialNFT for this Registry/Coordinator)', {kind: 'unbound'}],
])('%s: renders nothing', async (_label, value) => {
  await render({read: vi.fn().mockResolvedValue(value)});
  expect(document.getElementById('root')!.innerHTML).toBe('');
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
