# Phase 5 Sepolia sandbox acceptance — public evidence

**Date:** 2026-11-09. **Network:** Sepolia (chain ID 11155111). **Result:** 17 transactions verified plus 1 step skipped with Owner approval. The Owner accepted the result on 2026-11-09.

Everything on this page is public on-chain data. You can check any row on [Sepolia Etherscan](https://sepolia.etherscan.io). The transactions use test tokens only and transfer no ETH value.

## How it was verified

- Every receipt was read from **two independent RPC providers** (PublicNode and Tenderly), and the two had to agree.
- The final state was read at block **12098317** (`0x290a6071…aebe`). It covers token supply and balances, vesting release, vote tallies, quorum, proposal states, the timelock operation and role history.
- The check is `acceptanceSnapshot()` in [`frontend/src/preflight/phase5Acceptance.ts`](../frontend/src/preflight/phase5Acceptance.ts). It never declares a pass by itself. It always ends at "Owner acceptance review required", and the Owner then decides.
- Deployment manifest SHA-256: `7ef8f78d4e2575a7f3cf369ff06aec19398fd809dc7f014499b982f9dccfad40`. Candidate commit: `387b5ff0`.

## Deployed sandbox contracts

| Contract | Address |
|---|---|
| ProjectToken | [`0x5c411c0d6cc4b99f6f5f5ebbd72c245263ba516e`](https://sepolia.etherscan.io/address/0x5c411c0d6cc4b99f6f5f5ebbd72c245263ba516e) |
| ProjectVestingVault | [`0xf586ae6e69cf9ad6ad5130c761d06682ee532388`](https://sepolia.etherscan.io/address/0xf586ae6e69cf9ad6ad5130c761d06682ee532388) |
| GovernanceVotesFixture | [`0xa90880ec7d1642a847bb8fc9fa0bce1ef397a080`](https://sepolia.etherscan.io/address/0xa90880ec7d1642a847bb8fc9fa0bce1ef397a080) |
| ProtocolGovernor (voting only) | [`0xd19da45c76ac10772894335d272b9c3dad5d3c4c`](https://sepolia.etherscan.io/address/0xd19da45c76ac10772894335d272b9c3dad5d3c4c) |
| SandboxGovernanceBootstrap | [`0x135d286abc5667cb91b2f64425bf47f5b598eec1`](https://sepolia.etherscan.io/address/0x135d286abc5667cb91b2f64425bf47f5b598eec1) |
| TimelockController | [`0xa4d4776e1F123b1464c96330c6eA0667cdE13dC6`](https://sepolia.etherscan.io/address/0xa4d4776e1F123b1464c96330c6eA0667cdE13dC6) |
| SandboxGovernanceConfig | [`0x9169183bA256E46B953e62c664FeF47D6252b4B2`](https://sepolia.etherscan.io/address/0x9169183bA256E46B953e62c664FeF47D6252b4B2) |
| TimelockedProtocolGovernor | [`0x43610ABE7d42957A1739FCEa7b02209fF6Aced85`](https://sepolia.etherscan.io/address/0x43610ABE7d42957A1739FCEa7b02209fF6Aced85) |

## The 18 steps

| # | Step | Transaction |
|---|---|---|
| 1 | Deploy project token (10,000 supply) | [`0x5d9d12ac…ba4ba`](https://sepolia.etherscan.io/tx/0x5d9d12ac3a7965e9c0177456ad2be029a996923375b85ede3eccf99ec18ba4ba) |
| 2 | Deploy vesting vault (1,000 allocation, fixed schedule) | [`0x3d10aca0…a9963`](https://sepolia.etherscan.io/tx/0x3d10aca03f3ed39430ce80ff198c7adfcf1aee28e7f6a3873db8068c9fda9963) |
| 3 | Approve exactly 1,000 for the vault | [`0xfecd0c09…a83d2`](https://sepolia.etherscan.io/tx/0xfecd0c09886a5ee0e21728e1c9991a0cf52f03085c96ebf1aa6e5a310a3a83d2) |
| 4 | Fund the vault | [`0xaabb819b…0ec9f`](https://sepolia.etherscan.io/tx/0xaabb819b9e7e73a1365a23967fd85c2c8590c4eaf9c09c95c6bcab8cb910ec9f) |
| 5 | Deploy test voting token (600 / 400 split) | [`0xb2e72277…cff83`](https://sepolia.etherscan.io/tx/0xb2e7227763838873a4404fd8c8a21e2cdeb57475a4d5eb981cc7e50c1e7cff83) |
| 6 | Deploy voting-only governor | [`0x24316255…d1a30`](https://sepolia.etherscan.io/tx/0x24316255c3c1fa188da1507ec6b394a42c449a2750eeb2518c41c6dbbccd1a30) |
| 7 | Deploy timelock + governor + config in one transaction, then hand over roles | [`0xcce00a92…8e056`](https://sepolia.etherscan.io/tx/0xcce00a9263043e3b34a2c3e9d60c264b036e8b225c0dde8b62113e0344d8e056) |
| 8 | Delegate 600 votes | [`0x634ef919…60068`](https://sepolia.etherscan.io/tx/0x634ef9199d797f0bd5be969748caa7f3130fbc7112fd4bea62939c743cf60068) |
| 9 | Delegate 400 votes | [`0x298ee0fb…8ace8`](https://sepolia.etherscan.io/tx/0x298ee0fb7f93fffea91e11f1b36aefd2c648e2b76f1bd02dbe59630ff438ace8) |
| 10 | Partial vesting claim after the cliff | [`0xd27baf73…a55b1`](https://sepolia.etherscan.io/tx/0xd27baf73a554060a3887a4ff12ffb1418309d26f48f29f10372e1b0f76aa55b1) |
| 11 | Create a timelocked proposal | [`0x74cb3c41…a8a2d`](https://sepolia.etherscan.io/tx/0x74cb3c419451ba1a777e83b6de3daf8898c22e80e8b43f96262853867d0a8a2d) |
| 12 | Vote For (600) | [`0x484951db…228cc`](https://sepolia.etherscan.io/tx/0x484951db34445456c62e28378b9d860d3d35a69bc5adb7d9d1e189d7c7e228cc) |
| 13 | Vote Against (400) | **Skipped with Owner approval.** The 20-block voting window closed before it could be signed, so the proposal passed 0 / 600 / 0. The check requires exactly that tally and confirms the second voter never voted. |
| 14 | Queue in the timelock | [`0x0c1a1c65…b38c0`](https://sepolia.etherscan.io/tx/0x0c1a1c658f2b2c18ae3e6cd2a4ef87a8d712b87079790d559dda148e9f5b38c0) |
| 15 | Execute after the delay (config value changes from 20 to 30) | [`0xe42e8165…bdb2d`](https://sepolia.etherscan.io/tx/0xe42e8165646dc4c189ac64279e1d007367080cfc627eec043272488ba49bdb2d) |
| 16 | Create a voting-only proposal | [`0x974f07f6…5a2f5`](https://sepolia.etherscan.io/tx/0x974f07f61a7832c712508b4051f28312086bde1988703e9dbcaf19fdc2a5a2f5) |
| 17 | Vote on it (600 For, no execution rights) | [`0x553e80c5…a4e11`](https://sepolia.etherscan.io/tx/0x553e80c5284f5393866e8fe0ea1bfdf435a79b6389017206c48d94b7634e4a11) |
| 18 | Final vesting claim (1,000 total released) | [`0xed4361a4…15ddf`](https://sepolia.etherscan.io/tx/0xed4361a48c90fd49b067964587b1fb4ce326118d9e7629fb8633019212c15ddf) |

## Limits

- This is a sandbox with a test voting token and no treasury. It is not a production token launch or a mainnet claim.
- The skip of step 13 is recorded as a residual. The lesson (a 20-block voting window is too short for manual signing) is in the [status register](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/STATUS_REGISTER.md).
