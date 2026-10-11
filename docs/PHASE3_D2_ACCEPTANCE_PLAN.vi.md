# Project D2 — R5A creation preflight / signing gate

Ngày 06/10/2026. SOURCE HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`; working tree chưa commit. **D2-A CREATION = PASS. D2 đã tạo trên Sepolia**, receipt success block `11853092`, tx `0xbf0c602200c3337cd37752c98f427cb534aab4e142ced43fbad09080f4e8dd2d`. Project ID `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`; escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`; cả hai prediction MATCH. Registry0→1, Funding/Pending, reviewer NEW Coordinator; metadata canonical V2 VERIFIED. Không enrollment, budget movement, contribution, activation, staking, proposal/invitation hoặc MockUSDC transfer. Chính xác ONE approved transaction, extra transactions0. **STOP — wait for D2-B preparation; D2-B chưa bắt đầu.**

R5 offline/publication V1 và R5A READY FOR SIGNING bên dưới là lịch sử; signing gate đã được user explicitly approve và execute đúng ONE D2-A transaction. Evidence current: `docs/evidence/phase3-secure-redeployment/d2/01-create/d2-create-postmine-verification.json`. End-to-end acceptance vẫn pending.

D2 là dự án canonical để nghiệm thu generation đã sửa HIGH-1. Old D (`0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`, escrow `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848`) giữ HISTORICAL / SUPERSEDED; factory/escrow immutable cũ không nhận sửa source. Không mutate old D, không tái sử dụng ID, CID hay evidence D cho D2. HIGH-1 FIXED IN SOURCE / DEPLOYED / R3 VERIFIED / R4 PASS / AWAITING END-TO-END ACCEPTANCE. Production HIGH-2 OPEN; full audit còn BLOCKED.

## Stack và canonical parameters

| Trường | Giá trị |
|---|---|
| Chain | Ethereum Sepolia / 11155111 |
| Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` / 6 decimals |
| NEW Registry | `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547` / deployment block 11852376 |
| NEW Coordinator / reviewer | `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` |
| NEW Staking | `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` |
| Coordinator/Staking deployment block | 11852524 |
| TITLE | Project D2 — Remediated Phase 3 Acceptance |
| SLUG | `phase3-sepolia-d2` |
| GOAL | 1 mUSDC = `1000000` raw |
| MILESTONE COUNT | 1; milestone index 0 |
| ALLOCATION 0 | 1 mUSDC = `1000000` raw |
| FUNDING DEADLINE | `1791892800` / 13/10/2026 12:00 UTC / 19:00 Việt Nam (UTC+7) |
| SUBMISSION DEADLINE 0 | `1793102400` / 27/10/2026 12:00 UTC / 19:00 Việt Nam |
| REVIEW PERIOD | `172800` seconds = 48h |
| RETRY PERIOD | `172800` seconds = 48h |
| REVIEWER BUDGET | 20 mUSDC = `20000000` raw = 2 attempts × 10 mUSDC |
| METADATA URI | `ipfs://bafkreihhjpgbufn7xofx65betaeqpq5beypdtzky67ksvxgq67s2tkukce` / canonical V2 verified |

Funding window hơn 7 ngày từ snapshot R4; submission sau funding 14 ngày, đủ allowance/enrollment/funding/activation, stake và evidence. Khuyến nghị hoàn tất create và enroll trước 10/10/2026 12:00 UTC, activate trước 12/10/2026 12:00 UTC, evidence đầu trước 15/10/2026 12:00 UTC. Để ít nhất 24h review time sau accept; thao tác proposal/accept ngay sau evidence. Dành thời gian thật 48h cho review và 48h cho retry, không time-warp Sepolia. Submission deadline không phải fixed finalization deadline: reviewDeadline tính từ block.timestamp khi submit; lấy getter và source hiện hành làm authority. Nếu không còn đủ ít nhất 72h trước funding deadline, hoặc kế hoạch evidence/retry không còn đủ cửa sổ, STOP và chuẩn bị metadata/terms version mới trước create; không blindly copy old D. Deadline không đổi được sau create. Protocol authority là canonical RPC block timestamp, không browser clock; offline builder dùng timestamp kiểm thử cố định `1791244800`, không fresh preflight.

## Metadata và serialization

