import type {Wrap} from '../../text';
import type vi from './phase5Preview.vi';

const en: typeof vi = {
  scope: (link: Wrap) => <>Offline DEMO · the addresses and figures below are fixtures, not a Sepolia deployment. {link('See the real Sepolia acceptance evidence')}</>,
  connectToClaim: 'Choose Use demo wallet to preview the claim.',
  vaultUnfunded: "The demo vault hasn't been funded.",
  nothingToClaim: 'This fixture has no tokens to claim.',
  partial: 'Partly vested',
  beforeCliff: 'Before the cliff',
  allClaimed: 'Everything claimed',
  unfunded: 'Not funded',
  vestingScenario: 'Demo vesting scenario',
  proposalDescription: 'Demo: change displayPageSize from 20 to 30',
  connectToTry: 'Choose Use demo wallet to check the form and calldata.',
  invalidForm: "The form isn't valid.",
  proposalState: 'Demo proposal state',
};

export default en;
