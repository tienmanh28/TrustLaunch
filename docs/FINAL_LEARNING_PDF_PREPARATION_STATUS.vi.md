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


## R3 — xác minh live stack remediated (06/10/2026; trạng thái mới nhất)

**R3 REMEDIATED DEPLOYMENT VERIFICATION = PASS. HIGH-1: DEPLOYED — AWAITING END-TO-END ACCEPTANCE.** Mục này thay thế trạng thái PREPARED/PENDING trong các mục R2 lịch sử, không xóa evidence cũ. Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`; fresh isolated git archive build, Solidity0.8.30/Prague/optimizer200. Snapshot Sepolia block **11852567**, hash `0x8fc30d1857854a7d9ef80a11e90984698d4c7b5e13462fd74cd01532dd0d95e7`; canonical hash kiểm tra lại cuối collection.

NEW Registry `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` (block11852376); NEW Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` và NEW Staking child `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` (block11852524). Cả ba runtime và MockUSDC MATCH byte-for-byte fresh artifacts sau patch immutables; Registry live runtime chứa creation bytecode escrow remediated. Wiring/economics PASS; 129 local contract tests PASS/0 FAIL. Hai deployment receipts SUCCESS, đúng deployer/address/block, value0, exact initcode; R2B một external creation tx và một Staking CREATE child theo source/nonce/address/code. Không claim debug trace. Historical storage proof R2A không khả dụng tại endpoint; constructor source + exact initcode + receipt không logs chứng minh không transfer/approve/create project. R2B token storage root trước/sau block trùng.

NEW Registry projectCount0; Coordinator budgets/reward credits0, Staking principal/slash credits0; cả ba contract giữ0 MockUSDC. Coordinator/Staking storage root trùng deployment block; Registry current storage root rỗng. Không D2/enrollment/proposal/invitation hoặc staking state được tạo. Old Registry/Coordinator/Staking/A/B/C/D code+storage hashes trùng R2B baseline; old D state/identity readable và unchanged; allowance old Coordinator **20 mUSDC** giữ nguyên.

HIGH-1 verified cho escrow có immutable reviewer = NEW canonical Coordinator: creator enrollment phải hoàn tất budget transfer mới ghi acknowledgement; funded-but-unenrolled activation revert, enrolled-but-unfunded revert, funded+enrolled activate. Registry vẫn hỗ trợ legacy EOA/custom reviewer; không có canonical reviewer allowlist. Frontend độc hại đổi reviewer tạo trust configuration khác, nên future D2 bắt buộc readback reviewer=NEW Coordinator và enrollmentRegistry=NEW Registry. Không overclaim invariant cho mọi reviewer tuỳ ý.

**Production HIGH-2 OPEN; remaining MEDIUM OPEN; FULL SYSTEM AUDIT STILL BLOCKED.** Chưa public end-to-end acceptance, chưa frontend/indexer migration. [R3 final evidence](./evidence/phase3-secure-redeployment/r3/r3-final-verification.json), [HIGH-1 proof/tests](./evidence/phase3-secure-redeployment/r3/r3-high1-invariant-verification.md), [exact frontend/indexer migration analysis](./evidence/phase3-secure-redeployment/r3/r3-migration-readiness.md). New Registry index start11852376; Coordinator/Staking start11852524; dùng namespace chain+Registry+projectId và DB riêng, preserve old history.

**Next safe action:** chuẩn bị LOCAL frontend migration/config và read-only dual Registry verification với new addresses; kiểm tra canonical bindings và historical A/B/C/D trước D2. R3 không sửa production config/hosted indexer/frontend, không transaction/signature/create D2/approve/enroll/fund/activate/stake/invite/faucet/revoke/deploy/push. Existing dirty worktree giữ nguyên; chỉ thêm R3 evidence và continuity updates.


## R4 — Local frontend migration + dual Registry read-only (2026-10-06)

