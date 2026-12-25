import type {ReactNode} from 'react';
import {plural, type Value} from '../../text';
import type vi from './projectCard.vi';

const en: typeof vi = {
  demoWallet: (founderAddress: ReactNode) => <>Demo wallet <span className="font-mono">{founderAddress}</span></>,
  raised: 'Raised',
  milestonesPaid: (count: ReactNode, count2: ReactNode) => <>{count} of {count2} milestones paid out</>,
  backers: (contributorsCount: ReactNode) => <>{contributorsCount} {plural(contributorsCount,'backer','backers')}</>,
  daysLeft: (daysRemaining: Value) => `${daysRemaining} ${plural(daysRemaining,'day','days')} left`,
  ended: 'Ended',
  businessModel: 'Business model analysis →',
  details: 'View details',
};

export default en;
