# Known limitations

What does not work, what is risky, and what was never proven. TrustLaunch is a learning project on the Sepolia testnet. It uses test tokens, has had no independent security audit, and must not hold real funds.

Section numbers are stable: code comments, tests and older documents refer to them. The longer original text of this page, with the full history, is in [the version of 2026-12-25](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/KNOWN_LIMITATIONS.md).

## Summary

| § | Limitation | v1 contracts on Sepolia | v2 contracts on Sepolia |
|---|---|---|---|
| [1](#1-milestone-deadline-spacing-m1) | Milestone deadlines can be too close together | **Present** | Fixed |
| [2](#2-reviewer-trust-model) | The creator picks the reviewer; wrong decisions are not punished | By design | By design |
| [3](#3-demo-wallet-default-connected-state) | The demo wallet looks connected | Website only | Website only |
| [4](#4-prod-reputation-001--hosted-domain-warning) | MetaMask once warned about the website's domain; cause unknown | Open | Open |
| [5](#5-p5-10b-governance-voting-window) | The governance demo used a voting window that was too short | Phase 5 sandbox | Not applicable |
| [6](#6-reproducing-v1-bytecode-from-tag-v1-sepolia-final) | v1 bytecode is rebuilt from a tag, not from `main` | Applies | Not applicable |
| [7](#7-publication-and-deployment) | Limits of the published website and its deployment | Applies | Applies |
| [8](#8-unified-website-2026-11-13) | Side effects of merging two websites into one | Website only | Website only |
| [9](#9-funded-but-unenrolled-phase-3-escrow-locks-funds-g2-h1) | A funded project that was never enrolled locks its money (HIGH) | **Present** | Fixed |
| [10](#10-deploying-v2-needs-transactions-whose-total-gas-exceeds-224) | Deployment needs more than 2^24 gas in one transaction | Not applicable | Applies |
| [11](#11-independent-review-2026-12-23-findings-f1f8) | Findings F1–F8: deadlines without a limit, and others | **F3, F4 present** | Fixed; F1 and F2 leave a residual |
| [12](#12-v2-on-sepolia-demo-run-and-wrapped-wallet-calls-2026-12-24) | One person ran the v2 demo with three wallets | Not applicable | Applies |
| [13](#13-phase-4-appeal-contracts-a-partial-trial) | The deployed appeal contracts are a partial trial with known weaknesses | Phase 4 | Not applicable |
| [14](#14-beginner-mode-and-the-public-simulation) | Limits of Beginner mode and the simulation | Not applicable | Applies |
| [15](#15-dependencies-and-security-headers) | Dependencies and security headers | Website only | Website only |
| [16](#16-v3-contracts-written-not-deployed) | The v3 contracts are not deployed; known ways to cheat remain | Not applicable | Not applicable |

The v1 contracts cannot be changed. The website blocks the dangerous paths it controls, but anyone can still call a v1 contract directly.

## 1. Milestone deadline spacing (M1)

**Status:** present in every v1 `MilestoneEscrow`. Fixed in v2, deployed on Sepolia on 2026-12-24 (commits `95e378ac` and `87f1122c`).

**The problem.** The v1 constructor only requires each submission deadline to be later than the one before it. It does not leave room for the review and retry windows of the previous milestone. For a milestone with deadline `D_N`, review period `R` and retry period `Y`, the latest legitimate finalization is:

```
submit at D_N
reviewer timeout at      D_N + R + 1
retry deadline           D_N + R + 1 + Y
second review deadline   D_N + 2R + Y + 1   (approve and finalize in this second)
```

With the coordinator's 48-hour periods that is `D_N + 144 hours + 1 second`. If the deadline of milestone N+1 falls inside that window, milestone N+1 starts already expired. The creator cannot submit, anyone can call `processMilestoneTimeout`, and the project becomes `Refundable` with `CreatorMissedDeadline`.

**Impact.** Backers do not lose money: released amounts stay with the creator and the rest is refundable. The creator can fail through normal use of the review and retry windows, without any fault.

**On v1.** Since commit `df37edd4` (2026-11-09) the create form and `buildRegistryCreateInput` refuse a gap below `D[N] + 2 * reviewPeriod + retryPeriod + 1`. A transaction built elsewhere can still create such a project.

**On v2.** The constructor reverts with `DeadlineSpacingTooShort` unless `D[N+1] >= D[N] + 2 * reviewPeriod + retryPeriod + 1 day`. The first deadline must be at least one day after `activationDeadline`, which is the funding deadline plus 7 days. A residual remains, see [F2 in §11](#f2-low-no-spare-time-in-the-milestone-spacing-rule).

**Proof.** `contracts/test/RegressionH1M1.t.sol` and `contracts/test/MilestoneEscrowDeadlineSpacing.t.sol` assert the fixed behaviour. A Halmos proof covers the constructor rule (`contracts/test/halmos/MilestoneEscrowWindows.halmos.t.sol`; it runs locally, not in CI). `contracts/test/KnownIssues.t.sol` at tag `v1-sepolia-final` pins the unfixed v1 behaviour. The first version of the fix was commit `10b68a2c`, on a branch that was deleted on 2026-12-25.

## 2. Reviewer trust model

**Status:** accepted design for a learning sandbox.

- **The creator picks the reviewer.** Only the project creator can call `ReviewCoordinator.proposeReview`. The coordinator rejects the creator's own address and the system contracts. It cannot detect a second wallet that the same person controls, nor bribery or collusion.
- **Only inactivity is punished.** A reviewer locks 100 mUSDC per review and loses 10 mUSDC of it if they miss the deadline. A wrong approval or rejection costs nothing, and either decision earns the 10 mUSDC reward.
- **A reviewer timeout counts as a rejection.** The first one opens a retry window. A second rejection or timeout makes the project refundable. The creator bears that outcome; the only compensation is the 10 mUSDC taken from a reviewer who missed the deadline.

An approval therefore proves only that the assigned reviewer signed a decision. It does not prove that the milestone was checked correctly or independently.

## 3. Demo wallet default connected state

`frontend/src/features/wallet/WalletContext.tsx` starts the simulated wallet as connected, with a fixed `DEFAULT_ADDRESS`. This is sample data for the demo pages. It is not a real connection, balance or authorization, and the address is not a project, Owner or test account.

## 4. PROD-REPUTATION-001 — hosted domain warning

**Status: OPEN.** MetaMask once showed an unsafe-site warning for the hosted domain. The cause was never found. Do not bypass wallet protections, and do not connect a wallet that holds anything of value. No page of the website needs a wallet.

Checked on 2026-12-24 at 22:14 (UTC+7), `trustlaunch.pages.dev` was on neither public list that MetaMask uses:

| List | Version read | Result |
|---|---|---|
| [eth-phishing-detect](https://github.com/MetaMask/eth-phishing-detect) `src/config.json` | commit `b374e693249a4d6acf900dd93fcb63c7b7f8bef1`; 125,951 blocked entries, 8 fuzzy entries | no match |
| Live list served to wallets, `phishing-detection.api.cx.metamask.io/v1/stalelist` | `lastUpdated` 1797995951; 119,282 domains, 6,752 paths | no match |

Transaction scanners and browser block lists were not checked, and these lists change over time.

## 5. P5-10B governance voting window

**Status:** accepted by the Owner as a residual of the Phase 5 sandbox run on 2026-11-09.

The sandbox governor used a 20-block voting period, about 4 minutes. That was too short for signing by hand with two wallets and checking two RPC providers between steps. Voting closed at block 12097467 before step 13, a vote against, could be sent. The proposal passed with 0 against and 600 for, instead of the planned 400 against and 600 for.

The Owner approved skipping step 13 through a narrow mechanism (commit `387b5ff0`): only step 13 can be skipped, it is journaled as `SKIPPED_BY_OWNER_APPROVAL`, and acceptance requires the exact tally `[0, 600e18, 0]`. The result is 17 verified transactions and 1 skipped step.

A future governance demo should use 100 blocks or more, or prepare the transactions in advance.

## 6. Reproducing v1 bytecode from tag `v1-sepolia-final`

Since v2.0.0, `main` holds the v2 sources, so v1 is rebuilt from the tag. `bun run check:sepolia-bytecode` does this for v1 and compares v2 with `contracts/deployments/v2-bytecode.json` and with the chain.

`contracts/remappings.txt` was added for Phases 5 and 6 and is part of the metadata hash of every contract. With the default build at the tag:

- `CredentialNFT` v1 reproduces its deploy input exactly (initcode keccak `0x37dade22…3e73`).
- `ProjectRegistry` (`0x2cfd0c58…3547`) and `ReviewCoordinator` (`0x7526bdd1…3555`) match only in the executable part. The two metadata hashes differ.

A build without remappings reproduces the live Phase 3 runtime byte for byte, apart from immutables (checked on 2026-11-10 against two public RPCs):

```bash
# in a separate worktree of the v1 tag (do not edit your working tree)
git worktree add ../trustlaunch-v1 v1-sepolia-final && cd ../trustlaunch-v1/contracts
rm remappings.txt
FOUNDRY_AUTO_DETECT_REMAPPINGS=false forge build src/ProjectRegistry.sol src/ReviewCoordinator.sol src/ReviewerStaking.sol
```

## 7. Publication and deployment

- **No independent security audit** of any contract. No claim about mainnet or real use. Production token economics and treasury policy are out of scope.
- **Phase 4 is partial. Phase 3 is done only in a revised scope; its original scope is partial.** Exact labels are in [PROJECT_STATUS](../PROJECT_STATUS.md).
- **The public website is read-only.** It cannot sign or send a transaction, even after a wallet is connected.
- **A merge to `main` publishes the website** (Owner decision of 2026-12-17). How to merge without publishing, and how to roll back, is in [DEVELOPMENT](./DEVELOPMENT.md#release-and-rollback). Before that date automatic publishing was on at first and later off; the exact timeline is in the older version of this page linked at the top.
- **The rollback procedure is written down but was never used.**
- **Data can be unavailable or old.** A public RPC can fail. Snapshots carry a cut-off date. A matching IPFS hash proves the content, not that a gateway will serve it tomorrow.

## 8. Unified website (2026-11-13)

- **The start page could contact a wallet, but only on request.** The older public build had no wallet code at `/`. Now nothing contacts a wallet until the visitor clicks Connect, and then only `eth_chainId`, `eth_accounts` and `eth_requestAccounts` are allowed.
- **The demo wallet can be mistaken for a real one** (see [§3](#3-demo-wallet-default-connected-state)). It is labelled as a demo in its menu and on its button.
- **Old `/owner/...` links are rewritten in the browser.** There is no HTTP redirect, so crawlers and visitors without JavaScript still see the old address.
- **Some old names remain in the tooling:** `dev:portfolio`, `check-portfolio-build.ts`, `playwright.portfolio.config.ts`, `wrangler.portfolio.json` and `PORTFOLIO_LEGACY_PATH` now build or check this website.
- **Some browser suites only accept the local address.** `website-public.e2e.ts` and the lab suites use `http://127.0.0.1:4322`. `publication.browser.ts` and `verify:deeplinks-live` accept a hosted address.

## 9. Funded but unenrolled Phase 3 escrow locks funds (G2-H1)

**Severity:** HIGH. Found by the review of 2026-12-17.
**Status:** present in every v1 escrow (registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`). Fixed in v2, deployed on Sepolia on 2026-12-24 (commit `eb8325d4`).

**The problem.** A v1 escrow accepts contributions before its creator has enrolled it with the review coordinator. Once the goal is reached, `activateProject` reverts with `EnrollmentRequired`, and `triggerFundingRefund` reverts because the goal was reached. Nothing else moves the project forward.

- **Case A, the creator never enrolls.** Only the creator can call `registerProject`, so they can hold the backers' money for as long as they like. A late enrollment followed by activation releases it.
- **Case B, unsupported terms.** If the review or retry period is not 48 hours, `registerProject` always reverts. Once the project is fully funded, the money is **locked forever**.

**On v1.** The website reads the enrollment and the coordinator's periods from the chain (`frontend/src/blockchain/contributionGuard.ts`). Approve and Contribute stay disabled unless the project is enrolled with matching terms, and any read error blocks too. The create page refuses unsupported terms. This protects only people who use this interface. A direct call through Etherscan or a script is still exposed.

**On v2.** Three rules close it:

1. The activation window ends 7 days after the funding deadline. After that, anyone can open refunds for a funded project that was not activated (`ActivationDeadlineMissed`).
2. The constructor reverts with `UnsupportedCoordinatorTerms` if the periods differ from the coordinator's.
3. `contribute` and `activateProject` require enrollment.

Rules 2 and 3 apply only if the coordinator already had code when the project was created (see [F1 in §11](#f1-low-projects-created-before-the-coordinator-is-deployed-skip-its-checks)).

**Proof.** v2: `contracts/test/RegressionH1M1.t.sol`, `contracts/test/invariant/Integration.invariant.t.sol` and the Halmos file named in §1. v1: `contracts/test/KnownIssues.t.sol` at tag `v1-sepolia-final` asserts the defect.

**Exposure on 2026-12-17.** All six escrows of the two recorded v1 registries were read through two RPC providers at block 12354963 (244 fields each, 0 mismatches). None was stuck or at risk:

| Escrow | Registry | State | Funded / goal | Review / retry | Enrollment |
|---|---|---|---|---|---|
| `0xbAbc8076…ee43` | Phase 3 `0x2CFD…3547` | Completed | 1 / 1 mUSDC | 48 h / 48 h | enrolled |
| `0xebc61474…5bD9` | Phase 3 `0x2CFD…3547` | Refundable | 1 / 1 raw unit | 48 h / 48 h | enrolled (1 raw unit unclaimed; `claimRefund` open) |
| `0x07A301D4…FdaB` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 / 1000 mUSDC | 48 h / 72 h | legacy reviewer, no enrollment |
| `0x4358D56F…4F51` | Phase 2 `0xD41e…2c3e` | Completed | — | 48 h / 72 h | legacy reviewer, no enrollment |
| `0xD586d3eE…933e` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 | 48 h / 72 h | legacy reviewer, no enrollment |
| `0x1bf4F397…8848` | Phase 2 `0xD41e…2c3e` | Funding, deadline passed | 0 | 48 h / 48 h | older coordinator; the escrow has no enrollment check |

Projects created since then are not covered by that check.

## 10. Deploying v2 needs transactions whose total gas exceeds 2^24

**Status:** no action needed on Sepolia. Estimate separately on any other network.

- **Actual use** on Sepolia on 2026-12-24: 62,793,702 gas in step 1 and 11,873,355 in step 2.
- **Estimates** at commit `87f1122c`, block 12392059, equal on two providers: `ProjectRegistry` 24,885,762; `ReviewCoordinator` 37,787,997; `CredentialNFT` 11,968,755; `createProject` with one milestone 15,115,824, or 19,650,572 as a gas limit at × 1.3.
- **What the cap covers.** [EIP-7825](https://eips.ethereum.org/EIPS/eip-7825) caps a transaction at 2^24 = 16,777,216 gas. [EIP-8037](https://eips.ethereum.org/EIPS/eip-8037) splits gas into execution gas and state gas, and says the cap "only applies to execution-gas". Most of the deployment cost is code storage, which is state gas.
- **Where this holds.** Only on networks that activated Glamsterdam ([EIP-7773](https://eips.ethereum.org/EIPS/eip-7773)). For Sepolia it was measured: 377 successful transactions used more than 2^24 gas in 301 blocks on 2026-12-22. Elsewhere the cap covers all gas of a transaction, and initcode is limited to 49,152 bytes.
- **Gas limits.** Use the estimate × 1.3 for every transaction. Do not lower a limit to exactly 2^24.
- **Before sending,** simulate the exact transaction with its gas limit on two independent RPC providers, with both `eth_estimateGas` and `eth_call`. `eth_call` alone ignores the cap ([record](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-spec-20261218/v2b16-gas-limit-simulation.txt)).

## 11. Independent review 2026-12-23: findings F1–F8

An independent AI review of the v2 contracts reported eight findings. It is not an audit. It found no way to take another user's funds. The Owner then approved five limits, added in commit `87f1122c`: funding at most 90 days, last milestone at most 730 days, review and retry periods at most 30 days each, and a one-day milestone buffer.

> **F3 and F4 still exist in the v1 contracts on Sepolia.** Anyone can still create a v1 project with extreme deadlines, and money contributed to it can be stuck indefinitely. Read the deadlines before contributing.

| ID | Severity | v1 on Sepolia | v2 on Sepolia |
|---|---|---|---|
| F1 | Low | Not reachable any more: the coordinator already has code | Consequence reduced, gap still open |
| F2 | Low | Present (it is the M1 gap, §1) | Fixed, with a residual |
| F3 | Medium | **Present** | Fixed |
| F4 | Low | **Present** | Fixed |
| F5 | Info | Same behaviour in `activateProject` | Specification corrected, code unchanged |
| F6 | Info | Present in a weaker form (no minimum gap after the funding deadline, G2-L1) | Fixed |
| F7 | Low (tests only) | Not a contract defect | Tests added |
| F8 | Info | Rule for the interface and indexer | Implemented (`reviewerTrust` in `frontend/src/blockchain/releases.ts`) |

### F1 (Low): projects created before the Coordinator is deployed skip its checks

The coordinator's address can be computed before it exists. A project created with that address before the coordinator is deployed keeps `enrollmentRegistry = 0` forever. It shows the right reviewer, but enrollment and matching periods are never checked.

The v2 limits guarantee an exit for the money, but they do not close the gap. The v2 deployment created the core contracts in one transaction, and `projectCount()` was 0 on two providers right after it. The interface warns about such a project and blocks contributions to it.

### F2 (Low): no spare time in the milestone spacing rule

The buffer is one day, which leaves one day minus one second on the latest path. **Residual:** the delays of all timeout and finalize calls add up. Above that total, the next milestone still expires and anyone can move the project to `Refundable`. Anyone can make both calls, so the creator does not have to wait for others.

### F3 (Medium): deadlines had no upper limit

On v1, a very distant funding deadline leaves a partly funded project that can be neither activated nor refunded. A very distant milestone deadline means a creator who never submits cannot be timed out. The creator gains nothing, but a mistake such as milliseconds instead of seconds has the same effect. None of the six escrows in §9 was exposed on 2026-12-17. On v2 the constructor reverts with `FundingDurationTooLong` or `ProjectDurationTooLong`.

### F4 (Low): review and retry periods had no upper limit for non-Coordinator reviewers

On v1, if the reviewer is a plain wallet, a period of 2^62 seconds locks the money once evidence is submitted. A period near the `uint64` maximum wraps around, so approvals always fail. On v2 the constructor reverts with `ReviewPeriodTooLong` or `RetryPeriodTooLong` above 30 days, for every type of reviewer.

### F5 to F8

- **F5:** if a coordinator returned malformed data, the escrow would revert with empty data instead of `EnrollmentRequired()`. It still refuses and moves no funds.
- **F6:** the first milestone could be left with one second after a last-second activation. The first deadline is now at least one day after `activationDeadline`.
- **F7:** two coordinator checks had no test. Tests now catch their removal (`contracts/test/V2DurationBounds.t.sol`).
- **F8:** a fake coordinator can pass the constructor's link check. The interface and indexer compare both `reviewer` and `enrollmentRegistry` with the deployment manifest.

### When funds can leave a v2 escrow

Take an escrow created at `T0`, in any state at time `t`. If from then on someone sends each permissionless call in the first second it is allowed, the escrow reaches `Refundable` or `Completed` no later than:

```
max(t, T0 + 730 days) + 2 * 30 days + 30 days + 2 seconds
```

With 48-hour periods and no late calls this is `T0 + 736 days + 2 seconds`. Nothing runs by itself: someone must send the calls, and each backer still claims their own refund. Evidence and limits: [duration caps](https://github.com/tienmanh28/TrustLaunch/blob/8cf8bea22c5a82590543b77ea0ab3c945575e242/docs/evidence/v2-contracts-20261218/V2B17_DURATION_CAPS.vi.md) (Vietnamese).

## 12. v2 on Sepolia: demo run and wrapped wallet calls (2026-12-24)

**Status:** the v2 contracts are deployed and match the pinned bytecode ([addresses](../contracts/deployments/11155111/v2.json)). The demo project went through all 20 steps and is Completed. Steps 9–20 were signed in MetaMask and read back from two RPC providers at finalized block 12401701: 202 checks passed, 0 failed ([result](./evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), Vietnamese).

- **One person held all three wallets.** The run shows the successful path with one milestone. Rejection, resubmission, timeouts and refunds on v2 ran on a local fork and in tests, not on Sepolia.
- **MetaMask can wrap a call.** At step 8 it sent `contribute(10 mUSDC)` inside `redeemDelegations`, with an EIP-7702 authorization for the wallet. The escrow recorded the right amount and backer. Steps 12, 15 and 16 were wrapped too, each with exactly one inner call, the approved one ([incident record](./evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md), Vietnamese).
- **A website defect was found and fixed.** In a wrapped transaction the inner call can fail while the outer one succeeds. The website used to trust the receipt alone. It now requires the event of the TrustLaunch contract, and otherwise reports that nothing was done.
- **The signing tool is retired.** `v2Deploy.ts` and `v2Queue.ts` do not understand wrapped calls, and the reconcile path could send a transaction twice (R4-1). They were not repaired. Live mode refuses a deployment that is already complete.

## 13. Phase 4 appeal contracts: a partial trial

Since 2026-12-26 the Solidity source is in [`contracts/phase4`](../contracts/phase4/README.md). Rebuilt with the project toolchain, it matches the runtime bytecode on Sepolia of `ChallengeCoordinator`, `ChallengeFactory`, their `ReviewerStaking` and three `ChallengeEscrow` contracts. Only the immutable values differ, as expected. The contracts are not verified on Sourcify yet.

The trial has known weaknesses, and v3 replaces it instead of fixing it:

- The creator still names the reviewer.
- Six fixed accounts decide every appeal. They stake nothing and are not paid.
- A reviewer whose decision is overturned loses no stake and is still paid.
- Milestone deadlines can be too close together, which is the M1 problem of §1.
- If a project reaches its goal but the creator never funds the review budget, nobody else can activate or refund it, and the contributions stay locked. This is the H1 problem of §9 again.

Phase 4 stays PARTIAL. The offline simulation on the website describes the intended rules and is not evidence of what the deployed contracts do.

## 14. Beginner mode and the public simulation

- **It is a simulation, not the chain.** The public website runs it in the browser. Progress is saved in that browser only, so a reload continues it and another device starts from zero. A differential test compares its rules with the compiled v2 contracts, over the action sequences in that test and not over every possible one.
- **IPFS is a manual step.** The website holds no pinning key. Users put the file on IPFS with a service of their choice. The website computes the CID, downloads the file from public gateways, and refuses to continue unless the bytes match. A slow or blocked gateway therefore blocks the step.
- **Public RPC providers.** The Full DApp reads through public endpoints. When they are slow, the send button waits and says so.
- **Not tested with real first-time users.** An automated tester that sees only the screen tried it, and automated accessibility checks ran. No person who uses a screen reader has tried it.
- **Two languages, some data in one.** The interface is in English and Vietnamese. Text that people wrote on chain, evidence files, source titles and saved project data stay in the language they were written in, because translating them would change their hash.
- **Amounts that could be read two ways are refused.** `1.000` is one thousand in Vietnamese and one in English, so the forms ask for `1000` or `1.5` instead of guessing. The rule is the same in both languages.
- **The English text was not reviewed by a native speaker.** It was written with AI help, and separate AI passes compared the sentences about money and deadlines with the Vietnamese and with the contracts.

## 15. Dependencies and security headers

**Dependencies.** `bun audit` reports no known vulnerability. v2.0.0 shipped with two high findings in `happy-dom`, the browser simulator of the unit tests; v2.1.0 upgrades it to version 21.

**Security headers.** `frontend/public/_headers` sets a Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` for every page of the public website.

- `connect-src` names three RPC providers and three IPFS gateways. Changing a provider in the code without changing this file blocks it. `check:publication` compares the two.
- The website cannot load project metadata or evidence from any other host. The page then says that it could not verify the metadata, and still shows the on-chain terms.
- The headers protect the published website only. The Full DApp runs on your own machine through Vite and does not send them.

## 16. v3 contracts: written, not deployed

v3 replaces the reviewer chosen by the creator (§2) and the Phase 4 trial (§13). The source is in `contracts/src/v3` and the rules are in [V3_SPEC](V3_SPEC.vi.md), in Vietnamese. **Nothing of v3 is on Sepolia.** Separate AI sessions reviewed the code and found seven problems, none above Medium; that is not an audit. Two of them led to changes in the contracts. Since then the source is frozen: CI compares its compiled code with [v3-bytecode.json](../contracts/deployments/v3-bytecode.json). v1 and v2 projects keep their own rules.

These weaknesses come from the design and will still be there after a deployment. Section 10.3 of the specification lists all of them, R1 to R21, with their cost:

- **One person can hold many seats.** The pool cannot tell people apart, and the test token is free. Cheating on a project of 500 mUSDC starts to pay at about 30% of the seats.
- **People can be bribed.** Buying two of the three jurors costs about 70 mUSDC, and possibly almost nothing through a contract that pays only when the bribe fails.
- **Somebody has to watch.** A wrong approval that nobody challenges within 3 days is paid out and cannot be reversed.
- **Chainlink is trusted.** If it stops answering, projects end in refunds. If it worked together with a creator, it could choose the reviewer and the jury.
- **A dishonest reviewer can challenge themselves first (R16).** Each decision takes one challenge. The reviewer can use a second wallet to challenge without paying for a panel. If nobody else pays for it (about 0.0005 ETH) within 3 days, the reviewer loses 20 instead of the stake of 200. Whoever pays gets 40 if the decision is overturned, but the contract cannot force anybody to do it. The published safe region assumes that somebody does in at least half of such cases.
- **With fewer than 3 eligible jurors every approval can be cancelled for almost nothing (R17).** The draw fails and the challenger gets the whole deposit back. The website will have to warn about it; the contract does not prevent it. A project needs 8 wallets in the pool when it is created, which is just enough for a fourth submission. If the challenger and the wallet that calls the panel both hold seats, 8 wallets leave only 2 jurors there.
- **A creator can erase a third rejection for 20 (R18).** They challenge it and call no panel. The limit of four submissions still holds.
- **Copying a challenge pays.** Somebody who sees an honest challenge waiting can send the same one first and take its reward. The honest challenger loses the reward, not the deposit.
- **A file that cannot be opened is hard to judge.** The chain does not know whether a link works, so hiding a file and showing it later can cost an honest challenger their deposit (R14).
- **A small pool can be blocked.** Fake projects can keep honest reviewers busy. The published safe region is narrow: see section 9.3 of the specification for the pool sizes, the share of dishonest seats and the number of projects it covers.
- **Losing on purpose is possible.** Someone who accepts a loss can make a good project end in refunds.

The economic numbers come from a simulation with a model of how people behave. They are not measurements of real users.
