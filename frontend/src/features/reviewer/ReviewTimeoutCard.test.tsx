// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {beforeEach, afterEach, expect, it, vi} from 'vitest';
import {ReviewTimeoutCard} from './ReviewTimeoutCard';
import {activeReviewFixture, creator} from '../../blockchain/reviewFixtures.test-support';
let root: Root;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT:true}); document.body.innerHTML='<div id="root"></div>'; root=createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount());});
it('confirmation binds attempt and wallet changes clear prepared timeout', async () => {
  const s=activeReviewFixture(); s.timestamp=s.review.snapshot.deadline+1n; const execute=vi.fn();
  await act(async()=>root.render(<ReviewTimeoutCard snapshot={s} account={creator} blocked={false} execute={execute}/>));
  const buttons=()=>[...document.querySelectorAll('button')];
  await act(async()=>buttons().find(b=>b.textContent==='Xử lý đánh giá quá hạn')!.click()); expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await act(async()=>root.render(<ReviewTimeoutCard snapshot={s} account={s.review.assignedReviewer} blocked={false} execute={execute}/>));
  expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(execute).not.toHaveBeenCalled();
  await act(async()=>buttons().find(b=>b.textContent==='Xử lý đánh giá quá hạn')!.click());
  await act(async()=>buttons().find(b=>b.textContent==='Xác nhận xử lý quá hạn')!.click());
  expect(execute).toHaveBeenCalledWith(expect.objectContaining({kind:'settleTimeout',reviewId:s.reviewId,snapshot:s.review.snapshot}));
});
it.each([-1n,0n,1n])('public timeout presentation respects D + %s',async offset=>{
  const s=activeReviewFixture(); s.timestamp=s.review.snapshot.deadline+offset;
  await act(async()=>root.render(<ReviewTimeoutCard snapshot={s} account={creator} blocked={false} execute={vi.fn()}/>));
  expect(document.body.textContent!.includes('Xử lý đánh giá quá hạn')).toBe(offset>0n);
});
it('slash is displayed once and compensation is global read-only',async()=>{
  const s=activeReviewFixture();s.review.state=4;s.lock=[s.review.assignedReviewer,creator,2,true];s.inactivitySlash=10_000_000n;s.creatorSlashCredit=20_000_000n;s.attempts=[{id:s.reviewId,review:s.review,lock:s.lock}];
  await act(async()=>root.render(<ReviewTimeoutCard snapshot={s} blocked={false} execute={vi.fn()}/>));
  expect(document.body.textContent!.match(/Bảo đảm bị phạt vì không phản hồi:/g)).toHaveLength(1);expect(document.body.textContent).toContain('20 mUSDC');expect(document.querySelectorAll('button')).toHaveLength(0);
});