[Payload upload-ready](evidence/phase3-secure-redeployment/d2/00-preparation/d2-metadata-v1.json): version1 theo `prepareProjectMetadata` frontend; keys theo insertion order version/title/description/milestones, UTF-8 JSON.stringify, không BOM/newline. Payload nêu rõ D2/remediated generation và ba địa chỉ mới; chỉ public data. Title old D `TrustLaunch Phase 3 Sepolia D`, slug `phase3-sepolia-d`: distinct.

- Exact byte length: **685**.
- SHA-256: `ff423fa1551de7591888ed662f087cccb1c9855402c7ff777713d21099bb97da`.
- Keccak256: `0x9adf8ef9317143de5a73a2ee5e8ed8bfa0a39921d1c0718d6008ebe9971c6dac`.
- Criteria hash: `0xf1bcfb97f306d43d5028afd98d6108d1240604b8e97c79fea8c971e5c2562805`.

Existing pinning service thiếu PINATA_JWT và UPLOAD_ALLOWED_ORIGIN; access-token configuration riêng không đủ. Không đọc/in secret, không publish. Khi tooling được cấu hình hợp lệ: upload đúng bytes → nhận CID thật → public fetch exact bytes → verify byte length/SHA/keccak/schema/criteria → URI `ipfs://<actual CID>` → regenerate serialized input/calldata. Không coi predicted CID hay placeholder là publication proof.

[Form state](evidence/phase3-secure-redeployment/d2/00-preparation/d2-form-state.json) có phase3=true, goal/allocation strings `1`, exactly one milestone, reviewer mới, review/retry48h, URI PENDING. Không hidden second milestone; metadata milestones cũng length1. R4 defaults goal1000 phải được thay bằng1 trước future create. Reviewer budget display 20 mUSDC; target NEW Registry từ local R4 config. Script `cd frontend && bun scripts/r5-d2-offline.ts` dùng chính `buildRegistryCreateInput`, `prepareProjectMetadata`, ABI và `parseUnits(value,6)`; bigint conversion, không floating point economics.

[ProjectInput local-only](evidence/phase3-secure-redeployment/d2/00-preparation/d2-project-input.local-only.json) và [unsigned calldata local-only](evidence/phase3-secure-redeployment/d2/00-preparation/d2-calldata.local-only.json) lưu đầy đủ decoded arguments, one milestone, hashes/units/deadlines. Selector `0x21571704`; from creator, to NEW Registry, value0. Metadata URI local-only `https://d2-metadata.invalid/upload-pending.json` là reserved invalid domain, KHÔNG public metadata, KHÔNG signing payload. Encode → decode → re-encode exact byte equality PASS. **Canonical serialization FAIL/PENDING và canonical exact calldata chưa thể hoàn thành khi URI chưa có.** File prediction ID chỉ là `projectIdFor(creator,slug)`, không deployed ID; escrow address vẫn pending. URI thay đổi làm calldata thay đổi, cần regenerate/review toàn bộ.

## Namespace và local simulation

R4 pinned read tại block11852614 / hash `0xd6c2bac05312c2cf1d259d7d6f69492e867158f2e22892fa1d9c46ab864807b2` lúc 06/10/2026 01:27:06 UTC cho NEW projectCount0 / enumeration empty: slug chưa dùng tại snapshot đó. Đây là evidence lịch sử, task offline không refresh Sepolia; không claim latest-chain absence. Old D slugHash và metadataHash được script so sánh khác D2; title/slug khác như trên. ID namespace là chain + Registry + projectId, evidence dùng `docs/evidence/phase3-secure-redeployment/d2/`, không đường dẫn old D. Fresh preflight phải recheck count0, exact creator+slug identity absence và bindings.

`contracts/test/D2OfflinePreparation.t.sol` chạy isolated Forge EVM với deployed local remediated Registry/Coordinator/Staking/token. **Local creation PASS**: count0→1, Funding(0), Pending(0), goal/allocation1000000, deadline đúng, milestoneCount1, reviewer=local new Coordinator, enrollmentRegistry=local Registry, not enrolled, budget/custody/allowance0, contributions0, staking principal0, reserved reward0; không proposal/invitation/activation tại post-create checkpoint. Token constructor supply chỉ thuộc local fixture, không Sepolia faucet. Metadata hash/criteria/slug/deadline exact D2; dependency addresses được thay bằng local deployments và URI local-only. Không claim exact live-address fork simulation, không substitutes fresh Sepolia simulation. Sau checkpoint, test bổ sung fixture local funding/enrollment để kiểm chứng HIGH-1; đó không phải post-create state hay public writes.

