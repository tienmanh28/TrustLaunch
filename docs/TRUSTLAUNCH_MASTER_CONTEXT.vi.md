# TrustLaunch — MASTER CONTEXT

**Last updated:** 2026-10-06, Asia/Saigon. **Last audited HEAD:** `f1827f9787bda60a2731604ac13f5d201af0f5ad` + existing dirty worktree (see audit). **Current gate: AUDIT HOLD — DO NOT CONTINUE GATE 4C.** Không nhớ chat cũ để suy diễn permission. Đây là index context, không thay source/receipt/live read mới.

## 1. Identity / architecture / repo

TrustLaunch — Verifiable Milestone Funding & Research Launchpad; project học thực chiến và Blockchain Developer portfolio. Token **MockUSDC testnet**, decimals6, không real-value USDC. Registry tạo một immutable MilestoneEscrow/project. Phase2 reviewer EOA. Phase3 new projects chọn Coordinator làm immutable reviewer; Coordinator quản lý reviewer consent/reward, tạo staking child immutable. Không proxy/admin setter để retrofit A/B/C.

```mermaid
flowchart LR
    UI[React Sepolia routes] --> RPC[Authoritative RPC reads]
    UI --> W[Selected EIP1193 / EIP6963 wallet]
    W --> REG[ProjectRegistry factory]
    REG --> ESC[One MilestoneEscrow per project]
    W --> CO[ReviewCoordinator]
    CO --> ESC
    CO --> ST[ReviewerStaking child]
    ESC --> TOKEN[MockUSDC]
    CO --> TOKEN
    ST --> TOKEN
    LOG[Registry / escrow logs] --> IDX[Bun SQLite local indexer]
    UI --> SNAP[Verified historical static snapshot]
```

`contracts/src/test/script/deployments`; `frontend/src/blockchain`, `features/reviewer`, `pages`, `indexer`; `frontend/scripts`, `cloudflare/pinning`; `docs/evidence`; `.github/workflows/ci.yml`. Không root scripts/indexer dirs. Demo mocks/pages tách Sepolia. `frontend/poc/` experimental, không production authority.

## 2. Phases / accepted baseline

Phase1 PASS 2026-09-27; Phase2 CLOSED/PASS 2026-10-05. Tag **phase2-complete-2026-10-05**, checkpoint `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`; ProjectC final acceptance PASS. Historical deployment baseline: Registry/Escrow/MockUSDC unchanged versus Phase2 checkpoint. HIGH-1 local remediation changes Escrow/Coordinator source; Sepolia runtime remains historical.

Phase3 IN PROGRESS: core contracts implemented, frontend steps implemented/tested locally, deployed Coordinator/child and gates1–3 accepted historically; Gate4A/B public writes completed; **4C prepared/simulated but NOT public executed**. Audit hold replaces prior READY FOR SIGNING wording. Gate4D/E and Gate5 NOT executed. Phase4+ roadmap components remain planned; objective accepted-review inactivity slash already Phase3 per ADR, not proof all Phase4 economics implemented. NFT credentials, signatures beyond normal wallet transaction signing, governance, vesting/research advanced modules have no accepted final implementation here.

Important history: staking395c713/ce32a1e; Coordinator a6b0d053a5a12c9cc29a934af9284579f5c87be6; core security c6be4339732406b90a9155692d8648aacafe28e3; frontend readiness2640b586baf1bfa690667f853dd666bb2c85f260; current HEAD gate3 closure f1827f9. Historical PASS counts do not override fresh logs.

## 3. Canonical Sepolia contracts

Chain **11155111**; public RPC pool in config/rpcTransport, no secret endpoint in context. Creator/deployer **`0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`**; legacy reviewer **`0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`**.

