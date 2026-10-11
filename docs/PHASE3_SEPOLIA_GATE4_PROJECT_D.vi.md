# Phase 3 Sepolia — Gate 4 Project D

Ngày 2026-10-06, Asia/Saigon. **PHASE 3 SEPOLIA GATE 4 = BLOCKED** tại prerequisites của Gate 4A. Chỉ thực hiện fresh RPC reads và kiểm tra fixture; chưa ký/broadcast, không approve/enroll/fund/activate, không bắt đầu Gate 5. Evidence để uncommitted tại [gate4](./evidence/phase3-sepolia/gate4/).

## Baseline và nguồn

`main`, HEAD `f1827f9787bda60a2731604ac13f5d201af0f5ad`, đúng checkpoint yêu cầu. Đọc preparation, Gate 1/2/3, final frontend review và actual Registry/Escrow/Coordinator/frontend ABI. Giữ nguyên ba unrelated untracked paths: frontend design, frontend/poc và brand-source PNG. Không sửa contracts, manifests, matrices, production frontend hoặc local env.

Fresh baseline pinned block **11851546**, frontend gateway preflight pinned block **11851548**, hash `0x2106d61fc99578cfd4166f9d42b7bc9d560d63f3e38f82a7315e0862db121884`, timestamp1791237180. Canonical block hashes rechecked. [Baseline](./evidence/phase3-sepolia/gate4/pre-gate-baseline.json), [gateway readback](./evidence/phase3-sepolia/gate4/preflight.json), [RPC inventory](./evidence/phase3-sepolia/gate4/preflight.json.rpc.json). Sandbox DNS thất bại lúc đầu; read-only network-enabled retry thành công. Không phải approval rejection.

Registry count **3**, canonical token binding/decimals6 và Registry/token runtime artifacts verified. Frontend gateway kiểm tra Coordinator/Staking bindings/policy/config; constants và global ledgers bằng Gate 3. Coordinator/Staking custody0, global ledgers0.

## 1. Project D fixture

[Fixture manifest](./evidence/phase3-sepolia/gate4/fixture.json), [exact canonical bytes](./evidence/phase3-sepolia/gate4/project-d-v1.json).

| Trường | Giá trị |
|---|---|
| Slug | `phase3-sepolia-d`, unused tại pinned preflight |
| Title | `TrustLaunch Phase 3 Sepolia D` |
| Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| Reviewer binding dự kiến | `0x3af777bfc0679574ce946be46b2a2b4464cee2bf` |
| Goal / milestone allocation | 1 mUSDC /1000000 raw |
| Milestone | Một milestone0 |
| Review/retry | 172800/172800 seconds (48h/48h) |
| Reviewer budget | 20 mUSDC /20000000 raw |
| Funding/submission deadline | Chưa finalize; T0+604800/T0+1209600 từ fresh signing preflight |
| Metadata hash | `0x3a99c949d20eadb0ac80db540551e69b3ce3e8726b8af175306595e1e5309ce9` |
| Criteria hash | `0xd92e53ad8345af4cd9ea5e2bbfb580ba982ff23d59ea6a35e000ea3e79468dda` |
| Metadata URI | **Chưa có verified public URI** |

Canonical title/description/criterion và Keccak256 exact bytes match preparation. Registry `projectIdFor(creator,slug)` dùng cho existence probe; không gán probe ID thành project ID đã tạo. Final ID và escrow đều **null**, phải lấy từ ProjectCreated receipt/event rồi authoritative Registry getters.

## 2–5. Gate 4A / project ID / escrow / reviewer

**NOT RUN.** Actual method `ProjectRegistry.createProject(ProjectInput)`, value0 ETH. Registry hiện3; expected sau confirmed creation4. Chưa có transaction hash, receipt, event, final project ID/escrow hoặc initial state readback. Chưa simulation/estimateGas cho creation vì thiếu final public metadata URI. Không dùng placeholder URI hoặc freeze deadlines khi prerequisites chưa ready. Chưa trình executable signing gate hoặc yêu cầu transaction approval.

## 6–8. Gate 4B/4C và budget accounting

