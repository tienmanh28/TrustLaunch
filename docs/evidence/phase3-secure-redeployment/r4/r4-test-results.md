# R4 verification results

SOURCE HEAD: `a5e7f7c043323d7757306da52d6c8a6842125706` (R4 changes uncommitted).

| Check | Command / evidence | Result |
|---|---|---|
| Frontend | `cd frontend && bun run test` / frontend-tests.txt | 426 PASS, 0 failed, 43 files |
| Indexer | `cd frontend && bun run test:indexer` / indexer-tests.txt | 7 PASS, 0 failed, 2 files, 25 assertions |
| Contracts | `cd contracts && forge test` / contract-tests.txt | 129 PASS, 0 failed, 12 suites |
| Typecheck | `cd frontend && bunx tsc --noEmit` / typecheck.txt | PASS (exit 0; empty success output) |
| Lint | `cd frontend && bun run lint` / lint.txt | PASS; repository lint script is TypeScript, no separate ESLint script |
| Build | `cd frontend && bun run build` / build.txt | PASS; local production-shaped artifact only, not deployed |
| Diff | `git diff --check` / git-diff-check.txt | PASS (exit 0; empty success output) |
| ABI | `cd frontend && bun scripts/r4-readonly.ts` / r4-abi-verification.json | All frontend function/event/error signatures, output shapes and indexed flags match current compiled contracts |
| RPC | r4-new-stack-readback.json / r4-old-stack-readback.json | Pinned live Sepolia block, bindings PASS; NEW 0 projects, OLD 4; zero new accounting |
| Create preview | `cd frontend && bun scripts/r4-create-preview.ts` | NEW Registry, NEW Coordinator, one milestone, 20 mUSDC, encode/decode PASS; never submitted |
| Browser | `cd frontend && LD_LIBRARY_PATH=/tmp/trustlaunch-project-c-browser/libs/usr/lib/x86_64-linux-gnu node scripts/r4-browser-readonly.cjs` | 16 checks PASS, 1440×1000 desktop and 390×844 mobile; horizontal overflow assertion PASS |

Browser used the R4 Vite instance on port 3001; an existing process already occupied port 3000 and was left alone. Routes: projects, create, reviewer, portfolio, and A/B/C/D qualified historical details. Screenshots are stored beside this file. No real wallet was attached. Wallet unit simulation covers Sepolia creator, Sepolia reviewer, chain 1 and disconnected account, permitting only eth_chainId/eth_accounts. Existing gateway transaction tests use mocks; no actual signing or chain mutation occurred. Remediated activation UI tests cover acknowledged=true/false/read failure, and execute was never called.

Chromium and Playwright were already available in /tmp; existing temporary dependency libraries were used. RPC/server/browser execution required sandbox network/port access and succeeded through automatic review. No approval rejection remains. Historical legacy controls were checked within the legacy section; normal site header controls are outside that section.

Indexer readiness is configuration + store isolation + local tests. A full Sepolia replay was not run, and current Registry/escrow indexer does not materialize Coordinator/Staking events. Their address/start-block metadata is prepared for separate projection. This is not hosted-indexer acceptance.

Production HIGH-2 remains OPEN: production uses the old tracked Registry manifest; local .env overrides alone cannot migrate it. The local production-shaped build fails closed on remediated Phase 3 addresses paired with that old Registry. Production bundle old Registry occurrences are intentionally classified as stale production assumptions, never claimed remediated. Full-system audit remains BLOCKED; HIGH-1 end-to-end acceptance is still pending. No D2 created; no allowance, enrollment, funding, activation, faucet, stake, invite, revocation, deployment or push.

Next safe action: prepare an offline D2 parameter/metadata/acceptance review package; do not sign or submit.
