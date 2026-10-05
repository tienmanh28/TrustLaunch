import {afterEach, expect, it, vi} from 'vitest';
import {readReviewerConfig} from './config';
afterEach(()=>vi.unstubAllEnvs());
it('does not assume a Phase 3 deployment when either address is absent/invalid/zero',()=>{
  vi.stubEnv('DEV',false);
  for(const value of ['', 'bad-address', `0x${'0'.repeat(40)}`]) {
    vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS',value);
    vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS',`0x${'e'.repeat(40)}`);
    expect(readReviewerConfig()).toBeNull();
  }
  vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS',`0x${'d'.repeat(40)}`);
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS','');expect(readReviewerConfig()).toBeNull();
});
it('injects Phase 3 addresses in production while retaining Phase 2 registry/token/chain policy',()=>{
  vi.stubEnv('DEV',false);vi.stubEnv('VITE_ONCHAIN_CHAIN_ID','31337');
  vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS',`0x${'d'.repeat(40)}`);
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS',`0x${'e'.repeat(40)}`);
  expect(readReviewerConfig()).toMatchObject({chainId:11155111,stakingAddress:expect.any(String),coordinatorAddress:expect.any(String),registryAddress:'0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e',rpcUrl:undefined});
});
it('accepts the verified coordinator discovery block and rejects malformed or impossible lower bounds', () => {
  vi.stubEnv('DEV', false); vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', `0x${'d'.repeat(40)}`); vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS', `0x${'e'.repeat(40)}`);
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK', '32000000'); expect(readReviewerConfig()?.coordinatorDeploymentBlock).toBe(32000000n);
  for (const value of ['bad', '-1', '1']) {vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK', value); expect(readReviewerConfig()).toBeNull();}
});
