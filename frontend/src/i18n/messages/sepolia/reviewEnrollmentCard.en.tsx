import type {ReactNode} from 'react';
import {plural, type Wrap} from '../../text';
import type vi from './reviewEnrollmentCard.vi';

const en: typeof vi = {
  approveBudget: '1. Approve the review fee budget',
  register: '2. Register with the reviewer system',
  sectionLabel: 'Register with the reviewer system',
  title: 'Reviewer setup',
  registered: 'Registered with the reviewer system',
  notRegistered: 'Not registered with the reviewer system yet',
  periods: (reviewPeriod: ReactNode, retryPeriod: ReactNode) => <>Review window: {reviewPeriod} · Resubmission window: {retryPeriod}</>,
  requiredBudget: (musdc: ReactNode, budget: ReactNode) => <>Required budget: {musdc} · 20 mUSDC per milestone · {budget} {plural(budget,'milestone','milestones')}</>,
  transferAmount: (musdc: ReactNode, part: ReactNode) => <>Amount transferred on registration: {musdc} · Allowance given to the Coordinator: {part}</>,
  connectToRead: 'connect the creator wallet to read it',
  fourTransactions: (term: Wrap, term2: ReactNode) => <>You'll sign 4 separate transactions: (1) create the project, (2) {term('approve')} mUSDC, (3) register with the reviewer system <span className="whitespace-nowrap">({term2})</span>, (4) activate. Only activate after the blockchain confirms the registration.</>,
  projectCreator: (projectId: ReactNode, creator: ReactNode) => <>Project {projectId} · Creator {creator}</>,
  approveSummary: 'Approves exactly the budget; no tokens are transferred and nothing is registered yet.',
  registerSummary: 'Registers once for the whole project and transfers the budget to the Coordinator.',
  windowsReread: (reviewPeriod: ReactNode, retryPeriod: ReactNode) => <>Review window {reviewPeriod}, resubmission window {retryPeriod}. The data is read again from the blockchain right before you sign.</>,
};

export default en;
