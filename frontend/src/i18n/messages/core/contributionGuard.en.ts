import {plural, type Value} from '../../text';
import type vi from './contributionGuard.vi';

const en: typeof vi = {
  hours: (seconds: Value) => `${seconds} ${plural(seconds,'hour','hours')}`,
  checking: 'Checking whether the project is registered with the Coordinator. Backing is not possible yet.',
  superseded: (supersededContributeText: Value) => `Backing is not possible. ${supersededContributeText}`,
  untrusted: (untrustedReviewerText: Value) => `Backing is not possible. ${untrustedReviewerText} TrustLaunch only opens backing for projects that use its own Coordinator.`,
  notEnrolled: "Backing is not possible yet. The project is not registered with the Coordinator. If it is fully funded before it is registered, the money will be locked in the escrow and can't be refunded until the creator registers the project.",
  termsMismatch: (hours: Value, hours2: Value, hours3: Value, hours4: Value) => `Backing is not possible. The project's review / resubmission periods (${hours} / ${hours2}) differ from the Coordinator's rules (${hours3} / ${hours4}). This project can't be registered, so once it is fully funded the money will be locked.`,
  unread: 'Backing is not possible yet. The registration status could not be read from Sepolia. Read the blockchain again.',
  createUnread: "The project can't be created yet. The reviewer could not be read from Sepolia, so the terms for registering with the Coordinator are not confirmed. Try again.",
  createTerms: (hours: Value, hours2: Value, hours3: Value, hours4: Value) => `The project can't be created yet. The reviewer is the Coordinator, so the review / resubmission periods must follow its rules (${hours} / ${hours2}). You entered ${hours3} / ${hours4}. Such a project can't be registered, and once it is fully funded the money will be locked. Use the default reviewer or change the periods.`,
};

export default en;
