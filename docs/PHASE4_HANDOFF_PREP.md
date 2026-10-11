# Phase 4 Handoff Preparation

Prepared 2026-10-09; waiting-window update 2026-10-11. Phase4 implementation is not started or authorized. Full Phase3 live failure acceptance remains pending; [final acceptance template](PHASE3_FINAL_ACCEPTANCE_TEMPLATE.md) must be completed first.

Historical production checkpoint recorded 2026-10-09 (not re-certified by this waiting-window task): https://trustlaunch.pages.dev; source `37342be09740e819be7f5ffd1d6ce5a82e370533`; deployment `090ba00a-3655-4c71-9a67-2e622603f337`. Wallet/session and canonical financial-history production acceptance PASS. P0/P1/P2=0/0/0; P3=2. At that historical checkpoint D2-M was attempt1/Accepted with100locked and deadline1791674844. Current D2-M checkpoint is accepted attempt2 with deadline1791849696; see the update below. Future timeout settlement is not implied by current production PASS.

Phase3 guarantees supported by existing tests/accepted flows: authenticated project/escrow bindings; consent-based reviewer assignment;100fixed collateral; current stake/capacity rechecked at acceptance; single settlement;10inactivity slash with Creator pull credit; two-attempt retry boundary; isolated20reviewer budget per one-milestone project; pull reward/refund accounting; event/state consistency. Current D2 successful lifecycle and production history/session gates are live-verified. The complete accepted two-timeout failure path is locally tested and prepared, awaiting real deadlines and final evidence.

Dependencies: ProjectRegistry for immutable project/escrow/creator bindings; MilestoneEscrow for funding/evidence/deadlines/retry/refunds; ReviewCoordinator for enrollment/proposals/review IDs/budget/settlement; ReviewerStaking for principal/pending/locks/capacity/slash credits; six-decimal MockUSDC. Frontend gateways, chain/domain verification, session invalidation and canonical financial-history panels are the client trust boundary. Indexer projections assist reads and never authorize execution.

Do not regress:

- Permission checks, exact deadlines (`decision<=deadline`, `timeout>deadline`), retry window and absence of a separate retry transaction.
- Current collateral/budget checks, atomic settlement, no double claims and token conservation.
- Creator-only proposal/evidence calls and named-Reviewer-only acceptance/decision.
- Reload/account/chain/disconnect invalidation, auto-discovery, stale-response rejection and deep links.
- Canonical finalized history continuation, stable IDs/order/deduplication, explicit scan errors, and wallet-global claim labels without invented project allocation.
- Public runtime independence from localhost/Anvil, private signing keys and server pinning credentials.

Limitations/security assumptions: Sepolia mock token/faucet provides no real economic security; Sybil/collusion/research quality is outside on-chain verification. Immutable contracts have no admin rescue. Keeper liveness and RPC availability/completeness/canonical finality matter; bounded scans/snapshot maintenance and indexer checkpoints can miss data if treated as stronger evidence than canonical reads. Global RewardPaid/SlashCreditClaimed lack project IDs; infer origins only from supported events and distinguish credit from payout. Optional IPFS metadata may fail CORS; content bytes must match on-chain hashes and pin retention is not guaranteed. Separate preparation, simulation and fresh human signing authorization; never automate timeouts because host time elapsed.

Backlog: known P3 responsive overflow and unlabeled activity filters. [Guided beginner UX backlog](GUIDED_UX_BEGINNER_MODE_BACKLOG.md): Creator wizard, role explanations, money/refund/stake/slash/deadline guidance and advanced disclosures. No redesign, dependency upgrade, new contract feature or architecture change is part of this handoff preparation.

Before Phase4 starts: complete live D2-M final acceptance, verify all required regressions and economics, record exact production/source identity, retain P3 backlog, decide data/finality/pinning assumptions, and obtain the next task's explicit scope.

## Waiting-window handoff update — 2026-10-11

Handoff preparation READY; implementation NOT STARTED. Reviewed this existing handoff and the supplied Phase4 architecture. Do not derive Phase4 permission from preparation or a local test. Phase3 final live acceptance, final re-audit and final audited source freeze remain PENDING.

### Required source identity

**Exact final audited Phase3 SHA: PENDING, not yet available.** It must be the commit accepted after live D2-M timeout2/reconciliation and the full final audit. Neither main's current `a5e7f7c043323d7757306da52d6c8a6842125706` nor a reviewer-only UI fix commit is that final audited SHA. Final handoff must record a clean reproducible tree (or every explicitly audited artifact/source delta), test logs, dependency lockfiles, compiler settings, deployment manifests and production build/config identity against that exact SHA. Resolve worktree divergence intentionally; do not overwrite pending main protocol/UI work.

### Dependency checklist

