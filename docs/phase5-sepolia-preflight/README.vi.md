# P5-10 — Sepolia sandbox engineering readiness

**LIVE EXECUTION BLOCKED. Phase5 chưa PASS.** Contract source base `39781ebcc048ac84c2a64f0494ed6f9a993406d6`; existing Draft PR#7 retained with6/6 CI PASS at that exact base. New preflight checkpoint has separate local validation; no remote CI claim until pushed and completed. Portfolio v1.0.0/main/production and original Anvil implementation remain preserved.

Owner master task approves sandbox scope, fixtures, relative schedule, PublicNode/Tenderly read-only candidates and loopback origin candidate. See `OWNER-DECISION.proposed.vi.md`. This does **not** approve the final manifest, wallet assignments, gas spending, signing or deployment. P5-01 production economics/policy remain PARTIAL; FULL Phase3/4/G1/G7/advanced recovery unresolved; PROD-REPUTATION-001 OPEN. No production financial security certification. **P509-03 LOW residual remains:** existing journals/in-flight guards do not coordinate multiple tabs/processes; duplicate prompts/reverted gas remain possible. No cross-tab locking is added or risk acceptance invented; review before any wallet-write enablement. Corpus/throughput and persistent proposal projections are not production-ready.

## Separate profile and local frontend/API

`phase5-sepolia-readiness` explicitly targets11155111, requires opt-in, exact contract-source SHA, exact raw-file manifest SHA256, reviewed provider order/URLs and origin `http://127.0.0.1:4337`. Missing/invalid input fails closed. All signing/execution flags remain false. No wallet transport/client, injected-provider access, raw RPC forwarding, transaction builder, signer, nonce consumption, automatic retry or fallback. CLI production runtime is denied before network activity.

`serve-phase5-sepolia.ts` serves a **dedicated development-only read-only readiness frontend**, separate from the released site and existing Anvil Full DApp. It binds only127.0.0.1:4337; checks exact Host/Origin, blocks cross-site requests, unknown routes/queries and non-GET methods; uses no-store/CSP with a static script hash. Browser load/health never requests a wallet or upstream RPC. Explicit events button can request canonical observation, with503 until real deployment evidence exists. No legacy funding/review/payout/refund or wallet UI is exposed here. Existing Anvil routes/gateways/indexer remain31337-only and unchanged. Future Sepolia wallet-write Full DApp integration needs a separate transaction gate; no chain flag substitution.

Read-only API:

- `/api/phase5/health`: pinned manifest readiness, explicitly NOT live verification.
- `/api/phase5/events`: independently decoded canonical events on both providers; bounded2000-block window, <=1000logs/contract, pinned hash/reorg recheck, verified ABI/runtime/immutable witnesses; namespace `sepolia/11155111/<manifestSHA256>` separate from Anvil. Reconciles known-actor Timelock roles/bootstrap bindings with pinned eth_call. No persistent DB/cached-current claim, proposal-state projection or finalized claim. Unknown-role exclusion additionally requires full role-event history; local role checks alone do not prove it.

From frontend, first review SHA256 of the exact manifest; do not accept an unreviewed digest merely because it validates:

```sh
bun scripts/verify-phase5-package.ts ../docs/phase5-sepolia-preflight/MANIFEST.proposed.json <reviewed-sha256>
bun scripts/preflight-phase5-sepolia.ts --opt-in --profile phase5-sepolia-readiness --chain-id 11155111 --candidate-sha 39781ebcc048ac84c2a64f0494ed6f9a993406d6 --manifest ../docs/phase5-sepolia-preflight/MANIFEST.proposed.json --manifest-sha256 <reviewed-sha256> --origin http://127.0.0.1:4337
```

Add `--read-network` only for explicit read-only RPC/historical-anchor/fee observations. Never prints credentials. To serve local readiness:

```sh
P510_OPT_IN=1 P510_PROFILE=phase5-sepolia-readiness P510_MANIFEST=../docs/phase5-sepolia-preflight/MANIFEST.proposed.json P510_MANIFEST_SHA256=<reviewed-sha256> bun scripts/serve-phase5-sepolia.ts
```

`P510_EVENTS_FROM` is an explicit decimal block for a future event scan; no events are automatically requested. Actual contracts/wallets/deployment blocks/immutable binding witnesses remain null, so live governance acceptance is unavailable. Ctrl-C stops the local server. Never serve this through public tunnels, production hosting or a public bind.

## Unsigned deployment architecture / provenance

`MANIFEST.proposed.json` retains8 contract source/ABI/creation/normalized-runtime hashes and immutable reference groups, actual compiler0.8.30/optimizer200/Prague/ipfs, Forge1.8.4/OZ5.7.0. `verify-phase5-package.ts` compares retained compiled artifacts and source bytes, compiler settings, constructor arity and expected event names. Local template verification is **not** on-chain ABI/runtime/immutable acceptance. Exact addresses, creation blocks/transaction hashes, final constructor timestamps and immutable words stay null.

Five external deployment transactions: ProjectToken → ProjectVestingVault → GovernanceVotesFixture → ProtocolGovernor → SandboxGovernanceBootstrap. Exact approve/fund occurs after vault verification and before funding cutoff. Bootstrap atomically creates TimelockController→SandboxGovernanceConfig→TimelockedProtocolGovernor, grants/verifies roles, renounces admin and verifies again; these children/roles are not separate external transactions. Child addresses must come from actual bootstrap getters/event/receipt, never guesses. Deployment packet is a non-executable dependency/constructor blueprint with transaction=null until actual wallets/window/nonce/fees/final manifest are reviewed.

