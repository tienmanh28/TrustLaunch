import type {ReactNode} from 'react';
import type vi from './readOnlyCredentialPage.vi';

const en: typeof vi = {
  wrongNetwork: "The RPC returned the wrong network. The credential wasn't verified.",
  noFinalizedBlock: "The RPC hasn't returned a finalized block with a hash.",
  bindingMismatch: "The bytecode or issuer binding doesn't match, so this isn't shown as a verified credential.",
  ownerMismatch: "The owner or the soulbound state doesn't match.",
  changedWhileReading: 'The RPC data changed during the read; read it again before drawing a conclusion.',
  issued: (tokenId: ReactNode) => <>✓ Credential issued · Project completed · Token {tokenId}</>,
  eligible: "Eligible at the block being read; the credential hasn't been issued. Minting isn't open on the website.",
  ineligible: (credentialIneligibleText: ReactNode) => <>Not eligible yet. {credentialIneligibleText}</>,
  notConfigured: "The read-only CredentialNFT profile hasn't been configured.",
  badProjectId: 'The project ID must be a bytes32 value (0x and 64 hex characters).',
  lookupFailed: "Couldn't verify the credential: the RPC is unavailable, the project doesn't exist, or the data or binding is invalid. There's no conclusion yet; try reading again.",
  eyebrow: 'Sepolia testnet · Read-only',
  title: 'CredentialNFT · verify that a project was completed',
  intro: 'No wallet needed. The source is always Sepolia (11155111), whatever network your wallet is on. No minting, no signing, no transactions.',
  scope: (CREDENTIAL_SCOPE_NOTE: ReactNode) => <>{CREDENTIAL_SCOPE_NOTE} Soulbound: it can't be transferred, and in v1 it can't be revoked.</>,
  v1Only: "This page verifies only v1 credentials. For a v2 project, see the credential on that project's page.",
  projectId: 'Project ID',
  verifying: 'Verifying…',
  verify: 'Verify credential',
  useExample: 'Use completed project D2',
  checks: 'Checks the bytecode of four contracts and how the credential issuer is linked to the Registry and escrow, all at the same finalized block. The data reflects only the block stated below.',
  reading: 'Reading and checking Sepolia…',
  issuerDetails: 'Issuer and contracts',
  issuerNote: 'Anyone can call issue(); the contract checks that the project is completed and issues to the Creator recorded in the Registry. The address that called mint is not a certificate of quality.',
  result: 'Credential verification result',
  openProject: 'Open the read-only Sepolia project',
  metadata: 'On-chain metadata, checked',
};

export default en;
