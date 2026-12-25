import {amountError, parseAmount} from './amount';
import type {ProjectMetadata, ProjectTerms} from '../../blockchain/registry';
import {POLICY_PERIOD_SECONDS} from './policy';
import type {CreateDraft} from './types';
import {messages} from '../../i18n';

const t = () => messages('core').createTerms;

const DAY = 86_400n;
export const FUNDING_DAYS = [7, 14, 30], WORK_DAYS = [14, 30, 60], MAX_MILESTONES = 5;
export const emptyMilestone = () => ({criteria: '', amount: '', days: 30});
export const emptyDraft = (): CreateDraft => ({title: '', description: '', fundingDays: 7, milestones: [emptyMilestone()]});

export function slugFor(title: string, attempt = 1): string {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const suffix = attempt > 1 ? `-${attempt}` : '', stem = (base.length < 3 ? `du-an${base && `-${base}`}` : base).slice(0, 64 - suffix.length).replace(/-+$/, '');
  return stem + suffix;
}
/** A problem is kept as a function, so that a message on screen follows the language. */
export type Message = () => string;
export type DraftErrors = Partial<Record<string, Message>>;
export function draftErrors(draft: CreateDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (!draft.title.trim()) errors.title = () => t().titleMissing;
  if (!draft.description.trim()) errors.description = () => t().descriptionMissing;
  draft.milestones.forEach((item, index) => {
    if (!item.criteria.trim()) errors[`criteria-${index}`] = () => t().criteriaMissing;
    if (amountError(item.amount)) errors[`amount-${index}`] = () => item.amount.trim() && amountError(item.amount) || t().amountMissing;
  });
  return errors;
}
export const draftGoal = (draft: CreateDraft) => draft.milestones.reduce((sum, item) => sum + parseAmount(item.amount), 0n);
export const draftMetadata = (draft: CreateDraft): ProjectMetadata => ({version: 1, title: draft.title.trim(), description: draft.description.trim(), milestones: draft.milestones.map(item => ({criteria: item.criteria.trim()}))});
/** Deadlines count from `now`, so a draft left open for a day still gets the days the person chose. */
export function draftTerms(draft: CreateDraft, reviewer: ProjectTerms['reviewer'], now: bigint, slug = slugFor(draft.title)): ProjectTerms {
  const fundingDeadline = now + BigInt(draft.fundingDays) * DAY;
  let deadline = fundingDeadline;
  return {slug, reviewer, fundingGoal: draftGoal(draft), fundingDeadline, reviewPeriod: POLICY_PERIOD_SECONDS, retryPeriod: POLICY_PERIOD_SECONDS,
    milestones: draft.milestones.map(item => ({allocation: parseAmount(item.amount), submissionDeadline: deadline += BigInt(item.days) * DAY}))};
}