**NOT RUN.** Fresh Creator→Coordinator allowance **0 raw**. Flow actual: token `approve(Coordinator,20000000)` riêng nếu fresh allowance vẫn thiếu; `ReviewCoordinator.registerProject(actualProjectId)` riêng. Register chuyển atomic đủ20 mUSDC từ Creator và emits RewardFunded/ProjectRegistered; approval alone không enroll/fund budget. Trước register kiểm tra Funding, creator/escrow/bindings, periods48h, Pending milestone0, not already registered, balance/allowance/config và simulate.

Coordinator totalAvailable/totalReserved/totalRefundable/totalRewardCredit hiện0, token custody0. Không có Project D enrollment hoặc budget đã funded.

## 9. Gate 4D funding

**NOT RUN.** Actual path token allowance tới **actual escrow**, exact approval1000000 nếu thiếu, rồi escrow `contribute(1000000)`. Không reuse Coordinator allowance cho escrow. Sau receipt kiểm tra ContributionReceived, contributions(Creator), totalContributed, token deltas và Funding state. Enrollment phải authoritative trước full funding vì activate permissionless.

## 10–11. Gate 4E activation / final state

**NOT RUN.** Actual method escrow `activateProject()`. Frontend Creator policy cần fresh same-block guard trước simulation: Funding/full goal, configured Coordinator identity/bindings, enrollment exists đúng escrow/creator, periods48h, available full20/reserved0/no open proposal/review/notclosed. Contract activation permissionless; không suy diễn Creator-only contract. Sau explicit approval/receipt phải verify Active và milestone0 InProgress, unchanged integration/budget.

Project D **chưa tồn tại**; không claim creation/enrollment/budget/funding/activation PASS. Browser real-wallet connect/sign/reload checkpoint **NOT RUN**; gateway readback không chứng minh wallet ownership hoặc browser acceptance.

## 12. Token balances

| Account | Fresh mUSDC |
|---|---:|
| Creator |1900.000000 |
| Coordinator |0.000000 |
| ReviewerStaking |0.000000 |
| Reviewer A |0.000000 |
| Reviewer B candidate |100.000000 |
| Project D escrow |N/A — chưa tồn tại |

Creator ETH **2.173277008649261068**. Đây là snapshot, chưa có creation gas estimate/max-fee quote. Creator đủ21 mUSDC cho gate theo balance; không cần faucet. Chưa có token-moving step nên after-transaction accounting N/A.

## 13. Phase 2 protection

[Protection comparison](./evidence/phase3-sepolia/gate4/phase2-protection.json): all3 Registry records/creators/escrows/reviewers/states bằng Gate1 baseline; frontend gateway project snapshots bằng Gate3 khi bỏ snapshot block/hash/time và measurement timings. A Funding, B Completed, C Funding; Phase3 enrollment absent. Không audit mọi storage slot. Registry **3→3**, chưa đạt required3→4 vì chưa create. Không mutation legacy projects.

## 14. Findings / blockers

1. Canonical metadata vẫn local; chưa có verified public URI. Không thể freeze exact creation calldata, simulate và trình complete signing gate.
2. Current selected Creator wallet/chain chưa verified, không có real wallet connector exposed trong tools phiên này. Gate1 historical manual control không chứng minh current account/chain. Cần existing local signing interface hoặc user-operated wallet; không yêu cầu private key/seed.

Đã hỏi người dùng public URI hoặc existing pinning workflow và current Creator/Sepolia wallet/interface. Chưa có trả lời tại checkpoint này. Không request transaction approval trước khi transaction concrete/reviewable. Gate4A cần rerun fresh checks/finalize T0/URI/simulation trước signing approval. Mỗi subsequent write phải dừng tại own explicit signing gate, receipt/event/RPC/token accounting rồi mới tiếp tục. Unknown hash: preserve và receipt-only recheck, không resend.

## 15. Verdict / next gate

**PHASE 3 SEPOLIA GATE 4 = BLOCKED**

**BLOCKERS = verified public metadata URI + current Creator wallet/chain/signing interface**

**Gate 4A–4E = NOT RUN. Public transactions/signatures = 0.**

[Execution status](./evidence/phase3-sepolia/gate4/execution-status.json). Chỉ resume Gate4A sau prerequisites và concrete explicit signing approval; **Gate5 NOT STARTED**. Không faucet/stake/invite/accept/submitEvidence/reviewer decision. Không production publish, commit hoặc push.

**PHASE 3 SEPOLIA ACCEPTANCE = IN PROGRESS; PHASE 3 = IN PROGRESS. STOP.**


