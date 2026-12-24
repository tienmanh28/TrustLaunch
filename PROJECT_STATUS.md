# TrustLaunch — project status

*Updated 2026-12-25 — release v2.0.0: beginner mode and the public simulation are published (PR #25). The v2 contracts were deployed on Sepolia on 2026-12-24 and the v2 demo project was completed there (all 20 steps, checked on two RPC providers). Previously 2026-12-17 — independent review follow-up (G2-H1 UI guard, known-issue tests, docs corrections); see [STATUS_REGISTER](docs/STATUS_REGISTER.md). Previously 2026-11-13 — final publication release: PRs #16, #17 and #18 merged; production deployment then recorded as `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` from `32723fef519099549e7e1230de139e25c90aadab`; the PR #20 merge `bc2735af` was later deployed manually as `b4d7f072`, which is what the live site served then (bundle compared 2026-12-17). See [RELEASE_NOTES.md](RELEASE_NOTES.md) and [KNOWN_LIMITATIONS §7](docs/KNOWN_LIMITATIONS.md).*

TrustLaunch is a learning and portfolio DApp on Ethereum's Sepolia testnet. Backers fund a project in milestones, and an escrow contract releases each payment only after a staked reviewer approves the evidence. If milestones fail, backers can claim refunds. Later phases add reviewer staking, challenges, token vesting and limited on-chain governance. It uses test tokens only. It is not audited and is not meant for real funds.

## Where each phase stands

| Phase | Status |
|---|---|
| 1. Milestone escrow | Done |
| 2. Multi-project registry | Done |
| 3. Reviewer staking and reviews | Revised scope DONE / PASS WITH DOCUMENTED DEVIATION. Original scope PARTIAL; G1/G7 remain BLOCKED and outside portfolio scope |
| 4. Challenges and reputation | PARTIAL: 1 of 6 live scenarios done; the source of the on-chain appeal contracts is **not in this repository** (see [Known limitations](#known-limitations)); five Owner-deferred. Primary-overturn has a successful SubmitEvidence, but the scenario is incomplete. Four historical policy deviations remain recorded |
| 5. Token vesting and governance | DONE for the Owner-accepted Sepolia sandbox: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP |
| 6. Credentials and research tools | **TECHNICALLY DELIVERED AND PUBLISHED (2026-11-13).** CredentialNFT v1 (live on Sepolia, minted for D2), all six research labs and the creator badge are merged (PR #16) and published read-only/Demo (PR #17, #18); hosted acceptance of the publication scope passed. The Phase 6 matrix MVP criteria remain PROPOSED: no separate Owner acceptance of that matrix is recorded. Matrix-level MVP criteria remain PROPOSED |

The [reconciliation record](docs/STATUS_RECONCILIATION_2026-11-12.vi.md) identifies the retained evidence and superseded checkpoints. The [Phase 6 acceptance matrix](docs/PHASE6_ACCEPTANCE_MATRIX.vi.md) separates existing technical deliverables from proposed criteria. The [final acceptance package](docs/phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md) records the takeover, source revision, tests, CI and release gates. *(Historical, written before PR #16: at that time merge, publication, hosted acceptance and final Owner acceptance were pending. Merge, publication and hosted acceptance of the publication scope have since happened, see the Phase 6 row above; Owner acceptance of the Phase 6 matrix MVP criteria remains PROPOSED.)*

## v2 (contracts 2026-12-24, website 2026-12-25)

| Item | Status |
|---|---|
| Contracts | Deployed on Sepolia; addresses in [v2.json](contracts/deployments/11155111/v2.json). They fix G2-H1 and M1. v1 stays on Sepolia with those defects |
| Demo project | **Completed** with real MetaMask signatures: funding, activation, evidence, review, payout, credential. 202 on-chain checks passed, 0 failed, at finalized block 12401701 ([result](docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), Vietnamese). All three wallets belong to one person |
| Source verification | Etherscan: verified for all 13 contracts, that is 7 from v1, 5 from v2 and the demo escrow (2026-12-24). Sourcify: `exact_match` for the same 13. [Links](docs/evidence/v2-deploy-20261223/README.md#4-verify-source) |
| Interface | Released in v2.0.0 (2026-12-25, PR #25): beginner mode in the Full DApp, which runs locally, and the same flow as a labelled simulation on the public website |
| Independent audit | None |

## What you can verify yourself

- **Live on Sepolia:** the Phase 5 run has [17 verified transaction hashes and 1 Owner-approved skipped step out of 18 reviewed steps](docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md). The 17 transaction links open on Etherscan; skipped step 13 has no transaction hash.
- **Phase 6 credential:** non-transferable [CredentialNFT](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5); the first credential was [minted for project D2](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6) to its creator.
- **Phase 6 hash and learning labs:** Hash, Merkle, Signature/EIP-712, EVM Transaction, PoW and PoS labs run in the browser at `/lab` (no wallet, no RPC); they are simulations. The Hash Lab recomputes two real on-chain IDs.
- **Website:** [trustlaunch.pages.dev](https://trustlaunch.pages.dev): the simulation of the three roles and read-only Sepolia views in one interface; it cannot sign or send transactions. Old `/owner/...` links open the same website. Built from `main` by Cloudflare Pages; automatic production deployment was re-enabled on 2026-12-17 (merges titled `[CF-Pages-Skip]` do not deploy). See the [demo guide](DEMO_GUIDE.md#the-rest-of-the-site) and [release notes](RELEASE_NOTES.md).
- **Tests at v2.0.0 (local run 2026-12-24), all passing:** 393 Foundry tests (35 suites), 3,893 frontend unit tests, 199 indexer tests and 170 Playwright browser tests in the suites that CI runs. Also run, locally only: the six beginner-flow scenarios on a fork of Sepolia, once with plain wallets and once with MetaMask smart-account (EIP-7702) wallets.
- **Tests at the 2026-11-13 release (CI run 43405419639 on `32723fef`, 2026-11-13, before the website unification; the unification's CI is recorded in the release notes), all passing:**
  - 329 Solidity tests (unit, fuzz, invariant)
  - 3,330 frontend unit tests (163 files)
  - Playwright: 61 portfolio+labs, 32 Full DApp, 9 publication, 8 vesting, 7 governance, 4 credential, 10 phase5-readiness, 5 final-ux
- **CI:** GitHub Actions runs contracts, frontend and evidence-tool jobs on every push. The repository is public, so anyone can open the runs.
- **Earlier live evidence:** [Phase 1 acceptance](docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md), [Phase 2 summary](docs/PHASE2_FINAL_SUMMARY_2026-10-05.vi.md), [Phase 3 payouts and refund](docs/PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md).

## Known limitations

- Phase 3 gate G1 (independent RPC confirmation) needs third-party infrastructure that this portfolio project does not have.
- **G2-H1 (HIGH, found by the 2026-12-17 review):** on the deployed Phase 3 contracts, a project that is fully funded before its creator enrols it with the review Coordinator can neither start nor refund; with non-standard review terms the money is locked for good. The website blocks contributing until enrolment is proven on-chain and blocks creating such projects, but calling the contract directly is still exposed. No live project is affected (checked on Sepolia on 2026-12-17). The v2 contracts (Sepolia, 2026-12-24) fix it; the v1 contracts keep it. See [KNOWN_LIMITATIONS §9](docs/KNOWN_LIMITATIONS.md#9-funded-but-unenrolled-phase-3-escrow-locks-funds-g2-h1).
- Milestone deadlines that are too close together are now blocked in the UI. The v1 contracts still accept them; the v2 contracts reject them.
- **Phase 4 source:** The Solidity source of the deployed appeal contracts (`ChallengeCoordinator`, `ChallengeEscrow`, `ChallengeFactory`) was never committed to this repository and is not verified on Sourcify (checked 2026-12-24). The repository holds only their ABI (`frontend/src/features/phase4/abi.ts`), test fixtures and an offline simulation, so a reader cannot rebuild or review those contracts from here.
- Reviewers are chosen by the project creator and are penalised only for inactivity, not for wrong decisions.
- A MetaMask warning was once reported for the demo domain (PROD-REPUTATION-001, still OPEN: its cause was never found). The domain was not on MetaMask's public phishing lists when checked on 2026-12-24, and the demo does not ask for a wallet.
- Production token economics and treasury policy are intentionally out of scope.

Every open item and its exact label is in the [status register](docs/STATUS_REGISTER.md).

The release distinguishes fresh local/CI/hosted verification from retained Sepolia transaction evidence. The publication release made no new public-chain transaction. Contracts are unchanged, un-audited, and use test tokens only. *(Written before v2.)* The v2 contracts, which include the M1 deadline-spacing fix, were deployed separately on 2026-12-24; see [KNOWN_LIMITATIONS §12](docs/KNOWN_LIMITATIONS.md#12-v2-on-sepolia-demo-run-and-wrapped-wallet-calls-2026-12-24).
