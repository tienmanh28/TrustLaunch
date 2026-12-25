import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './createStepper.vi';

const en: typeof vi = {
  label: 'Steps to create a project',
  step: (current: ReactNode, count: ReactNode) => <>Step {current} of {count}</>,
  goToLabel: 'Go to a project creation step',
  goTo: 'Go to step',
  progress: (labels: Value) => `Project creation progress: ${labels}`,
};

export default en;
