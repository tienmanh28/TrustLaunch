# Project B financial E2E — faucet receipt checkpoint

**ON-CHAIN/INDEXER/A+B BROWSER PASS; approve transaction PENDING.** User reports signing **one** faucet transaction and no approve/contribute. [Project B browser Reload](./PHASE2_PROJECT_B_POST_FAUCET_BROWSER_AND_APPROVE_PREP_2026-09-28.vi.md) at block `11795520` matches RPC. Full hash found by scanning `FaucetClaimed` logs for reviewer after pre-faucet baseline:

`0x519075d0e2728976650c0d4500dce2668e150542c5227ad82db28e3c99d09c9e`

At Sepolia block `11795421`, receipt `status=success`. Outer sender is reviewer smart account `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`, nonce `7`, value `0`, outer `to=0xdB9B1e94b5B69dF7E401dDbEDE43491141047db3` (smart-account executor). The transaction calldata contains MockUSDC address `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` and selector `0xde5f72fd` for `faucet()`. This calldata check plus the token's receipt logs supports the intended **inner faucet call**; it is not a full smart-wallet trace. Two MockUSDC logs at indices 51/52 are `Transfer(0x0, reviewer, 1,000,000,000)` and `FaucetClaimed(reviewer, 1,000,000,000)` raw units. No approve/contribute log was found in this token receipt set. Gas used `219,798`, effective gas price `2,587,332,126 wei`, paid `568,690,426,630,548 wei` (`0.000568690426630548 ETH`), matching reviewer ETH delta.

The [pre-faucet fixed-block baseline](./evidence/phase2-sepolia-b/pre-faucet-rpc-baseline-final-2026-09-28.json) at `11795393` and [post-faucet RPC snapshot](./evidence/phase2-sepolia-b/post-faucet-rpc-snapshot-2026-09-28.json) at `11795433` show:

| Getter/accounting | Before | After | Check |
| --- | ---: | ---: | --- |
| Reviewer MockUSDC | 0 | `1,000,000,000` raw / 1.000 mUSDC | PASS +1.000 |
| Reviewer ETH | `0.053659573705840619` | `0.053090883279210071` | PASS gas delta |
| Reviewer latest/pending nonce | 7/7 | 8/8 | PASS one outer transaction |
| `faucetMinted` | 0 | `1,000,000,000` raw | PASS |
| `lastFaucetAt` | 0 | `1790537244` | PASS; cooldown now active until `1790623644` |
| Reviewer allowance to B | 0 | 0 | PASS; faucet did not approve |
| Reviewer contribution B | 0 | 0 | PASS |
| Escrow B token / contributed | 0 / 0 | 0 / 0 | PASS |
| B state/credit/withdraw/refund | Funding / all 0 | identical | PASS |
| Project A immutable/state/accounting snapshot | Funding / all 0, Pending 400/600 | **row-for-row identical** | PASS isolation on-chain |

Local Sepolia indexer reindexed through block `11795433`: `projects=2`, `activity=2`, unchanged. This is correct because faucet logs are emitted by **MockUSDC**, while the indexer projects Registry/escrow events. It does not imply the token event is missing; receipt is the token-event source.

**Browser gate completed later:** B browser Reload/read-from-chain block `11795520` PASS: reviewer 1.000 mUSDC, allowance/contribution 0, Funding/0, credit/refund 0. User then sent Project A Reload/read-from-chain at block `11795533`: escrow A `0x07A301…EcFdaB` still Funding/0, credit/refund/allowance/contribution 0. A screenshot does not show Project ID; Registry RPC maps the shown escrow to A. [Final read-only Approve gate](./PHASE2_PROJECT_B_APPROVE_SIGNING_GATE_2026-09-28.vi.md) reconfirms A/B state and opens one Approve only. Do not click Faucet again; cooldown active and receipt already success. No transaction was sent by agent. Phase 2 remains open.
