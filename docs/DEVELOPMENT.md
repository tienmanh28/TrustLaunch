# Development

Everything needed to build, test and release TrustLaunch. For how it is designed, read [ARCHITECTURE](./ARCHITECTURE.md).

## Setup

Use these versions. CI does, and Foundry versions behave differently.

| Tool | Version |
|---|---|
| Node | 24.19.0 |
| Bun | 1.4.2 |
| Foundry | 1.8.4 (`foundryup --install 1.8.4`) |
| Solidity | 0.8.30, EVM `prague`, optimizer 200 runs (set in `foundry.toml`) |

```bash
git clone https://github.com/tienmanh28/TrustLaunch.git
cd TrustLaunch/contracts && forge build
cd ../frontend && bun install --frozen-lockfile
bun run dev:portfolio     # public website, read-only, http://127.0.0.1:3000
bun run dev               # Full DApp, real wallet actions on Sepolia, same port
```

Run `forge build` first. Many frontend tests read the compiled contracts from `contracts/out`.

OpenZeppelin is vendored in `contracts/lib` with its commit and file hashes in `SOURCE.json`. `python3 scripts/verify_vendor_pins.py` checks them.

## Do not change deployed source

The contracts in `contracts/src` are live on Sepolia, and tests compare the compiled bytecode with the chain. The compiler's metadata hash covers comments and imported files, so even a comment changes the bytecode. A contract fix therefore needs a new version and a new deployment.

`bun run check:sepolia-bytecode` compares everything deployed with its source. It rebuilds v1 from the tag `v1-sepolia-final`.

## The v3 contracts

v3 is written but not deployed. It lives beside v2 because some names are the same, such as `MilestoneEscrow`:

| | v2 and Phase 5 | v3 |
|---|---|---|
| Source, tests, scripts | `contracts/src`, `test`, `script` | `src/v3`, `test/v3`, `script/v3` |
| Foundry profile | default | `FOUNDRY_PROFILE=v3` |
| Output | `contracts/out`, read by the frontend | `contracts/out-v3` |

The default profile skips the three `v3` folders, and the Chainlink remapping exists only in the `v3` profile. **Do not edit `contracts/remappings.txt`**: its content is part of the metadata hash of every deployed contract. Do not move the v3 source either, because the path is part of the hash too.

**`contracts/src/v3` is frozen.** Even a changed comment changes the compiled code and turns CI red. A change needs a decision of the Owner, a new review and a new `contracts/deployments/v3-bytecode.json` (`check_bytecode.py --print` shows the values).

The rules are in [V3_SPEC](V3_SPEC.vi.md) (Vietnamese). When a test and the specification disagree, the specification decides. Run these in `contracts` with Forge 1.8.4:

```bash
export FOUNDRY_PROFILE=v3
forge fmt --check && forge build --sizes src/v3 && forge test
python3 script/v3/check_bytecode.py                          # after a build: src/v3 is frozen
forge coverage --no-match-path 'test/v3/{invariant,differential,halmos}/*' --report lcov --report-file cache-v3/lcov.info
python3 test/v3/tools/check_coverage.py cache-v3/lcov.info   # at least 95% of the branches of each contract
python3 simulation/v3_economics.py --check                   # the published economic numbers
python3 simulation/v3_scenarios.py --check                   # the scenarios of the differential test
```

CI also runs Slither (red on a finding of High impact) and the Halmos proof of the 3 public days. The commands and the pinned tool versions are in the job `contracts-v3-analysis` of `.github/workflows/ci.yml`.

Not in CI, because they are slow or need the network:

- Mutation testing: `python3 test/v3/tools/mutate.py --out <folder outside the repository> --jobs 6`. It continues where it stopped. A mutant reported as `timeout` proves nothing: use fewer jobs and run it again. The mutants that no test notices, with the reason why each is accepted, are in `test/v3/tools/accepted_mutants.txt`.
- Two Halmos proofs of the court money, for an approval and a rejection appeal. They take well over 5 minutes, so run them by hand after a change of `AppealCourt`: the command at the top of `test/v3/halmos/EscrowPublicDays.halmos.t.sol` with `--contract CourtSettlementHalmos`. The `check_mustFail_*` functions are wrong on purpose: they must give a counterexample, and then Halmos exits with 1.
- Four whole projects on a fork of Sepolia with the real Chainlink wrapper, one of them with a panel called by somebody else, and a refused early withdrawal: `python3 script/v3/fork_scenarios.py <result file outside the repository>`
- Whether the five deployment transactions fit under the gas cap, asked from two public RPCs: `python3 script/v3/check_deploy_gas.py`