**HIGH-1 bắt buộc:** immediately after create, before enrollment, read-only `activateProject` → `FundingGoalNotReached` vì check goal chạy trước enrollment. Revert này chưa chứng minh enrollment fix. Thêm read-only isolated fork/state fixture tại fresh Sepolia checkpoint, funded but unenrolled, giữ remediated code/wiring → exact `EnrollmentRequired`; không gửi activation tx, không fund live chỉ để làm negative case. Lưu state overrides/fork inputs và limitations. Local test đã chứng minh guard này, nhưng fresh public-context evidence vẫn bắt buộc. Nếu fork/override tooling không khả dụng, STOP acceptance proof; không tuyên bố missing-enrollment reason từ unfunded revert. Sau real enroll + funding, fresh activation simulation phải PASS trước gate activation một tx.

## Gate R5-create expected state

NEW Registry count **0→1**, một ProjectCreated đúng creator/slugHash/metadataHash/public URI, readback exact projectId và escrow, token đúng, reviewer=NEW Coordinator, enrollmentRegistry=NEW Registry. Funding / milestone0 Pending; not enrolled; reviewer budget transfer NO; contribution NO; activation NO; staking NO; invitation NO. Creator funding goal1 + reviewer budget20 là **21 mUSDC riêng biệt**, không escrow goal21. Reward10 mUSDC mỗi attempt, maximum2 attempts; staking yêu cầu100 mUSDC reviewer riêng, không lấy từ goal/budget. Các số và balances phải recheck policy getters từ block fresh.

## Future sequence — mỗi bước STOP, KHÔNG execute

Mỗi write riêng: fresh pinned chain/block/hash/account/code/bindings/balance/allowance/state/deadline read → exact sender/to/value/calldata simulation và estimate → explicit signing gate ghi args, fees/gas/nonce/max cost/expected effects → **exactly ONE transaction** → receipt status1 → exact expected event → independent canonical RPC readback → STOP. Không tự nối bước sau; scope hiện tại không tạo signing packet Sepolia.

| Bước | Action và evidence bắt buộc |
|---|---|
| Metadata prerequisite | Public CID/hash verification; regenerate exact canonical calldata; no blockchain write |
| D2-A / R5 | **PASS / CREATED**; receipt success block11853092; ProjectCreated và canonical readback verified; STOP |
| HIGH-1 negative checkpoint | Hai read-only activation simulations như trên; không ký/gửi; STOP |
| D2-B / R6 | Fresh allowance creator→NEW Coordinator. Nếu cần approve exact20000000, one tx + Approval + readback; nếu đủ thì evidence read-only/skip, không tx giả; STOP |
| D2-C / R7 | Creator registerProject(exact new ID); RewardFunded + ProjectRegistered, budget20, ack true, Funding/Pending; STOP |
| D2-D allowance / R8a | Fresh contributor→new escrow allowance, approve exact1000000 nếu cần, riêng one tx + Approval; STOP |
| D2-D contribution / R8b | contribute1000000; ContributionReceived, total/custody1, still Funding; STOP |
| D2-E / R9 | Fresh ack+funding+deadline and simulation PASS; activate; ProjectActivated, Active/InProgress; STOP |
| Reviewer funding | Faucet only nếu thiếu, fresh account/need/amount/limits, one tx + token Transfer/readback; STOP |
| Reviewer allowance | Approve staking100 mUSDC nếu cần, one tx + Approval; STOP |
| Reviewer staking | Stake100 mUSDC, stake event/balance/principal/locks/eligibility; real activation delay48h, cap4; STOP |
| D2 evidence | Creator submitEvidence(0, exact public hash/URI); evidence event, milestone InReview, fresh reviewDeadline; STOP |
| D2 proposal | Creator proposeReview chỉ SAU evidence: source snapshot cần InReview/evidenceHash/deadline; eligible staked reviewer, budget/attempt/window; proposal event; STOP |
| D2 acceptance | Reviewer acceptReview trước acceptBy và đủ minimum24h review; accepted event/lock/snapshot; STOP |
| D2 decision | Reviewer approve hoặc reject bằng recordDecision, exact immutable evidence/criteria snapshot, event/reward settlement; STOP |
| D2 timeout/retry | Nếu timeout: chờ actual on-chain deadline, separate timeout tx; nếu reject/timeout, separate retry submission đúng retry window48h, attempt2 rồi proposal/accept/decision riêng; STOP mỗi tx |
| D2 finalization | finalize milestone sau trạng thái/deadline đúng; finalize event, allocation/terminal ledger; STOP |
| D2 claims/refunds | Creator claim, reviewer reward claim, budget close/refund/claim, contributor refund nếu nhánh refundable, unstake nếu hợp lệ: mỗi action one tx, đúng role/amount/event/balance; STOP |

