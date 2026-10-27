// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot,type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {ReviewerHistoryPanel} from './ReviewerHistoryPanel';
import {syntheticPostWithdraw} from '../../blockchain/postWithdraw.autonomous.fixture';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
let container:HTMLDivElement,root:Root;
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});container=document.createElement('div');document.body.append(container);root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());container.remove();});
const f=syntheticPostWithdraw(),gateway={} as ReviewerGateway;
it('SYNTHETIC postwithdraw UI shows one 90mUSDC withdrawal on page2 and reconstructs after reload',async()=>{
 const load=vi.fn().mockResolvedValue({snapshot:f.snapshot,entries:f.entries});
 const render=async()=>act(async()=>{root.render(<MemoryRouter><ReviewerHistoryPanel account={f.reviewer} gateway={gateway} load={load}/></MemoryRouter>);});
 await render();expect(container.querySelectorAll('li')).toHaveLength(20);expect(container.textContent).toContain('stake rút 90 mUSDC');
 const next=[...container.querySelectorAll('button')].find(b=>b.textContent?.includes('Trang tiếp'))!;
 await act(async()=>next.click());expect(container.querySelectorAll('li')).toHaveLength(5);
 const ids=[...container.querySelectorAll('li')].map(e=>e.getAttribute('data-event-id'));expect(new Set(ids).size).toBe(5);
 const row=[...container.querySelectorAll('li')].find(e=>e.textContent?.includes('Stake đã rút'))!;expect(row.textContent).toContain('90 mUSDC');expect(row.querySelector('a')?.href).toContain(f.log.transactionHash);
 await act(async()=>root.unmount());root=createRoot(container);await render();expect(container.querySelectorAll('li')).toHaveLength(20);expect(load).toHaveBeenCalledTimes(2);
});
it('SYNTHETIC postwithdraw history stays isolated across reviewer, Creator and unrelated wallets',async()=>{
 const load=vi.fn().mockResolvedValue({snapshot:f.snapshot,entries:f.entries});
 for(const [account,count]of [[f.reviewer,20],[f.creator,8],[f.unrelated,0]] as const){
  await act(async()=>root.render(<MemoryRouter><ReviewerHistoryPanel account={account} gateway={gateway} load={load}/></MemoryRouter>));
  expect(container.querySelectorAll('li')).toHaveLength(count);
  if(account!==f.reviewer)expect(container.textContent).not.toContain('Stake đã rút');
 }
});
