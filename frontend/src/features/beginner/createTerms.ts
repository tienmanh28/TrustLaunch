import {parseTokenAmount, tokenAmountError, UINT128_MAX} from '../../blockchain/tokenAmount';
import type {ProjectMetadata, ProjectTerms} from '../../blockchain/registry';
import {POLICY_PERIOD_SECONDS} from './policy';
import type {CreateDraft} from './types';

const DAY = 86_400n;
export const FUNDING_DAYS = [7, 14, 30], WORK_DAYS = [14, 30, 60], MAX_MILESTONES = 5;
export const emptyMilestone = () => ({criteria: '', amount: '', days: 30});
export const emptyDraft = (): CreateDraft => ({title: '', description: '', fundingDays: 7, milestones: [emptyMilestone()]});

export function slugFor(title: string, attempt = 1): string {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const suffix = attempt > 1 ? `-${attempt}` : '', stem = (base.length < 3 ? `du-an${base && `-${base}`}` : base).slice(0, 64 - suffix.length).replace(/-+$/, '');
  return stem + suffix;
}
export type DraftErrors = Partial<Record<string, string>>;
export function draftErrors(draft: CreateDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = 'Bạn đặt giúp dự án một cái tên nhé.';
  if (!draft.description.trim()) errors.description = 'Bạn viết một hai câu để người góp vốn hiểu dự án nhé.';
  draft.milestones.forEach((item, index) => {
    if (!item.criteria.trim()) errors[`criteria-${index}`] = 'Bạn viết rõ thế nào là làm xong nhé. Người thẩm định sẽ dựa vào đây.';
    const amount = tokenAmountError(item.amount, UINT128_MAX);
    if (amount) errors[`amount-${index}`] = item.amount.trim() ? amount : 'Bạn nhập số tiền cần nhé.';
  });
  return errors;
}
export const draftGoal = (draft: CreateDraft) => draft.milestones.reduce((sum, item) => sum + parseTokenAmount(item.amount, UINT128_MAX), 0n);
export const draftMetadata = (draft: CreateDraft): ProjectMetadata => ({version: 1, title: draft.title.trim(), description: draft.description.trim(), milestones: draft.milestones.map(item => ({criteria: item.criteria.trim()}))});
/** Deadlines count from `now`, so a draft left open for a day still gets the days the person chose. */
export function draftTerms(draft: CreateDraft, reviewer: ProjectTerms['reviewer'], now: bigint, slug = slugFor(draft.title)): ProjectTerms {
  const fundingDeadline = now + BigInt(draft.fundingDays) * DAY;
  let deadline = fundingDeadline;
  return {slug, reviewer, fundingGoal: draftGoal(draft), fundingDeadline, reviewPeriod: POLICY_PERIOD_SECONDS, retryPeriod: POLICY_PERIOD_SECONDS,
    milestones: draft.milestones.map(item => ({allocation: parseTokenAmount(item.amount, UINT128_MAX), submissionDeadline: deadline += BigInt(item.days) * DAY}))};
}