Một D2 một milestone không chứng minh đồng thời nhánh approve-success và refund-terminal. Chọn nhánh trước signing, record coverage đã thực hiện; nhánh chưa chạy phải PENDING hoặc separate newly authorized fixture, không fake evidence. Đối chiếu tên event và điều kiện function bằng ABI/source tại mỗi gate; calldata preparation hiện tại chỉ create local-only.

## Evidence, STOP và rollback

[Evidence index](evidence/phase3-secure-redeployment/d2/README.md) liệt kê các thư mục future; hiện chỉ có `00-preparation`, không fabricate receipt/tx/hash/event/screenshots của future gates. Mỗi gate cần public before snapshot, timestamp UTC/Việt Nam, chain/block/hash, exact args/calldata, metadata/evidence bytes+hashes, fresh simulation + revert decoding, explicit approval reference, receipt/logs, independent RPC after, identity/ledger invariants, old D read-only comparison. Không secret/cookie/auth/header/key/RPC credential.

STOP nếu CID/public bytes thiếu/sai; source/artifact/config drift; wrong chain/account/code/Registry/reviewer/token; count/slug unexpectedly occupied; goals/allocations/periods sai; deadlines không đủ; stale read/simulation; unexpected budget/allowance/contribution/ack; tx uncertain/reorg/status0/log mismatch; receipt không xác minh được. Không retry blind: reconcile tx hash/nonce trước. Không sign second corrective tx trong cùng gate.

Immutable projects không rollback terms/code: archive evidence và supersede bad D2 bằng plan version mới nếu được authorize; không mutate old D, không delete history, không tự tạo D3. Rollback frontend về verified historical read-only release, giữ Phase3 writes disabled nếu bindings/acceptance fail. Preserve riêng namespace/DB/cursors. Production deployment/indexer release/HIGH-2 remediation là scope riêng.

## Validation

Frontend426 PASS; indexer7 PASS; contracts130 PASS (129 baseline + 1 D2 rehearsal); typecheck/lint PASS sau sửa union narrowing trong script, initial failure giữ evidence; build PASS; Forge format PASS; git diff --check PASS. Repo không có frontend formatter script/config; JSON payload deliberately giữ canonical frontend bytes, không pretty-format payload. Forge có warning signature-cache read-only, không test failure. Log đầy đủ tại `00-preparation/`; đây không phải end-to-end acceptance.

**Dừng tại upload-ready metadata và local-only calldata. BLOCKED: public URI/CID, canonical serialized input/calldata và fresh Sepolia preflight còn pending.** Không blockchain writes/signatures, D2 chưa tạo, old D unchanged bởi task, production không đổi.


## D2 metadata publication check — 06/10/2026

**D2 METADATA PUBLICATION = BLOCKED; D2 creation = NOT YET EXECUTED; READY FOR FRESH SEPOLIA PREFLIGHT = NO.** Exact prepared payload giữ nguyên 685 bytes; SHA-256 `ff423fa1551de7591888ed662f087cccb1c9855402c7ff777713d21099bb97da`, Keccak256 `0x9adf8ef9317143de5a73a2ee5e8ed8bfa0a39921d1c0718d6008ebe9971c6dac`. UTF-8 JSON.stringify insertion order, no BOM/no newline và hash verification PASS. Payload có D2/remediated generation, ba địa chỉ mới, một milestone, old D historical/superseded; nhưng **không chứa slug `phase3-sepolia-d2`, goal 1 mUSDC hoặc reviewer budget 20 mUSDC** theo yêu cầu publication. Các giá trị này nằm trong form state riêng. Không tự sửa authoritative bytes đã hash, không upload payload chưa đạt content check. Cần xác nhận publish nguyên bytes hay chuẩn bị version mới có các nội dung còn thiếu trước publication.