| Contract | Address |
|---|---|
| ProjectRegistry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` |
| ReviewCoordinator | `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF` |
| ReviewerStaking | `0x6308117261a2c2fe9229d5203a186a8dd1f70926` |

Coordinator deployment tx `0xe183954520614ebcea9a29327cc2c0869e1de4835742fd5c04a61255c36be4dd`, block11850586 (historical Gate2). Registry/token reused, child created by Coordinator constructor. Fresh audit block **11852100**, hash `0x8c5fe5e936596c2b4071efe16cafc75fefcd4232db64874aa5f45d3cdd8afd2e` confirms binding getters and source runtime match outside compiler immutable references for all four plus D escrow. Never assume older block is fresh signing authorization.

## 4. Canonical projects / important transactions

| Project | ID | Escrow | Fresh audit state |
|---|---|---|---|
| A | `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b` | `0x07A301D4337da801B9FefC8f5c3249b009EcFdaB` | Funding; Coordinator enrollment absent |
| B | `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435` | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` | Completed; Coordinator enrollment absent |
| C | `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4` | `0xD586d3eE4DeC178798f142A7f902121E3a6A933e` | Funding; Coordinator enrollment absent |
| D | `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9` | `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848` | Funding; Coordinator enrollment absent |

C creation tx `0x1be17b46b98350244d704f1976744e234ea1d1218b4068201e2d9173205a5dd8`, block11845451; canonical final creation, historical phase2 acceptance.

D title **TrustLaunch Phase 3 Sepolia D**, slug **phase3-sepolia-d**; metadata `ipfs://bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu`; goal **1 mUSDC /1000000 raw**, exactly1 milestone allocation1. Funding deadline1791843120 (2026-10-13 05:12 UTC+07); submission1792447920 (2026-10-20 05:12 UTC+07). Review/retry172800s. Reviewer Coordinator. Budget20 /20000000 raw.

Gate4A creation tx `0x2c9b6996a8af8f8b9656dd850f1ed5a2cb3f52d7dfb2a3ceb5e0e973dfe8b3d1`, block11851922 SUCCESS; Registry3→4. Gate4B token approval tx `0xdfc408ea9bcadd01fe8665f477e3d2f71c9e47cdf1a968d0af9b8adc1ec7f9ef`, block11852018 SUCCESS, spender Coordinator, exact20. Approval alone no transfer. Fresh audit Creator1900 mUSDC, allowance20; D Funding/Pending, contribution0, escrow token0, enrolled false; coordinator/staking custody and aggregate ledgers0. No invitation/review for D.

Gate4C exact prepared calldata `0x21897cdd6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`; registerProject(projectId), creator→Coordinator, value0 ETH. Old simulation/fee estimate is not permission or fresh price. If later separately authorized, expected transfer20 creator→Coordinator, creator1880/allowance0, available20; escrow Funding/Pending remains. No enroll/fund/activate/stake/invite happened in audit. Gate4C fork transaction is LOCAL ONLY.

## 5. Economic constants / invariants

M=B=100e6, reward R=10e6, inactivity slash S=10e6; cap4; withdrawal48h; review48h; retry48h; acceptance maximum24h; minimum review time at propose/accept24h. Budget=2*milestoneCount*10e6: one20, two40. Max attempts2; proposal cancel/expiry not another attempt.

Staking principal T includes locked L and pending Q: A=T−L−Q. L=active*100; active≤4. Capacity=min(4−active,floor(A/100)) only if T≥100. Pending withdrawal may coexist with eligibility when A remains≥100; do not describe Q>0 as blanket prohibition. Reward10 for timely approve **or reject**; timeout gives0 reward and returns reservation. Accepted timeout slashes10 to creator pull credit; no accepted review means no reviewer inactivity obligation/slash. Decisions valid≤D, timeouts>D; withdrawal valid≥readyAt. Only objective non-action slash, no truth/quality/collusion judgment.

Coordinator custody≥available+reserved+refundable+reward credits; staking custody≥totalPrincipal+totalSlashCredit (donations may make strict>). No duplicate settlement/claim; clean terminal budgets only. Exact balance deltas apply Coordinator/Staking supported token, **not blanket every legacy payout**. SafeTransferLib/ReentrancyGuard, not SafeERC20. Legacy immutable reviewer prevents accidental enrollment in Phase3. **Deployed baseline: enrollment-before-activation chỉ là frontend rule** (H01). Local remediation đã thêm contract invariant, chưa deployed.

