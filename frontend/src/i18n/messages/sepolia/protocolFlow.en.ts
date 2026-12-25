import type vi from './protocolFlow.vi';

const en: typeof vi = {
  fundTitle: 'Raise money',
  fundText: "Contributions are held in escrow under the project's terms.",
  fundState: 'Raising money → In progress',
  workTitle: 'Do the milestone work',
  workText: 'The creator submits evidence that a milestone is done, and its fingerprint is recorded on-chain.',
  workState: 'Evidence submitted',
  reviewTitle: 'Review',
  reviewText: "The reviewer checks the work against the criteria. The reviewer puts down a stake as a commitment to meet the deadline; it doesn't guarantee quality or an independent identity.",
  reviewState: 'Review → Decision',
  payTitle: 'Pay out or refund',
  payText: "A milestone that's approved and finalized creates a payout, which the creator withdraws in a separate transaction. Refunds open only under the project's conditions, from the money that's left.",
  payState: 'Approved → Finalized → Withdraw · or refund',
  label: 'Illustration of how the protocol works, not the status of a project',
};

export default en;
