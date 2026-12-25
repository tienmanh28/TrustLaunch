import {messages} from '../../i18n';

const t = () => messages('core').journey;
// Historical, checked-in Sepolia receipt evidence. Never sourced from demo localStorage.
export const journeyProject = {id: '0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435', escrow: '0x4358D56F29aEDb5Ddb630669D830594E16d54F51', goal: 1000, allocations: [300,700], decimals: 6, checkedAt: '2026-10-03'} as const;
export const journeySteps = [
  {
    get "title"() {return t().fundedTitle;},
    get "actor"() {return t().backer;},
    get "body"() {return t().fundedBody;},
    "tx": "0x3e27a7044251755767600913baee29dd7ab9eadabba1ee54b701d6aeab7283b0",
    "block": 11795657,
    "event": "ContributionReceived",
    "source": "contribute-receipt-2026-09-28.json"
  },
  {
    get "title"() {return t().activatedTitle;},
    get "actor"() {return t().activator;},
    "call": "activateProject",
    get "body"() {return t().activatedBody;},
    "tx": "0xd91e4ac9ee6bc6aee67c9889ed571e4b39018ba739f1b3ca219741fdb4b06be6",
    "block": 11795771,
    "event": "ProjectActivated",
    "source": "activate-transaction-receipt-2026-09-28.json"
  },
  {
    get "title"() {return t().submitted1Title;},
    "actor": "Creator",
    get "body"() {return t().submitted1Body;},
    "tx": "0x8e0cc2f023dd6e49cec04d132383263a2f365c2280e6b911c55841f4a054f8d0",
    "block": 11796939,
    "event": "EvidenceSubmitted",
    "source": "submit-0-receipt-verification-2026-09-28.json"
  },
  {
    get "title"() {return t().approved1Title;},
    "actor": "Reviewer",
    get "body"() {return t().approved1Body;},
    "tx": "0xdda2cb8fce10758d329508accb5b45b5ee87df40971bfbf84465f5ba99bbc3ef",
    "block": 11800177,
    "event": "MilestoneDecisionRecorded",
    "source": "review-0-receipt-verification-2026-09-28.json"
  },
  {
    get "title"() {return t().finalized1Title;},
    get "actor"() {return t().finalizer;},
    "call": "finalizeMilestone",
    get "body"() {return t().finalized1Body;},
    "tx": "0xdd5d9aba14de07fd42fcbb4e5ed155e9453866cbfe09a2d916eaa0df8cfc0bcc",
    "block": 11802053,
    "event": "MilestoneFinalized",
    "source": "finalize-0-receipt-verification-2026-09-29.json"
  },
  {
    get "title"() {return t().submitted2Title;},
    "actor": "Creator",
    get "body"() {return t().submitted2Body;},
    "tx": "0x4123b90a957b2a0609fc2298d7e9ebc988aa08729144b1a125e759b614f5427e",
    "block": 11802208,
    "event": "EvidenceSubmitted",
    "source": "submit-1-receipt-verification-2026-09-29.json"
  },
  {
    get "title"() {return t().approved2Title;},
    "actor": "Reviewer",
    get "body"() {return t().approved2Body;},
    "tx": "0x6cf07803220e39e67431798a169d9414b46c6567bd964a8e27aef077aa4600ce",
    "block": 11802387,
    "event": "MilestoneDecisionRecorded",
    "source": "review-1-receipt-verification-2026-09-29.json"
  },
  {
    get "title"() {return t().completed2Title;},
    get "actor"() {return t().completed2Actors;},
    get "body"() {return t().completed2Body;},
    "tx": "0x4023687e45c86300daf7dc306bb519876d81739ec75d0e9c7636091ca62ad832",
    "block": 11802504,
    "event": "MilestoneFinalized",
    "source": "finalize-1-receipt-verification-2026-09-29.json"
  },
  {
    get "title"() {return t().withdrawnTitle;},
    "actor": "Creator",
    get "body"() {return t().withdrawnBody;},
    "call": "withdrawReleasedFunds",
    "tx": "0xbf22e0b2d3db4f1b386b23fb17a674eff44b4dd34245fe53304f6f1416bb53fa",
    "block": 11832649,
    "event": "CreatorWithdrawal",
    "source": "creator-withdraw-receipt-verification-2026-10-03.json"
  }
] as const;

export const journeyEvidence = {"uri": "ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue", "hash": "0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f", "block": "11796939"} as const;