Đính chính blocker tooling trước: có evidence deployed pinning endpoint `https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins`, origin `https://trustlaunch.pages.dev` và local upload access token present; thiếu local PINATA_JWT/UPLOAD_ALLOWED_ORIGIN không chứng minh remote worker unavailable. Remote availability chưa kiểm tra vì content gate BLOCKED. Không in secret values. CID/canonical URI/public readback/canonical ProjectInput/canonical unsigned calldata vẫn PENDING; local-only artifacts giữ nguyên. Không fresh Sepolia simulation/read, signatures, blockchain writes hoặc push. Evidence: `docs/evidence/phase3-secure-redeployment/d2/00-preparation/d2-metadata-publication-check.json`.


## R5A — D2-A READY FOR SIGNING (06/10/2026)

Fresh block `11853058` / `0x88cafbc9131b0912ca950aa2e4c1b98dd5ecfcd1c57d4e4cb1ae59456d03dd6b`. Creator nonce31/pending31; Registry CREATE nonce1. Predicted ID `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`; escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43` (conditional on no intervening Registry creation). Gas estimate `2135193`, gas limit `2562232`, maxFee `1199115372` wei/gas, priority `1000000` wei/gas, maximum cost `3072411777830304` wei, value0.

V2 SHA256 `e74bcc1a15bfbb8b7f7424980907c3a1261e39e558f7d52adcd0f7e5a9aa8a11`; Keccak256 `0x1487c20b0500204159c785bff3a29b3d64752c821f47f2208b3039b01672d1ad`; 832 bytes. Rebuild source PASS; deployed four runtimes match build outside immutable references; wiring getters match. Simulated escrow runtime extracted and compared; bindings/terms verified by getters. Public `eth_call` success and local fork ProjectCreated verify deterministic ID/CREATE prediction, count0→1, Funding/Pending, no enrollment/proposal, no token transfer or budget/staking changes.

HIGH-1 fixture isolated on local fork: unmodified unfunded state → FundingGoalNotReached; override only totalContributed (build storageLayout slot3) to1000000 while ack=false → EnrollmentRequired. This conceptual guard proof does not demonstrate real funding/token custody. No approve, contribution, activation, enrollment or faucet transaction executed. The only unsigned state execution was exact create on ephemeral localhost fork, subsequently discarded; no Sepolia writes/signatures.

[Exact signing summary](evidence/phase3-secure-redeployment/d2/01-create/d2-create-signing-summary.txt). D2-A CREATED = NO. End-to-end acceptance remains pending. Refresh changing state/fees before signing; wait for explicit manual approval.


## D2-A — authorized creation PASS (06/10/2026)

User explicitly approved exactly ONE createProject transaction, nonce31/value0. Final refresh block11853091: chain11155111, account exact, latest/pending nonce31, Registry count0/CREATE nonce1, creator slug unused, metadata bytes/hash/public readback verified, exact canonical simulation PASS. Fresh gas estimate2135193, limit2562232, maxFee2159235402 wei/gas, priority1000000 wei/gas, maximum cost5532462042537264 wei; signed target/calldata match approval.

TX `0xbf0c602200c3337cd37752c98f427cb534aab4e142ced43fbad09080f4e8dd2d`; receipt success block `11853092` / `0x7712e8fbe37e36535d8b88e93f4b140ca206d97224d6ccf3a88c85f199836214`. ProjectCreated ID `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`; both match predictions. Creator/reviewer/token/enrollmentRegistry exact; goal1000000, one milestone allocation1000000, funding deadline1791892800, submission deadline1793102400, periods172800, exact metadata URI/hash/criteria. Funding/Pending, totalContributed0, escrow token balance0, enrollment=false, proposal=false/proposalNonce0. Token/Coordinator/Staking storage and balances/accounting, old Registry and old D proofs unchanged; creator→Coordinator allowance unchanged. Sole receipt log is ProjectCreated; no MockUSDC transfer. Escrow runtime exact match with R5A remediated simulated runtime. Nonce after32/pending32.

Independent provider `https://rpc.sepolia.ethpandaops.io` confirms receipt/block hash, canonical project/count/state/enrollment at receipt block. Initial dRPC/1rpc verification failures retained as historical evidence; only read-only verification repeated, never sign/send again. Gas used2117222, effective price1027986465 wei/gas, actual cost2176475559400230 wei.