## 16. Giải quyết prerequisites — 2026-10-06 (Asia/Saigon)

Giữ nguyên blocked history ở các phần trên. **Metadata prerequisite = PASS**; **wallet/signing readiness = PENDING MANUAL CONFIRMATION**. Chỉ publish metadata off-chain và fresh RPC reads; không create D, approve, enroll, contribute, activate hoặc bắt đầu Gate 5.

Root cause metadata blocker: canonical bytes đã chuẩn bị local nhưng chưa được publish/đối chiếu public readback; không phải defect của payload. Existing project Worker và upload token trong ignored local env khả dụng; không tạo mới signing/pinning architecture hoặc thay canonical metadata. Pin qua existing `POST /v1/pins`, exact raw JSON, origin `https://trustlaunch.pages.dev`; token chỉ truyền private stdin vào curl, không ghi evidence/log. Sandbox DNS failure không kết nối upstream; urllib nhận HTTP403. Dùng curl transport đã có trong Project C workflow, nhận HTTP201; không retry sau successful upload. Các failures được lưu riêng, không phải automatic approval rejection.

Canonical authority: `docs/evidence/phase3-sepolia/preparation/project-d-v1.json`; Gate4 copy byte-identical. **329 UTF-8 bytes, không trailing newline**. SHA-256 `e1fb1c73f59faba1d4b98c0b5d70b36acc909f92b3f73fcbe70300e951dbed25`. Keccak256 `0x3a99c949d20eadb0ac80db540551e69b3ce3e8726b8af175306595e1e5309ce9`. Title `TrustLaunch Phase 3 Sepolia D`; description/milestone criteria giữ nguyên preparation. Metadata schema không chứa slug/economic deadlines; slug `phase3-sepolia-d`, goal/allocation1000000 raw, review/retry172800, budget20000000 thuộc fixture manifest, không thêm vào JSON. [Canonical manifest](./evidence/phase3-sepolia/gate4/canonical-metadata-manifest.json).

CID **`bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu`**. File ID `01a10e12-db43-737a-b8b4-c6ab63f26915`. Pin response `2026-10-05T21:57:58.971535+00:00` (UTC; ngày 06/10 Asia/Saigon). **Gate 4A phải dùng metadata URI `ipfs://bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu`**. [Pin result](./evidence/phase3-sepolia/gate4/metadata-pin-result.json).