approve≠transfer; enroll≠fund; fund≠activate; review approval≠finalize; finalize≠withdraw. Evidence submitted before proposal since snapshot needs evidence hash. Creator submits, assigned human reviewer calls Coordinator decision, Coordinator calls escrow reviewer API. Contributor refund independent from unused reviewer-budget refund and slash compensation.

## 6. Frontend / indexer / production

React19/Vite/TS/viem; `/sepolia/projects`, `/sepolia/create`, `/sepolia/projects/:id`, `/sepolia/reviewer`; Demo routes separate. Phase3 same-block snapshots and canonical hash checks; action fresh revalidation/simulation, wallet provider/account/chain/session guards; retain submitted hash in current session. No hash persistence across reload (explicit warning). Current local create defaults1; add/remove to minimum1; budget shared bigint `reviewPolicy.ts`; real D fields not hard-coded.

SQLite indexer local/server tooling replays Registry/escrow only, validates duplicates/payloads/reorg and requires rebuild after reorg. Production uses authoritative RPC + static historical snapshot, no hosted SQLite requirement. Coordinator/Staking/token activity is outside old indexer scope; no history row does not prove no action.

Production **https://trustlaunch.pages.dev**, Cloudflare Pages static. Phase1/2 public manifests checked in; Phase3 explicit VITE build config required, no canonical checked-in Phase3 manifest used by readReviewerConfig. Read-only production audit found old create chunk `SepoliaCreateProjectPage-B33Mckjf.js` still400/600/add-only, unlike local fix. Public wallet-free browser confirms Phase3 reviewer configuration disabled; critical public UI unavailable (H02). Explore overflows at360/768; create/reviewer render without overflow;9 navigations/no page errors, no wallet actions. Public site must not be assumed to match worktree. Explore chunk available at audit GET; no claim old browser cache cleared. No redeploy authorized here.

## 7. Current baseline / known findings / limitations

121 Foundry PASS across12 suites;415 Vitest PASS42 files;6 Bun indexer PASS2 files. Typecheck/lint PASS (same tsc command); build/script typechecks/public-runtime PASS. **forge fmt --check FAIL test/MilestoneEscrow.t.sol**; diff check PASS. Full logs in audit evidence. No 421 Vitest claim.

Known findings: H01 permissionless pre-enrollment activation permanently blocks enrollment/review workflow; H02 production Phase3 config disabled; M01 stale production create form; M02 >6-decimal rounding create/contribution; M03 replacement-hash classification/readback gap; L01 formatting CI failure; L02 shared modal focus containment; L03 Explore narrow-screen overflow; I01 stale docs headers; I02 suite/lint naming; I03 indexer scope. Counts0 critical/2 high/3 medium/3 low/3 info. Exact reproductions/fix plans in audit. Gate4C **DO NOT CONTINUE** until owner reviews/remediation decision; enrolled-first D operational mitigation does not cure system boundary.

Accepted limitations: mock faucet/Sybil and collusion, immutable contracts/no upgrades, reviewer truth not guaranteed by stake/hash, no challenge window, keeper/RPC inclusion not guaranteed, supported exact-transfer token only, in-session transaction history, static historical + live data scope. New issues above are not silently accepted simply because older report said0 findings.

## 8. Worktree / documentation authority / evidence

Existing modified: reviewGateway.ts; SepoliaCreateProjectPage.tsx and test. Existing untracked: reviewPolicy.ts, PHASE3_SEPOLIA_GATE4_PROJECT_D.vi.md + gate4 evidence, intentional frontend/poc, brand-source image and PHASE3_FRONTEND_DESIGN.vi.md. Preserve; do not stage/delete/commit just to clean status. Audit adds only docs outputs/evidence/spec clarification.

