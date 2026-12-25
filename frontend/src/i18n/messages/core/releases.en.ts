import type vi from './releases.vi';

const en: typeof vi = {
  untrustedReviewer: 'The reviewer is not the TrustLaunch Coordinator: there is no stake and no registration step.',
  unknownReviewer: "This project's reviewer could not be read from the blockchain, so we can't confirm that it is the TrustLaunch Coordinator.",
  supersededCreate: 'v1 has been replaced and takes no new projects. Create your project on v2.',
  supersededContribute: "v1 has been replaced and takes no more contributions. Refunds and withdrawals still follow the v1 contract's conditions. The exception is a fully funded project that was never registered with the Coordinator: its money stays locked.",
  v2NotDeployed: 'v2 is not deployed on Sepolia yet. This site is using v1.',
  issueEnrollment: "A project that is fully funded but not registered with the Coordinator can't be activated and can't be refunded either.",
  issueSpacing: 'Two milestones can have deadlines that are too close together. The deadline of the later milestone can pass before the earlier one is approved, and the project may then be switched to refunds.',
};

export default en;
