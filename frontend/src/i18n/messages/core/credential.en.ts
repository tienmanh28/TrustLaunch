import type vi from './credential.vi';

const en: typeof vi = {
  unverified: 'The chain or the recorded CredentialNFT bytecode could not be verified.',
  readOnly: "This website only reads CredentialNFT. You can't mint from here.",
  sessionChanged: 'The wallet session has changed. Prepare this step again before signing.',
  providerChanged: 'The wallet provider has changed. Read the blockchain again.',
  accountChanged: 'The wallet account or session has changed. Prepare this step again.',
  alreadyIssued: 'This project already has its badge (credential). Do not send again.',
  notEligible: "This project can't receive a badge (credential) right now.",
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
  noAccount: 'The wallet has not given this website access to an account.',
};

export default en;
