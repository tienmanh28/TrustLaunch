// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {MOCK_PROJECTS} from '../mocks/projects';
import {MOCK_USER_REFUNDS, MOCK_USER_VOTES} from '../mocks/user';
import {ProjectDetailPage} from './ProjectDetailPage/ProjectDetailPage';
import {FounderDashboardPage} from './FounderDashboardPage/FounderDashboardPage';
import {DashboardPage} from './DashboardPage/DashboardPage';
import {CreateProjectPage} from './CreateProjectPage/CreateProjectPage';
import {ContributeModal} from '../features/contributions/ContributeModal';
import {VoteModal} from '../features/voting/VoteModal';
import type {Project} from '../types';
const mocks = vi.hoisted(() => ({
  project: undefined as unknown, wallet: {isConnected:true,isCorrectNetwork:true,address:'0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',network:'Sepolia',balanceUSDC:5000},
  toast:vi.fn(), contribute:vi.fn(), deduct:vi.fn(), vote:vi.fn(), proof:vi.fn(), open:vi.fn(), release:vi.fn(), terminate:vi.fn(), refund:vi.fn(), add:vi.fn(), create:vi.fn(), close:vi.fn(), connect:vi.fn(), network:vi.fn(), faucet:vi.fn(),
}));
vi.mock('../features/projects/ProjectContext', () => ({useProjects: () => ({
  getProjectById: () => mocks.project, projects:[mocks.project], userVotes:MOCK_USER_VOTES, userRefunds:MOCK_USER_REFUNDS,
  contributeToProject:mocks.contribute, voteMilestone:mocks.vote, submitMilestoneProof:mocks.proof, openMilestoneVoting:mocks.open,
  releaseMilestoneFunds:mocks.release, terminateProject:mocks.terminate, claimRefund:mocks.refund, createProject:mocks.create,
})}));
vi.mock('../features/wallet/WalletContext', () => ({useWallet: () => ({wallet:mocks.wallet,addUSDC:mocks.add,deductUSDC:mocks.deduct,connectWallet:mocks.connect,switchNetwork:mocks.network,claimFaucetUSDC:mocks.faucet})}));
vi.mock('../components/feedback/ToastContext', () => ({useToast: () => ({addToast:mocks.toast})}));
let root:Root;
const project = () => mocks.project as Project;
const text = () => document.body.textContent!;
const button = (label:string) => [...document.querySelectorAll('button')].find(el => el.textContent?.trim() === label)!;
async function click(label:string) {expect(button(label),label).toBeTruthy();await act(async()=>button(label).click());}
async function tick(ms:number) {await act(async()=>vi.advanceTimersByTime(ms));}
async function render(node:React.ReactNode, path='/') {await act(async()=>root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>));}
beforeEach(()=>{
  Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});vi.useFakeTimers();vi.clearAllMocks();
  mocks.project=structuredClone(MOCK_PROJECTS[0]);mocks.wallet.isConnected=true;mocks.wallet.isCorrectNetwork=true;
  for (const fn of [mocks.contribute,mocks.vote,mocks.proof,mocks.open,mocks.release,mocks.terminate]) fn.mockReturnValue({success:true,txHash:'0xdemo'});
  mocks.deduct.mockReturnValue(true);mocks.refund.mockReturnValue({success:true,amount:240,txHash:'0xdemo'});
  document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);
});
afterEach(async()=>{await act(async()=>root.unmount());vi.useRealTimers();document.body.innerHTML='';});
it.each(['overview','milestones','documents','voting','activity','economics'])('project %s tab keeps simulation/source context',async tab=>{
  await render(<Routes><Route path="/projects/:projectId" element={<ProjectDetailPage/>}/></Routes>,`/projects/opentrace?tab=${tab}`);
  expect(text()).toContain('Dự án mô phỏng');expect(text()).toContain('không phải dữ liệu Sepolia đã xác minh');
  expect(text()).not.toContain('Biểu quyết cột mốc diễn ra trực tiếp on-chain');expect(text()).not.toContain('Cơ chế Refund tự động');
  if(tab==='voting')expect(text()).toContain('protocol Sepolia dùng Reviewer');
  if(tab==='activity')expect(text()).toContain('Nhật ký hoạt động Escrow mô phỏng');
});
it.each(['Chưa kết nối','Sai mạng','Thiếu số dư','Chờ ký','Từ chối ký','Pending','Confirmed','Reverted'])('contribution simulator %s is clearly local, with no wallet/financial calls',async label=>{
  await render(<ContributeModal isOpen onClose={mocks.close} project={project()}/>);await click(label);
  expect(text()).toContain('Demo mô phỏng');expect(text()).toContain('không kết nối ví thật hoặc chuyển token');
  expect(text()).not.toContain('Giao dịch đang được khai thác on-chain');expect(text()).not.toContain('MetaMask, Coinbase Wallet');
  expect(mocks.contribute).not.toHaveBeenCalled();expect(mocks.deduct).not.toHaveBeenCalled();expect(mocks.connect).not.toHaveBeenCalled();
});
it('contribution timing and exact financial calls remain unchanged while approval/pending/success copy is simulated',async()=>{
  await render(<ContributeModal isOpen onClose={mocks.close} project={project()}/>);
  await click('1. Mô phỏng cấp quyền');await tick(1200);
  expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({message:expect.stringContaining('không cấp hạn mức chi tiêu')}));
  await click('2. Xác nhận góp vốn mô phỏng');expect(text()).toContain('Đang mô phỏng bước xác nhận');
  expect(mocks.deduct).not.toHaveBeenCalled();await tick(1500);expect(text()).toContain('không chờ khối hoặc biên nhận Sepolia');
  await tick(2000);expect(mocks.deduct).toHaveBeenCalledExactlyOnceWith(200);
  expect(mocks.contribute).toHaveBeenCalledExactlyOnceWith(project().id,200,mocks.wallet.address);
  expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({title:'Đã góp vốn mô phỏng!',txHash:'0xdemo'}));
});
it.each(['APPROVE','REJECT'] as const)('vote %s retains exact choice/weight and produces a demo toast',async choice=>{
  const ms=project().milestones[1];await render(<VoteModal isOpen onClose={mocks.close} project={project()} milestone={ms}/>);
  if(choice==='REJECT')await act(async()=>[...document.querySelectorAll('button')].find(b=>b.textContent?.includes('TỪ CHỐI (Reject)'))!.click());
  expect(text()).toContain('không thay quyết định Reviewer');await click('Ghi phiếu mô phỏng');await tick(1200);
  expect(mocks.vote).toHaveBeenCalledExactlyOnceWith(project().id,ms.id,choice,mocks.wallet.address,500);
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({message:expect.stringContaining('không gửi giao dịch blockchain')}));
});
it('disconnected demo vote does not request a real wallet signature',async()=>{
  mocks.wallet.isConnected=false;await render(<VoteModal isOpen onClose={mocks.close} project={project()} milestone={project().milestones[1]}/>);
  await click('Ghi phiếu mô phỏng');expect(mocks.vote).not.toHaveBeenCalled();expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({message:expect.stringContaining('không cần chữ ký ví thật')}));
});
it.each(['OPEN_VOTING','RELEASE_FUNDS','TERMINATE'] as const)('founder %s confirmation/toast and calls preserve the demo action',async action=>{
  const ms=project().milestones[1];if(action==='OPEN_VOTING')ms.status='IN_PROGRESS';
  await render(<FounderDashboardPage/>);
  await click(action==='OPEN_VOTING'?'Mở biểu quyết':action==='RELEASE_FUNDS'?`Yêu cầu giải ngân (${ms.amountUSDC.toLocaleString('vi-VN')} Mock USDC)`:'Chấm dứt chiến dịch');
  const dialog=document.querySelector('[role=dialog]')!;expect(dialog.textContent).toContain('Đây là thao tác mô phỏng');expect(dialog.textContent).not.toContain('gửi lệnh đến smart contract');
  await click(action==='OPEN_VOTING'?'Xác nhận mở biểu quyết mô phỏng':action==='RELEASE_FUNDS'?'Xác nhận giải ngân mô phỏng':'Tôi hiểu và xác nhận chấm dứt dự án');await tick(1500);
  if(action==='OPEN_VOTING')expect(mocks.open).toHaveBeenCalledExactlyOnceWith(project().id,ms.id);
  if(action==='RELEASE_FUNDS'){expect(mocks.release).toHaveBeenCalledExactlyOnceWith(project().id,ms.id);expect(mocks.add).toHaveBeenCalledExactlyOnceWith(ms.amountUSDC);}
  if(action==='TERMINATE')expect(mocks.terminate).toHaveBeenCalledExactlyOnceWith(project().id,'Founder chủ động chấm dứt do điều chỉnh chiến lược.');
  expect(mocks.toast.mock.calls.at(-1)![0].title).toContain('mô phỏng');
});
it('founder proof save keeps the arguments and declares local evidence',async()=>{
  project().milestones[1].status='IN_PROGRESS';await render(<FounderDashboardPage/>);await click('Chỉnh sửa bằng chứng');
  const save=[...document.querySelectorAll('button')].find(b=>b.textContent?.includes('Lưu bằng chứng'))!;
  expect(save).toBeTruthy();await act(async()=>save.click());await tick(1200);
  expect(mocks.proof).toHaveBeenCalledTimes(1);expect(mocks.proof.mock.calls[0].slice(0,2)).toEqual([project().id,project().milestones[1].id]);
  expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({title:'Đã lưu bằng chứng mô phỏng'}));
});
it('refund dialog preserves claim/address/returned amount without promising on-chain transfer or vote revocation',async()=>{
  await render(<DashboardPage/>);await click('Hoàn tiền (Refunds)1');
  await click('Nhận hoàn tiền mô phỏng');const d=document.querySelector('[role=dialog]')!;
  expect(d.textContent).toContain('không có giao dịch Sepolia');expect(d.textContent).not.toContain('hủy bỏ vĩnh viễn');
  await click('Xác nhận nhận hoàn tiền mô phỏng');await tick(1500);
  expect(mocks.refund).toHaveBeenCalledExactlyOnceWith(MOCK_USER_REFUNDS[0].projectId,mocks.wallet.address);
  expect(mocks.add).toHaveBeenCalledExactlyOnceWith(240);expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({title:'Đã nhận hoàn tiền mô phỏng!'}));
});
it('mock creation introduction clearly limits the data source',async()=>{await render(<CreateProjectPage/>);expect(text()).toContain('Tạo dự án minh họa');expect(text()).toContain('dữ liệu mô phỏng trong trình duyệt');expect(mocks.create).not.toHaveBeenCalled();});
