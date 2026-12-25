import type {ReactNode} from 'react';
import type {Value, Wrap} from '../../text';
import type vi from './credentialPanel.vi';

const en: typeof vi = {
  preparing: 'Checking the conditions on the chain again…',
  awaitingSignature: 'Confirm the transaction in your wallet.',
  pending: 'Sent, waiting for confirmation.',
  confirmed: 'Confirmed. Reading the credential from the chain again.',
  notExecuted: "The wallet's transaction succeeded, but the action wasn't carried out; refresh the status before you try again.",
  userRejected: 'You rejected the request in your wallet.',
  reverted: 'The receipt shows that the transaction was reverted.',
  wrongNetwork: 'The wallet is on another network.',
  simulationFailed: "The transaction's test run failed; no transaction was sent.",
  preparationFailed: 'The check before sending failed; no transaction was sent.',
  submissionUnknown: "It isn't clear whether the transaction was sent; check your wallet and don't send it again.",
  confirmationUnknown: "The confirmation status couldn't be determined; check the hash before you send again.",
  completionNote: (a: Wrap) => <>The actual completion block comes from the <code>MilestoneFinalized</code> event of the last milestone: see the {a("project's financial history")} on this page. The contract stores only the block of issue, so the project was completed at that block at the latest.</>,
  title: 'Project completion credential',
  ineligible: 'Not eligible.',
  ineligibleNote: 'A credential is issued only to a project that is completed and was reviewed through the ReviewCoordinator; the contract checks every condition again at mint.',
  issued: '✓ Project completed · Credential issued',
  fundingGoal: 'Funding goal',
  milestones: 'Milestones',
  issuedAtBlock: 'Issued at block',
  badgeNote: (term: Wrap) => <>The credential is an {term('NFT')} badge that confirms the project went through every step on the blockchain through the ReviewCoordinator. It doesn't prove the project's quality. Look at the funding goal and the number of milestones to judge the scale yourself.</>,
  tokenDetails: 'Token · technical details',
  recipient: (creator: ReactNode) => <>Recipient (Creator): {creator}</>,
  soulbound: "Can't be transferred (ERC-5192) or revoked.",
  notMinted: "The project was completed through the ReviewCoordinator. The credential hasn't been minted yet.",
  mintNote: (term: Wrap, term2: Wrap) => <>Anyone can {term('mint')} it and pay the gas fee, but the badge always goes to the project's Creator wallet and can't be transferred to anyone else <span className="whitespace-nowrap">({term2('soulbound')})</span>.</>,
  transaction: 'Transaction: ',
  confirmTitle: 'Confirm the credential mint',
  confirmNotice: (part: Value) => `This step sends a real transaction to ${part} from your wallet. A confirmed transaction can't be undone. Read this before you sign:`,
  sepolia: 'Sepolia (testnet)',
  local: 'the local network',
  sender: (account: Value) => `Wallet that sends the transaction (pays the gas fee): ${account}.`,
  sentTo: (creator: Value) => `The credential goes to the Creator ${creator}, not to your wallet.`,
  final: "The credential can't be transferred and can't be revoked.",
  chainChecks: 'The chain checks again that the project is completed, the reviewer is the ReviewCoordinator, and the credential was never issued before.',
};

export default en;
