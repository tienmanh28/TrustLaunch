import type {ReactNode} from 'react';
import {plural, type Value, type Wrap} from '../../text';
import type vi from './contributionGuardNotice.vi';

const en: typeof vi = {
  hours: (seconds: Value) => `${seconds} ${plural(seconds,'hour','hours')}`,
  checking: (term: ReactNode) => <>Checking whether the project is registered with the {term}. You can't contribute yet.</>,
  superseded: "Version v1 has been replaced by v2, so it no longer takes contributions. Refunds and withdrawals still follow the v1 contract's conditions. The exception is a fully funded project that was never registered with the Coordinator: its money stays locked.",
  untrustedReviewer: (term: Wrap, term2: ReactNode, term3: Wrap) => <>The {term('reviewer')} isn't TrustLaunch's {term2}: there's no {term3('stake')} and no registration step. TrustLaunch opens contributions only for projects that use its own Coordinator.</>,
  notEnrolled: (term: ReactNode, term2: Wrap, term3: ReactNode) => <>The project isn't registered with the {term}. The {term2('escrow')} doesn't accept contributions yet. They open once the {term3} registers it.</>,
  termsMismatch: (hours: ReactNode, hours2: ReactNode, term: ReactNode, hours3: ReactNode, hours4: ReactNode, term2: Wrap) => <>The project's review / resubmission windows ({hours} / {hours2}) differ from the {term}'s rules ({hours3} / {hours4}). This project can't be registered, so if it's fully funded, the money would be locked in {term2('escrow')}.</>,
  unread: (term: ReactNode) => <>The registration status with the {term} couldn't be read from Sepolia. Read again from chain.</>,
  title: "You can't contribute yet",
};

export default en;
