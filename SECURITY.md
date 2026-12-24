# Security policy

TrustLaunch is a learning and portfolio project on the Sepolia testnet. It uses test tokens that have no value. It has had no independent audit. Please do not use it with real money.

## Reporting a problem

Open a [GitHub issue](https://github.com/tienmanh28/TrustLaunch/issues/new) that says what is wrong, where (file and line, contract address or page URL) and how to reproduce it. A failing Foundry test is the most useful form.

Issues are public. No real funds are at risk here, so that is fine for most findings. If you think a finding should not be public at first, for example a leaked key or a problem that also affects other projects, open an issue that only says you have a private report and leave the details out. You will get a private way to send them.

This is a one-person project. There is no bug bounty and no promised response time.

## In scope

- The contracts in [`contracts/src`](./contracts/src) and their v2 deployment on Sepolia ([addresses](./contracts/deployments/11155111/v2.json)).
- The website at [trustlaunch.pages.dev](https://trustlaunch.pages.dev) and the Full DApp built from [`frontend`](./frontend). The website must never sign or send a transaction, so any way to make it do so is a valid report.

Deployed contracts cannot be changed. A confirmed contract problem is documented, blocked in the interface where possible, and fixed in a later version.

## Already known

Read [KNOWN_LIMITATIONS](./docs/KNOWN_LIMITATIONS.md) first. The v1 contracts on Sepolia still have the defects G2-H1, M1, F3 and F4 described there.

## Please do not

Send test transactions to projects of other people, run load tests against the public RPC providers or IPFS gateways the site uses, or try to obtain anyone's keys.
