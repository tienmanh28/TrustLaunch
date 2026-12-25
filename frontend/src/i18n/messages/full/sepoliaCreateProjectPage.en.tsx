import type {ReactNode} from 'react';
import {plural, type Value} from '../../text';
import type vi from './sepoliaCreateProjectPage.vi';

const en: typeof vi = {
  title: 'Create a funding project',
  createOnV2: 'Create a project on v2',
  hours: (value: number) => `${Number.isInteger(value) ? value : value.toFixed(1)} ${plural(value, 'hour', 'hours')}`,
  tooSoon: (SIGNING_MARGIN: Value) => `The funding deadline is too close: leave at least ${SIGNING_MARGIN} minutes to read and sign. Choose a later time.`,
  otherReviewerWarning: "This project doesn't go through the TrustLaunch Coordinator: this site will lock contributions to it, and the reviewer has no stake and isn't penalized for missing a deadline. You can't change this after the project is created.",
  draftRestoredNoWallet: "Unsent draft restored. It isn't linked to a wallet yet.",
  draftSaved: 'You have a saved draft. Use the right network and wallet to restore it.',
  stageInfo: 'Project details',
  stageFunding: 'Funding',
  milestones: 'Milestones',
  stageReview: 'Check and create',
  helpInfo: "This is what backers will see. You don't need to sign or move money to prepare it.",
  helpFunding: 'Choose how much you want to raise and when funding ends. Backers see this before they join.',
  helpMilestones: 'Split the project into milestones. Money is paid out milestone by milestone, after the evidence is verified.',
  helpReviewer: 'The reviewer checks the evidence against your criteria. Their stake holds them to responding in time.',
  helpCheck: 'Check the wallet, network, goal, deadlines and published details before you create the project.',
  draftRestored: 'Unsent draft restored for this wallet and network. Check the amounts and deadlines again.',
  draftNotSaved: "Your browser couldn't save the draft. Keep this page open so a reload doesn't lose your work.",
  draftNotDeleted: "Your browser couldn't delete the draft. Check its storage permission before you reload.",
  draftDeleted: 'Draft deleted.',
  notValid: 'Not valid yet',
  localSaveFailed: (status: Value) => `Couldn't save the metadata locally: HTTP ${status}.`,
  localMismatch: "The metadata API returned a hash or URI that doesn't match.",
  sessionChanged: 'The wallet session changed. Check and confirm the project again.',
  restoreOrDelete: 'Restore the matching draft or delete it before you create a project.',
  noAddress: "The wallet didn't return an address.",
  otherWalletDraft: 'This draft belongs to another wallet. Switch back to that wallet or delete the draft before you create a project.',
  walletWrongNetwork: (label: Value, chainId: Value, chainId2: Value, chainLabel: Value) => `${label} is on network ${chainId}; this app needs ${chainId2} (${chainLabel}). No transaction was sent.`,
  noCoordinatorConfig: "The Coordinator isn't configured.",
  invalidReviewer: "The reviewer address isn't valid.",
  metadataMilestones: "The metadata doesn't match the milestones.",
  confirmTechnical: (chainLabel: Value, chainId: Value, account: Value, registryAddress: Value, mockUSDCAddress: Value, expectedId: Value, reviewer: Value, displayAmount: Value, fundingDeadline: Value, fundingDeadline2: Value, hours: Value, hours2: Value, join: Value, metadataURI: Value, metadataHash: Value, part: Value) => `Network: ${chainLabel} (${chainId})
Creator: ${account}
Registry: ${registryAddress}
Token: ${mockUSDCAddress}
Expected project ID: ${expectedId}
Reviewer: ${reviewer}
Goal: ${displayAmount} mUSDC
Funding deadline: ${fundingDeadline} (Unix ${fundingDeadline2})
Review period: ${hours}
Resubmission period: ${hours2}
Milestones:
${join}
Project details (metadata): ${metadataURI}
Metadata hash: ${metadataHash}
This transaction sends no ETH (value: 0 ETH)${part}

Confirm these terms before your wallet asks you to sign?`,
  confirmTechnicalMilestone: (index: Value, allocation: Value, submissionDeadline: Value, submissionDeadline2: Value, criteria: Value, criteriaHash: Value) => `  ${index}. ${allocation} (base units) · evidence due ${submissionDeadline} (Unix ${submissionDeadline2})
     Criteria: ${criteria}
     Criteria hash: ${criteriaHash}`,
  confirmTechnicalWarning: (OTHER_REVIEWER_WARNING: Value) => `

NOTE: ${OTHER_REVIEWER_WARNING}`,
  confirmText: (title: Value, chainLabel: Value, account: Value, reviewer: Value, displayAmount: Value, fundingDeadline: Value, hours: Value, hours2: Value, join: Value, part: Value) => `Create project: ${title}
Network: ${chainLabel} (test environment)
Your wallet: ${account}
Reviewer: ${reviewer}
Funding goal: ${displayAmount} mUSDC (test tokens)
Funding ends: ${fundingDeadline}
Review period: ${hours}
Resubmission period: ${hours2}
Milestones:
${join}
${part}
This step creates the project and doesn't move any mUSDC yet. Your wallet will ask you to confirm; the network fee is separate. A confirmed transaction can't be undone.
Continue to your wallet?`,
  confirmMilestone: (index: Value, allocation: Value, submissionDeadline: Value, criteria: Value) => `${index}. ${allocation} mUSDC, due ${submissionDeadline}
Criteria: ${criteria}`,
  confirmWarning: (OTHER_REVIEWER_WARNING: Value) => `
NOTE: ${OTHER_REVIEWER_WARNING}
`,
  amountsChanged: 'The amounts changed. Check and confirm again before you go to your wallet.',
  draftChanged: 'The draft changed. Check and confirm it again.',
  verifiedDraftDeleted: 'Project verified. The submitted draft was deleted.',
  verifiedDraftKept: "Project verified, but your browser couldn't delete the draft. Delete it before you create another project.",
  verifiedChangesKept: 'Project verified. Your unsent changes are still in the draft.',
  unavailable: "Project creation isn't available right now. Go back to the project list and try again later.",
  backToList: (chainLabel: ReactNode) => <>← {chainLabel} projects</>,
  intro: 'Turn your idea into a project anyone can verify, in a few simple steps.',
  draftInfo: 'Your draft is saved in this tab. Reloading the page never creates a transaction.',
  ownerMismatch: "This draft belongs to another wallet, or your wallet hasn't been verified. Switch back to the right wallet or delete the draft before you create a project.",
  deleteDraft: 'Delete draft',
  expertIntro: 'Each new project gets its own vault (escrow). Download the metadata file, host it at an HTTPS or IPFS URL that can be reached, then paste the URI below. On local Anvil you can use a localhost URL. The app reads the exact bytes back and checks the hash before it asks for a signature.',
  reviewerHeading: 'Reviewer and review time',
  reviewerIntro: "The reviewer checks the evidence before a milestone can be completed. They lock 100 mUSDC when they accept a task, and lose 10 mUSDC each time a missed decision deadline is processed. This isn't a fee you pay to create the project.",
  defaultReviewer: 'Default reviewer: TrustLaunch Coordinator',
  periodsLabel: 'Review and resubmission periods:',
  periodsUnread: "Couldn't read these from the Coordinator. They'll be read again and checked before you sign.",
  reviewShort: 'Review:',
  retryShort: 'Resubmission:',
  periodsLoading: 'Reading from the Coordinator…',
  periodsLocked: "The Coordinator sets both periods, so you can't change them.",
  noDefaultReviewer: "No Coordinator is configured for this network, so the default reviewer isn't available.",
  useOtherReviewer: ' Use another reviewer, without the Coordinator',
  otherReviewerHeading: 'What happens with another reviewer',
  useDefaultReviewer: 'Use the default reviewer',
  budgetSteps: (reviewerBudget: ReactNode) => <>Review fee budget: {reviewerBudget} mUSDC. Step 1 creates the project; step 2 allows mUSDC to be used; step 3 enrolls the project on its page; step 4 activates it once it's fully funded and the enrollment is verified.</>,
  infoHint: 'Add a name and description so backers understand your project.',
  titleLabel: 'Title',
  nameLabel: 'Project name',
  slugLabel: 'Project identifier (slug)',
  slugHelp: 'The identifier comes from the project name. You can edit it before you create the project. A duplicate identifier will be refused.',
  reviewerLabel: 'Reviewer wallet address',
  reviewerHelp: "The reviewer checks the project's evidence. Enter the wallet address of the person you want to invite.",
  goalShort: 'Goal (mUSDC)',
  goalLabel: 'Funding goal (mUSDC)',
  goalHelp: 'How much you want to raise from the community.',
  fundingDeadline: 'Funding deadline',
  activationHint: (activationDeadlineFor: ReactNode, minimumFirstMilestoneDeadline: ReactNode) => <>Once fully funded, the project must be activated before {activationDeadlineFor}. The first milestone can be due {minimumFirstMilestoneDeadline} at the earliest; we suggest a few days later than that.</>,
  reviewHours: 'Review period (hours)',
  reviewHoursHelp: 'How long the reviewer has to review the evidence.',
  retryHours: 'Resubmission period (hours)',
  retryHoursHelp: 'How long you have to fix and resubmit the evidence after the first rejection or missed review.',
  description: 'Project description',
  allocationIntro: 'Split the money across your milestones and set when evidence is due. The total must match the funding goal.',
  allocationTotal: (allocationDisplay: ReactNode, displayAmount: ReactNode) => <>Total allocated: {allocationDisplay} mUSDC · Project goal: {displayAmount} mUSDC</>,
  allocationDifference: (value: ReactNode) => <>Difference: {value} · The total must equal the goal before you can create the project.</>,
  milestoneAllocation: (index: Value) => `Milestone ${index}: allocation (mUSDC)`,
  milestoneAmount: (index: Value) => `Milestone ${index}: amount (mUSDC)`,
  milestoneDeadline: (index: Value) => `Milestone ${index} · Evidence deadline`,
  suggestedDate: 'We suggest a date after the funding deadline. You can change it within the range below.',
  criteria: 'Completion criteria',
  removeMilestoneExpert: 'Remove milestone',
  removeMilestone: 'Remove milestone',
  addMilestoneExpert: '+ Add milestone',
  addMilestone: '+ Add milestone',
  task: 'Create the project and its own contract to hold the funds.',
  money: 'No mUSDC moves into the project at this step. Your wallet pays the network fee to create the contract.',
  nextCoordinator: 'Set up the review fee budget on the project page, get fully funded, then activate. Each step needs its own confirmation.',
  nextOther: 'Get fully funded, then activate the project. Contributions are separate transactions.',
  registryLine: (registryAddress: ReactNode, account: ReactNode) => <>Registry contract: {registryAddress} · Wallet: {account}</>,
  notConnected: 'Not connected',
  callLine: (chainLabel: ReactNode, chainId: ReactNode) => <>Network: {chainLabel} · Chain ID: {chainId} · Function: createProject · Sends no ETH</>,
  goalBase: (value: ReactNode) => <>Goal (base units): {value}</>,
  fundingUnix: (fundingDeadline: ReactNode) => <>Funding deadline (Unix seconds): {fundingDeadline}</>,
  notChosen: 'Not chosen',
  milestoneUnix: (index: ReactNode, submissionDeadline: ReactNode) => <>Milestone {index} deadline (Unix seconds): {submissionDeadline}</>,
  summaryLabel: 'Project summary',
  summaryHeading: 'Check before you go to your wallet',
  project: 'Project',
  noName: 'No name yet',
  fundingGoal: 'Funding goal',
  goalMilestones: (displayAmount: ReactNode, count: ReactNode) => <>{displayAmount} mUSDC · {count} {plural(count,'milestone','milestones')}</>,
  fundingEnds: 'Funding ends',
  coordinatorReviewer: 'TrustLaunch Coordinator · the reviewer has a stake',
  otherReviewer: (reviewer: Value) => `${reviewer} · not through the Coordinator; this site will lock contributions`,
  reviewerBudget: 'Review fee budget',
  budgetSeparate: (reviewerBudget: Value) => `${reviewerBudget} mUSDC · separate from project funds`,
  budgetByProject: "Depends on the project's reviewer setup",
  oneTransaction: (phase3: ReactNode) => <>This step takes 1 transaction to create the project. {phase3} Check the storage details before you continue.</>,
  afterwards: 'Afterwards, on the project page: allow mUSDC to be used, enroll the project with the reviewer system, then activate once the project is fully funded and the enrollment is verified. Each action needs its own confirmation.',
  network: 'Network',
  testNetwork: (chainLabel: ReactNode) => <>{chainLabel} · Test environment, uses test tokens.</>,
  reviewPeriod: 'Review period',
  retryPeriod: 'Resubmission period',
  milestoneLine: (index: ReactNode, displayAmount: ReactNode) => <>Milestone {index}: {displayAmount} mUSDC</>,
  evidenceDue: (submissionDeadline: ReactNode) => <>Evidence due: {submissionDeadline}</>,
  criteriaLine: (criteria: ReactNode) => <>Criteria: {criteria}</>,
  notEntered: 'Not entered',
  storageNote: 'Your project details are stored so anyone can verify them later. Check the storage status below before you create the project.',
  storageReady: "There's a link to the stored details. TrustLaunch will check the content before your wallet asks you to confirm.",
  storageAdvanced: 'Advanced options · Store project details',
  storageHelp: 'Host the exact metadata file you downloaded at an HTTPS or IPFS address that can be reached, then enter its URI. TrustLaunch reads it back and checks the bytes and hash before asking for a signature.',
  downloadMetadata: 'Download metadata file',
  saving: 'Saving…',
  saveLocal: 'Save metadata locally and check the hash',
  confirmNote: 'You confirm creation in your wallet. No mUSDC has moved into the project; the network fee is separate.',
  processing: 'Processing…',
  sent: 'Transaction sent',
  create: 'Create project',
  back: 'Back',
  next: 'Continue',
  transaction: 'Transaction: ',
  openToCheck: 'Open the project to check',
  reconcile: "The status of this transaction needs checking. If you don't see a verified project yet, check the transaction hash and status before you try to create this project again. ",
  technicalDetails: 'Technical details',
  registryDone: "Only the Registry step is complete. Open the project to allow mUSDC to be used and enroll the project with the reviewer system. It isn't enrolled or activated yet.",
  verified: (link: ReactNode) => <>Project verified: {link}</>,
  enterAmount: 'Enter the amount you want to raise or allocate.',
  walletHeading: 'Wallet and network',
  refreshWallet: 'Refresh wallet',
  connecting: 'Connecting…',
  connectMetaMask: 'Connect MetaMask',
  walletShort: (slice: Value, slice2: Value) => `Wallet ${slice}…${slice2}`,
  walletNotConnected: 'Wallet not connected',
  checkNetwork: "Check your wallet's network before you create a project",
  walletTechnical: 'Wallet technical details',
  chainNeeded: (expectedChainId: ReactNode) => <>Required chain ID: {expectedChainId}</>,
  chainWallet: (part: ReactNode) => <>Wallet chain ID: {part}</>,
  reading: 'Reading…',
  unread: "Couldn't read",
  walletAccount: (account: ReactNode) => <>Wallet account: {account}</>,
  noPermission: "No permission yet / couldn't read",
  walletName: (part: ReactNode) => <>Wallet: {part}</>,
  unknown: 'Unknown',
  walletsFound: (candidateCount: ReactNode, part: ReactNode) => <>Wallets found: {candidateCount}{part}</>,
  walletConnection: (part: ReactNode) => <>Wallet connection: {part}</>,
  noConnected: 'No connected wallet detected',
  connected: 'Connected',
  askingWallet: 'Asking your wallet…',
  switchAnvil: 'Ask MetaMask to switch to local Anvil',
  switchSepolia: 'Ask your wallet to switch to Sepolia',
  networkRight: 'Your wallet is on the right network. No transaction has been sent.',
  networkWrong: "Your wallet is on another network. Switch to the project's network before you create the project.",
  noWalletTab: 'Open this page in a browser with a wallet to create a project. You can still prepare the details before you connect.',
};

export default en;
