// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {getAddress, type Address, type Hash} from 'viem';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {CreatorCredentialBadge} from './CreatorCredentialBadge';
import type {CredentialConfig, CredentialReadClient, CredentialStatus} from '../../blockchain/credential';

const NFT = getAddress('0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9');
const REGISTRY = getAddress('0xe7f1725e7734ce288f8367e1bb143e90bb3f0512');
const COORDINATOR = getAddress('0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0');
const ESCROW = getAddress('0xCafac3dD18aC6c6e92c921884f9E4176737C052c');
const CREATOR = getAddress('0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
const OTHER = getAddress('0x90F79bf6EB2c4f870365E785982E1f101E93b906');
const PROJECT = '0xee6e17d45243eb0bc303bac577a8f39de01e378b3255ffdac38a5d894e52162e' as Hash;
const PROJECT_2 = `0x${'2'.repeat(64)}` as Hash;
const config: CredentialConfig = {chainId: 31337, credentialAddress: NFT, registryAddress: REGISTRY, coordinatorAddress: COORDINATOR};
const client = {} as CredentialReadClient;
const issued: CredentialStatus = {kind: 'issued', tokenId: 99n, blockNumber: 40n,
  credential: {projectId: PROJECT, escrow: ESCROW, creator: CREATOR, fundingGoal: 1_000_000n, milestoneCount: 1, issuedAtBlock: 38n}};

const fetch = vi.fn(), wallet = vi.fn();
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {
  await act(async () => root.unmount());
  expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); // read-only: no wallet request, no API
  vi.unstubAllGlobals(); vi.clearAllMocks();
});
const render = async (props: Partial<Parameters<typeof CreatorCredentialBadge>[0]>) => {
  await act(async () => root.render(<MemoryRouter><CreatorCredentialBadge config={config} client={client} projectId={PROJECT} escrow={ESCROW}
    creator={CREATOR} blockNumber={40n} {...props}/></MemoryRouter>));
};
const html = () => document.getElementById('root')!.innerHTML;
const text = () => document.body.textContent ?? '';
const byTest = (id: string) => document.querySelector(`[data-testid="${id}"]`);

it('issued: shows the badge with funding goal, milestone count, issue block and the §8 scope caveat', async () => {
  const read = vi.fn().mockResolvedValue(issued);
  await render({read});
  expect(read).toHaveBeenCalledWith(client, config, PROJECT, ESCROW, {blockNumber: 40n, creator: CREATOR});
  const badge = byTest('creator-credential-issued')!;
  expect(badge.textContent).toContain('✓ Credential đã cấp');
  expect(badge.textContent).toContain('Funding goal 1 mUSDC');
  expect(badge.textContent).toContain('1 milestone');
  expect(badge.textContent).toContain('cấp tại block 38');
  expect(badge.textContent).toContain('không chứng minh chất lượng');
  expect(badge.getAttribute('aria-label')).toBe('Credential hoàn tất dự án');
});

it('eligible: says "not minted" and links to the project page for the permissionless Mint; never claims issued', async () => {
  await render({read: vi.fn().mockResolvedValue({kind: 'eligible', tokenId: 99n, blockNumber: 40n} satisfies CredentialStatus)});
  expect(byTest('creator-credential-eligible')!.textContent).toContain('Đủ điều kiện, chưa mint');
  expect(document.querySelector('a')!.getAttribute('href')).toBe(`/sepolia/projects/${PROJECT}?from=portfolio`);
  expect(text()).not.toContain('✓');
  expect([...document.querySelectorAll('button')]).toHaveLength(0);
});

it.each<[string, CredentialStatus, string]>([
  ['Active', {kind: 'ineligible', blockNumber: 40n, reason: 'not-completed', projectState: 1}, 'Active · đang thực hiện milestone'],
  ['Refundable', {kind: 'ineligible', blockNumber: 40n, reason: 'not-completed', projectState: 2}, 'không bao giờ đủ điều kiện'],
  ['non-Coordinator reviewer', {kind: 'ineligible', blockNumber: 40n, reason: 'reviewer-not-coordinator', projectState: 3}, 'không phải ReviewCoordinator'],
])('ineligible (%s): explains why, with no badge', async (_label, value, reason) => {
  await render({read: vi.fn().mockResolvedValue(value)});
  expect(byTest('creator-credential-ineligible')!.textContent).toContain(reason);
  expect(text()).not.toContain('✓');
});

it('loading: shows a neutral status until the pinned read resolves', async () => {
  let resolve!: (value: CredentialStatus) => void;
  await render({read: vi.fn(() => new Promise<CredentialStatus>(done => {resolve = done;}))});
  expect(document.querySelector('[role="status"]')!.textContent).toContain('Đang đọc credential');
  await act(async () => resolve(issued));
  expect(byTest('creator-credential-issued')).not.toBeNull();
});

