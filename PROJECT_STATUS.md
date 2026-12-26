# TrustLaunch: project status

TrustLaunch is a learning and portfolio DApp on Ethereum's Sepolia testnet. Test tokens only, not audited, not meant for real funds. This page says what is done, what is partial and what is still open. It is the only status document; earlier ones are in the [archive](docs/ARCHIVE.md).

## Phases

| Phase | Status |
|---|---|
| 1. Milestone escrow | Done |
| 2. Multi-project registry | Done |
| 3. Reviewer staking and reviews | Revised scope DONE / PASS WITH DOCUMENTED DEVIATION. Original scope PARTIAL; G1 and G7 remain BLOCKED and outside the portfolio scope |
| 4. Challenges and reputation | **PARTIAL**: 1 of 6 live scenarios done, the others deferred by the owner |
| 5. Token vesting and governance | DONE for the owner-accepted Sepolia sandbox: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP |
| 6. Credentials and research tools | TECHNICALLY DELIVERED AND PUBLISHED (2026-11-13). The MVP criteria of its acceptance matrix remain PROPOSED: no separate owner acceptance is recorded |

## v2

| Item | Status |
|---|---|
| Contracts | Deployed on Sepolia on 2026-12-24; addresses in [v2.json](contracts/deployments/11155111/v2.json). They fix G2-H1 and M1. v1 stays on Sepolia with those defects |
| Demo project | **Completed** with real MetaMask signatures: funding, activation, evidence, review, payout, badge. 202 on-chain checks passed, 0 failed, at finalized block 12401701 ([result](docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), Vietnamese). All three wallets belong to one person |
| Source verification | Etherscan: verified for all 13 contracts, that is 7 from v1, 5 from v2 and the demo escrow. Sourcify: `exact_match` for the same 13. [Links](docs/evidence/v2-deploy-20261223/README.md#4-verify-source) |
| Interface | English and Vietnamese. Beginner flow for three roles: a labelled simulation on the public website, and real transactions in the Full DApp, which runs locally |
| Independent audit | None |

## What you can verify yourself

- **The website:** [trustlaunch.pages.dev](https://trustlaunch.pages.dev). It plays the simulation and reads Sepolia. It cannot sign or send a transaction.
- **The v2 run on Sepolia:** the commands are in the [README](README.md#check-it-yourself), the records in [EVIDENCE_INDEX](EVIDENCE_INDEX.md).
- **The Phase 5 run:** [17 verified transactions and 1 owner-approved skipped step](docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md).
- **The first badge (v1):** [CredentialNFT](https://sepolia.etherscan.io/address/0xF4AC81A27e1112130D11d332b80D065742deC9a5), [minted for project D2](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6) to its creator.
- **The labs:** `/lab` runs Hash, Merkle, Signature, EVM Transaction, PoW and PoS in the browser, without a wallet or RPC.
- **Tests at v2.1.0 (local run, 2026-12-26), all passing:** 393 Foundry tests (35 suites), 4,207 frontend unit tests, 199 indexer tests and 188 Playwright browser tests.
- **CI:** [GitHub Actions](https://github.com/tienmanh28/TrustLaunch/actions) is public.

## Open items

| Id | What | State |
|---|---|---|
| PROD-REPUTATION-001 | MetaMask once warned about the demo domain. The domain was not on its public phishing lists on 2026-12-24, but the cause was never found | OPEN ([details](docs/KNOWN_LIMITATIONS.md#4-prod-reputation-001--hosted-domain-warning)) |
| G2-H1, G2-M1, M1, F3, F4 | Defects of the v1 contracts | Open on chain for v1, blocked in the interface where possible, fixed in v2 ([details](docs/KNOWN_LIMITATIONS.md)) |
| G1 and G7 (Phase 3) | Independent confirmation of old events needs an RPC operator separate from Infura for blocks 11910840 to 11934089. Everything else in G1 passed. G7 waits for G1 only in §8.7 | BLOCKED |
| Phase 4 live scenarios | Done: Objective-timeout. Unchallenged waits for Finalize. Primary-overturn stopped after a successful [SubmitEvidence](https://sepolia.etherscan.io/tx/0x4b9e3169ed58e63b2b2913996159cc8a42fb20589a8c77accd677ac0d6b5816e). Primary-uphold, Backup and Fallback-reject were not run. The advanced recovery run (P4-ADVANCED-RECOVERY) stopped at seal 94, after 33 finalized transactions | Deferred by the owner |
| P4-SOURCE | The Solidity source of the appeal contracts is in [`contracts/phase4`](contracts/phase4/README.md) and matches the bytecode on Sepolia | Published on 2026-12-26; not verified on Sourcify yet ([details](docs/KNOWN_LIMITATIONS.md)) |
| FSA-M03 | The older transaction gateways of Phases 1 to 3 do not follow a transaction that the wallet speeds up or replaces | Open |
| P509-03 | Two tabs can preview the same transaction | Accepted residual |
| P5-01, P509-04 | Follow-ups of Phase 5 | Deferred |

Reviewers are chosen by the project creator and are penalised only for inactivity, not for wrong decisions. Production token economics and treasury policy are out of scope.

### Phase 4 policy deviations

Of 33 recorded transactions, 29 are FINALIZED_SUCCESS and four are FINALIZED_SUCCESS_POLICY_MISMATCH_STOP. Those four succeeded on chain but did not follow the signing policy exactly (`policyConformant=false`). They stay recorded under their original labels:

| Transaction | Label |
|---|---|
| [Transfer, nonce 72](https://sepolia.etherscan.io/tx/0xbf4f1ff9c86927c663632be7a66b7a37ff3107e79dff03db6851fc812ed60c7a) | `BLOCKED_OWNER_DISPOSITION_AND_DIRECT_WALLET_PATH_REQUIRED` |
| [Transfer, nonce 73](https://sepolia.etherscan.io/tx/0x6cb61db9fb7a00facc6f01f73c263ecd57ad16c4215c00ab76ad22f35c283067) | `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| [Stake, nonce 13](https://sepolia.etherscan.io/tx/0x646cd906624ad85cb6cd6118503a19ec921717da2662f5f2b98abc8ade48bb87) | `BLOCKED_EXACT_GAS_LIMIT_DEVIATION_OWNER_DISPOSITION_REQUIRED` |
| [FundBudget, nonce 76](https://sepolia.etherscan.io/tx/0xd601e73fec4ed3cc7fd6aef7178e059b2c84f4ab4aaaefe28354d4ce6989df03) | `FUNDBUDGET40_LEARNING_FINAL_PASS_STRICT_DEVIATION` |

## Next

v3 is **in progress**: reviewers drawn at random from a staked pool, and an appeal process. The [specification](./docs/V3_SPEC.vi.md) is approved and the contracts and tests are written. They are not deployed and not independently reviewed, and the website does not use them yet.
