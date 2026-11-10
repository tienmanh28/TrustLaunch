# TrustLaunch — project status

*Updated 2026-11-11*

TrustLaunch is a learning and portfolio DApp on Ethereum's Sepolia testnet. Backers fund a project in milestones, and an escrow contract releases each payment only after a staked reviewer approves the evidence. If milestones fail, backers can claim refunds. Later phases add reviewer staking, challenges, token vesting and limited on-chain governance. It uses test tokens only. It is not audited and is not meant for real funds.

## Where each phase stands

| Phase | Status |
|---|---|
| 1. Milestone escrow | Done |
| 2. Multi-project registry | Done |
| 3. Reviewer staking and reviews | Done with a known limitation: independent RPC proof is out of scope |
| 4. Challenges and reputation | Partial: 1 of 6 live scenarios done; the other five are deferred because they need scheduled signing windows |
| 5. Token vesting and governance | Done on Sepolia sandbox, Owner-accepted |
| 6. Credentials and research tools | In progress: credential live on Sepolia; 1 of 6 learning tools built, the rest not built |

## What you can verify yourself

- **Live on Sepolia:** the Phase 5 run is [18 steps with public transaction hashes and contract addresses](docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md). Each one opens on Etherscan.
- **Phase 6 credential:** non-transferable [CredentialNFT](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5); the first credential was [minted for project D2](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6) to its creator.
- **Phase 6 hash lab:** `/lab` recomputes two real on-chain IDs in the browser, without a wallet. On the public demo since the 2026-11-11 deploy from `main` ([scope](docs/STATUS_REGISTER.md)).
- **Public demo:** [trustlaunch.pages.dev](https://trustlaunch.pages.dev) is deployed from `main` (2026-11-11: release v1.0.0 plus the Phase 5/6 work and plain-language copy with term tooltips). It needs no wallet; see the [demo guide](DEMO_GUIDE.md).
- **Tests (2026-11-11), all passing:**
  - 329 Solidity tests (unit, fuzz, invariant)
  - 2,082 frontend unit tests
  - 218 indexer tests
- **CI:** GitHub Actions runs contracts, frontend and evidence-tool jobs on every push. The repository is private, so CI links need access.
- **Earlier live evidence:** [Phase 1 acceptance](docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md), [Phase 2 summary](docs/PHASE2_FINAL_SUMMARY_2026-10-05.vi.md), [Phase 3 payouts and refund](docs/PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md).

## Known limitations

- Phase 3 gate G1 (independent RPC confirmation) needs third-party infrastructure that this portfolio project does not have.
- Milestone deadlines that are too close together are now blocked in the UI. Contracts already deployed still accept them, because the contract fix would need a new deployment.
- Reviewers are chosen by the project creator and are penalised only for inactivity, not for wrong decisions.
- A MetaMask warning was once reported for the demo domain. It is not on MetaMask's public phishing list, and the demo does not ask for a wallet.
- Production token economics and treasury policy are intentionally out of scope.

Every open item and its exact label is in the [status register](docs/STATUS_REGISTER.md).
