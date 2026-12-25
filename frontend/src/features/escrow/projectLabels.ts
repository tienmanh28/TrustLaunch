import {messages} from '../../i18n';

const t = () => messages('sepolia').projectLabels;
/** Names of the on-chain project states, by state number, in the current language. */
export const PROJECT_LABELS: Readonly<Record<number, string>> = {
  get '0'() {return t().projectFunding;},
  get '1'() {return t().projectActive;},
  get '2'() {return t().projectRefundable;},
  get '3'() {return t().projectCompleted;},
};
/** Names of the on-chain milestone states, by state number, in the current language. */
export const MILESTONE_LABELS: Readonly<Record<number, string>> = {
  get '0'() {return t().milestoneUpcoming;},
  get '1'() {return t().milestoneAwaitingEvidence;},
  get '2'() {return t().milestoneSubmitted;},
  get '3'() {return t().milestoneApproved;},
  get '4'() {return t().milestoneNeedsFix;},
  get '5'() {return t().milestoneFinalized;},
  get '6'() {return t().milestoneFailed;},
};
