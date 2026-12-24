// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {beforeEach, afterEach, expect, it} from 'vitest';
import {ActionExplanation, AdvancedDetails, BeginnerGlossary, BeginnerTooltip, DataStateGuide, StepProgress, beginnerGlossary, recoveryMessage} from './Guidance';
import {glossary} from '../../components/ui/glossary';
import {reviewerActionGuide} from './reviewerGuidance';
import {GuidedModeProvider, ModeToggle} from './GuidedMode';
import type {ReviewerAction} from '../../blockchain/reviewerModel';
let root: Root, host: HTMLDivElement;
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});localStorage.clear();host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(async()=>root.unmount());host.remove();localStorage.clear()});
it('exposes four action answers and explicit wallet/gas/irreversibility',async()=>{
 await act(async()=>root.render(<ActionExplanation task="Đóng góp 25 mUSDC" money="25 mUSDC chuyển vào escrow" next="Theo dõi huy động"/>));
 expect(host.querySelectorAll('dt')).toHaveLength(4);expect(host.textContent).toContain('phí gas tính riêng');expect(host.textContent).toContain('không có nút hoàn tác');expect(host.textContent).toContain('25 mUSDC chuyển');
});
it('advanced disclosure preserves child state and money facts',async()=>{
 await act(async()=>root.render(<GuidedModeProvider><ModeToggle/><AdvancedDetails><input defaultValue="bản nháp"/><p>100 mUSDC bảo đảm</p></AdvancedDetails></GuidedModeProvider>));
 host.querySelector('input')!.value='giữ nguyên';expect(host.querySelector('details')!.open).toBe(false);
 await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Chuyên gia')!.click());expect(host.querySelector('details')!.open).toBe(true);expect(host.querySelector('input')!.value).toBe('giữ nguyên');expect(host.textContent).toContain('100 mUSDC bảo đảm');
});
it('announces current progress semantically',async()=>{await act(async()=>root.render(<StepProgress current={2} total={5} label="Cột mốc"/>));expect(host.textContent).toContain('Bước 2 / 5');expect(host.querySelector('progress')!.value).toBe(2)});
it.each(['loading','empty','error','stale'] as const)('distinguishes %s from empty success',async state=>{await act(async()=>root.render(<DataStateGuide state={state}/>));expect(host.querySelector('section')!.getAttribute('role')).toBe(state==='error'?'alert':'status');expect(host.textContent).toContain({loading:'Đang đọc',empty:'Hiện chưa',error:'Chưa đọc được',stale:'Dữ liệu trước'}[state]);if(state!=='empty')expect(host.textContent).not.toContain('Hiện chưa có dữ liệu phù hợp')});
it('provides all 19 glossary definitions with accessible disclosure',async()=>{await act(async()=>root.render(<BeginnerGlossary/>));expect(host.querySelectorAll('.beginner-tooltip')).toHaveLength(19);expect(host.textContent).toContain('không lưu toàn bộ tệp');expect(host.textContent).toContain('CID không tự bảo đảm')});
it('reads the beginner terms from the shared glossary without showing the newer terms',async()=>{
 const original=['Approve','Escrow','Stake','Collateral','Reviewer','Evidence','Evidence hash','CID','IPFS','Slash','Timeout','Refundable','Milestone','Reward','Wallet','Network','Gas','Transaction hash','Smart contract'];
 expect(Object.keys(beginnerGlossary)).toEqual(original);
 for(const term of original)expect(beginnerGlossary[term as keyof typeof beginnerGlossary]).toBe(glossary.find(entry=>entry.term===term)!.explain);
 await act(async()=>root.render(<><BeginnerGlossary/><BeginnerTooltip term="Stake"/></>));
 expect([...host.querySelectorAll('.beginner-tooltip summary')].map(s=>s.textContent)).toEqual([...original,'Stake'].map(t=>`${t} · Giải thích`));
 expect(host.textContent).not.toContain('Keccak-256');expect(host.textContent).not.toContain('quorum');
});
it.each([
 [{kind:'approve',amount:20_000_000n},'Không.','chưa nạp tiền'],
 [{kind:'stake',amount:10_000_000n},'Có.','10 mUSDC'],
 [{kind:'acceptReview'},'Không chuyển token','100 mUSDC'],
 [{kind:'registerProject',amount:20_000_000n},'Có.','tách biệt tiền contributor'],
 [{kind:'claimRewards',amount:10_000_000n},'Có.','không rút stake'],
 [{kind:'recordDecision',approved:false},'Không trả token','lần 2 đưa dự án'],
 [{kind:'settleTimeout'},'Không trả token','Phạt 10 mUSDC'],
 [{kind:'closeProjectBudget',amount:20_000_000n},'Không chuyển token','giao dịch riêng'],
] as const)('explains financially distinct %s accurately',(a, movement, detail)=>{const guide=reviewerActionGuide(a as ReviewerAction);expect(guide.money).toContain(movement);expect(JSON.stringify(guide)).toContain(detail)});
it('does not imply RPC or rejected requests guarantee absence of a submitted transaction',()=>{expect(recoveryMessage('429')).toContain('không gửi lại giao dịch');expect(recoveryMessage('User rejected')).toContain('kiểm tra receipt');expect(recoveryMessage('Wrong network')).toContain('chuyển sang mạng');expect(recoveryMessage('insufficient')).toContain('số dư')});
