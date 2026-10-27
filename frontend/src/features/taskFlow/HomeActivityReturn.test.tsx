// @vitest-environment happy-dom
import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {createBrowserRouter,Outlet,RouterProvider} from 'react-router-dom';
import {it,expect} from 'vitest';
import {ContextualNavigation,ContextualBack} from './ContextualBack';
import {HomeActivityLink} from './HomeActivityLink';
import {DemoJourneyPage} from '../../pages/DemoJourneyPage/DemoJourneyPage';
import {journeyProject,journeySteps} from '../../pages/DemoJourneyPage/journey';
import fs from 'node:fs';
it('uses one archived Sepolia project with authentic successful receipts and separate approval/finalization/withdrawal',()=>{
 expect(journeyProject.allocations.reduce((a,b)=>a+b,0)).toBe(journeyProject.goal);expect(journeyProject.decimals).toBe(6);
 for(const step of journeySteps){const evidence=JSON.parse(fs.readFileSync(`../docs/evidence/phase2-sepolia-b/${step.source}`,'utf8'));const receipt=evidence.receipt??evidence;
 expect(evidence.transactionHash??evidence.hash??receipt.transactionHash).toBe(step.tx);expect(['success','0x1']).toContain(receipt.status);expect(Number(BigInt(receipt.blockNumber))).toBe(step.block);
 expect(receipt.logs.some((l:{address:string})=>l.address.toLowerCase()===journeyProject.escrow.toLowerCase())).toBe(true);}
 expect(journeySteps.findIndex(s=>s.event==='MilestoneDecisionRecorded')).toBeLessThan(journeySteps.findIndex(s=>s.event==='MilestoneFinalized'));expect(journeySteps.at(-1)?.event).toBe('CreatorWithdrawal');
 const read=(file:string)=>JSON.parse(fs.readFileSync(`../docs/evidence/phase2-sepolia-b/${file}`,'utf8'));
 expect(read(journeySteps[4].source).decodedEvent.args.releaseCredit).toBe('300000000');
 expect(read(journeySteps[7].source).decodedEvent.args.releaseCredit).toBe('700000000');
 const withdrawal=read(journeySteps[8].source);expect(withdrawal.chainId).toBe(11155111);
 expect(BigInt(withdrawal.receipt.logs.find((l:{address:string})=>l.address.toLowerCase()===journeyProject.escrow.toLowerCase()).data)).toBe(1000n*10n**6n);
});
it('preserves native nested Back, branching, Forward and fallback without pushing Back entries',async()=>{
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});window.history.replaceState(null,'','/a');const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
 const router=createBrowserRouter([{element:<ContextualNavigation><ContextualBack fallback="/a" label="Danh sách"/><Outlet/></ContextualNavigation>,children:[{path:'*',element:<HomeActivityLink/>}]}]);
 try{await act(async()=>root.render(<RouterProvider router={router}/>));expect(host.textContent).toContain('Danh sách');for(const path of ['/b','/c','/d'])await act(async()=>router.navigate(path));const length=history.length;
 for(const path of ['/c','/b','/a']){await act(async()=>{host.querySelector('button')!.click();await new Promise(r=>setTimeout(r,30));});expect(router.state.location.pathname).toBe(path);}expect(history.length).toBe(length);
 await act(async()=>{router.navigate(1);await new Promise(r=>setTimeout(r,30));});expect(router.state.location.pathname).toBe('/b');await act(async()=>router.navigate('/e'));await act(async()=>{router.navigate(-1);await new Promise(r=>setTimeout(r,30));});expect(router.state.location.pathname).toBe('/b');expect(host.querySelector('a')?.getAttribute('href')).toBe('/demo/journey');
 }finally{await act(async()=>root.unmount());router.dispose();host.remove();window.history.replaceState(null,'','/');}
});
it('labels the journey and hypothetical refund without fake confirmations',async()=>{
 Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});const host=document.createElement('div');document.body.append(host);const root=createRoot(host);const router=createBrowserRouter([{path:'*',element:<DemoJourneyPage/>}]);
 try{await act(async()=>root.render(<RouterProvider router={router}/>));expect(host.textContent).toContain('TOKEN THỬ NGHIỆM');expect(host.textContent).toContain('KHÔNG XẢY RA Ở PROJECT B');expect(host.textContent).toContain('không tự động được thu hồi');expect(host.textContent).not.toContain('CONFIRMED');expect(host.querySelectorAll('.journey-timeline > li')).toHaveLength(9);expect(host.querySelectorAll('a[href*="/tx/"]')).toHaveLength(9);}
 finally{await act(async()=>root.unmount());router.dispose();host.remove();}
});