R4 triển khai cấu hình LOCAL mới; không triển khai production, không push, không ký ví và không có blockchain write. SOURCE HEAD vẫn là `a5e7f7c043323d7757306da52d6c8a6842125706`; thay đổi R4 nằm trong working tree, giữ nguyên các thay đổi chưa commit trước đó.

- Active Registry: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` từ block 11852376.
- Active Coordinator: `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`; Staking: `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`, từ block 11852524; MockUSDC không đổi.
- LOCAL Sepolia từ chối cấu hình Registry/block/token cũ và cấu hình Phase 3 trộn hai thế hệ. Production vẫn dùng manifest Registry cũ; chỉ đổi biến VITE không đủ để migrate production. HIGH-2 vẫn OPEN.
- Registry cũ `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` có view riêng READ-ONLY cho A/B/C/D, nguồn hiển thị LEGACY REGISTRY. Detail dùng `?registry=legacy`, không render action escrow/reviewer. RegistryGateway chặn tạo dự án từ config readOnly trước khi truy cập ví.
- Old D là HISTORICAL / SUPERSEDED TESTNET PROJECT, không phải acceptance Phase 3 canonical. Future D2 là canonical remediated acceptance project, CHƯA TẠO. Không migration immutable project.
- Identity cache/route/indexer phân biệt chain + Registry + project ID. Indexer dùng database riêng từng Registry, có test ID trùng và từ chối tái sử dụng database. Config local đã chuẩn bị block/address Coordinator/Staking; projection event Coordinator/Staking chưa nằm trong Registry/escrow indexer hiện tại và phải triển khai riêng nếu cần, không merge với Registry cũ.
- ABI frontend đã thêm `enrollmentRegistry`, `EnrollmentRequired`, `isEnrolledEscrow`; đối chiếu tất cả function/event/error frontend với ABI compile hiện tại PASS. Activate trên remediated Coordinator chỉ enable sau fresh enrollment acknowledgement; RPC lỗi/missing/false giữ disabled. Contract guard vẫn authoritative; frontend chỉ là UX.
- Create dùng NEW Registry và NEW Coordinator khi chọn Phase 3; default một milestone, ngân sách reviewer 20 mUSDC. Flow: Create → approve reviewer budget → enroll → fund → activate. Calldata minh họa được encode/decode bằng builder frontend, không submit và metadata placeholder chưa publish.
- Fresh RPC reads: NEW Registry projectCount 0; wiring đúng; accounting Coordinator/Staking 0; OLD Registry 4 project, A/B/C/D đọc được. Không D2/enrollment/proposal/reviewer accounting D2. Không suy diễn ID D2 từ old D.
- Frontend 426 tests PASS (43 files); indexer 7 PASS (2 files); contract regressions 129 PASS (12 suites). Typecheck/lint cùng TypeScript checker; build PASS. Browser desktop/mobile disconnected-wallet read-only kiểm tra 8 route mỗi viewport; evidence không có signature/write. Correct Sepolia / wrong chain / disconnected / creator / reviewer được kiểm tra bằng provider simulation chỉ eth_accounts + eth_chainId.

Evidence và giới hạn: [R4 config map](evidence/phase3-secure-redeployment/r4/r4-config-map.md), [R4 final verification](evidence/phase3-secure-redeployment/r4/r4-final-verification.json), [R4 test results](evidence/phase3-secure-redeployment/r4/r4-test-results.md). HIGH-1 vẫn FIXED IN SOURCE / DEPLOYED / R3 VERIFIED / AWAITING END-TO-END ACCEPTANCE; full-system audit vẫn BLOCKED. Không đóng HIGH-2 hoặc tuyên bố acceptance D2 đã hoàn tất. Bước tiếp theo an toàn: chuẩn bị offline bộ tham số/metadata/checklist D2 để review, chưa ký hoặc gửi giao dịch.


## R5 — D2 offline preparation (06/10/2026; latest preparation status)

**R4 PASS; D2 PREPARED OFFLINE ONLY. D2 chưa có blockchain object.** Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`. Title Project D2 — Remediated Phase 3 Acceptance; slug `phase3-sepolia-d2`; goal/allocation1 mUSDC, one milestone, reviewer NEW Coordinator, budget20 mUSDC, review/retry48h. Funding deadline1791892800 (13/10/2026 12:00 UTC / 19:00 Việt Nam); submission1793102400 (27/10/2026 12:00 UTC / 19:00 Việt Nam). New metadata685 bytes được chuẩn bị deterministically, CID/URI PENDING vì pinning configuration không đủ; không invent CID.

