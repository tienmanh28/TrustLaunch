// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroHash} from 'viem';
import {ReviewInvitationCard, ReviewerProposalForm} from './ReviewCards';
import {creator, proposalFixture, reviewConfig, reviewFixture} from '../../blockchain/reviewFixtures.test-support';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
let root: Root; const execute = vi.fn(async () => {});
const body = () => document.body.textContent!;
const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent!.includes(text));
const click = async (text: string) => {await act(async () => button(text)!.click());};
beforeEach(() => {vi.clearAllMocks(); Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount());});
const mountInvitation = async (s: ProjectReviewSnapshot, account = s.account!.account, blocked = false) => {await act(async () => root.render(<MemoryRouter><ReviewInvitationCard snapshot={s} account={account} blocked={blocked} execute={execute}/></MemoryRouter>));};
const mountProposal = async (s: ProjectReviewSnapshot, account = creator, blocked = false) => {await act(async () => root.render(<MemoryRouter><ReviewerProposalForm snapshot={s} account={account} config={reviewConfig} blocked={blocked} execute={execute}/></MemoryRouter>));};
const input = async (value: string) => {const node = document.getElementById('proposal-reviewer') as HTMLInputElement; await act(async () => {Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', {bubbles: true}));});};
it('only Creator gets proposal controls; valid reviewer has explicit confirmation including project/milestone/attempt/expiry', async () => {
  const s = proposalFixture(); await mountProposal(s, reviewConfig.registryAddress as typeof creator); expect(button('Mời reviewer')).toBeUndefined();
  await mountProposal(s); expect(button('Mời reviewer')!.disabled).toBe(true); await input('bad'); expect(button('Mời reviewer')!.disabled).toBe(true);
  await input(s.proposal.proposedReviewer); await click('Mời reviewer'); expect(document.querySelector('[role="dialog"]')).not.toBeNull(); expect(body()).toContain('Hạn chấp nhận dự kiến'); expect(body()).toContain(s.projectId); expect(body()).toContain('Milestone 1 (ID 0)'); expect(body()).toContain('Lần đánh giá 1 / 2');
  await click('Gửi lời mời đánh giá'); expect(execute).toHaveBeenCalledWith({kind: 'proposeReview', projectId: s.projectId, milestoneId: 0n, reviewer: expect.stringMatching(/^0x/i), snapshot: expect.objectContaining({attempt: 1})});
});
it('unstaked candidate can be proposed; active conflicting slot and zero address disable', async () => {
  const s = proposalFixture(); Object.assign(s.account!, {principal: 0n, available: 0n, capacity: 0n, eligible: false}); await mountProposal(s); await input(s.proposal.proposedReviewer); expect(button('Mời reviewer')!.disabled).toBe(false); expect(body()).toContain('Không cần stake');
  await input(`0x${'0'.repeat(40)}`); expect(button('Mời reviewer')!.disabled).toBe(true); await input(s.proposal.proposedReviewer);
  s.project.openProposal = s.proposal.id; await mountProposal(s); expect(button('Mời reviewer')!.disabled).toBe(true); expect(body()).toContain('Còn lời mời');
});
it('correct reviewer sees context, bond formatted in mUSDC, and collateral explanation before signing', async () => {
  const s = reviewFixture(); await mountInvitation(s); expect(body()).toContain('Milestone 1 (ID 0)'); expect(body()).toContain('100 mUSDC'); expect(body()).toContain('200 mUSDC'); expect(body()).toContain('1 / 4'); expect(body()).toContain('UTC+07:00');
  await click('Nhận đánh giá'); expect(body()).toContain('không phải phí đã chi'); expect(body()).toContain('10 mUSDC'); await click('Nhận đánh giá và khóa bảo đảm'); expect(execute).toHaveBeenCalledWith({kind: 'acceptReview', projectId: s.projectId, proposalId: s.proposal.id});
});
it('unrelated observer has no accept action, expired and stale invitations show reason outside disabled button', async () => {
  const s = reviewFixture(); await mountInvitation(s, reviewConfig.registryAddress); expect(button('Nhận đánh giá')).toBeUndefined();
  s.timestamp = 87401n; await mountInvitation(s); expect(body()).toContain('Hết thời hạn chấp nhận — chưa dọn trạng thái'); expect(button('Nhận đánh giá')!.disabled).toBe(true); expect(button('Nhận đánh giá')!.getAttribute('aria-describedby')).toBeTruthy();
  s.timestamp = 1000n; s.proposal.open = false; s.project.openProposal = zeroHash; await mountInvitation(s); expect(body()).toContain('không còn hiệu lực'); expect(button('Nhận đánh giá')!.disabled).toBe(true);
});
it('stake after proposal enables accept and withdrawal before acceptance disables again', async () => {
  const s = reviewFixture(); Object.assign(s.account!, {principal: 0n, locked: 0n, active: 0n, available: 0n, capacity: 0n, eligible: false}); await mountInvitation(s); expect(button('Nhận đánh giá')!.disabled).toBe(true); expect(body()).toContain('Tổng stake');
  Object.assign(s.account!, {principal: 100_000_000n, available: 100_000_000n, capacity: 1n, eligible: true}); await mountInvitation(s); expect(button('Nhận đánh giá')!.disabled).toBe(false);
  Object.assign(s.account!, {pending: 1n, readyAt: 99999n, available: 99_999_999n, capacity: 0n, eligible: false}); await mountInvitation(s); expect(button('Nhận đánh giá')!.disabled).toBe(true); expect(body()).toContain('Yêu cầu rút');
});
it('accepted UI only appears from confirmed readback with collateral lock; never says milestone approved', async () => {
  const s = reviewFixture(); s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = s.account!.account; s.lock = [s.account!.account, creator, 1, false];
  await mountInvitation(s); expect(body()).toContain('Đã chấp nhận'); expect(body()).toContain('Đang khóa 100 mUSDC'); expect(body()).not.toContain('Milestone được chấp thuận'); expect(button('Nhận đánh giá')).toBeUndefined();
});
// Gate 2.1: a re-read of the same wallet and proposal keeps the dialog; only a real wallet change closes it.
it('a re-read keeps the confirmation but disables submit; a wallet change or Escape closes it', async () => {
  const s = reviewFixture(); await mountInvitation(s); await click('Nhận đánh giá'); expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await mountInvitation(s, s.account!.account, true); expect(document.querySelector('[role="dialog"]')).not.toBeNull(); expect(button('Nhận đánh giá và khóa bảo đảm')!.disabled).toBe(true);
  await mountInvitation(s, creator); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(execute).not.toHaveBeenCalled();
  await mountInvitation(s); await click('Nhận đánh giá'); await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}))); expect(document.querySelector('[role="dialog"]')).toBeNull();
});
it('confirmation traps Tab and Shift+Tab within its controls', async () => {
  await mountInvitation(reviewFixture()); await click('Nhận đánh giá');
  const dialog = document.querySelector('[role="dialog"]')!, controls = [...dialog.querySelectorAll<HTMLButtonElement>('button')];
  controls[controls.length - 1].focus(); await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', cancelable: true}))); expect(document.activeElement).toBe(controls[0]);
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, cancelable: true}))); expect(document.activeElement).toBe(controls[controls.length - 1]);
});
it('creator cancellation modal identifies project/attempt/reviewer; observer gets permissionless expiry only after strict deadline', async () => {
  const s = reviewFixture(); await mountInvitation(s, creator);
  await click('Hủy lời mời reviewer'); expect(body()).toContain('Thao tác: Hủy lời mời reviewer'); expect(body()).toContain(s.proposal.proposedReviewer);
  await click('Xác nhận dọn lời mời'); expect(execute).toHaveBeenCalledWith({kind:'cancelProposal',projectId:s.projectId,proposalId:s.proposal.id});
  await mountInvitation(s, reviewConfig.registryAddress); expect(button('Hủy lời mời reviewer')).toBeUndefined(); expect(button('Dọn lời mời hết hạn')).toBeUndefined();
  s.timestamp = s.proposal.acceptBy; await mountInvitation(s, reviewConfig.registryAddress); expect(button('Dọn lời mời hết hạn')).toBeUndefined();
  s.timestamp++; await mountInvitation(s, reviewConfig.registryAddress); await click('Dọn lời mời hết hạn'); await click('Xác nhận dọn lời mời'); expect(execute).toHaveBeenCalledWith({kind:'expireProposal',projectId:s.projectId,proposalId:s.proposal.id});
});
it('prepared cancellation closes with a reason after external acceptance', async () => {
 const s=reviewFixture(); await mountInvitation(s,creator); await click('Hủy lời mời reviewer'); s.proposal.open=false;s.project.openProposal=zeroHash;s.review.state=1;await mountInvitation(s,creator);
 expect(document.querySelector('[role="dialog"]')).toBeNull();expect(document.body.textContent).toContain('Dữ liệu trên chain đã đổi');expect(execute).not.toHaveBeenCalled();
});
