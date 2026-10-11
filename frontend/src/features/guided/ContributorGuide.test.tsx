// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {beforeEach, afterEach, expect, it, vi} from 'vitest';
import {ContributorGuide} from './ContributorGuide';
import type {OnchainSnapshot} from '../../blockchain/types';
let root:Root, host:HTMLDivElement;
const snapshot = (overrides:Partial<OnchainSnapshot>={}):OnchainSnapshot=>({blockNumber:1n,blockTimestamp:1n,projectState:2,account:'0x1111111111111111111111111111111111111111',accountContribution:10_000_000n,accountRefundClaimed:false,remainingRefundPool:15_000_000n,fundingGoal:20_000_000n,totalContributed:20_000_000n,...overrides} as OnchainSnapshot);
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});host=document.createElement('div');document.body.append(host);root=createRoot(host)});
afterEach(async()=>{await act(async()=>root.unmount());host.remove()});
it('shows a proportional verified quote, not a guaranteed full contribution refund',async()=>{await act(async()=>root.render(<ContributorGuide snapshot={snapshot()} amount={0n} approvalNeeded={false} readRefundPrincipal={async()=>20_000_000n}/>));expect(host.textContent).toContain('Khoản có thể nhận: 7.5 mUSDC');expect(host.textContent).toContain('giao dịch nhận hoàn tiền')});
it('shows read error rather than a false zero and allows explicit retry',async()=>{const read=vi.fn().mockRejectedValueOnce(Error('429')).mockResolvedValueOnce(20_000_000n);await act(async()=>root.render(<ContributorGuide snapshot={snapshot()} amount={0n} approvalNeeded={false} readRefundPrincipal={read}/>));expect(host.textContent).toContain('Chưa xác minh được');await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Kiểm tra lại khoản hoàn')!.click());expect(host.textContent).toContain('Khoản có thể nhận: 7.5 mUSDC')});
it('ignores an old account response and clears its quote during account switching',async()=>{let resolve!:(v:bigint)=>void;await act(async()=>root.render(<ContributorGuide snapshot={snapshot()} amount={0n} approvalNeeded={false} readRefundPrincipal={()=>new Promise(r=>resolve=r)}/>));await act(async()=>root.render(<ContributorGuide snapshot={snapshot({account:'0x2222222222222222222222222222222222222222',accountContribution:0n})} amount={0n} approvalNeeded={false}/>));await act(async()=>resolve(20_000_000n));expect(host.textContent).not.toContain('7.5 mUSDC');expect(host.textContent).toContain('Khoản có thể nhận: 0 mUSDC')});
it('separates granting permission from funding without calling a wallet',async()=>{await act(async()=>root.render(<ContributorGuide snapshot={snapshot({projectState:0})} amount={25_000_000n} approvalNeeded/>));expect(host.textContent).toContain('Bước 1 / 2');expect(host.textContent).toContain('Cấp quyền chưa chuyển tiền');expect(host.textContent).toContain('25 mUSDC')});
it('rechecks refund quotes when switching project at the same account and block',async()=>{
 const s=snapshot();await act(async()=>root.render(<ContributorGuide source="escrow-a" snapshot={s} amount={0n} approvalNeeded={false} readRefundPrincipal={async()=>20_000_000n}/>));expect(host.textContent).toContain('7.5 mUSDC');
 await act(async()=>root.render(<ContributorGuide source="escrow-b" snapshot={s} amount={0n} approvalNeeded={false} readRefundPrincipal={async()=>10_000_000n}/>));expect(host.textContent).toContain('Khoản có thể nhận: 15 mUSDC');expect(host.textContent).not.toContain('7.5 mUSDC');
});