`script/v3/DeployV3.s.sol` is a draft for a local fork of Sepolia. It stops if the chain id, the token, the wrapper or the code at either address differs from `contracts/deployments/v3-dependencies.json`. Sepolia charges more gas for new state than Forge simulates, so add `--skip-simulation`.

If you index the pool, note that `WordStored` can be emitted for a draw that has already failed, when Chainlink answers late. That number is never used.

## Tests

| What | Command | Folder |
|---|---|---|
| Contracts | `forge fmt --check && forge test` | `contracts` |
| Types | `bun run lint` | `frontend` |
| Unit | `bun run test --maxWorkers=2` | `frontend` |
| Indexer | `bun run test:indexer` | `frontend` |
| Public website in a browser | `bun run build && bun run test:portfolio-browser` | `frontend` |
| Full DApp in a browser | `bun run build:full && bun run test:browser` | `frontend` |
| Vesting, governance, badge (own Anvil, random port) | `bun run test:vesting-browser`, `bun run test:governance-browser`, `bunx playwright test --config playwright.credential.config.ts` | `frontend` |
| The published artifact | `bun run build:publication && bun run test:publication-browser` | `frontend` |
| Links in the documentation | `python3 scripts/check_markdown_links.py` | root |

Install the browser once with `bunx playwright install --with-deps chromium`. Do not rebuild a folder while its browser tests are running.

Optional, not in CI:

- WebKit: `QA_ENGINE=webkit bunx playwright test --config playwright.device.config.ts`
- Mobile performance in the lab: `PERF_OUTPUT=/tmp/perf.json node scripts/mobile-performance.cjs`
- The beginner flow on a fork of Sepolia: `bun run v2:fork-web --chain 11155111 --out <new folder>`, then `bun run v2:fork-e2e` (its header lists the arguments)
- Halmos: needs `FOUNDRY_DYNAMIC_TEST_LINKING=false`, a separate `out` folder and `--solver z3`

## Local chain

```bash
anvil                                          # terminal 1
cd contracts                                   # terminal 2
export PRIVATE_KEY="<development key printed by anvil>"
export REVIEWER_ADDRESS="<another anvil account>"
export EXPECTED_CHAIN_ID=31337
forge script script/DeployTrustLaunch.s.sol:DeployTrustLaunch --rpc-url http://127.0.0.1:8545 --broadcast
bun script/export-deployment.ts --network anvil --chain-id 31337
bun script/smoke-anvil.ts
```

This runs the original single-escrow sample through both milestones. `bun run smoke:registry-anvil` in `frontend` does the same through the registry. Never use a real key here.

To point the Full DApp at Anvil, copy `frontend/.env.example` to `.env.local` and set `VITE_ONCHAIN_CHAIN_ID=31337`, `VITE_SEPOLIA_RPC_URL` and the registry address. Production builds ignore these settings. Never put a secret in a variable that starts with `VITE_`, because it ends up in the browser.

## Reading the chain

The website reads Sepolia through public endpoints without keys: PublicNode, Tenderly, dRPC.

`/historical/sepolia-v1.json` is a snapshot of past activity, used only for display. `bun run snapshot:generate` rebuilds it from chain events and `bun run snapshot:verify` checks it again. Add `:v2` for the v2 file.

The indexer is optional and local:

```bash
export INDEX_RPC_URL=… INDEX_CHAIN_ID=11155111 INDEX_REGISTRY_ADDRESS=… INDEX_DEPLOYMENT_BLOCK=… INDEX_DB_PATH=./index.sqlite
bun run reindex:registry      # once
bun run index:watch           # keep following; stops on a reorg
bun run serve:indexer         # read-only API on localhost, INDEX_API_PORT defaults to 8787
```

Set `INDEXER_API_TARGET=http://127.0.0.1:8787` for the dev server to use it. `METADATA_DIR` turns on local metadata uploads and works on Anvil only.

## Deployment records

`contracts/deployments` holds the inputs and results of each deployment.

