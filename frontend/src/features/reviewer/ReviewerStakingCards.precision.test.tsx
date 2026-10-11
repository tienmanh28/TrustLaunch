// @vitest-environment happy-dom
import React,{act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {beforeEach,afterEach,expect,it,vi} from 'vitest';
import {ReviewerStakeForm,ReviewerWithdrawalCard} from './ReviewerStakingCards';
import {reviewerFixture} from '../../blockchain/reviewerFixtures.test-support';
let root:Root;const execute=vi.fn(async()=>{});
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});execute.mockClear();document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);});
afterEach(async()=>{await act(async()=>root.unmount());});
it.each(['stake','withdraw'])('validates %s raw text at the action boundary',async kind=>{
  const s=reviewerFixture();s.balance=2000000000n;s.available=2000000000n;s.pending=0n;s.allowance=0n;
  await act(async()=>root.render(kind==='stake'?<ReviewerStakeForm snapshot={s} blocked={false} execute={execute}/>:<ReviewerWithdrawalCard snapshot={s} blocked={false} execute={execute}/>));
  const input=document.querySelector('input')!,button=document.querySelector('button')!;
  const fill=async(value:string)=>{await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});};
  for(const value of ['1000.0000005','1e3','-1','1,000','NaN','Infinity','']){await fill(value);expect(button.disabled).toBe(true);await act(async()=>button.click());expect(execute).not.toHaveBeenCalled();expect(input.value).toBe(value);}
  await fill('1000.000001');expect(button.disabled).toBe(false);await act(async()=>button.click());expect(execute).not.toHaveBeenCalled();const confirm=[...document.querySelectorAll('button')].find(b=>b.textContent==='Tiếp tục đến ví')!;await act(async()=>confirm.click());expect(execute).toHaveBeenCalledWith({kind:kind==='stake'?'approve':'requestWithdraw',amount:1000000001n});
});
it('invalidates an unsigned staking preview when the selected account changes',async()=>{
 const s=reviewerFixture();s.balance=100_000_000n;s.allowance=100_000_000n;
 await act(async()=>root.render(<ReviewerStakeForm snapshot={s} blocked={false} execute={execute}/>));
 const input=document.querySelector('input')!;await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'10');input.dispatchEvent(new Event('input',{bubbles:true}))});
 await act(async()=>document.querySelector('button')!.click());expect(document.querySelector('[role="dialog"]')).not.toBeNull();expect(execute).not.toHaveBeenCalled();
 await act(async()=>root.render(<ReviewerStakeForm snapshot={{...s,account:'0x2222222222222222222222222222222222222222'}} blocked={false} execute={execute}/>));
 expect(document.querySelector('[role="dialog"]')).toBeNull();expect(execute).not.toHaveBeenCalled();
});