it('RPC/read error: reports unknown, never a credential state', async () => {
  await render({read: vi.fn().mockRejectedValue(new Error('RPC down'))});
  expect(byTest('creator-credential-error')!.textContent).toContain('chưa có kết luận');
  expect(text()).not.toMatch(/Credential đã cấp|Đủ điều kiện|Chưa đủ điều kiện/);
});

it('unbound contract (another Registry/Coordinator or snapshot mismatch): renders nothing', async () => {
  await render({read: vi.fn().mockResolvedValue({kind: 'unbound'} satisfies CredentialStatus)});
  expect(html()).toBe('');
});

it('not configured for this build: renders nothing and never reads the chain', async () => {
  const read = vi.fn();
  await render({config: null, read});
  expect(html()).toBe('');
  await render({client: undefined, read});
  expect(html()).toBe('');
  expect(read).not.toHaveBeenCalled();
});

it('a late result for a previous project or block is never shown for the current one', async () => {
  const pending: ((value: CredentialStatus) => void)[] = [];
  const read = vi.fn(() => new Promise<CredentialStatus>(done => {pending.push(done);}));
  await render({read});
  await render({read, projectId: PROJECT_2, blockNumber: 41n});
  await act(async () => pending[0](issued)); // stale answer for PROJECT @ 40
  expect(byTest('creator-credential-issued')).toBeNull();
  expect(text()).toContain('Đang đọc credential');
  await act(async () => pending[1]({kind: 'ineligible', blockNumber: 41n, reason: 'not-completed', projectState: 0}));
  expect(byTest('creator-credential-ineligible')!.textContent).toContain('Funding');
});

it.each(['credentialAddress', 'registryAddress', 'coordinatorAddress', 'chainId', 'client'] as const)(
  'invalidates an issued badge immediately when the %s changes at the same project and block', async field => {
    let resolve!: (value: CredentialStatus) => void;
    const read = vi.fn().mockResolvedValueOnce(issued).mockImplementationOnce(() => new Promise<CredentialStatus>(done => {resolve = done;}));
    await render({read});
    expect(byTest('creator-credential-issued')).not.toBeNull();
    const changed = field === 'client' ? {client: {} as CredentialReadClient}
      : {config: {...config, [field]: field === 'chainId' ? 11155111 : OTHER}};
    await render({read, ...changed});
    expect(byTest('creator-credential-issued')).toBeNull();
    expect(text()).toContain('Đang đọc credential');
    await act(async () => resolve({kind: 'unbound'}));
    expect(html()).toBe('');
  });

// Integration: the real readCredentialStatus against a deterministic fake chain (no network).
type Chain = {issued?: boolean; state?: number; credentialCreator?: Address; blocks: (bigint | undefined)[]};
function chainClient(chain: Chain): CredentialReadClient {
  return {
    getBlockNumber: async () => {throw new Error('dashboard reads must be pinned to the portfolio block');},
    getCode: (async ({blockNumber}: {blockNumber?: bigint}) => {chain.blocks.push(blockNumber); return '0x6080';}) as unknown as CredentialReadClient['getCode'],
    readContract: (async ({address, functionName, blockNumber}: {address: Address; functionName: string; blockNumber?: bigint}) => {
      chain.blocks.push(blockNumber);
      if (address === NFT) switch (functionName) {
        case 'registry': return REGISTRY;
        case 'coordinator': return COORDINATOR;
        case 'isIssued': return chain.issued ?? false;
        case 'tokenIdFor': return 99n;
        case 'credentialOf': return {projectId: PROJECT, escrow: ESCROW, creator: chain.credentialCreator ?? CREATOR, fundingGoal: 1_000_000n, milestoneCount: 1, issuedAtBlock: 38n};
      }
      if (address === ESCROW) switch (functionName) {
        case 'projectState': return chain.state ?? 3;
        case 'reviewer': return COORDINATOR;
      }
      throw new Error(`unexpected read ${address}.${functionName}`);
    }) as unknown as CredentialReadClient['readContract'],
  };
}

it('integration: real reads at the portfolio block render issued, eligible and ineligible states', async () => {
  const issuedChain: Chain = {issued: true, blocks: []};
  await render({client: chainClient(issuedChain)});
  expect(byTest('creator-credential-issued')!.textContent).toContain('cấp tại block 38');
  expect(issuedChain.blocks.every(block => block === 40n)).toBe(true);
  await render({client: chainClient({state: 3, blocks: []}), blockNumber: 41n});
  expect(byTest('creator-credential-eligible')).not.toBeNull();
  await render({client: chainClient({state: 0, blocks: []}), blockNumber: 42n});
  expect(byTest('creator-credential-ineligible')!.textContent).toContain('Funding');
});

it('integration: an issued snapshot naming another creator is not shown as verified', async () => {
  await render({client: chainClient({issued: true, credentialCreator: OTHER, blocks: []})});
  expect(html()).toBe('');
});
