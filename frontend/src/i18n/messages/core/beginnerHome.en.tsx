import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './beginnerHome.vi';

const en: typeof vi = {
  stepCount: (count: ReactNode) => <>{count} {plural(count,'step','steps')} </>,
  whatToday: 'What would you like to do today?',
  meetVaulty: "I'm Vaulty. I hold the money until a reviewer approves the work, or until it is refunded. Pick one, and I'll walk you through it step by step.",
  onlySimulation: <><strong>This is a SIMULATION.</strong> You don't need a wallet, there's no real money, and nothing is sent to the blockchain.</>,
  justLook: 'Just want to look? No wallet needed',
};

export default en;
