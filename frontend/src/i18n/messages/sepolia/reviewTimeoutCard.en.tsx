import type {ReactNode} from 'react';
import type {Wrap} from '../../text';
import type vi from './reviewTimeoutCard.vi';

const en: typeof vi = {
  sectionLabel: 'Overdue reviews and resubmission',
  title: 'Overdue reviews and the chance to resubmit evidence',
  overdue: 'Overdue, not processed yet',
  milestoneMoved: "The milestone has already changed state; the collateral from the earlier attempt is waiting to be settled. The timeout doesn't apply to the new evidence.",
  attemptDetails: 'Review ID · Attempt details',
  reviewId: (id: ReactNode) => <>Review ID: {id}</>,
  reviewerDeadline: (span: Wrap, slice: ReactNode, slice2: ReactNode, reviewerTime: ReactNode) => <>Reviewer: {span(<>{slice}…{slice2}</>)} · Deadline: {reviewerTime}</>,
  slashed: (musdc: ReactNode) => <>Collateral slashed for not responding: {musdc} · The collateral has been settled.</>,
  missedDeadline: "The reviewer accepted the review but didn't decide before the deadline.",
  attempt: (i: ReactNode, part: ReactNode) => <>Attempt {i} · {part}</>,
  notStarted: 'Not started',
  creatorCredit: (musdc: ReactNode) => <>Compensation for overdue reviews (the creator's total credit): {musdc} · Read-only; no tokens received yet.</>,
  resubmitDeadline: (reviewerTime: ReactNode) => <>Evidence resubmission deadline: {reviewerTime}. Submit new evidence in the milestone section before inviting a reviewer for the second attempt.</>,
  anyWallet: "Any wallet can process an overdue review. This is an objective step based on the system's deadlines.",
  connectToProcess: 'Connect a wallet to process it.',
  process: 'Process overdue review',
  confirmTitle: 'Confirm processing the overdue review',
  confirm: 'Confirm processing',
  confirmDetails: (projectId: ReactNode, milestoneId: ReactNode, attempt: ReactNode, reviewId: ReactNode) => <>Project {projectId} · Milestone ID {milestoneId} · Attempt {attempt} · Review {reviewId}</>,
  deadline: (reviewerTime: ReactNode) => <>Deadline: {reviewerTime}</>,
  consequences: (part: ReactNode) => <>The contract checks the deadline and state again. Penalty for not responding: {part}. The rest of the collateral is released; the creator is credited with the compensation. The money isn't sent to a wallet automatically.</>,
  unread: 'Not read yet',
};

export default en;
