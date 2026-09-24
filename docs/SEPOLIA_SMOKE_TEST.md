# Phase 1 Sepolia browser smoke test

This checklist is the live acceptance gate for Phase 1. Record real transaction hashes and observed values. Anvil or unit-test results do not substitute for a browser wallet flow on Sepolia.

## Before broadcasting

1. Use a clean, committed source tree. Run `forge fmt --check`, `forge build`, `forge test`, and the frontend `bun run lint`, `bun run test`, and `bun run build`.
2. Prepare separate creator, reviewer, and contributor wallets with enough Sepolia ETH for gas. Keep private keys outside the frontend and repository.
3. Configure `contracts/.env` from its example and load it into the deployment shell. Choose funding and milestone deadlines long enough to perform the browser flow. Run `bun script/preflight-sepolia.ts` from `contracts/` and retain its non-secret output.
4. Deploy with the commands in [contracts/README.md](../contracts/README.md), then export the deployment manifest. Check both deployment receipts have `status = 0x1`, the manifest chain ID is `11155111`, and the escrow constructor token matches the MockUSDC address. Record verification status separately if source verification was attempted.
5. Copy `mockUSDC.address`, `milestoneEscrow.address`, and `milestoneEscrow.blockNumber` from `contracts/deployments/sepolia/manifest.json` into `VITE_SEPOLIA_MOCK_USDC_ADDRESS`, `VITE_SEPOLIA_ESCROW_ADDRESS`, and `VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK` in ignored `frontend/.env.local`. Start the frontend and open `/sepolia`.

## Success path on one fresh escrow

| Step | Wallet | Action and evidence to record |
|---|---|---|
| 1 | Contributor | Connect on a different chain, confirm the wrong-network state, switch to Sepolia, and refresh. Record the wallet address and snapshot block. |
| 2 | Contributor | Claim MockUSDC from the faucet. Confirm the transaction in the explorer, refresh, and record the token balance. |
| 3 | Contributor | Approve the escrow for the funding goal, then contribute exactly the goal. Record both hashes. Confirm contribution and allowance from fresh contract reads. |
| 4 | Any wallet | Activate the project. Confirm `Active` and the `ProjectActivated` event after refresh. |
| 5 | Creator | Enter evidence content and a retrievable URI, submit milestone 0 evidence, and record the displayed hash and transaction hash. Switch to a different wallet and confirm the submit control is disabled. |
| 6 | Reviewer | Approve milestone 0. Switch to a different wallet and confirm the decision controls are disabled. Record the decision transaction. |
| 7 | Any wallet, then creator | Finalize milestone 0; creator withdraws its credited allocation. Record hashes and `totalCreatorWithdrawn`. |
| 8 | Creator, reviewer, any wallet, creator | Repeat submit, approve, finalize, and withdraw for milestone 1. Confirm `Completed`, `totalContributed = fundingGoal`, `totalCreatorWithdrawn = fundingGoal`, and escrow MockUSDC balance `0`. |

After every transaction, reload the page and confirm the snapshot and event list reconstruct from RPC. Open at least one event's explorer link and verify its transaction hash. Use **Xem các block cũ hơn** until the earliest events are visible if they are outside the first 2,000-block page.

## Refund path on a separate fresh escrow

Deploy a second escrow with a funding deadline suitable for a testnet smoke run. Do not reuse the completed escrow. Contribute less than its goal, wait until the funding deadline, call `triggerFundingRefund` from any wallet, and confirm `Refundable`. The contributor then calls `claimRefund`; confirm the received amount, `totalRefunded`, `remainingRefundPool`, and `refundClaimed` after reload. A second claim must revert. Record the hashes and the observed revert reason.

## Completion record

Store the following in a dated, non-secret test report: source commit, manifest path and chain ID, wallet addresses, transaction hashes, snapshot blocks, observed accounting values, explorer/source-verification status, browser/wallet version, and any failed step with its exact error. Mark Phase 1 complete only when the success and refund paths above pass with real Sepolia receipts.
