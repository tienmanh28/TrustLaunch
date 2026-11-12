# TrustLaunch — project status

*Updated 2026-11-13 — Phase 6 local readiness reconciliation (local branch `feature/phase6-labs`; nothing new merged or published)*

TrustLaunch is a learning and portfolio DApp on Ethereum's Sepolia testnet. Backers fund a project in milestones, and an escrow contract releases each payment only after a staked reviewer approves the evidence. If milestones fail, backers can claim refunds. Later phases add reviewer staking, challenges, token vesting and limited on-chain governance. It uses test tokens only. It is not audited and is not meant for real funds.

## Where each phase stands

| Phase | Status |
|---|---|
| 1. Milestone escrow | Done |
| 2. Multi-project registry | Done |
| 3. Reviewer staking and reviews | Revised scope DONE / PASS WITH DOCUMENTED DEVIATION. Original scope PARTIAL; G1/G7 remain BLOCKED and outside portfolio scope |
| 4. Challenges and reputation | PARTIAL: 1 of 6 live scenarios done; five Owner-deferred. Primary-overturn has a successful SubmitEvidence, but the scenario is incomplete. Four historical policy deviations remain recorded |
| 5. Token vesting and governance | DONE for the Owner-accepted Sepolia sandbox: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP |
| 6. Credentials and research tools | IN PROGRESS: CredentialNFT v1 contract/deploy/mint and Hash Lab engineering/merge are technically delivered. The five other labs (Merkle, Signature/EIP-712, EVM Transaction, PoW, PoS) are IMPLEMENTED_LOCAL and LOCAL_VERIFIED on the unmerged branch `feature/phase6-labs`; they are CI_PENDING, not merged, not on the public demo and OWNER_ACCEPTANCE_PENDING. Matrix-level MVP criteria remain PROPOSED |

The [reconciliation record](docs/STATUS_RECONCILIATION_2026-11-12.vi.md) identifies the retained evidence and superseded checkpoints. The [Phase 6 acceptance matrix](docs/PHASE6_ACCEPTANCE_MATRIX.vi.md) separates existing technical deliverables from proposed criteria. The [Phase 6 Owner review package (2026-11-13)](docs/phase6-owner-review-2026-11-13/P6_DOC_OWNER_REVIEW.vi.md) traces every criterion to its commit, tests and evidence, and lists what still needs Owner approval: push, CI, merge, publication, hosted acceptance and final acceptance.

## What you can verify yourself

- **Live on Sepolia:** the Phase 5 run has [17 verified transaction hashes and 1 Owner-approved skipped step out of 18 reviewed steps](docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md). The 17 transaction links open on Etherscan; skipped step 13 has no transaction hash.
- **Phase 6 credential:** non-transferable [CredentialNFT](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5); the first credential was [minted for project D2](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6) to its creator.
- **Phase 6 hash lab:** `/lab` recomputes two real on-chain IDs in the browser, without a wallet. On the public demo since the 2026-11-11 deploy from `main` ([scope](docs/STATUS_REGISTER.md)).
- **Phase 6 learning labs (local only):** Merkle, Signature/EIP-712, EVM Transaction, PoW and PoS labs exist on the unmerged branch `feature/phase6-labs` and are not on the public demo. Their local test results are in the [verification report](docs/phase6-owner-review-2026-11-13/P6_VERIFICATION_REPORT.md); they have not yet run on GitHub CI.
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

This update records local test runs on the Phase 6 branch only. It reuses the dated chain, CI and deployment evidence and does not record a new blockchain observation, CI run, hosted acceptance or release.
