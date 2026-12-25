import type {ReactNode} from 'react';
import type vi from './descriptionContent.vi';

const en: typeof vi = {
  summary: 'Summary',
  contracts: 'Contracts and addresses',
  notes: 'Important notes',
  goals: 'What will be verified',
  milestone: (index: ReactNode) => <>Milestone {index}</>,
};

export default en;