| Path | Meaning |
|---|---|
| `11155111/v2.json`, `11155111/abi/` | v2 addresses and ABIs, written from confirmed receipts |
| `11155111/v2-demo.json` | The demo project and its transactions |
| `chains.json` | Input: RPC pair, funding token, wallets and fee limits per chain |
| `v2-bytecode.json` | Input: reviewed initcode hashes, compared by `bun run check:v2-bytecode` |
| `demo-v2/` | Input: the demo project. The bytes in `demo-v2/pin/` are hashed on chain, so never edit them. `python3 scripts/verify_demo_pins.py` checks them |
| `verify-v1.json` | Input: v1 contracts for source verification |
| `index.json` | Which manifest is current for each chain |
| `sepolia/` | The v1 record. Never rewritten |

Commands for a new deployment and their rules are in the [v2 specification](./V2_SPEC.vi.md) §5.5 and §5.6 (Vietnamese). A person signs in their own wallet. No script holds a key.

## Text and languages

Every sentence a user can see or hear exists in Vietnamese and English, in `frontend/src/i18n/messages/<bundle>/<file>.vi.ts` and `.en.ts` (`.tsx` when it contains markup). The English file has the type of the Vietnamese one, so a missing key fails `bun run lint`.

- **Bundles:** `core`, `sepolia`, `lab`, `research` and `full`. A page names the bundles it needs in `lazyPage([...])`; only the active language is downloaded. The public build leaves `full` out.
- **Whole sentences.** A value goes in through a function (`amount => \`You get ${amount} back.\``), never by gluing pieces together.
- **Order of choice:** `?lang=en` or `?lang=vi`, then the saved choice, then the browser language (Vietnamese for `vi`, English for everything else). `EN` / `VI` in the header switches without leaving the page or losing typed text.
- **Amounts.** `1.000` is a thousand in Vietnamese and one in English. The beginner forms accept an amount only when both readers would see the same number (`1000`, `12.5`, `12,5`, `1.000,50`) and refuse `1.000` and `1,000` with an explanation. Expert forms accept only plain digits with a dot. A switch of language never changes the value. Tests: `src/i18n/moneyInputs.test.tsx`.
- **Data has no language.** Hashes, evidence files, call data and stored project text must not depend on the active language. Text from the chain is shown as written, inside an element with its own `lang`.
- **Checks:** `src/i18n/dictionaries.test.ts` compares the two sides; `browser/english-website.e2e.ts` and `browser/english-dapp.e2e.ts` open every page in English and fail on any Vietnamese left. `src/preflight` is an internal tool and stays Vietnamese.

## CI

`.github/workflows/ci.yml` runs on every pull request. The frontend work is split into jobs that run side by side: checks and unit tests, the public website (4 parts), the Full DApp (3 parts) and the suites that need a local chain. The job named `frontend` passes only when all of them pass. The v3 contracts have two jobs, `contracts-v3` (format, sizes, tests) and `contracts-v3-coverage`. All GitHub Actions are pinned to a commit hash; keep it that way when updating them.

## Release and rollback

The version applies to the whole repository. The rules are at the top of [CHANGELOG](../CHANGELOG.md). Only the owner creates tags and GitHub Releases, and a published version is never edited.

1. Record changes under `Unreleased` as you work.
2. For a release, move them under the new number, update `version` in `frontend/package.json` and add `docs/releases/vX.Y.Z.md`.
3. Merge the pull request with a merge commit, because documents refer to individual commits.
4. The owner tags the merge commit.

**Publishing.** Cloudflare Pages builds every pushed branch as a preview. **A merge to `main` deploys [trustlaunch.pages.dev](https://trustlaunch.pages.dev/) automatically.** The build command is `bun install --frozen-lockfile && bun run build:publication` in `frontend`, output `dist`. To merge without deploying, start the title of the merge commit with `[CF-Pages-Skip]`. Cloudflare looks for that text anywhere in the message, so do not write it in a commit message for any other reason.

After a merge, check three things: the "Cloudflare Pages" check on the merge commit, `https://trustlaunch.pages.dev/publication.json`, and

```bash
bun run verify:deeplinks-live https://trustlaunch.pages.dev
TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev bun run test:publication-browser
```

**Rolling back.** In the Cloudflare dashboard, open the last good deployment and choose "Rollback to this deployment". Or check out a good commit in a clean worktree, run `bun run build:publication`, and publish it:

```bash
npx wrangler pages deploy dist --project-name trustlaunch --branch main --commit-hash <SHA> --commit-message "<message>"
```

Then run the checks above. Neither way has been used in a real incident yet. A rollback changes the website only, never the contracts.
