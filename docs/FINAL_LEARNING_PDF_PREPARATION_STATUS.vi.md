# Final Learning PDF — Preparation Status

Ngày2026-10-06 Asia/Saigon. **PARTIAL — chưa tạo PDF cuối**. Phase1/2 accepted; Phase3 public acceptance chưa xong, gates4C+ paused after full audit. Đây là preparation checkpoint, không giáo trình cuối. [Master context](./TRUSTLAUNCH_MASTER_CONTEXT.vi.md), [current audit](./FULL_SYSTEM_AUDIT_2026-10-06.vi.md), [deliverable specification](./FINAL_LEARNING_DELIVERABLE_SPEC.vi.md).

READY nghĩa nguồn vật liệu đủ cho draft có phạm vi rõ, không nghĩa chapter/PDF đã hoàn tất. PARTIAL thiếu prose/diagram hoặc verification; WAITING FOR PHASE chưa thể mô tả implementation chưa tồn tại. NEEDS VERIFICATION cho claim chưa independently đủ evidence; MISSING chưa có artifact. Không dùng số trang để thay quality.

## Detailed gap analysis / chapters

| Existing material / source | Required final material | Status | Missing content | When can complete |
|---|---|---|---|---|
| PRODUCT_SPEC, PROTOCOL_DESIGN, ROADMAP | Identity/problem/constraints and trust-boundary introductory chapter | PARTIAL | Refresh stale status with master context; distinguish product intent and actual scopes | Now draft, freeze final scope at final acceptance |
| Phase1 acceptance/source/tests | Phase1 minimal escrow chapter | READY sources / PARTIAL chapter | Coherent Vietnamese reasoning, selected code annotated, refund case and exercises | Can draft now; final code check later |
| Phase2 final summary/Registry/ProjectC | Phase2 factory/create/metadata/public deployment chapter | READY sources / PARTIAL chapter | Narrative requirements→design→implementation→tests→evidence and indexer reconstruction | Can draft now |
| Phase3 ADR/core/frontend/gates1–4B | Phase3 reviewer economics chapter | PARTIAL | Real Sepolia enrollment/review/timeout/retry/reward/refund acceptance; resolve current findings | After separately authorized gates complete |
| Phase4+ ROADMAP and product intent | Accountability/disputes/governance later chapter | WAITING FOR PHASE | Actual accepted design/code/events/evidence; distinguish objective slash already Phase3 | Only after future implementation/acceptance |
| NFT/signature/credential/vesting intent | Credential/auth/vesting/research chapter(s) where final scope retains | WAITING FOR PHASE | Avoid inventing signature APIs, NFTs/vesting contracts absent current audit | Future scoped phases |
| contracts/src + security/unit/fuzz/invariants | Large standalone Solidity & Smart Contract Engineering chapter | PARTIAL | Contract/function reasoning, important line groups, concepts, attack variants, exercise answers | Can draft Phase1–3 current behavior; final re-audit before freeze |
| gateways/provider/session/tests | Wallet/RPC/signing and transaction lifecycle chapter | PARTIAL | Illustrated full flow, replacement/cancel handling, actual provider/browser evidence | After remediation and verification |
| registry metadata/evidenceFile/publicPinning | Hash/IPFS/integrity/truth/availability chapter | READY sources / PARTIAL chapter | Simple concept examples, exact-byte vs CID hash reasoning, pin retention limits | Now draft |
| indexer store/sync/snapshot/tests | Event/indexer/replay/reorg chapter | READY sources / PARTIAL chapter | Data schema/sequence diagram and scope explicitly Registry/escrow; Phase3 direct reads | Now draft, future handler changes reflected later |
| deployment manifests/CI/runtime/Gate2 | Reproducible deploy/build/config chapter | PARTIAL | Build config provenance, production-old-chunk verification and correction history; formatter issue | Remediation verification then final reproducibility |
| SECURITY_MODEL/ADR/current audit | Security Engineering chapter | PARTIAL | Threat→invariant→code→test→residual risk, H01 bypass versus immutable tradeoff | After findings decisions; no false0-risk conclusion |
| Foundry/Vitest/Bun suites | Testing philosophy chapter | PARTIAL | Meaningful properties/independent oracles, mocks limits, uncovered flows, 415+6 accounting | Current evidence available, final checks after fixes |
| Journal/architecture decisions/detailed phase receipts | Historical debugging deep dives | READY sources / PARTIAL chapter | Edited competing hypotheses/measurements/root cause/fix/regression/limits | Now draft, append real future incidents |
| Existing spec/interview intent | Phase-end understanding and interview question banks | MISSING standalone banks | Substantial banks after each completed phase + answers/reasoning; no main bank after small chapters | Draft Phase1/2 now, Phase3 after accepted behavior |
| Rebuild exercise spec | Requirements-first independent escrow/registry/wallet/indexer exercises | MISSING final exercises | Constraints/acceptance first, reveal solution afterward, independent test rubric | Once subsystem stable |
| Final-learning spec | Capstone Mini Milestone Escrow | MISSING final chapter | Spec before code, state machine/accounting/security/test implementation, compare solutions | Final accepted code scope |
| Markdown diagrams/proposals | Rendered final diagrams/assets | PARTIAL | Code-consistent final rendered diagrams with Vietnamese legends | Final architecture stable |
| None final handbook/PDF | Editable Markdown + checked reproducible Vietnamese PDF | WAITING FOR PHASE | Complete chapters/fonts/ToC/crossrefs/diagram/link/readability/rebuild validation | Whole-project completion, not Phase2 closure |