Current context → this file; product intent → PRODUCT_SPEC; protocol intent → PROTOCOL_DESIGN + Phase3 ADR; roadmap sequencing → ROADMAP (current header stale); actual implementation → code; historical acceptance → dated phase reports; live tx proof → docs/evidence; current risks → FULL_SYSTEM_AUDIT_2026-10-06; final-learning requirements → FINAL_LEARNING_DELIVERABLE_SPEC; gaps → FINAL_LEARNING_PDF_PREPARATION_STATUS. Newer dated gate/evidence supersedes old readiness statement; source wins implementation claim; current fresh read wins stale state; none of them grants write permission.

Evidence roots: docs/evidence/phase3-sepolia/gate1,gate2,gate3,gate4; phase3-step reports/local browser evidence; Phase2 dated receipt/readback docs; docs/evidence/full-system-audit-2026-10-06. Gate4 report section20 is latest historical preparation, superseded operationally by this audit hold. Local tests/fork receipt ≠ Sepolia evidence. Full archive not blanket independently VERIFIED.

## 9. Learning requirements / recommended next action

Final Vietnamese editable Markdown + reproducible checked PDF after project scope complete, no PDF now. Teach architecture→actor/assets→contracts/functions→state/token flow→Solidity reasoning→security/tests→exercises. Explain why important lines exist, storage impact, what breaks without checks, actual code concepts; no source-dump or API-only handbook. Two layers: main learning path and evidence deep dives; preserve real bugs. Substantial comprehension/interview bank **after each completed development phase**, not main bank after every small chapter. Future NFTs/governance/vesting chapters WAITING FOR PHASE. Teaching claims separate DESIGN/IMPLEMENTATION/TEST/SEPOLIA EVIDENCE/INTERPRETATION.

Next action: review H01 and production/precision/replacement findings; decide separate scoped remediation respecting immutable Phase2, then affected checks and fresh signing preflight. Do not autonomously resume Gate4C from stale READY wording. No public sends/signatures, token approvals, enroll/fund/activate/faucet/stake/proposals/evidence/decisions/timeouts/retries/finalize/withdraw/claims, deploy/redeploy/commit/push authorized in this audit.

## NEW CODEX CHAT BOOTSTRAP

1. Read docs/TRUSTLAUNCH_MASTER_CONTEXT.vi.md and current audit.
2. Read phase-specific design, acceptance and latest dated gate/evidence.
3. Inspect current git HEAD/status; preserve existing work.
4. Verify assumptions against current code and fresh read-only chain state when relevant.
5. Sepolia writes require separate explicit task authorization, fresh pinned read + exact simulation + wallet/account/chain/signing summary and explicit signing gate. Current audit grants **NO writes**.
6. Never assume previous Codex chat memory, previous permission, historical PASS or local fork equals public execution.
7. Update canonical context after meaningful authorized checkpoints; include public identifiers/evidence only, never secrets.


## HIGH-1 remediation status — 2026-10-06

**FIXED LOCALLY — NOT DEPLOYED. Gate4C STILL BLOCKED.** Escrow mới nhận diện immutable Coordinator registry binding lúc construction, validate factory/token và bắt buộc `isEnrolledEscrow(this)` trước Funding→Active. Coordinator mới chỉ acknowledge sau exact budget pull hoàn tất. Legacy EOA/non-binding contract reviewers giữ rules; A/B/C existing bytecode không đổi. No proxy/admin override.

Required future deployment chain: new Registry (new embedded escrow bytecode) → new Coordinator (immutable registry + acknowledgement getter) → new staking child (immutable Coordinator) → recreated D escrow (immutable reviewer). Có thể reuse MockUSDC. D cũ `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848` **CAN CONTINUE = NO** dưới invariant yêu cầu; vẫn có thể enroll trước activate theo old workflow nhưng không thể retrofit security guarantee. Không tuyên bố D bricked. Bindings đã trace bằng constructors và historical audited runtime/binding evidence, không fresh live verification trong remediation.

Frontend/indexer unchanged; existing UI guard là UX, contract mới là authority. Không gửi blockchain write, deploy hoặc push. Other findings remain open. Chi tiết/design/test evidence xem HIGH-1 remediation appendix trong `FULL_SYSTEM_AUDIT_2026-10-06.vi.md`.

