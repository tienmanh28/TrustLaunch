import {afterEach, describe, expect, it, vi} from 'vitest';
import {readRegistryConfig, readReviewerConfig, readLegacyRegistryConfig, REMEDIATED_STACK, HISTORICAL_PROJECT_D, projectIdentity} from './config';
import {RegistryGateway} from './registryGateway';
import {milestoneEscrowAbi} from './abi';
import {coordinatorAbi} from './coordinatorAbi';
import {reviewerBudget} from './reviewPolicy';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));
const oldRegistry = '0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e';
function configure() {
  vi.stubEnv('DEV', true); vi.stubEnv('VITE_ONCHAIN_CHAIN_ID', '11155111');
  vi.stubEnv('VITE_SEPOLIA_REGISTRY_ADDRESS', REMEDIATED_STACK.registry);
  vi.stubEnv('VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK', '11852376');
  vi.stubEnv('VITE_SEPOLIA_MOCK_USDC_ADDRESS', REMEDIATED_STACK.token);
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS', REMEDIATED_STACK.coordinator);
  vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', REMEDIATED_STACK.staking);
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK', '11852524');
}
afterEach(() => vi.unstubAllEnvs());
describe('R4 address separation', () => {
  it('selects the complete remediated create/reviewer stack', () => {
    configure(); expect(readRegistryConfig()?.registryAddress).toBe(REMEDIATED_STACK.registry);
    expect(readReviewerConfig()).toMatchObject({chainId:11155111, coordinatorAddress:REMEDIATED_STACK.coordinator, stakingAddress:REMEDIATED_STACK.staking});
    expect(reviewerBudget(1)).toBe(20_000_000n);
  });
  it.each([
    ['VITE_SEPOLIA_REGISTRY_ADDRESS', oldRegistry],
    ['VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS', '0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF'],
    ['VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', '0x6308117261a2c2fe9229d5203a186a8dd1f70926'],
  ])('fails closed on mixed generations: %s', (key, value) => {
    configure(); vi.stubEnv(key, value); expect(readReviewerConfig()).toBeNull();
    if (key.includes('REGISTRY')) expect(readRegistryConfig()).toBeNull();
  });
  it('distinguishes equal IDs and blocks legacy create before provider access', async () => {
    configure(); const legacy = readLegacyRegistryConfig()!; const active = readRegistryConfig()!;
    expect(legacy).toMatchObject({registryAddress:oldRegistry, readOnly:true});
    expect(projectIdentity(legacy,HISTORICAL_PROJECT_D)).not.toBe(projectIdentity(active,HISTORICAL_PROJECT_D));
    await expect(new RegistryGateway(legacy).createProject(REMEDIATED_STACK.registry, {} as never, vi.fn())).rejects.toThrow('read-only');
  });
  it('exposes HIGH-1 getter, acknowledgement and custom error', () => {
    expect(milestoneEscrowAbi.some(x => x.name === 'EnrollmentRequired')).toBe(true);
    expect(milestoneEscrowAbi.some(x => x.name === 'enrollmentRegistry')).toBe(true);
    expect(coordinatorAbi.some(x => 'name' in x && x.name === 'isEnrolledEscrow')).toBe(true);
  });
});

it('uses the canonical production stack independently of local overrides', () => {
  configure(); vi.stubEnv('DEV',false);
  expect(readReviewerConfig()).toMatchObject({registryAddress:REMEDIATED_STACK.registry, coordinatorAddress:REMEDIATED_STACK.coordinator, stakingAddress:REMEDIATED_STACK.staking});
});

it('reads Sepolia creator/reviewer, wrong chain and disconnected wallets without prompting', async () => {
  const {inspectProvider} = await import('./walletProvider');
  const creator='0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
  const reviewer='0x1111111111111111111111111111111111111111';
  for (const [chain, accounts] of [['0xaa36a7',[creator]],['0xaa36a7',[reviewer]],['0x1',[creator]],['0xaa36a7',[]]] as const) {
    const methods:string[]=[];
    const provider={request:async ({method}:{method:string})=>{methods.push(method); if(method==='eth_chainId')return chain;if(method==='eth_accounts')return accounts;throw Error('Forbidden wallet request '+method);}};
    const diagnostic=await inspectProvider({provider:provider as never,label:'R4 read-only simulation',source:'legacy',candidateCount:1,isMetaMask:false},11155111);
    expect(diagnostic.detectedChainId).toBe(Number(BigInt(chain)));
    expect(diagnostic.account?.toLowerCase()).toBe(accounts[0]?.toLowerCase());
    expect(methods.every(m=>m==='eth_chainId'||m==='eth_accounts')).toBe(true);
  }
});