[Post-mine verification](evidence/phase3-secure-redeployment/d2/01-create/d2-create-postmine-verification.json) · [Receipt](evidence/phase3-secure-redeployment/d2/01-create/d2-create-receipt.json) · [Independent readback](evidence/phase3-secure-redeployment/d2/01-create/d2-create-independent-readback.json). D2-A PASS; D2-B and all other writes NOT EXECUTED. **STOP — wait for D2-B preparation.**


## D2-B — allowance check và approval preparation (06/10/2026)

**D2-B REVIEWER BUDGET APPROVAL = READY FOR SIGNING. Approval chưa ký/chưa broadcast; chưa PASS on-chain.** Fresh Sepolia chain ID `11155111`, block `11853123`, hash `0x30b5ede2ff7976ebc13f0db3bc1674b07ce1d06346b81bb5c766427631d18d89`, block time `2026-10-06 03:09:00 UTC` / `10:09:00 Việt Nam`. Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`; `contracts/src` không drift so với HEAD.

Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` có `1900 mUSDC` (`1900000000` raw) và `2.160364775114970105 ETH`. Allowance chính xác tới ACTIVE Coordinator `0x7526bDd1F33f98fb30FA60eaeA404A2023713555` trên canonical MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` = **0 raw**. Required budget getter-derived = `2 × 1 × 10000000 = 20000000 raw` (20 mUSDC). Không sử dụng allowance historical Coordinator. Source enrollment gọi `token.safeTransferFrom` từ Coordinator; frontend đọc allowance và approve đúng `config.coordinatorAddress`.

D2 ID `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, escrow `0xbAbc80760486Bd170580Cedb21E36883d338ee43`: Funding(0), milestone0 Pending(0), enrollment.exists=false, isEnrolledEscrow=false. D2 available/reserved/refundable=0; Coordinator totalAvailable/totalReserved/totalRewardCredit/totalRefundable=0; Creator/Coordinator/escrow token balances ghi trong preflight.

Chuẩn bị đúng một unsigned `approve(Coordinator,20000000)` gửi tới MockUSDC, Creator sender, value0 ETH, nonce32. Public pinned `eth_call` trả true; unsigned local Anvil fork thực thi thành công, allowance poststate exactly20000000, duy nhất một Approval(owner,spender,amount) log, không Transfer; toàn bộ token balances/supply, D2 state/milestone/enrollment và Coordinator accounting không đổi. Local receipt/hash chỉ là simulation, không Sepolia receipt/transaction. Gas estimate46539, suggested limit55847 (20% margin), maxFeePerGas1245036373 wei, maxPriorityFeePerGas1000000 wei, maximum gas cost69531546322931 wei. Fees/nonce/state phải refresh trước ký ở lượt sau.

Evidence: [preflight](evidence/phase3-secure-redeployment/d2/02-budget-approval/d2b-preflight.json), [allowance](evidence/phase3-secure-redeployment/d2/02-budget-approval/d2b-allowance-readback.json), [simulation](evidence/phase3-secure-redeployment/d2/02-budget-approval/d2b-approval-simulation.json), [signing summary](evidence/phase3-secure-redeployment/d2/02-budget-approval/d2b-signing-summary.txt). Reproduce preparation: `cd frontend && node scripts/d2b-budget-readonly.mjs` (read-only public RPC + ephemeral local simulation; không public send).

**STOP tại signing gate. NEXT ACTION: WAIT FOR EXPLICIT MANUAL APPROVAL.** Public blockchain writes0; signatures0; token movement0. Không enroll/contribute/activate/faucet/stake/invite/revoke historical allowance; không bắt đầu D2-C; không push/deploy.