## Solidity file explanation checklist

| File | Must explain / state & security effects | Source evidence |
|---|---|---|
| contracts/src/ProjectRegistry.sol | slug→ID, mappings/reverse lookup/array, creator identity, constructor binding, calldata input, new escrow, metadata commitment/limits/events; why no enrollment side-effect | ProjectRegistry unit + Phase2C/4A |
| contracts/src/MilestoneEscrow.sol | all enums/struct/storage/mapping; every transition; received-token accounting; inclusive deadlines, permissionless activation/timeout/finalize; retry2; release-credit vs token payout; pro-rata dust/refund/CEI | escrow unit/fuzz/invariant; Phase1/2 real flows; H01 |
| contracts/src/ReviewerStaking.sol | T/L/Q, available/capacity, one withdrawal maturity, immutable Coordinator auth, bond/slash credit, exact deltas, terminal lock replay prevention | unit/security/invariant; public stake acceptance still missing |
| contracts/src/ReviewCoordinator.sol | child constructor/policy hash; identity; enroll transfer; snapshots/domain separated IDs/nonce; proposal reservation vs acceptance lock; reward both decisions; timeout reconciliation; pull claims/terminal budget | core/security/reachability/invariant + Gate2/4A/B; future public economic flows |
| contracts/src/mocks/MockUSDC.sol | standard approve replace/transferFrom allowance; decimals6; total supply/balance; faucet cap/cooldown; test asset has no real dollar value | token tests, faucet/approve receipts |
| contracts/src/interfaces/IERC20.sol | interface versus implementation, external/view signatures, ABI/token boundaries | compile + safe-call tests |
| contracts/src/libraries/SafeTransferLib.sol | low-level call success/optional bool, revert propagation abstraction, staticcall balance; supported token assumptions | fault-token/reentrancy security suites |
| contracts/src/libraries/ReentrancyGuard.sol | guard storage/modifier/state reset and revert atomicity; why contract-local guard not global lock | security tests |
| contracts/script/*.sol / export/preflight tooling | local versus public deploy, constructor arguments/artifact reproducibility; no secrets in PDF | manifests/CI/deployment reports |
| contracts/test/TestBase.sol + test mocks/handlers | cheatcodes/prank/warp/revert assertions, independent models, fault injection, reachability limits | current passing suites |

Concept coverage must use real lines/groups: storage/memory/calldata, msg.sender, timestamp, mapping/struct/enum, errors/indexed events, constructor/modifier/immutable/constants, visibility/view/pure/internal/private/external/public, ERC20 allowances/transferFrom/decimals, guard/CEI/exact delta, accounting/pull/escrow/stake/slash/refund/reward, transaction atomicity/revert/logs. msg.value relevant as nonpayable/value0 boundary; do not invent payable receive/fallback/native ETH funding. For each important line/group: why exists; without it; storage effect; security implication; Solidity concept; actual TrustLaunch scenario/test.

## Diagrams still needed

System/deployment/network architecture; phase evolution; trust boundaries; Registry create→escrow→metadata; submitted evidence→proposal→accept→decision; project/milestone enums; enrollment/proposal/review/retry/lock/withdrawal machines; escrow contribution/credit/payout/refund ledgers; Coordinator available/reserved/credit/refund; staking T/L/Q/slash; wallet account/chain/generation invalidation; replacement/unknown receipt; Registry/indexer/DB/API/static snapshot/reorg; CI/build/env/chunk provenance. Existing audit/master Mermaid is a starting source, not final render acceptance.

## Transaction evidence available / unavailable

Phase1/2 receipt/phase acceptance/history available; historical per-action screenshot gaps documented in closure. Canonical C creation tx/block11845451; D creation block11851922, token approval block11852018. Exact hashes/IDs/escrows in master context; fresh block11852100 in audit evidence. Gate4C unsigned call/simulation/fork receipt are **preparation/local**, no Sepolia enrollment tx. Public D fund/activate/stake/propose/accept/submit/decide/timeout/retry/finalize/withdraw/reward/compensation/budget/contributor refund evidence **MISSING / WAITING FOR PHASE**. Future claim must include hash/block/receipt/event/caller/target/ID/escrow/readback and scope limits.

Flow template for every final real scenario: FRONTEND ACTION → WALLET ACTION → FUNCTION / CALLER / INPUT → VALIDATION → STATE BEFORE → STORAGE EFFECT → TOKEN EFFECT → EVENT → STATE AFTER → FAILURE CONDITIONS → SECURITY → TEST → LIVE EVIDENCE (or NOT EXECUTED). Distinguish simulated plans from actual chain transactions.

## Phase-end comprehension banks

Main bank comes **after each development phase**, covering actual accepted scope. Subsystem exercises may appear along chapters but must not replace substantial phase-end banks. Include answers/reasoning after independent attempt. Suggested editorial target20–30 varied questions per completed phase, quality over count; not a protocol requirement.

Phase1: why credit then pull, what if CEI removed, exact deadline equality, failed transfer atomicity, partial milestone release/refund dust, public activation/timeout role, diagnose allowance vs balance.

Phase2: ID encoding/slug/reverse lookup, factory isolation, metadata byte integrity not truth, local vs Sepolia, indexer wrong but chain right, reorg replay, EIP6963 provider mismatch, stale chunk diagnosis and contract/receipt/UI authority.

Phase3 (draft pending acceptance): reserve10 versus bond100, four review cap vs collateral, pending withdrawal eligibility, reward for reject, objective timeout only, no assignment/slash without acceptance, proposal expiry equality, old review reconciliation with retry evidence, no double claim, terminal budget cleanup, pre-enroll activation griefing, wrong wallet/session, replacement/cancel, exact20 allowance but insufficient balance, library token behavior. Ask design alternatives/tradeoffs, remove-check attacks, debug from observed state and technical interview explanations30s/2min/5min.

## Preserve actual failures / collection plan

Keep stale deployment/Explore chunks, wallet reconnect/EIP6963/account mismatch, focus/visibility automatic reads, create default2 and40-vs20, local fork mistaken public risk, RPC/archive limits, receipt/event/getter corroboration, unknown confirmation and signing gates. Current additions: production still old create fix and Phase3 disabled build config/mobile Explore overflow, >6-decimal rounding, formatter CI gap, enrollment activation invariant boundary. Replacement scenario is currently a source-reviewed gap, **not a real incident already observed**.

Collect after remediation: exact deployment/source/build env/chunks, wallet-connected browser widths360/768/1440 plus landscape/zoom (wallet-free9 route renders already collected), keyboard/dialog/screen-reader evidence, actual full Phase3 receipts and post-state ledgers, final design decision H01, independent expected outcomes for tests, final Solidity function explanations/exercises/answer keys, accepted scope for future components. Preserve all failed attempts/date/status; mark HISTORICAL rather than erase. No fabricated future functions or PASS rows.

## Publication gate

Not ready for final PDF. Once final scope accepted: fresh audit code/tests/manifests/docs, resolve stale claims and findings, write coherent Markdown/diagrams, render Vietnamese PDF with fonts/ToC/references/links, inspect export and rebuild. Only then mark learning deliverable complete. Current audit stop remains independent of PDF planning.


## Learning case HIGH-1 — local remediation, chưa deployed

Bắt buộc giữ case **“Why frontend guards are insufficient for protocol invariants.”** Baseline: UI cấm activate unenrolled nhưng contract permissionless chỉ kiểm Funding/exact goal; arbitrary caller activate làm enrollment vĩnh viễn EnrollmentTooLate. Remediation: immutable Coordinator binding + on-chain enrollment acknowledgement chỉ sau budget pull; fail closed activation; preserve legacy reviewer rules. Giải thích interface tránh circular imports và vì sao acknowledgement trước external transfer sẽ quá sớm.

Đối chiếu baseline reproduction với regression tests, approval/enrollment/funding/activation là bốn calls độc lập; tests không thay real deployment evidence. D cũ vẫn có old operational path, nhưng không đạt invariant và không upgrade được. New Registry→Coordinator→staking child→recreated D bắt buộc trước gate mới. H01 **FIXED LOCALLY — NOT DEPLOYED**; Gate4C STILL BLOCKED; các findings khác untouched. Final PDF vẫn PARTIAL/WAITING FOR PHASE, không tạo PDF trong task này.

Regression evidence sau HIGH-1 patch: 127 Foundry, 415 frontend, 6 indexer tests PASS; typecheck/lint/build PASS. Full formatter vẫn FAIL vì existing MilestoneEscrow.t.sol; changed Solidity format và diff check PASS. Giữ rõ historical 121 contract tests vs post-remediation 127, không sửa historical counts.


## 06/10/2026 — Secure redeployment preparation sau HIGH-1

**OLD Phase 3 Sepolia deployment = OUTDATED TESTNET DEPLOYMENT. REMEDIATED Phase 3 deployment = PENDING, chưa deploy.** HIGH-1 locally verified; không đồng nghĩa deployed fix. Full system audit vẫn **BLOCKED**, HIGH-2 production configuration chưa khắc phục. Không chạy Gate 4C trên old Project D.

New Registry bắt buộc vì factory nhúng escrow creation bytecode cũ; cần new Coordinator, immutable Staking child và new acceptance escrow; reuse MockUSDC. A/B/C ở old Registry, giữ historical reads/indexer; không mutate/import dự án immutable. Old D là **HISTORICAL / SUPERSEDED TESTNET PROJECT**, preserve create/approval tx, ID, escrow, metadata CID, audit history. Allowance20 mUSDC giữ hiện tại; future revoke có signing gate riêng. Proposed successor D2 / `phase3-sepolia-d2`, không reuse old IDs.

Đã chuẩn bị dependency graph, script mới và offline Forge local EVM rehearsal (không public RPC/broadcast). Frontend/indexer migration cần namespace chain+Registry+project ID và riêng historical/new config; production chỉ bật sau redeploy/verify, không dùng obsolete addresses. Không Sepolia writes, không production deployment/push. Xem [kế hoạch đầy đủ và evidence](./PHASE3_SECURE_REDEPLOYMENT_PLAN.vi.md).

Learning topic: **“Why immutable contracts may require redeployment after discovering a missing protocol invariant.”** Old D tiếp tục là real learning case: frontend guard không thay protocol invariant; phải tạo acceptance evidence mới và giữ nguyên evidence lịch sử.


## 06/10/2026 — Local HIGH-1 checkpoint trước R2A

Checkpoint được phép tạo local commit `fix: enforce Phase 3 enrollment before activation`; không push/deploy/signing/blockchain writes hoặc production changes. Fresh validation: **129 contract / 415 frontend / 6 indexer PASS**; typecheck, lint (`tsc --noEmit`), frontend/Forge build, deployment-script typecheck, full `forge fmt --check`, `git diff --check` PASS. [Checkpoint scope và validation](./HIGH1_LOCAL_CHECKPOINT_2026-10-06.vi.md). Các counts/failures/R2A HEAD gate trước đó là historical. HIGH-1 source được freeze bằng checkpoint commit; runtime Sepolia vẫn chưa remediation. Có thể rerun R2A preparation trên HEAD mới, phải refresh preflight/nonce/fees/simulation và reassess inventory scope; unsigned payload cũ không phải authorization. Full-system audit/Gate4C vẫn BLOCKED; HIGH-2 chưa resolved.