Local remediation validation: 127 contract / 415 frontend / 6 indexer PASS; typecheck/lint/build PASS; changed-file format PASS, full format FAIL pre-existing MilestoneEscrow.t.sol; diff check PASS.


## 06/10/2026 — Secure redeployment preparation sau HIGH-1

**OLD Phase 3 Sepolia deployment = OUTDATED TESTNET DEPLOYMENT. REMEDIATED Phase 3 deployment = PENDING, chưa deploy.** HIGH-1 locally verified; không đồng nghĩa deployed fix. Full system audit vẫn **BLOCKED**, HIGH-2 production configuration chưa khắc phục. Không chạy Gate 4C trên old Project D.

New Registry bắt buộc vì factory nhúng escrow creation bytecode cũ; cần new Coordinator, immutable Staking child và new acceptance escrow; reuse MockUSDC. A/B/C ở old Registry, giữ historical reads/indexer; không mutate/import dự án immutable. Old D là **HISTORICAL / SUPERSEDED TESTNET PROJECT**, preserve create/approval tx, ID, escrow, metadata CID, audit history. Allowance20 mUSDC giữ hiện tại; future revoke có signing gate riêng. Proposed successor D2 / `phase3-sepolia-d2`, không reuse old IDs.

Đã chuẩn bị dependency graph, script mới và offline Forge local EVM rehearsal (không public RPC/broadcast). Frontend/indexer migration cần namespace chain+Registry+project ID và riêng historical/new config; production chỉ bật sau redeploy/verify, không dùng obsolete addresses. Không Sepolia writes, không production deployment/push. Xem [kế hoạch đầy đủ và evidence](./PHASE3_SECURE_REDEPLOYMENT_PLAN.vi.md).

Learning topic: **“Why immutable contracts may require redeployment after discovering a missing protocol invariant.”** Old D tiếp tục là real learning case: frontend guard không thay protocol invariant; phải tạo acceptance evidence mới và giữ nguyên evidence lịch sử.

## R2a update — 06/10/2026

Unsigned new Registry package đã chuẩn bị: [signing summary](./evidence/phase3-secure-redeployment/r2a/r2a-signing-summary.txt). **R2a BLOCKED**: required HEAD chưa chứa HIGH-1, fix chỉ trong dirty working tree; task cấm commit. Fresh Sepolia block11852237, nonce29; simulation/runtime match PASS, gas estimate3209777. Registry **PREDICTED ONLY** `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`, chưa deployed, không thay canonical old addresses. CREATE inventory chỉ kiểm tra deployer nonce0–28, không chain-wide absence proof. No blockchain writes/signing/broadcast, no Coordinator/Staking deployment, no D2, old A/B/C/D và allowance untouched. Next action **WAIT FOR EXPLICIT MANUAL APPROVAL**, resolve HEAD/source + inventory scope, refresh preflight/simulation trước bất kỳ signing gate nào. Full audit giữ BLOCKED.


## 06/10/2026 — Local HIGH-1 checkpoint trước R2A

Checkpoint được phép tạo local commit `fix: enforce Phase 3 enrollment before activation`; không push/deploy/signing/blockchain writes hoặc production changes. Fresh validation: **129 contract / 415 frontend / 6 indexer PASS**; typecheck, lint (`tsc --noEmit`), frontend/Forge build, deployment-script typecheck, full `forge fmt --check`, `git diff --check` PASS. [Checkpoint scope và validation](./HIGH1_LOCAL_CHECKPOINT_2026-10-06.vi.md). Các counts/failures/R2A HEAD gate trước đó là historical. HIGH-1 source được freeze bằng checkpoint commit; runtime Sepolia vẫn chưa remediation. Có thể rerun R2A preparation trên HEAD mới, phải refresh preflight/nonce/fees/simulation và reassess inventory scope; unsigned payload cũ không phải authorization. Full-system audit/Gate4C vẫn BLOCKED; HIGH-2 chưa resolved.
