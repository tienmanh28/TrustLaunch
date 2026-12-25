import type {ReactNode} from 'react';
import type vi from './simBeginnerPage.vi';

const en: typeof vi = {
  simulation: 'Simulation',
  noWallet: <><strong>SIMULATION</strong> No wallet needed, no real money.</>,
  simulatedTime: (time: ReactNode) => <>Simulated time: {time}</>,
  startOver: 'Start over',
  switchRole: 'Switch role in the same project',
};

export default en;
