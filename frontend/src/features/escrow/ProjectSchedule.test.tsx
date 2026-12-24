// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {zeroHash} from 'viem';
import type {OnchainSnapshot} from '../../blockchain/types';
import {formatDeadline} from '../guided/DeadlineDisplay';
import {getProjectNextAction} from '../guided/model';
import {keyDeadline, ProjectSchedule} from './ProjectSchedule';

const DAY = 86400n, FUNDING = 1_800_000_000n, ACTIVATION = FUNDING + 7n * DAY;
const milestone = {allocation: 500_000n, submissionDeadline: FUNDING + 8n * DAY, reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, criteriaHash: zeroHash, evidenceHash: zeroHash, evidenceURI: '', state: 0};
const address = '0x1111111111111111111111111111111111111111' as const;
const base: OnchainSnapshot = {blockNumber: 100n, blockTimestamp: FUNDING - DAY, creator: address, reviewer: address, fundingToken: address, fundingGoal: 1_000_000n, fundingDeadline: FUNDING, activationDeadline: ACTIVATION,
  reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, projectState: 0, currentMilestoneId: 0n, totalContributed: 0n, totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n,
  milestones: [milestone, {...milestone, submissionDeadline: FUNDING + 20n * DAY}], accountEthBalance: 0n, accountTokenBalance: 0n, accountAllowance: 0n, accountContribution: 0n, accountRefundClaimed: false};
const full = {...base, totalContributed: 1_000_000n};
let root: Root, host: HTMLElement;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); host = document.createElement('div'); document.body.append(host); root = createRoot(host);});
afterEach(async () => {await act(async () => root.unmount()); host.remove();});
const show = (snapshot: OnchainSnapshot) => act(async () => root.render(<ProjectSchedule snapshot={snapshot}/>));
const overdue = () => host.querySelector('[data-testid="activation-overdue"]');

it('shows every milestone deadline and the activation deadline without an account', async () => {
  await show(full);
  for (const time of [FUNDING, ACTIVATION, milestone.submissionDeadline, FUNDING + 20n * DAY]) expect(host.textContent).toContain(formatDeadline(time));
  expect(host.querySelectorAll('ol > li')).toHaveLength(2); expect(overdue()).toBeNull();
});
it('reports overdue activation strictly after the deadline, only for a fully funded project', async () => {
  await show({...full, blockTimestamp: ACTIVATION}); expect(overdue()).toBeNull();
  await show({...full, blockTimestamp: ACTIVATION + 1n}); expect(overdue()).not.toBeNull();
  await show({...base, blockTimestamp: ACTIVATION + 1n}); expect(overdue()).toBeNull();
  await show({...full, projectState: 1, blockTimestamp: ACTIVATION + 1n}); expect(overdue()).toBeNull();
});
it('tells a contract without the deadline from a deadline that was not read', async () => {
  await show({...full, activationDeadline: null}); expect(host.textContent).toContain('không có hạn kích hoạt');
  await show({...full, activationDeadline: undefined}); expect(host.textContent).toContain('Chưa đọc được hạn kích hoạt');
  expect(overdue()).toBeNull();
});
it('names the one deadline that matters for each state', () => {
  const at = (state: number, extra = {}) => ({...full, projectState: 1, milestones: [{...milestone, state, reviewDeadline: FUNDING + 10n, retryDeadline: FUNDING + 20n, ...extra}]});
  expect(keyDeadline(base)).toEqual({label: 'Hạn góp vốn', value: formatDeadline(FUNDING)});
  expect(keyDeadline(full)).toEqual({label: 'Hạn kích hoạt', value: formatDeadline(ACTIVATION)});
  expect(keyDeadline({...full, activationDeadline: null}).label).toBe('Hạn góp vốn');
  expect([1, 2, 4, 5].map(state => keyDeadline(at(state)).label)).toEqual(['Hạn nộp bằng chứng', 'Hạn đánh giá', 'Hạn nộp lại', 'Hạn hiện tại']);
});
it('explains a refund after a missed activation differently from an underfunded one', () => {
  const visitor = '0x9999999999999999999999999999999999999999';
  expect(getProjectNextAction({...full, blockTimestamp: ACTIVATION + 1n}, visitor)).toMatchObject({type: 'triggerFundingRefund', description: expect.stringContaining('quá hạn kích hoạt')});
  expect(getProjectNextAction({...base, blockTimestamp: FUNDING + 1n}, visitor)).toMatchObject({type: 'triggerFundingRefund', description: expect.stringContaining('chưa đạt mục tiêu')});
});
