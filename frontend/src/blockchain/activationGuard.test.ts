import {beforeEach, expect, it, vi} from 'vitest';
import {zeroHash} from 'viem';
import {guardActivation} from './activationGuard';
import {creator, escrow, projectId, reviewConfig, reviewFixture} from './reviewFixtures.test-support';
import type {OnchainSnapshot} from './types';
import type {SepoliaGateway} from './gateway';
const m = vi.hoisted(()=>({config:vi.fn(),review:vi.fn()}));
vi.mock('./config',async original=>({...await original<typeof import('./config')>(),readReviewerConfig:m.config}));
vi.mock('./reviewerGateway',()=>({ReviewerGateway:class{}}));
vi.mock('./reviewGateway',()=>({readProjectReview:m.review}));
let snapshot: OnchainSnapshot;
const fake={config:{chainId:11155111,escrowAddress:escrow},read:vi.fn(),publicClient:{readContract:vi.fn(),getCode:vi.fn(),getBlock:vi.fn()}};
beforeEach(()=>{vi.resetAllMocks();snapshot={creator,reviewer:reviewConfig.coordinatorAddress,fundingToken:reviewConfig.mockUSDCAddress,projectState:0,totalContributed:100n,fundingGoal:100n,blockNumber:100n,reviewPeriod:172800n,retryPeriod:172800n,milestones:[{}]} as OnchainSnapshot;fake.read.mockImplementation(async()=>snapshot);fake.publicClient.readContract.mockResolvedValue(projectId);fake.publicClient.getBlock.mockResolvedValue({hash:projectId});fake.publicClient.getCode.mockResolvedValue('0x');m.config.mockReturnValue(reviewConfig);const s=reviewFixture();Object.assign(s.project,{available:20_000_000n,reserved:0n,openProposal:zeroHash});m.review.mockResolvedValue(s);});
const run=()=>guardActivation(fake as unknown as SepoliaGateway,creator);
it('fresh external enrollment changes are read again, all Coordinator reads use same block',async()=>{
 const s=reviewFixture();s.project.exists=false;m.review.mockResolvedValue(s);await expect(run()).rejects.toThrow('chưa đăng ký với hệ thống thẩm định');
 Object.assign(s.project,{exists:true,available:20_000_000n,reserved:0n,openProposal:zeroHash});await expect(run()).resolves.toMatchObject({blockNumber:100n});expect(m.review).toHaveBeenLastCalledWith(expect.anything(),projectId,creator,100n);expect(fake.read).toHaveBeenCalledTimes(2);
});
it('funding state, budget, periods and wrong Creator block activation',async()=>{
 snapshot.totalContributed=99n;await expect(run()).rejects.toThrow('chưa đủ vốn');snapshot.totalContributed=100n;snapshot.projectState=1;await expect(run()).rejects.toThrow('Funding');snapshot.projectState=0;snapshot.retryPeriod=259200n;await expect(run()).rejects.toThrow('Cấu hình');snapshot.retryPeriod=172800n;snapshot.creator=reviewConfig.registryAddress;await expect(run()).rejects.toThrow('Creator');
});
it('legacy Phase 2 EOA reviewer has no enrollment requirement',async()=>{
 snapshot.reviewer=creator;m.config.mockReturnValue(null);await expect(run()).resolves.toMatchObject({blockNumber:100n});expect(m.review).not.toHaveBeenCalled();
});
it('unconfigured Coordinator and unknown RPC failures cannot bypass the guard',async()=>{
 m.config.mockReturnValue(null);fake.publicClient.getCode.mockResolvedValue('0x1234');await expect(run()).rejects.toThrow('Cần cấu hình');fake.publicClient.readContract.mockRejectedValue(new Error('RPC timeout'));await expect(run()).rejects.toThrow('Chưa xác minh');
});
it('v2 activation is refused by block time once the window has closed',async()=>{
 Object.assign(snapshot,{activationDeadline:500n,blockTimestamp:500n});await expect(run()).resolves.toMatchObject({blockNumber:100n});
 snapshot.blockTimestamp=501n;await expect(run()).rejects.toThrow('Đã quá hạn kích hoạt');
});