Fixture constructors: `ProjectToken("P510 Test Project","CLM",10000e18,D)`; vault `(token,B,1000e18,start,cliff,end)`; TESTVOTE holdersD/V and600e18/400e18; governors delay1/period20/threshold1e18/quorum4%; bootstrap additionally minDelay3600s. Only one immutable config target/36-byte setDisplayPageSize30/value0 action is allowed, bounds1–100. Final roles: Governor-only PROPOSER/EXECUTOR/CANCELLER; Timelock-only DEFAULT_ADMIN; no D/B/V/bootstrap/zero roles and no Governor admin. No mint/confiscation/revocation/escrow access/allowance manipulation added. Contract sources remain unchanged.

## Schedule, wallets, RPC and budget

Relative schedule is approved **for planning only**: funding cutoffT0+3h,start+4h,cliff+5h,end+8h,reconciliation+9h. T0 only after wallets/RPC/final manifest/budget/window approval. All UTC/ICT/ABI timestamps remain null. Old unapproved Nov6 draft is retired and retained in historical evidence. Missed/inadequate funding window requires STOP and revised Owner-approved schedule; no automatic retiming or live time-warp. At exact cliff250CLM vests, at end total1000CLM; local warp proves arithmetic only.

D/B/V and optionalK remain PENDING. Address-only format/separation helpers do not prove ownership, wallet session chain, pending status, balance or test-only custody. Do not reuse legacy financial actors. B needs no ETH to receive a permissionless claim; signing wallets need approved gas budgets.

Approved read-only pair: PublicNode/Allnodes and Tenderly, no substitution. Fresh sample on05/11/2026 16:38UTC verified chain11155111/common block12070717/hash `0xf7360b79bbadcd185bfe1174707d41a7d834eb471b1a21aef0f07df6558ebd69`, plus historical block12070535/hash `0x60a79b7123c3d7f8d34138ff1b11bbb69fecb14928825dd649cd0d62ff8bc152`. Freshness9s for fee snapshot;32 read requests, no finality claim. Zero-sentinel getCode only checks RPC capability, never deployed-contract proof. Operator independence is not a cryptographic quorum guarantee. Historical Alchemy public-demo HTTP429 shows rate limiting at the recorded time, not permanent outage; no current Alchemy claim is needed or made.

Budget18tx:9 setup Anvil measured13,993,257gas;9 lifecycle engineering envelopes2,450,000gas; estimated16,443,257total; proposed20% gas margin→19,731,911; proposed10%reserve. Fresh dual-RPC sample baseFee18wei/tip3wei → planning formula2×base+maxTip=39wei. Cost under estimated gas limits769,544,529wei; with proposed reserve846,498,982wei. **Planning sample only**, not executable estimate, approved cap, future fee guarantee or actual spend. All finalQuote/per-tx/per-wallet/total approved fields remain null. Exact payloads need fresh two-RPC estimates/fees, block gas limit and balance/nonce checks plus Owner caps. `enforceBudget` rejects missing caps/overruns/nonzero native value and never enables signing.

## Local verification / remote gate

One focused local in-process Foundry dry run uses the exact approved test economics/settings, local-only addresses/times: exact funding,250+750CLM claims,600/400 votes/quorum40,queue/3600s wait/execute20→30,role handover and rejected financial/self-admin targets. No Sepolia transaction, private key or signed local transaction is involved. Test fixture addresses are not live assignments. Existing P5-02–09 suites are not rerun.

Final local checkpoint:86 targeted preflight tests PASS; app/scripts typechecks PASS;8 source/ABI/creation/runtime/immutable-reference/compiler/constructor descriptors verified offline; focused Foundry dry run1 PASS; formatting/build PASS using CI-pinned Forge1.8.4; loopback browser/API21 checks PASS with0 wallet calls/0 external browser requests. Public31-file output matches baseline byte-for-byte. Initial local Forge1.7.1 formatting disagreement on an unchanged historical test was resolved by using the pinned toolchain, without changing that test. Build retains existing project lint/chunk warnings and the local signature-cache filesystem warning; no security certification is implied. CI adds readiness-script typechecking and preserves all existing coverage.

**Remote push gate VERIFIED after credential refresh:** initial Cloudflare GET returned HTTP401; the existing Wrangler read-only identity command refreshed its session noninteractively, then authenticated GET succeeded. No project settings changed. Current project remains main/rootfrontend/outputdist; build is `bun install --frozen-lockfile && bun run build && bun run check:public-runtime`, hence Public only. Canonical production deployment remains71f47af5-e415-4e9f-b462-6e9cc30e59d3 at release4f451b6. Cloudflare's [documented GitHub skip rule](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message) and actual skipped records at39781ebc/1fa39b6a confirm `[CF-Pages-Skip]` prefix behavior. Every new checkpoint subject uses that prefix; do not replace it with a PR title-only assumption. Safe push/new Draft PR are authorized only after these checks; remote CI results must be reported from exact new HEAD, never inferred from base CI.

Owner handoff: public wallet addresses/ownership/test-only confirmation, final manifest and immutable witnesses, exact UTC/ICT window, live gas/signing ceilings, wallet-write enablement, individual transactions. Cloudflare read authentication has been restored without configuration mutation. Stop before live funding/signing/deployment; Phase5 is not PASS.