Public gateway [read URL](https://gateway.pinata.cloud/ipfs/bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu) trả HTTP200, không auth/cookie. Verification `2026-10-05T21:58:36.615241+00:00`: byte-for-byte equality, SHA-256 và Keccak256 đều match canonical; JSON parses, full semantic JSON/title/description/milestones match, không unexpected mutation/canonicalization. [Readback verification](./evidence/phase3-sepolia/gate4/metadata-public-readback.json), [returned bytes](./evidence/phase3-sepolia/gate4/project-d-public-readback.json). Canonical → pin → CID → public read → integrity **PASS**. URI đã ghi vào Gate4 fixture; original preparation giữ nguyên.

Signing interface: existing **local frontend `/sepolia/create` + MetaMask EIP-6963**, bật Phase3 mode; current source tự bind Coordinator, kiểm tra account/chain và metadata, hiện explicit terms confirmation trước `RegistryGateway.createProject`/selected-provider wallet call. Gate3 accepted local Sepolia config giữ nguyên. Implementation/interface tồn tại **PASS**; runtime ví/current Creator control chưa chứng minh, không dùng local private-key/Forge signer để thay workflow. Chưa mở transaction confirmation, chưa ký/send. [Wallet/signing evidence](./evidence/phase3-sepolia/gate4/wallet-signing-readiness.json).

**MANUAL CREATOR WALLET CHECK REQUIRED**

Expected address: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`

Expected network: **Sepolia / 11155111**

User cần xác nhận MetaMask open, selected Creator đúng, Sepolia đúng và confirmation interface available; không initiate/confirm transaction để chứng minh. Chờ manual confirmation; không assume PASS.

Fresh before block **11851568**, after block **11851574**, canonical hashes rechecked bởi harness. Registry **3→3**, Project D absent/slug unused, Creator1900 mUSDC và Coordinator allowance0 không đổi; recorded token balances/supply, Creator ETH, role nonces, Reviewer balances/allowances/state, Coordinator/Staking bindings/zero ledgers và toàn bộ A/B/C snapshots không đổi sau bỏ block/time/performance fields. Không Project D enrollment/activation. [No-write comparison](./evidence/phase3-sepolia/gate4/no-blockchain-write-verification.json), [before](./evidence/phase3-sepolia/gate4/prerequisites-before.json), [after](./evidence/phase3-sepolia/gate4/prerequisites-after.json); RPC inventories chỉ permitted read methods. Không claim kiểm tra mọi storage slot/allowance. Generic preflight harness giữ URI=null/missing-URI simulation text lịch sử; authoritative metadata verification ở readback evidence, không claim creation simulation đã chạy.

**PHASE 3 SEPOLIA GATE 4 PREREQUISITES = BLOCKED**

**PROJECT D METADATA PUBLIC URI = VERIFIED**

**BLOCKERS = manual Creator wallet/signing verification required**

**Gate4A–4E NOT RUN; Gate5 NOT STARTED; public blockchain transactions/signatures = 0. STOP.**


## 17. Prerequisites closed / Gate 4A prepared — 2026-10-06 (Asia/Saigon)

Các BLOCKED/PENDING ở phần 1–16 được giữ nguyên là lịch sử; verdict hiện tại ở phần này. Người dùng xác nhận thủ công MetaMask mở, selected Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, Ethereum Sepolia chain11155111, confirmation interface available; chưa initiate/confirm transaction. Method = **manual MetaMask account/network match**, không phải agent-observed wallet control hoặc cryptographic signature. [Readiness](./evidence/phase3-sepolia/gate4/wallet-signing-readiness.json), [prerequisites](./evidence/phase3-sepolia/gate4/prerequisites-status.json).

**PROJECT D METADATA PUBLIC URI = VERIFIED**

**CREATOR SIGNING READINESS = PASS**

**PHASE 3 SEPOLIA GATE 4 PREREQUISITES = PASS**

**READY TO RESUME GATE 4A — CREATE PROJECT D**

Fresh pinned block **11851642**, hash `0xc396e25a70a9d665e249277042b46f91545fd805ff09f5d00c87c39370e94783`, T0 `1791238320`. Registry count3; slug `phase3-sepolia-d` unused / Project D absent; chain11155111; Creator ETH **2.173277008649261068**, mUSDC1900. Public gateway bytes freshly match all329 canonical bytes; existing metadata/criteria integrity hashes match unchanged preparation. Coordinator/Registry/token/Staking bindings and policy checked by existing frontend gateway; review/retry172800, ledgers/custody0. Existing A/B/C read only. [Fresh checks + simulation](./evidence/phase3-sepolia/gate4/gate4a-prepared.json), [RPC inventory](./evidence/phase3-sepolia/gate4/gate4a-prepared.json.rpc.json).

Actual `ProjectRegistry.createProject(ProjectInput)` from Solidity/frontend ABI, nonpayable, value0 ETH. Exact ABI-encoded calldata và decoded input được lưu trong [transaction package](./evidence/phase3-sepolia/gate4/gate4a-transaction.json); không invented ABI/method. Funding deadline **1791843120** (2026-10-13T05:12:00+07:00), submission deadline **1792447920** (2026-10-20T05:12:00+07:00); đúng T0+7days/T0+14days. Goal/allocation1000000, one milestone, metadataHash/criteriaHash canonical, reviewer Coordinator; budget20 không nằm trong create call.

`eth_call` simulation **PASS**; `eth_estimateGas` **2054825 gas**; gasPrice quote **1098241465 wei**, indicative estimate cost **0.002256694018318625 ETH**. Estimate không phải fixed gas limit/max-fee authorization. Simulation return ID/escrow chỉ hypothetical; actual project ID/escrow vẫn null đến confirmed receipt + authoritative Registry getters. Initial expected state Funding/milestone0 Pending từ escrow constructor; chưa có live escrow readback.

[Mandatory signing summary](./evidence/phase3-sepolia/gate4/gate4a-signing-summary.txt). **STOP tại explicit manual approval gate theo yêu cầu người dùng**. Không broadcast/signature/wallet request, approve/enroll/fund/activate/faucet/stake/invite, Gate5, commit/push. Before future signing recheck account/chain, slug/count, bindings, ETH/fees và deadlines còn future; dùng exact prepared inputs, không frontend-default deadline replacement. [Final no-write check](./evidence/phase3-sepolia/gate4/gate4a-no-write.json) ghi count3, D absent, role nonces/Creator ETH unchanged; method allowlist chỉ read/simulation/estimate, không send RPC. Không claim audit mọi storage slot hoặc browser acceptance.

**GATE 4A CREATE PROJECT D = READY FOR MANUAL SIGNING APPROVAL**

**PHASE 3 SEPOLIA GATE 4 = IN PROGRESS**

**PHASE 3 SEPOLIA ACCEPTANCE = IN PROGRESS**

**PHASE 3 = IN PROGRESS**

**Public blockchain writes/signatures = 0; Gate4B–4E NOT RUN; Gate5 NOT STARTED. STOP.**


## 18. Gate 4A create-form mismatch fixed / fresh package — 2026-10-06 (Asia/Saigon)

**Current authoritative state: PHASE 3 SEPOLIA GATE 4 = IN PROGRESS. STOP BEFORE BROADCAST.** Earlier approval/status wording in sections 1–17 and archived evidence is historical; the current instruction authorizes frontend correction and read-only preparation only. No Gate 4 transaction has been sent.

Mismatch history: `/sepolia/create` shared initial state contained two example allocations 400/600 against the default goal1000. Phase 3 inherited them; budget `milestones.length × 20` therefore displayed40 mUSDC. Add-only controls prevented reducing the form to canonical Project D's one milestone. The product design specifies `2 × milestoneCount × 10 mUSDC`, with no requirement for two defaults; Registry supports one. Fixed generic default to one allocation1000 (existing default goal), retained add support, added remove controls down to one. Project D title/slug/goal/deadlines/metadata are not hard-coded in the frontend.

Budget now uses shared `REVIEW_REWARD = 10000000` raw and `2n × BigInt(milestoneCount) × REVIEW_REWARD`, formatted in six-decimal mUSDC; 1→20, 2→40. The constant replaces the same literal in existing review policy validation, and create preflight verifies Coordinator `REWARD_PER_REVIEW` at its verified block. Contract economics and all contracts remain unchanged. [Frontend fix evidence](./evidence/phase3-sepolia/gate4/frontend-form-fix.json).

Validation PASS: all415 Vitest frontend tests (42files), separate6 Bun indexer tests,17 create-page tests including one default/add/remove and canonical metadata hash/one-milestone serialization with allocation1 mUSDC; decoded `createProject` calldata has exactly one milestone. `npx tsc --noEmit`, `npm run lint` (repository lint uses TypeScript), `npm run build`, and `git diff --check` PASS. No browser wallet submission was exercised.

Fresh prepared block **11851802**, hash `0xda89f974b19a28a5ea40181f0bcd377ad6d6ad948e1755f46e949e40ce5ae2d2`, timestamp1791240264. Preparation now preserves fixed canonical funding deadline **1791843120** and submission deadline **1792447920**, rather than recomputing them from the new block. Goal/allocation1000000 raw; metadata URI unchanged; exact329 public bytes and canonical hashes unchanged; reviewer `0x3af777bfc0679574ce946be46b2a2b4464cee2bf`. On-chain `REWARD_PER_REVIEW`10000000 yields reviewer budget20000000 raw (**20 mUSDC**), for later enrollment, not a transfer in createProject.

`ProjectRegistry.createProject(ProjectInput)` selector `0x21571704`, value0 ETH. Fresh `eth_call` **PASS**, `eth_estimateGas` **2054825 gas**. [Rebuilt transaction package](./evidence/phase3-sepolia/gate4/gate4a-transaction.json) includes exact calldata and independently decoded **ONE milestone**, no hidden second. [Fresh signing summary](./evidence/phase3-sepolia/gate4/gate4a-signing-summary.txt), [pinned preparation](./evidence/phase3-sepolia/gate4/gate4a-prepared.json), [82-call RPC inventory](./evidence/phase3-sepolia/gate4/gate4a-prepared.json.rpc.json). Fees/state/deadline validity require refresh before any later signing; simulation ID/escrow are hypothetical, actual ID/escrow remain null.

Final read-only check at **11851805**: Registry count **3**, slug unused / **Project D absent**, role nonces and Creator ETH unchanged. [No-write evidence](./evidence/phase3-sepolia/gate4/gate4a-no-write.json). All agent RPC calls used read/simulation/estimate allowlists; **zero blockchain writes, signatures, transaction hashes**. Initial sandbox run stalled on DNS restrictions, was interrupted, and successful live checks ran with approved read-only network access. This is an action inventory plus selected state checks, not an audit of every storage slot.

[Previous signing package](./evidence/phase3-sepolia/gate4/history-before-form-fix/gate4a-transaction.json), previous prepared evidence/RPC inventory/signing summary/no-write result retained in `history-before-form-fix/`; mismatch history above remains part of the report. Reproduction: run `prepare-gate4a.mjs gate4a-prepared.json`, then `package-gate4a.mjs`, then `verify-gate4a-no-write.mjs`; the network scripts forbid sending transactions.

**STOP BEFORE BROADCAST. Project D not created; no approve/enroll/fund/activate; Gate4B–4E NOT RUN; Gate5 NOT STARTED; no commit/push. PHASE 3 SEPOLIA GATE 4 = IN PROGRESS.**


## 19. Gate 4A confirmed / Gate 4B approval signing gate — 2026-10-06 (Asia/Saigon)

**Current authoritative state: PHASE 3 SEPOLIA GATE 4 = IN PROGRESS; GATE 4A CREATE PROJECT D = PASS.** Earlier blocked/prepared/not-created statements are preserved history. Canonical creation transaction `0x2c9b6996a8af8f8b9656dd850f1ed5a2cb3f52d7dfb2a3ceb5e0e973dfe8b3d1`, success at block11851922; Registry3→4. [Gate 4A verification](./evidence/phase3-sepolia/gate4/gate4a-verification.json), [receipt](./evidence/phase3-sepolia/gate4/gate4a-receipt.json). Project ID `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`, escrow `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848`. Exactly one Gate4 transaction has been sent so far; this Gate4B preparation sent zero.

Authoritative spender is **ReviewCoordinator `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF`**: `contracts/src/ReviewCoordinator.sol:213–238`, registerProject pulls token.safeTransferFrom(msg.sender,address(this),budget); budget =2×milestoneCount×REWARD_PER_REVIEW. `contracts/src/mocks/MockUSDC.sol:42–62` approve replaces owner/spender allowance and transferFrom checks allowance[from][msg.sender]. Frontend `reviewGateway.ts` reads Creator→Coordinator allowance, approves token with Coordinator argument and exact budget, then registers separately; `ReviewEnrollmentPanel.tsx` passes snapshot.reviewerBudgetFunded. No unlimited allowance design used.

Fresh pinned block **11851974**, hash `0x131971b59a939efe102f39e5010c555df54e794e21739d03de25ef8ceb39ef6a`, observed `2026-10-05T23:18:59.249Z`. Chain11155111; token decimals6; Creator **1900 mUSDC**, ETH **2.171239327466562533**. Creator→Coordinator allowance **0 raw /0 mUSDC**. On-chain reward10000000 and milestoneCount1 give **20000000 raw /20 mUSDC**, not the historical incorrect40. Registry count4 and canonical identity/bindings verified; escrow Funding, milestone0 Pending, goal/allocation1, contribution0; review/retry172800. Enrollment absent, proposal absent. Coordinator available/reserved/refundable/rewardCredit0, custody0; staking principal/slashCredit/custody0; escrow custody0.

**WRITE REQUIRED = YES.** Prepared exactly one token `approve(Coordinator,20000000)` call, owner Creator, canonical token, value0 ETH. [Transaction package](./evidence/phase3-sepolia/gate4/gate4b-transaction.json), [fresh state and simulation](./evidence/phase3-sepolia/gate4/gate4b-prepared.json), [RPC inventory](./evidence/phase3-sepolia/gate4/gate4b-rpc.json), [signing gate](./evidence/phase3-sepolia/gate4/gate4b-signing-summary.txt). Exact calldata eth_call returns true at pinned block; eth_estimateGas **46539 gas**, gasPrice **1093878620 wei**, indicative cost **0.00005090801709618 ETH**. Estimate is not a fixed fee authorization. Simulation does not persist allowance. Post-approval allowance/tx/receipt **N/A — not sent**.

Final read-only comparison block **11851974**: Creator nonce/ETH/token balance/allowance unchanged; D not enrolled, Funding, no proposal; Coordinator and staking ledgers unchanged. RPC allowlist excludes signing/send methods. Selected state checks do not audit all storage. Initial sandbox DNS failure was resolved with approved read-only network access; no auto-review rejection. No production/frontend/contracts changes for Gate4B, no commit/push.

Expected approval result: allowance20, no enrollment, no reviewer-budget transfer, Funding unchanged, no staking/invitation. Before any later authorized signing, refresh state/fees and current wallet/network; after exactly one approval receipt, verify success/allowance/balances/accounting and stop. Existing MetaMask/frontend signing flow retained; no signature or wallet call made here.

**GATE 4B = BLOCKED — AWAITING EXPLICIT MANUAL APPROVAL.**

**STOP at the signing gate required by the user's Gate4B request. Gate4C–4E/Gate5 NOT STARTED.**


## 20. Gate 4B confirmed / Gate 4C preflight, simulation và signing gate — 2026-10-06 (Asia/Saigon)

**GATE 4A = PASS; GATE 4B = PASS; GATE 4C = READY FOR SIGNING. STOP BEFORE BROADCAST.** Các trạng thái cũ ở trên được giữ nguyên như lịch sử. Gate 4B approval `0xdfc408ea9bcadd01fe8665f477e3d2f71c9e47cdf1a968d0af9b8adc1ec7f9ef` đã thành công, allowance chính xác20 mUSDC; [Gate 4B verification](./evidence/phase3-sepolia/gate4/gate4b-verification.json). Gate 4C chỉ chuẩn bị/simulation; **public transactions/signatures trong lượt này =0**. Không commit/push, không sửa contracts/frontend, không bắt đầu Gate5.

### Authoritative API / implementation

`ReviewCoordinator.registerProject(bytes32 projectId)`, nonpayable, chỉ một argument canonical Project D ID `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`; caller phải là Registry creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Escrow lấy từ Registry, không truyền trực tiếp. Budget lấy từ `2 × escrow.milestoneCount() × REWARD_PER_REVIEW`: 2×1×10000000 =20000000 raw /20 mUSDC. Review/retry đọc từ escrow, bắt buộc172800 seconds mỗi period; không truyền deadlines/budget/escrow. Enrollment không kiểm tra deadline hiện tại: kiểm tra Funding, currentMilestone0, milestone0 Pending/rejectionCount0. `token.safeTransferFrom(msg.sender,address(this),budget)` khiến **Coordinator là spender và recipient**, exact custody delta phải bằng budget.

Stored Project: exists=true, closed=false, canonical creator/escrow, available20000000, reserved0, refundable0, openProposal/openReview zero; global totalAvailable +20000000. Không gọi staking, escrow mutator hoặc proposal API. Events đúng thứ tự: MockUSDC Approval(owner,Coordinator,0), Transfer(owner,Coordinator,20000000), Coordinator RewardFunded(projectId,owner,20000000), ProjectRegistered(projectId,escrow,owner,20000000,policyHash).

Revert conditions: Registry UnknownProject; Unauthorized; AlreadyRegistered; TimestampOverflow; InvalidEscrow (identity/code/reverse-ID/reviewer/token); EnrollmentTooLate (Funding/current/milestone/rejections); UnsupportedProjectTerms (review/retry/count); propagated InvalidMilestoneId; SafeTransferLib TokenBalanceQueryFailed /TokenCallFailed (bao gồm insufficient allowance/balance); UnsupportedTokenBehavior; ReentrantCall; checked arithmetic/invalid ABI may also revert. Registration is atomic: failed transfer rolls back enrollment/accounting. [Implementation inspection, exact conditions và source hashes](./evidence/phase3-sepolia/gate4/gate4c-implementation.json). Frontend ABI/gateway dùng registerProject args=[projectId]; approval là action riêng. Enrollment/late/binding/terms/two-milestone/unknown-project tests đã được đọc; không đổi contract nên validation tập trung exact live call + deployed-state fork. [Bytecode validation](./evidence/phase3-sepolia/gate4/gate4c-bytecode-validation.json): Coordinator/Staking/Registry/MockUSDC/D escrow runtime match compiled artifacts exactly outside compiler immutable ranges; immutable bindings được xác nhận bằng fresh getters.

### Fresh read-only preflight

Pinned block **11852070**, hash `0xf2dc6525633bb8eccf3bbfd72080e0c0afe4183491ace9bf664e2139be63dedf`, timestamp **1791243492**, observed `2026-10-05T23:38:27.923Z`. Chain11155111, Registry count4, canonical creator/ID/escrow/reverse lookup/slug/bindings verified. Escrow `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848`: Funding; one milestone, Pending/rejectionCount0/current0; goal/allocation1 mUSDC, contribution/custody0. Funding deadline1791843120; submission deadline1792447920; metadata URI unchanged. Reward10 mUSDC, reviewer budget20 mUSDC; review/retry48h. Creator balance **1900 mUSDC**, allowance **20 mUSDC**. Coordinator D enrollment absent, available/reserved/refundable0, pointers0; proposal/review/locks absent. Global Coordinator/staking ledgers/custody0. A/B/C Registry raw records/creator/escrow/reviewer/state match Gate1 baseline; all three remain unenrolled. [Full preflight](./evidence/phase3-sepolia/gate4/gate4c-preflight.json), [allowlisted public RPC responses](./evidence/phase3-sepolia/gate4/gate4c-rpc.json).

### Exact transaction / simulation

One call, from canonical Creator to Coordinator `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF`, value **0 ETH**, method `registerProject(bytes32 projectId)`, calldata `0x21897cdd6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`. No multicall/approval/funding/activation/faucet/stake/proposal. [Unsigned transaction](./evidence/phase3-sepolia/gate4/gate4c-transaction.json).

Pinned Sepolia `eth_call` PASS, empty return; fresh `eth_estimateGas` **238140 gas**, gasPrice quote **964781116 wei**, indicative cost **0.00022975297496424 ETH**. Estimate is not a fixed gas limit/max-fee authorization.

[Post-state simulation](./evidence/phase3-sepolia/gate4/gate4c-simulation.json) **PASS**: disposable loopback Anvil fork pinned to block11852070, exact pre-state matched live getters, one local impersonated enrollment transaction, no private key/signature. Upstream proxy allows only read-only RPC; public send/sign methods are rejected. Local receipt/hash belongs only to fork, **not Sepolia evidence**. Post-state: D enrolled, available20/reserved0/refundable0/pointers0; totalAvailable +20; Creator1900→1880; Coordinator custody0→20; allowance20→0. Escrow Funding/milestone Pending and all collected terms/milestones/proposals/reviews/locks unchanged; no project contribution/custody increase; staking ledgers and sampled Creator/reviewer stake getters unchanged. Full collected A/B/C snapshots unchanged. Only four expected events, with exact addresses/arguments verified. This is deployed execution plus selected getter/event verification; no claim to audit every storage slot.

Two simulation harness issues were corrected before PASS: read-only receipt query was initially missing from the proxy allowlist; frontend MockUSDC ABI omits event definitions, so event decoding now uses the compiled contract artifact. [First attempt](./evidence/phase3-sepolia/gate4/gate4c-first-simulation-attempt.json), [second attempt](./evidence/phase3-sepolia/gate4/gate4c-second-simulation-attempt.json) retained. Neither sent a public transaction. Initial sandbox DNS restriction required approved read-only network execution; no approval rejection.

Final fresh live readback block **11852072**, hash `0xa8584311e56d58a21aed20bbcbaea01724f85c2180e38bd6429bfd6772a697c4`: collected D/A/B/C/accounting/staking/Creator nonce/ETH/token/allowance unchanged from preflight; D still **not enrolled** on Sepolia. Pinned block hash rechecked. [No-write verification](./evidence/phase3-sepolia/gate4/gate4c-no-write.json). Wallet address is the validated transaction caller/Registry creator; no browser wallet session/signing request was invoked.

### Mandatory signing stop

[Full signing summary](./evidence/phase3-sepolia/gate4/gate4c-signing-summary.txt). **STOP for explicit manual approval, required directly by the user's Gate 4C instruction: “DO NOT broadcast.”** Before any separately approved signing, refresh account/network, allowance/balance, unenrolled Funding/Pending state and fee estimate. Expected enrollment balance1880 mUSDC, allowance0, available budget20; no invitation/staking/project funding/activation; A/B/C unchanged.

**GATE 4C = READY FOR SIGNING. Public broadcast0/signatures0. Gate4D–4E/Gate5 NOT STARTED. STOP.**