Local builder serialization/ABI roundtrip PASS; canonical serialization/calldata BLOCKED khi URI chưa publish. Local isolated creation + unfunded activation revert + funded-unenrolled EnrollmentRequired + enrolled-funded activation PASS, với local dependency addresses và URI local-only. Ngay sau create, activation unfunded revert FundingGoalNotReached, chưa chứng minh enrollment fix: future HIGH-1 gate phải có funded-unenrolled read-only fixture simulation, không gửi negative activation tx. Evidence submission phải trước proposal/acceptance theo source.

Frontend426/indexer7/contracts130 PASS; typecheck/lint/build/Forge format/diff checks PASS; initial script typecheck failure đã sửa và log retained. **READY FOR FRESH SEPOLIA PREFLIGHT = NO / BLOCKED tại metadata/public URI và canonical calldata.** Không fresh Sepolia signing preparation, no signatures/blockchain writes/upload/production deployment/push; old D giữ historical. HIGH-1 AWAITING END-TO-END ACCEPTANCE; production HIGH-2 OPEN và full audit vẫn BLOCKED. [D2 plan](PHASE3_D2_ACCEPTANCE_PLAN.vi.md), [offline evidence](evidence/phase3-secure-redeployment/d2/README.md). Mục này chỉ cập nhật latest preparation status, không rewrite evidence gates lịch sử.


## D2 metadata publication check — 06/10/2026

**D2 METADATA PUBLICATION = BLOCKED; D2 creation = NOT YET EXECUTED; READY FOR FRESH SEPOLIA PREFLIGHT = NO.** Exact prepared payload giữ nguyên 685 bytes; SHA-256 `ff423fa1551de7591888ed662f087cccb1c9855402c7ff777713d21099bb97da`, Keccak256 `0x9adf8ef9317143de5a73a2ee5e8ed8bfa0a39921d1c0718d6008ebe9971c6dac`. UTF-8 JSON.stringify insertion order, no BOM/no newline và hash verification PASS. Payload có D2/remediated generation, ba địa chỉ mới, một milestone, old D historical/superseded; nhưng **không chứa slug `phase3-sepolia-d2`, goal 1 mUSDC hoặc reviewer budget 20 mUSDC** theo yêu cầu publication. Các giá trị này nằm trong form state riêng. Không tự sửa authoritative bytes đã hash, không upload payload chưa đạt content check. Cần xác nhận publish nguyên bytes hay chuẩn bị version mới có các nội dung còn thiếu trước publication.

Đính chính blocker tooling trước: có evidence deployed pinning endpoint `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`, origin `https://trustlaunch.pages.dev` và local upload access token present; thiếu local PINATA_JWT/UPLOAD_ALLOWED_ORIGIN không chứng minh remote worker unavailable. Remote availability chưa kiểm tra vì content gate BLOCKED. Không in secret values. CID/canonical URI/public readback/canonical ProjectInput/canonical unsigned calldata vẫn PENDING; local-only artifacts giữ nguyên. Không fresh Sepolia simulation/read, signatures, blockchain writes hoặc push. Evidence: `docs/evidence/phase3-secure-redeployment/d2/00-preparation/d2-metadata-publication-check.json`.
