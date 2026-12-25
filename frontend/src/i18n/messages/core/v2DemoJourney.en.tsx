import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './v2DemoJourney.vi';

const en: typeof vi = {
  creator: 'Creator',
  reviewer: 'Reviewer',
  helper: 'Third wallet',
  title: (count: ReactNode) => <>Completed: {count} real transactions</>,
  intro: (checkedAtBlock: ReactNode) => <>This is saved data, checked against Sepolia up to block {checkedAtBlock}. Press any row to verify it yourself on Etherscan.</>,
  viewTransaction: (index: Value, title: Value) => `View transaction ${index}, ${title}, on Etherscan (opens a new tab)`,
  honest: "To be honest: this is a testnet with test tokens, the contracts haven't been independently audited, and all three wallets are held by the same person. This project shows that the rules run correctly. It doesn't show three independent parties.",
  steps: [
    {title: 'Create the project', change: 'The project needs 10 mUSDC and has one milestone. Its own vault is created to hold the money.'},
    {title: 'Add 20 mUSDC for review fees', change: 'Enough for two reviews of one milestone. Any unused part can be taken back after the project ends.'},
    {title: 'Contribute the full 10 mUSDC', change: "The money sits in the vault, and the creator can't take it yet."},
    {title: 'Activate the project', change: 'The vault moves to the active state, and the contributions are locked inside it.'},
    {title: 'Get test tokens', change: 'The reviewer takes free mUSDC from the test token faucet.'},
    {title: 'Allow 100 mUSDC to be used', change: 'Signature 1 of 2 for staking. No money has moved yet.'},
    {title: 'Stake 100 mUSDC', change: 'The stake goes into the staking contract and still belongs to the reviewer.'},
    {title: 'Submit evidence', change: "The fingerprint (hash) of the evidence file is recorded on-chain and can't be changed."},
    {title: 'Invite a reviewer', change: 'The creator invites a specific wallet to look at the evidence.'},
    {title: 'Accept the invitation', change: "The reviewer's stake is locked while they work."},
    {title: 'Decision: approve', change: 'The reviewer confirms that the evidence meets the milestone and records the fingerprint (hash) of their reason. The stake is unlocked.'},
    {title: 'Finalize the milestone', change: 'Anyone can press this one. 10 mUSDC opens up for the creator.'},
    {title: 'Issue the completion badge', change: "The badge (Credential) goes to the creator's wallet and can't be transferred to anyone."},
    {title: 'Collect 10 mUSDC from the vault', change: "The project's vault is down to 0 mUSDC."},
    {title: 'Collect the 10 mUSDC review fee', change: 'The reviewer receives their fee from the review fee budget.'},
  ],
};

export default en;