- [ ] Completed [Phase3 re-audit](PHASE3_FINAL_REAUDIT_CHECKLIST.md) and final acceptance report, including actual timeout2 receipt, strict time boundary, exact economics and separately documented remaining/verified claims.
- [ ] Accepted original D2 and D2-L regression evidence; Phase1/2 compatibility, permanent earned-allocation semantics and refund rounding tests.
- [ ] Exact final source SHA and reviewers' findings closed; final learning answers and understanding questions completed after acceptance.
- [ ] Runtime/source/artifact comparisons and immutable bindings for Registry, Escrow, Coordinator, Staking and six-decimal token; serialized ABI, Solidity compiler/optimizer/EVM configuration and artifact hashes frozen.
- [ ] Frontend domain/wallet/preflight/session/pinned-RPC semantics and explicit independent history degradation; indexer canonical schema, deployment range, historical snapshot digest/cutoff/policy and production config frozen. Indexer does not authorize transactions.
- [ ] Documented limitations: mock asset, off-chain research judgments, RPC/history/pin liveness, immutable deployment recovery, global claim attribution and any remaining frontend backlog.
- [ ] New implementation scope separately authorized. No Phase4 contracts, deployment, project migration or new live transaction in this preparation.

### Contract and configuration inputs to freeze

Consume audited `contracts/src/{ProjectRegistry,MilestoneEscrow,ReviewCoordinator,ReviewerStaking}.sol`, token/interfaces/libraries, relevant tests, `contracts/out` ABIs/runtime/metadata/immutableReferences, deployment/export/preflight scripts and manifests. Preserve frontend ABI/config/gateways/reviewPolicy/reviewModel, RPC transport, evidence-byte verification, wallet/session and read-only acceptance tools. Use each deployed project's version/bindings to choose its interface; never silently route a v1 project into v2.

Current v1 reference values (refresh and freeze at final audit):

| Value | Current reference |
| --- | --- |
| Network / chainId | Sepolia / 11155111 |
| MockUSDC / decimals | 0xB6e887c91aEE5bF543545ccdF2Df717844ECd609 / 6 |
| Registry / deployment block | 0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547 / 11852376 |
| Coordinator / deployment block | 0x7526bDd1F33f98fb30FA60eaeA404A2023713555 / 11852524 |
| Staking / deployment block | 0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318 / 11852524 |
| D2-M escrow | 0xebc61474A89301946C830dC016c228a406515bD9 |
| Bond / minimum stake / inactivity slash | 100 / 100 / 10 mUSDC |
| Reward per review / two-attempt budget | 10 / 20 mUSDC per one-milestone project |
| Review / retry period | 172800 / 172800 seconds |
| Acceptance timeout / minimum remaining review time | 86400 / 86400 seconds |
| Stake withdrawal delay / concurrent-review cap | 172800 seconds / 4 |
| Public RPC pool | Publicnode then existing Tenderly public fallback |
| v1 policyHash | 0x32d45fdcb494c383545091d3033e080e43784da4d665edf7310dff2db4b3f6ac |
| Deployment manifest | frontend/src/blockchain/phase3Deployment.json, phase3-post-high1 |
| D2-M attempt2 deadline | 1791849696; timeout strictly greater |

Record actual policyHash, bytecode hashes, artifact digests, registry/token identity, deployment tx hashes, gateway config and snapshot provenance in the final freeze manifest; the [waiting-window evidence](evidence/phase3-waiting-window-2026-10-11/) is a preparation snapshot and must be refreshed. Freeze no secrets. v2 addresses and new policyHash are PENDING; they must not replace these v1 bindings.

### Preserved Phase4 architecture

Use **v2 contracts for new projects**; v1 Phase3 semantics remain permanent. A provisional decision opens a challenge window with an optional dispute and delayed final settlement. Creator receives no disputed allocation before final settlement; reviewer collateral remains locked until it. Challenge bond is fixed by the v2 design, with its exact amount still a design/deployment input to decide and freeze later, not invented here.

Resolver path: immutable primary 2-of-3 → its timeout → immutable backup 2-of-3 → its timeout/deterministic fallback. Exact member addresses, timeouts, challenge duration, fault predicates and fallback rule must be specified/tested/frozen before v2 deployment. They are PENDING, not mutable rescue knobs inferred from Phase3. Subjective overturn does not automatically slash; objective/provable faults may slash under defined predicates. Rejection1 permits retry2; rejection2 makes the project Refundable; challenge itself consumes no retry. Keep custody/conservation and permanently earned v1 allocations intact.

Documentation inputs: completed Phase3 final acceptance and re-audit, timeout2 receipt and reconciliation reports, evidence/CID readback, reviewer-history recovery report/commit, wallet/session acceptance, learning comprehension section, exact source/deployment freeze and accepted limitations. This handoff prepares those dependencies; it does not assert they are all already complete.
