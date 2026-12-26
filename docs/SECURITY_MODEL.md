# Security model

What TrustLaunch protects, how, and what it does not protect. This is the author's own analysis. **No independent audit has been done**, and nothing here is a claim that the contracts are safe for real money.

Applies to v2 on Sepolia. The v1 contracts have known defects, listed in [KNOWN_LIMITATIONS](./KNOWN_LIMITATIONS.md). To report a problem, see [SECURITY.md](../SECURITY.md).

## What is protected

- The tokens in each `MilestoneEscrow`, and each backer's right to a refund.
- The creator's right to withdraw money that was released.
- Reviewer stakes and rewards.
- The addresses, amounts and states that the website shows.

Three goals follow. Nobody takes more than their share. Money is never paid twice, or both released and refunded. A person who goes silent can delay the money but not lock it.

## Who can do what

| Action | Who | Contract rule |
|---|---|---|
| Contribute | Anyone | Only while funding, before the deadline, never above the goal, and only after the project is registered for review |
| Start a fully funded project | Anyone | Within 7 days after the funding deadline at the latest |
| Submit evidence | Creator | Only for the current milestone, before its deadline; after a first rejection or timeout, once more within the 48-hour retry window |
| Approve or reject | The one reviewer who accepted | Through `ReviewCoordinator`, before the review deadline |
| Finalize an approved milestone | Anyone | Only credits the creator |
| Process a missed deadline | Anyone | Only after the deadline |
| Withdraw released money | Creator | Only the credited amount |
| Claim a refund | Each backer, for themselves | Once, and only when the project is refundable |
| Issue a badge | Anyone | Always goes to the creator, only for a completed project |
| Change terms, pause, upgrade, seize funds | Nobody | No such function exists |

The table describes projects that use `ReviewCoordinator`. The contracts also accept a plain wallet as reviewer: that wallet decides alone, with no registration, invitation or stake.

The last row works both ways: no administrator can take the money, and none can rescue it either.

## Attack paths

| Path | What stops it | What remains |
|---|---|---|
| Calling a function from the wrong wallet or in the wrong state | Every rule is checked in the contract, not in the interface | None known in v2 |
| Paying out too much, or twice | Credits are separate from withdrawals, claims are marked before the transfer, rounding goes to the last claimant. Unit, fuzz and invariant tests check the balance equations | Tests do not prove the absence of bugs |
| Reentrancy and unusual tokens | `nonReentrant` on token transfers, checked transfer results, received amount measured on contribution | The funding token is fixed per registry. Tokens that rebase or charge a fee on the way out are not supported |
| Dishonest reviewer | The reviewer cannot be the creator. Accepting a review locks a stake, and silence is slashed | **A wrong or bought decision is not punished.** The creator picks the reviewer, and there is no appeal in v2 |
| Creator and reviewer working together | Nothing on chain | Backers must judge the reviewer before contributing |
| False evidence | The file's hash is on chain, and the website refuses a file that does not match | A hash proves that the file did not change, not that it is true |
| Evidence disappears | The website tries more than one IPFS gateway and says so when a file cannot be read | Availability depends on someone keeping the file pinned |
| Fake website, compromised wallet or dependency | Fixed addresses, network and account checked again just before signing, exact approval amounts, strict security headers | A stolen key or a fake site is outside what the contracts can prevent. Compare the address in your wallet |
| Wrong data from an RPC provider | Two or more providers. Views marked as verified compare them at the same block | All providers used are public services and can fail together |
| A wallet that wraps the call (EIP-7702) | The app confirms a transaction only by the event of the TrustLaunch contract, never by receipt status alone | See the [step 8 incident](./evidence/v2-deploy-20261223/SU_CO_BUOC_8.vi.md) (Vietnamese) |
| Someone stops acting | Every wait has a deadline, and anyone may process it | Somebody still has to send that transaction |
| Running out of gas | No loop over backers. Each person claims alone | None known in v2 |

