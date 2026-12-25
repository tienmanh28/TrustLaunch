import type {Value} from '../../text';
import type vi from './useLiveBackend.vi';

const en: typeof vi = {
  projectTitle: (slice: Value) => `Project ${slice}…`,
  connectFailed: "Couldn't connect the wallet",
  connectFailedText: (walletConnectionMessage: Value) => `${walletConnectionMessage} Nothing has been sent.`,
  switchFailed: "Couldn't switch the network",
  switchFailedText: (walletConnectionMessage: Value) => `${walletConnectionMessage} You can switch the network yourself in your wallet.`,
  walletChanged: 'Your wallet changed its account or network. Check it, then press the button again.',
  deadlineTooClose: 'The funding deadline is too close.',
  milestoneCount: "The project details file doesn't match the number of milestones.",
  sessionChanged: 'Your wallet session changed. Check it, then press the button again.',
  noProjectYet: "This network has no projects yet, so the page can't check the test token. Come back once there's a first project.",
  noBadgeConfig: "Badges aren't configured for this network.",
  fileMismatch: 'The file at the link no longer matches your file. Press Check the file again.',
  walletSent: 'Your wallet just sent a transaction',
  walletSentText: "The blockchain shows a transaction from this wallet waiting for confirmation. Don't send it again. Wait a moment, then press the button below.",
  cannotCheck: "Couldn't check yet",
  cannotCheckText: "The page couldn't ask the blockchain whether your wallet already sent something. To avoid sending twice, wait a moment, then press the button below.",
  noContractConfig: 'No contracts are configured for this network.',
};

export default en;
