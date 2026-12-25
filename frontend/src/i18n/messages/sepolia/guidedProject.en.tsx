import type {ReactNode} from 'react';
import type vi from './guidedProject.vi';

const en: typeof vi = {
  label: 'Project guide',
  role: (part: ReactNode, part2: ReactNode) => <>Wallet role: <strong>{part}</strong> · {part2}</>,
  viewer: 'Viewer',
  notConnected: 'No wallet connected',
  refundsOpen: 'The project has opened refunds for backers.',
  fundingDeadline: 'Funding deadline: ',
  activationDeadline: 'Activation deadline: ',
  milestoneDeadline: (currentMilestoneId: ReactNode, count: ReactNode) => <>Milestone {currentMilestoneId} / {count} · Deadline: </>,
  nextStep: 'NEXT STEP',
  follow: "Follow the project's status",
  verifying: 'Verifying the state and the wallet. Financial actions are paused.',
  stateCode: (projectState: ReactNode, currentMilestoneId: ReactNode) => <>Project state code: {projectState} · Milestone ID: {currentMilestoneId}</>,
  protectionQuestion: 'What protects the contributions?',
  protection: "The money is held in escrow and paid out milestone by milestone. The evidence fingerprint and the decisions are recorded on the chain so they can be checked. Refunds are available only when the contract moves the project to refunds; there's still a risk in how the project is carried out.",
};

export default en;
