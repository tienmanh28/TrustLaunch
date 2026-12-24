// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {ReviewerTrustNotice} from './ReviewerTrustNotice';
import {GuidedProject} from './GuidedProject';
import {getProjectNextAction} from './model';
import type {OnchainSnapshot} from '../../blockchain/types';
let root:Root;
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);});
afterEach(async()=>{await act(async()=>root.unmount());document.body.innerHTML='';vi.restoreAllMocks();});
it('keeps the identity limitation visible and selection/staking/hash limits in a closed native disclosure',async()=>{
 await act(async()=>root.render(<ReviewerTrustNotice/>));
 const region=document.querySelector('section')!,detail=region.querySelector('details')!;
 expect(region.firstElementChild?.textContent).toContain('Khác địa chỉ ví không chứng minh độc lập danh tính');expect(detail.open).toBe(false);
 for(const phrase of ['Creator (người tạo) đề xuất','Reviewer nhận lời mời','Dự án không dùng Coordinator: Creator chỉ định','không có khoản bảo đảm','100 mUSDC','10 mUSDC','không tự phát hiện hoặc phạt mọi quyết định gian dối','nhiều ví hoặc thông đồng','không bảo đảm nội dung đúng'])expect(detail.textContent).toContain(phrase);
 detail.open=true;expect(region.firstElementChild?.textContent).toContain('không chứng minh');
});
it('reading the trust disclosure does not access wallets, storage or network',async()=>{
 const fetch=vi.spyOn(globalThis,'fetch');const get=vi.spyOn(Storage.prototype,'getItem');const set=vi.spyOn(Storage.prototype,'setItem');const request=vi.fn();vi.stubGlobal('ethereum',{request});
 try{await act(async()=>root.render(<ReviewerTrustNotice/>));document.querySelector('details')!.open=true;expect(fetch).not.toHaveBeenCalled();expect(get).not.toHaveBeenCalled();expect(set).not.toHaveBeenCalled();expect(request).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();}
});
it('guided project preserves next-action permission and arguments with the trust notice added',async()=>{
 const creator=`0x${'1'.repeat(40)}` as const;
 const snapshot:OnchainSnapshot={blockNumber:1n,blockTimestamp:1n,creator,reviewer:`0x${'2'.repeat(40)}`,fundingToken:creator,fundingGoal:1_000_000n,fundingDeadline:100n,reviewPeriod:172800n,retryPeriod:172800n,projectState:3,currentMilestoneId:0n,totalContributed:1_000_000n,totalReleaseCredited:1_000_000n,creatorWithdrawable:1_000_000n,totalCreatorWithdrawn:0n,remainingRefundPool:0n,totalRefunded:0n,account:creator,accountEthBalance:0n,accountTokenBalance:0n,accountAllowance:0n,accountContribution:0n,accountRefundClaimed:false,milestones:[]};
 const before=structuredClone(snapshot),onAction=vi.fn();
 await act(async()=>root.render(<GuidedProject snapshot={snapshot} wallet={creator} correctNetwork verified onAction={onAction}/>));
 expect(document.querySelector('[aria-label="Giới hạn tin cậy của Reviewer"]')).not.toBeNull();
 const primary=document.querySelector<HTMLButtonElement>('button.task-primary')!;expect(primary.textContent).toBe(getProjectNextAction(snapshot,creator).title);
 await act(async()=>primary.click());expect(onAction).toHaveBeenCalledExactlyOnceWith('withdraw');expect(snapshot).toEqual(before);
 await act(async()=>root.render(<GuidedProject snapshot={snapshot} wallet={creator} correctNetwork verified={false} onAction={onAction}/>));
 expect(document.querySelector<HTMLButtonElement>('button.task-primary')!.disabled).toBe(true);
});
