# Evidence index

Where to find the proof behind each claim. Records in this repository are linked directly. Older ones were moved out of `main` in v2.1.0; their links point to the last commit that contains them, and [docs/ARCHIVE.md](./docs/ARCHIVE.md) lists every one.

## v2 on Sepolia (2026-12-24)

| Item | Evidence |
|---|---|
| Deployed contracts | [`v2.json`](./contracts/deployments/11155111/v2.json) and reviewed bytecode [`v2-bytecode.json`](./contracts/deployments/v2-bytecode.json). `bun run check:sepolia-bytecode` compares both with the chain |
| Demo run, steps 9 to 20 | [Result](./docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md) (Vietnamese), [JSON](./docs/evidence/v2-deploy-20261223/owner-steps-onchain.json), [read-only verifier](./docs/evidence/v2-deploy-20261223/verify_owner_steps.py): 202 checks passed, 0 failed, two RPC providers, finalized block 12401701 |
| Step 8 incident | [Record](./docs/evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md) (Vietnamese) |
| Source verification | [Etherscan and Sourcify links](./docs/evidence/v2-deploy-20261223/README.md#4-verify-source) for 13 contracts: five from v2, the demo escrow and seven from v1 |
| H1 and M1 regression tests | [`RegressionH1M1.t.sol`](./contracts/test/RegressionH1M1.t.sol) |
| Tests at v2.1.0 | Local run 2026-12-26: 393 Foundry tests, 4,207 frontend unit tests, 199 indexer tests, 188 Playwright tests. CI runs on PR [#PRNUM](https://github.com/tienmanh28/TrustLaunch/pull/PRNUM) |
| Tests at v2.0.0 | Local run 2026-12-24: 393 Foundry tests, 3,893 frontend unit tests, 199 indexer tests, 170 Playwright tests. CI runs on PR [#25](https://github.com/tienmanh28/TrustLaunch/pull/25) |

Not claimed: an independent audit, use by independent people (one person held all three wallets), v2 rejection or refund on Sepolia (only on forks and in tests), or source availability for the Phase 4 appeal contracts.

## Earlier phases

| Phase | Evidence |
|---|---|
| 1. Escrow | [Acceptance report](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md) · [manifest](./contracts/deployments/sepolia/manifest.json) |
| 2. Registry | [Final summary](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE2_FINAL_SUMMARY_2026-10-05.vi.md) · [manifest](./contracts/deployments/sepolia/registry-manifest.json) · [project B files, still read by the website](./docs/evidence/phase2-sepolia-b) |
| 3. Reviews and staking | [Closure of the revised scope](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE3_CLOSURE_2026-11-02.vi.md) · [status by gate, G1 and G7 BLOCKED](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE3_ACCEPTANCE_STATUS.json) · [payouts and refund](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE3_D2L_FINANCIAL_ACCEPTANCE_2026-10-09.md) |
| 4. Challenges (PARTIAL) | [Offline release candidate and its limits](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md) · policy deviations in [PROJECT_STATUS](./PROJECT_STATUS.md#phase-4-policy-deviations) |
| 5. Vesting and governance | [Acceptance evidence](./docs/PHASE5_SEPOLIA_ACCEPTANCE_EVIDENCE.md): 17 verified transactions, 1 owner-approved skip |
| 6. Badge and labs | [Acceptance matrix, criteria PROPOSED](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/PHASE6_ACCEPTANCE_MATRIX.vi.md) · [deploy transaction](https://sepolia.etherscan.io/tx/0x297906ba55287eb4256f76b93cd5da36a33859591141679f13a1515bb6f767fa) · [mint transaction](https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6) |

## Publication of 2026-11-13

The first unified release, replaced by v2.0.0 on 2026-12-25.

| Item | Evidence |
|---|---|
| Source and deployment | `32723fef519099549e7e1230de139e25c90aadab`, Cloudflare deployment `daf71f6c-df99-4a89-a6f6-2c79e55eb29c` |
| Pull requests | #16 `909882489c55` (labs), #17 `60fb86669f72` (publication), #18 `32723fef` (deep links) |
| CI | Run [43405419639](https://github.com/tienmanh28/TrustLaunch/actions/runs/43405419639). The first frontend attempt failed on a race in the PoS Pause test; the rerun passed |
| Hosted checks | 31 routes with deep links, 9 of 9 publication tests, badge read-only check, no wallet or signing request |
| Artifact | 157 files, file-list SHA-256 `b6b3e6af89855c5ddf27940246d2bed8fbbf4fca3b5a6d11fb493ae3e4276c2f` |

The full index as it was before v2.1.0, including the Portfolio v1.0 candidate: [EVIDENCE_INDEX at 8cf8bea](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/EVIDENCE_INDEX.md).

Raw operator records, credentials and wallet sessions are not in the repository.
