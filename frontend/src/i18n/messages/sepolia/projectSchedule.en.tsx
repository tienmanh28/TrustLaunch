import type {ReactNode} from 'react';
import type vi from './projectSchedule.vi';

const en: typeof vi = {
  activationDeadline: 'Activation deadline',
  fundingDeadline: 'Funding deadline',
  submissionDeadline: 'Evidence deadline',
  reviewDeadline: 'Review deadline',
  retryDeadline: 'Resubmission deadline',
  currentDeadline: 'Current deadline',
  noDeadline: 'No deadline running',
  windowLabel: 'Funding and activation deadlines',
  activateUntil: 'Can be activated until',
  refundFrom: 'Refunds can be opened',
  afterActivation: (activationDeadline: ReactNode) => <>after {activationDeadline}, if the project still hasn't been activated</>,
  afterFunding: (fundingDeadline: ReactNode) => <>after {fundingDeadline}, if the funding goal hasn't been reached</>,
  noActivationDeadline: 'This contract version has no activation deadline.',
  activationUnread: "The activation deadline couldn't be read yet.",
  overdue: <><strong>The activation deadline has passed.</strong> The project can no longer start. Any wallet can open refunds; after that, each backer claims their own money back.</>,
  fromSubmission: 'Starts when the evidence is submitted',
  label: 'Project schedule',
  heading: 'Milestones and deadlines',
  timeNote: (blockNumber: ReactNode) => <>Times are shown in Vietnam time, read from block {blockNumber}.</>,
  unknown: 'Unknown',
};

export default en;