### What changes in v3 (not deployed)

| Path | What stops it | What remains |
|---|---|---|
| Dishonest reviewer | The reviewer is drawn at random from staked seats. Three public days to challenge, then a random panel of three. An overturned reviewer loses 200 | Bribes, and one person holding many seats |
| Reviewer who challenges their own decision to avoid the panel | The 40 of an overturned decision goes to whoever paid for the panel, so an outsider has a reason to pay | It still works when nobody pays within 3 days |
| Paying for the panel to sit on it and vote for the reward | The payer cannot be drawn for that case | They can use a second wallet, which has only the normal chance of its seat |
| Filling the pool with empty seats from one deposit | A seat can be withdrawn 7 days after the last stake or top-up | More capital or more weeks. Test tokens are free |
| Deploying against a look-alike token or Chainlink wrapper | The deployment script compares the chain, both addresses and both code hashes with a committed table | The constructor itself does not check this |

All remaining weaknesses are in [KNOWN_LIMITATIONS §16](./KNOWN_LIMITATIONS.md#16-v3-contracts-written-not-deployed).

Not part of the design, so not analysed: price oracles, flash loans, lending, bridges, upgradeable proxies.

## The public website

It can never sign or send a transaction. Several layers enforce this:

| Control | Where |
|---|---|
| Every transaction is refused before the wallet is touched | `runTransaction` and `isOwnerReview` |
| A wallet is contacted only after you press Connect, and only for its network and addresses | `frontend/src/app/ownerWalletPolicy.ts` |
| An unknown build mode stops the app before it mounts | `PresentationGate` |
| The published files contain no Full DApp page that can sign, no local API and no secret | `check:portfolio-build`, `check:public-runtime`, `check:public-assets`, `check:publication` |
| No page contacts a wallet on its own | `frontend/browser/website-public.e2e.ts` opens every route and expects zero wallet requests |
| Evidence is not fetched from an arbitrary address | `publication.browser.ts` |

The asset scanner looks for known patterns. It can miss a new or encoded format, so it supports review and does not replace it.

The local indexer is never a source for balances, rights or deadlines. Upload services (metadata, pinning) are separate server programs. They are not part of the website, and their keys stay on the server.

## How it was checked

- Foundry unit, fuzz and invariant tests, on every pull request.
- Halmos symbolic checks: the time windows of the v2 escrow and the court money of v3 (run by hand), and the 3 public days of v3 (in CI).
- For v3, Slither in CI, mutation tests by hand, and an economic simulation with a model of how people behave.
- A differential test between the browser simulation and the contracts.
- A comparison of the deployed bytecode with this source (`bun run check:sepolia-bytecode`), and verified source on Etherscan and Sourcify.
- Reviews by separate AI sessions before the v2 deployment. They found real problems (see [KNOWN_LIMITATIONS §11](./KNOWN_LIMITATIONS.md#11-independent-review-2026-12-23-findings-f1f8)), but they are not an audit.

## Before any real money

This would be the minimum, and none of it is done:

1. An independent audit of the exact code to be deployed.
2. A better answer to dishonest reviewers: selection that the creator does not control, and appeals.
3. A chosen production token, with its freeze, fee and upgrade behaviour analysed.
4. Key management, monitoring, an incident plan, and a protected domain and build pipeline.
5. Legal review in the places where it would operate.

## If something goes wrong

Deployed contracts cannot be changed. The response is to stop sending people to the affected action, publish the exact addresses and what still works, tell people to revoke token approvals they no longer need, and fix the problem in a new version. That is how [H1 and M1](./KNOWN_LIMITATIONS.md) were handled.

## References

[OWASP Smart Contract Top 10](https://scs.owasp.org/sctop10/) · [Trillion Dollar Security](https://ethereum.org/reports/trillion-dollar-security/) · [OpenZeppelin: preparing for mainnet](https://docs.openzeppelin.com/contracts/5.x/learn/preparing-for-mainnet)
