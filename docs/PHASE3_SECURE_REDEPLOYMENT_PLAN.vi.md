# Phase 3 — kế hoạch redeploy an toàn sau HIGH-1

Ngày 06/10/2026 (Asia/Saigon). **PREPARATION ONLY — không cho phép deploy, ký, gửi transaction, push hoặc thay production.** HIGH-1 fixed locally, chưa deployed; full system audit vẫn BLOCKED; HIGH-2 chưa khắc phục. Các địa chỉ bên dưới là historical, không phải cấu hình remediated.

## 1. Root cause và chứng minh invariant từ code

Trước fix, `activateProject()` chỉ kiểm tra Funding và goal reached; enrollment chỉ nằm trong Coordinator. Caller trực tiếp có thể activate escrow immutable trước enrollment, làm `registerProject()` không còn hợp lệ.

Đã đọc `contracts/src/MilestoneEscrow.sol`, `ReviewCoordinator.sol`, `ReviewerStaking.sol`, `ProjectRegistry.sol` và tests. Đây là proof theo source, bổ sung cho tests:

- Constructor escrow: reviewer EOA hoặc contract không expose `registry()` giữ `enrollmentRegistry = 0` (legacy). Nếu reviewer expose registry getter thành công với dữ liệu không rỗng, phải đúng 32 bytes, registry phải có code và bằng `msg.sender` đang deploy escrow, token getter phải match fundingToken. Sai binding revert `InvalidCoordinatorBinding`. Registry gọi `new MilestoneEscrow`, nên caller ở constructor đúng là Registry.
- Với canonical Coordinator mới, `registry`/`token`/`staking` là immutable; escrow reviewer cũng immutable. `enrollmentRegistry` được chốt lúc tạo, không đọc frontend và không có setter.
- Acknowledgement là `ReviewCoordinator.isEnrolledEscrow[escrow]`, không phải một hàm acknowledge mà bất kỳ caller nào cũng gọi được. Mapping public chỉ có getter; assignment duy nhất nằm cuối `registerProject`.
- Chỉ creator trong identity của Registry được register. `_identity` kiểm tra creator, escrow, code, reverse mapping, escrow creator/reviewer/token; reviewer phải chính Coordinator. Project chưa register, escrow Funding, milestone đầu Pending/current0/rejection0, review/retry đúng 172800. Có thể enroll khi chưa fund hoặc đã đủ goal nhưng chưa activate; không bắt buộc contribution = 0. Không có fundingDeadline guard riêng ở register: kế hoạch yêu cầu deadlines còn hữu dụng trước khi ký.
- Budget = `2 × milestoneCount × 10e6`. Sau transferFrom và xác minh exact balance delta mới set acknowledgement true rồi emit RewardFunded/ProjectRegistered. Thiếu allowance, token lỗi hoặc delta sai revert toàn bộ state/budget/mapping. `nonReentrant` ngăn callback register lại.
- Activation kiểm tra Funding, sau đó đủ goal, rồi nếu binding khác zero đọc `isEnrolledEscrow(address(this))` từ **immutable reviewer**. False, API lỗi hoặc malformed đều fail closed `EnrollmentRequired`. Random caller không thể đổi reviewer hoặc mapping; acknowledgement của escrow khác không dùng được.
- Khi chưa đủ funding, lỗi đầu tiên là `FundingGoalNotReached`, dù enrolled hay chưa. Đủ funding nhưng chưa enroll: `EnrollmentRequired`, state/milestone giữ Funding/Pending. Sau enrollment hợp lệ **và** đủ goal, bất kỳ caller nào có thể activate, state Active/milestone0 InProgress và event ProjectActivated. Permissionless activation sau prerequisites là intended.
- Stale UI, raw calldata, cast/direct contract call cùng đi qua guard trên; không có alternate activation entry point. Old deployed escrow **không có guard mới**, nên không thể claim nó an toàn chỉ nhờ frontend mới.
- Phase 2 EOA reviewer và legacy contracts không expose coordinator API tiếp tục activation cũ. A/B/C deployed không thay bytecode/state. Contract reviewer tự khai registry/token và trả true không được xác thực bằng code hash: invariant này áp dụng canonical Coordinator đã verify, không chứng minh mọi arbitrary reviewer contract đáng tin. Future frontend phải bind đúng verified Coordinator, không cho giả mạo canonical Phase 3.

## 2. Dependency graph và quyết định redeploy

```text
MockUSDC (reuse on Sepolia; new disposable mock in local EVM)
  └─ new ProjectRegistry(IERC20 token)
       ├─ new ReviewCoordinator(ProjectRegistry registry)
       │    └─ new ReviewerStaking(token, address(coordinator)) [constructor child]
       └─ createProject(input with reviewer=new Coordinator)
            └─ new MilestoneEscrow(token, creator, reviewer, goal, deadlines,
                                  reviewPeriod, retryPeriod, milestones)
```

| Component | OLD address | Quyết định | Vì sao / future placeholder |
|---|---|---|---|
| ProjectRegistry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` | REDEPLOY | Factory runtime nhúng creation bytecode escrow cũ; `<NEW_REGISTRY>` |
| ReviewCoordinator | `0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF` | REDEPLOY | Getter/mapping guard mới, immutable registry binding; `<NEW_COORDINATOR>` |
| ReviewerStaking | `0x6308117261a2c2fe9229d5203a186a8dd1f70926` | REDEPLOY CHILD | Immutable coordinator; constructor Coordinator tự tạo; `<NEW_STAKING>` |
| Acceptance escrow | `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848` (D) | CREATE NEW | Mỗi project là independent immutable contract; `<NEW_ACCEPTANCE_ESCROW>` |
| Escrow template/proxy | không có | Không deploy riêng | Không clone, implementation pointer hay upgrade admin |
| MockUSDC | `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609` | REUSE | Funding asset không đổi; future gates verify code/decimals6/token binding |
| Wallet Creator | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` | REUSE | Fresh account/chain/role/balance checks; không copy signer secrets |
| CIDs, RPC, pinning, explorer | hiện hữu | REUSE có điều kiện | CID giữ bytes; canonical replacement cần title/metadata mới; infrastructure vẫn cần verified config |
| Artifacts/ABI/manifest | old manifests | GENERATE NEW | Build regenerated output, versioned deployment manifest + receipt/start block/hash; giữ bản old |

**New Registry bắt buộc.** `createProject` deploy bằng `new MilestoneEscrow`, không nhận implementation address. Dù source Registry không sửa, compiler rebuild runtime khi imported escrow thay đổi. Coordinator mới trỏ Registry cũ có thể deploy về kỹ thuật, nhưng Registry cũ vẫn sinh bytecode cũ và không enforce invariant. Không dùng phương án đó. Old Staking không có rebind; không deploy child thủ công lần thứ hai.

## 3. Phase 2 A/B/C và old D

Registry mới bắt đầu **projectCount = 0**, không import A/B/C/D. A/B/C intentionally ở old Registry, không mutate, không copy identity bằng transaction. Old Registry phải tiếp tục readable; historical evidence/receipts/CIDs giữ nguyên. Frontend cần separate legacy Registry context/route và nhãn “Historical Phase 2 / old deployment”, duy trì Explore/Portfolio hoặc liên kết archive để người dùng không tưởng mất dữ liệu. Không đổi global registry config rồi làm A/B/C biến mất.

Old D = **HISTORICAL / SUPERSEDED TESTNET PROJECT**, không phải failed blockchain data. Không chạy Gate 4C hoặc reviewer acceptance trên D. Preserve immutable record:

- ID `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9`.
- Escrow `0x1bf4F397d1f2031F8b59c9F8DCE7EAf43f578848`.
- Create tx `0x2c9b6996a8af8f8b9656dd850f1ed5a2cb3f52d7dfb2a3ceb5e0e973dfe8b3d1`.
- Approval tx `0xdfc408ea9bcadd01fe8665f477e3d2f71c9e47cdf1a968d0af9b8adc1ec7f9ef`.
- URI `ipfs://bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu`; hash `0x3a99c949d20eadb0ac80db540551e69b3ce3e8726b8af175306595e1e5309ce9`.
- Canonical metadata, manifest, pin/readback, approval and audit trail ở `docs/evidence/phase3-sepolia/gate4/`, `docs/evidence/phase3-sepolia/preparation/`, `docs/evidence/full-system-audit-2026-10-06/`; không overwrite.
- User-authoritative latest state: Funding, một milestone, unenrolled, old Coordinator allowance20 mUSDC. Task này không fresh-read Sepolia; không trình các giá trị này như live observations.

Allowance **LEAVE FOR NOW; FUTURE REVOKE RECOMMENDED** sau khi archive và xác nhận không tiếp tục old flow. Separate signing gate: fresh token allowance(owner, old Coordinator), simulate `MockUSDC.approve(oldCoordinator, 0)` từ Creator, exact one tx/value0, explicit approval, receipt/status/Approval event, readback allowance0, STOP. Không revoke hoặc transfer allowance sang Coordinator mới trong task này. Allowance là quyền spend có điều kiện theo old contract, không phải khoản token đã bị chuyển.

## 4. Replacement naming

Đề xuất canonical display **“TrustLaunch Phase 3 Sepolia D2 — Enrollment Guard”**, slug **`phase3-sepolia-d2`**. D2 thể hiện successor rõ với D historical, tránh đổi nghĩa D hoặc tái sử dụng slug cũ. Đây là đề xuất cho signing gate R5, chưa tạo project/freeze payload. Dùng metadata mới thể hiện D2, preserve old CID; public URI phải verify bytes/hash trước R5. CIDs khác có thể reuse nếu nội dung thực sự phù hợp; không tự đổi JSON sau hash.

Project ID chỉ hash `(creator, slugHash)`, **không chứa chain hay registry**. Vì vậy namespace mọi record/cache/URL/API theo `(chainId, registryAddress, projectId)`; slug mới là bổ sung, không thay thế namespace. Review IDs đã hash chain/coordinator/registry/project/escrow/milestone/attempt.

## 5. Script audit và local rehearsal

`DeployPhase3.s.sol` trước đây deploy Coordinator lên hardcoded OLD Registry. Đã bỏ pin OLD Registry, tạo **Registry mới → Coordinator mới → child Staking**; chỉ MockUSDC Sepolia giữ hardcode có chủ đích. Constructors và order theo graph trên. Script kiểm tra chain11155111/31337, token có code, signer khớp expected deployer; sau deploy kiểm tra Registry empty/token, Coordinator registry/token, child code/token/coordinator, constants và policyHash. Event DeploymentPrepared nay output Registry/Coordinator/Staking/token/policyHash. Sepolia token code/decimals, compiler/runtime và empty ledgers cần thêm fresh independent verification ở R1/R3.

`run()` là full graph simulation helper, sẽ queue **hai deployment transactions** nếu broadcast. **Không broadcast batch này cho Sepolia.** R2a/R2b phải tách đúng một tx/gate; dùng constructor creation payload verified từ build. `DeployProjectRegistry.s.sol` deploy một Registry/token có thể dùng riêng R2a sau simulation. R2b deploy một Coordinator với Registry đã xác nhận; child Staking tạo trong cùng transaction. Không chạy lại full `run()` để lấy Coordinator vì nó sẽ tạo thêm Registry.

`DeployTrustLaunch.s.sol` là Phase1 fixtures, không phải remediated Phase3 deploy. `export-deployment.ts` chỉ đọc DeployTrustLaunch broadcast, không export Phase3 graph. Không dùng nó để tạo manifest mới sai binding; future Phase3 exporter phải parse cả receipts Registry/Coordinator, derive child từ readback, validate child/internal creation và policy. `phase3-sepolia-readonly.py` chứa historical constants: giữ lịch sử, tạo versioned successor config trước dùng cho new gates. Các smoke/setup Anvil scripts là disposable fixture, không phải public signer. Old gate4/preparation scripts phải được đánh dấu historical trong workflow, không tái chạy vào D.

Local command đã chạy (không RPC, không broadcast):

```sh
cd contracts
forge script script/DeployPhase3.s.sol:DeployPhase3 --sig 'runLocalRehearsal()' --chain-id 31337 -vvvv
```

Anvil listen127.0.0.1:18545 bị sandbox từ chối `Operation not permitted`; dùng **Forge isolated local EVM** theo phạm vi “Anvil/local only”. Không Anvil-node broadcast, không public network. Local mock token, fresh Registry, Coordinator/child, project và approvals/funding đều là simulated state, không chain submissions. Public dummy key1 chỉ local fixture; không đọc real key/env files.

Assertions: Registry count0 trước create; CREATE → activation bị chặn FundingGoalNotReached; APPROVE20 → ENROLL (exact budget/identity/ack) → activation vẫn chặn vì unfunded → APPROVE funding → FUND1 → ACTIVATE Active. Một project khác funded nhưng unenrolled → low-level raw `activateProject()` call revert EnrollmentRequired/Pending giữ nguyên. Phase2 EOA project cùng Registry → FUND → ACTIVATE không cần enrollment. Trace lưu đầy đủ trong [local-rehearsal.txt](./evidence/phase3-secure-redeployment/local-rehearsal.txt); simulated addresses tuyệt đối không đưa vào Sepolia config.

Regression coverage: direct/stale frontend calldata/random third party/funded-unenrolled/atomic failed enrollment/duplicate registration trong `testAtomicRegistrationFailureAndActivationRequiresEnrollment`; raw calldata và escrow-isolation trong `testRawActivationCannotBorrowAnotherEscrowsAcknowledgement`; creator authorization trong `testThirdPartyCannotAcknowledgeEnrollment`; enrolled-unfunded và funded-enrolled trong `testEnrollmentAndFundingRemainSeparateFromActivation`; wrong Coordinator registry trong `testCoordinatorBoundToAnotherRegistryCannotCreate`; wrong escrow reviewer trong `testWrongEscrowReviewerCannotEnroll`; EOA/legacy contract Phase2 và old API fail-closed trong ProjectRegistry tests. Không claim đã chạy cast vào Sepolia: raw ABI calldata cùng selector được kiểm tra bằng low-level EVM call.

Full validation evidence ở `docs/evidence/phase3-secure-redeployment/`: contracts.txt, frontend.txt, indexer.txt, typecheck-lint.txt, build.txt, format.txt. Full format pre-existing failure ở MilestoneEscrow.t.sol được sửa **whitespace only**, đã so sánh bỏ whitespace với HEAD, không đổi behavior. Forge formatter tạo diff indentation lớn; không xem đó là functional remediation.

## 6. Frontend migration checklist — chưa áp dụng production

- [ ] Giữ `contracts/deployments/sepolia/manifest.json`, `registry-manifest.json`, old `abi/` làm historical; tạo versioned Phase3 remediated manifest với addresses/block numbers/tx hashes/compiler/source digest/policy/constants. Không overwrite artifact gắn A/B/C.
- [ ] `frontend/src/blockchain/config.ts`: production Registry hiện import old manifest, DEV mới đọc VITE Registry. **Chỉ set Coordinator/Staking mới là không đủ**, vì production vẫn dùng Registry cũ. Thiết kế explicit Phase3 registry config + legacy Phase2 config; verified same-token wiring.
- [ ] `.env.example`, `src/vite-env.d.ts`, dev ignored env và future production build config: `VITE_SEPOLIA_REGISTRY_ADDRESS`, `VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK`, `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS`, `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS`, `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK`. MockUSDC giữ address; Phase1 `VITE_SEPOLIA_ESCROW_ADDRESS`/`...ESCROW_DEPLOYMENT_BLOCK` vẫn historical, không thay bằng D2 toàn cục. RPC/chain config giữ verified Sepolia.
- [ ] `blockchain/abi.ts`, `registry.ts`, `reviewerAbi.ts`, generated deployment ABIs: thêm escrow `enrollmentRegistry`, errors EnrollmentRequired/InvalidCoordinatorBinding và Coordinator `isEnrolledEscrow`. Existing event signatures không đổi; Registry external ABI không đổi. DeploymentPrepared script event đổi output schema, không phải protocol event.
- [ ] `reviewGateway.ts`, `reviewPolicy.ts`, reviewerGateway/discovery/models, registry gateway, create/escrow/reviewer/Explore/Portfolio pages: verify complete graph, surface enrollment rejection, route context namespace; historical D read-only/superseded. Current UI guard không thay thế on-chain invariant.
- [ ] config/reviewerConfig/ABI/gateway/discovery tests và `reviewFixtures.test-support.ts`, `reviewerFixtures.test-support.ts`: add remediated fixture riêng, giữ A/B/C/D historical fixtures. Không bulk replace địa chỉ trong historical assertions.
- [ ] `scripts/reindex-registry.ts`, `serve-indexer.ts`, historical-snapshot.ts, `blockchain/snapshotPin.json`, historical snapshot artifacts và portfolio config: preserve archive provenance, add new deployment source. Snapshot pin không đại diện current remediated system.
- [ ] `contracts/script/phase3-sepolia-readonly.py`, frontend Phase3 setup-review-step2/5-anvil scripts và mới preflight gates: versioned config, no old Coordinator/Registry defaults cho new flow. Phase2 project-a/b/c/audit/verification scripts giữ historical addresses.
- [ ] Docs README/HANDOFF/Gate1–4: liên kết successor plan, giữ chronological evidence thay vì sửa old receipts thành addresses mới.
- [ ] Production Cloudflare build env/address maps/chunks/cache: chỉ cập nhật sau R3 và local read-only acceptance, lưu old release rollback reference; task này không thay env hoặc deploy.

## 7. Indexer migration

**Cả old và new Registry phải có historical/current read models.** New Registry start block = `<NEW_REGISTRY_DEPLOYMENT_RECEIPT_BLOCK>`; new Coordinator start block = `<NEW_COORDINATOR_DEPLOYMENT_RECEIPT_BLOCK>`; lấy từ successful receipts/canonical hashes, không guess block số hoặc dùng old lower bound. Old Registry start block11793704 giữ nguyên với old manifest. Existing old Coordinator evidence giữ old manifest/receipts.

`IndexStore` identity = schemaVersion:chain:registry, projects PK chỉ project_id; đổi Registry cùng DB sẽ reject. `sync.ts` index Registry/escrow events, **chưa index Coordinator events**. `scripts/reindex-registry.ts` bắt buộc old checked-in manifest match. Hosted `poc/cloudflare-indexer/worker.ts` cũng import old manifest và dùng identity guard; schema projects PK project_id. Không chỉ đổi env rồi reuse DB.

Đề xuất safest first migration: giữ old indexer/database/API, replay new Registry vào **new DB/service** từ new block, response include chain+registry+deployment version; frontend aggregate namespaced results. Nếu consolidate sau này: schema migration composite PK/FK `(chain, registry, project_id)`, cursor riêng từng registry, dedup event `(chain, txHash, logIndex)`, archive labels và namespace metadata/cache/routes. Không merge chỉ bằng project_id. New Coordinator event read model riêng cần source/cursor/coordinator namespace và policyHash; deployment receipt block dùng cho discovery. Existing protocol event schemas không đổi; new getters/errors không cần event schema migration, nhưng multi-source model có.

Hosted indexer cần future code/config release + new D1 DB hoặc explicit schema migration/replay và reconciliation counts/escrow events/RPC readbacks. **Không deploy hosted indexer** lúc này; old history service tiếp tục phục vụ A/B/C/D. Confirm archive availability trước frontend cutover, tránh overwrite DB/cursor. Reorg handling và canonical receipt/block hash phải pass.

## 8. Production HIGH-2 và thứ tự release

HIGH-2: public production thiếu Phase3 configuration. Không enable bằng obsolete Coordinator/Staking/Registry. Thứ tự bắt buộc: **secure local contracts → gated redeploy → independent bytecode/wiring/constants verification → local frontend read-only new+legacy config → indexer migration/read-model verification → production frontend configuration → separately authorized production deploy**. Reviewer acceptance/public write flows phải hoàn tất gates trước claim full audit PASS. Preparation PASS không đóng HIGH-2 hoặc unblock full audit.

## 9. Future Sepolia gates — thiết kế, KHÔNG execute

Mọi write gate: **fresh pinned read → exact calldata/constructor simulation từ đúng account/chain → explicit signing gate (from/to/value/args/gas/fees/nonce/expected effects) → exactly ONE transaction → receipt status1 → expected event hoặc creation evidence → independent RPC readback at canonical block → STOP**. Không tự tiếp tục gate kế tiếp dù receipt pass; approval của gate cũ không áp dụng new addresses. Deployment có thể không emit Solidity event: dùng contract creation receipt + trace cho child + getter readbacks, không invent events.

| Gate | Action / prerequisites | Acceptance evidence |
|---|---|---|
| R1 | Final local/security validation; freeze source/compiler/optimizer; no signing | All tests/checks, clean intended diff inventory, contract/code digests, reviewed invariant/threat boundary, export/signing tooling ready |
| R2a | Deploy new Registry(token reused), one tx | Creation receipt/address/block/hash, runtime match, fundingToken, projectCount0; STOP |
| R2b | Deploy new Coordinator(verified new Registry), one tx; child Staking internal CREATE | Receipt, runtime+immutables, child derived getter/trace, all ledgers0; STOP |
| R3 | Independent read-only bytecode/wiring/constants/policy verification | Registry embeds new escrow creation code, compiler match, token6, staking100/100/10 mUSDC, delay48h, cap4, reward10, accept/min24h, review/retry48h; policy recompute; archive continuity |
| R4 | Configure LOCAL frontend read-only, new+historical namespaces | Correct bindings/readback/discovery, A/B/C/D still visible, no write; HIGH-2 production unchanged |
| R5 | Create D2 after public metadata+deadline/account checks; one tx | ProjectCreated, unique slug, new ID/escrow/reviewer, binding=new Registry, Funding/Pending/zero contributions, one milestone; STOP |
| R6 | Exact review-budget approval to NEW Coordinator, one tx | Approval event/receipt, allowance exactly `2*N*10e6`; no enrollment yet; STOP |
| R7 | registerProject(new ID), one tx | RewardFunded+ProjectRegistered, budget/custody/ack true, Funding/Pending; STOP |
| R8a | If needed approve exact funding amount to NEW escrow, one tx | Approval receipt/readback; distinct signing gate, STOP |
| R8b | contribute exact goal from specified contributor, one tx | ContributionReceived, totals/custody match, still Funding; STOP |
| R9 | activateProject, one tx after fresh enrolled+goal checks | ProjectActivated, Active/InProgress, identity intact; STOP |
| R10+ | Reviewer acceptance flows | Faucet (only if needed), stake allowance, stake, evidence submission, proposal, acceptance, decisions/timeouts/finalization/claims each separate gate/one tx; snapshot/role/stake/cap/deadline checks; STOP each |

Old allowance revocation = separate **S1** safety gate, không gộp R6/R7. R2b phải stop nếu R2a không independently verified; public full `DeployPhase3.run()` batch broadcast không phải authorized gate format. Any replacement metadata publish, hosted indexer release, production deployment cần scope riêng; không coi plan này là approval.

## 10. Stop/rollback và evidence requirements

STOP nếu wrong chain/account/address/token/code, old Registry binding, source digest đổi sau simulation, runtime/constructor mismatch, policy/constants sai, nonzero unexpected ledger, allowance/balance/nonce đổi, deadline cửa sổ không đủ, metadata hash mismatch, simulator/revert/estimate mismatch, receipt status0/missing/reorg, unexpected logs/readback hoặc archive A/B/C/D biến mất. Không retry blind sau submission uncertainty; reconcile tx hash/nonce trước. Không ký second tx để sửa first trong cùng gate.

Immutable contracts không rollback bytecode. Nếu partial deploy hoặc bad wiring: archive failed/superseded deployment evidence, ngừng new writes, tạo plan version mới nếu cần, không thay old records. Frontend rollback về verified prior **Phase2/historical read-only** release; giữ Phase3 disabled khi new system chưa verified. Không rollback về old Phase3 write flow hoặc chạy Gate4C trên old D. Old/new DB backups+separate cursors cho read-model rollback; không delete chain data.

Mỗi gate lưu exact public payload/constructor args, source+artifact digests, timestamp timezone, chain/block/hash, fresh before snapshot, simulation result, explicit authorization reference, tx hash/receipt/logs/creation trace, independent after RPC responses, namespace manifest và no-unintended-write comparison A/B/C/D. Không đưa private key/RPC secret/token vào docs. Address/start-block placeholders chỉ thay khi verified, tuyệt đối không dùng zero/guessed addresses làm config. Task này không phát sinh Sepolia tx hash hoặc new live address.

## 11. Learning continuity và next safe action

Chủ đề: **“Why immutable contracts may require redeployment after discovering a missing protocol invariant.”** D là evidence hợp lệ của architecture cũ; frontend guard không sửa invariant thiếu ở immutable escrow; Registry chứa creation bytecode nên redeploy factory cũng cần thiết. D2 sẽ là acceptance evidence cho invariant remediated, không rewrite lịch sử D.

Next safe action: **review R1 source/artifact/evidence package và chuẩn bị unsigned single-transaction payload R2a cho new Registry**, với fresh Sepolia read-only checks và explicit signing gate sau review. Không deploy trong task này. Full-system audit giữ BLOCKED cho tới secure public deployment + acceptance và HIGH-2 production remediation verified.

## 12. Kết quả validation cuối

**SECURE REDEPLOYMENT PREPARATION = PASS; HIGH-1 LOCAL FIX = VERIFIED.** Contract129 PASS/0 FAIL (thêm2 regressions raw-call escrow isolation và unauthorized enrollment), frontend415 PASS/42 files, indexer6 PASS/0 FAIL. Typecheck/lint (`tsc --noEmit`), build, full Forge format và git diff --check đều PASS. Local rehearsal PASS trong isolated Forge EVM. [Validation summary + source/artifact SHA-256](./evidence/phase3-secure-redeployment/validation-summary.json). Không deployment/signing/Sepolia transaction, production env change/deploy hoặc push. Prepared plan không đồng nghĩa release-ready public system: new manifest/exporter, dual-registry frontend/indexer và R1–R10 vẫn phải hoàn thành trước acceptance/production.

## 13. R2a — unsigned Registry package (06/10/2026)

**R2a = BLOCKED; Registry chưa deployed.** HEAD `f1827f9787bda60a2731604ac13f5d201af0f5ad` **không chứa HIGH-1 remediation**; remediation nằm trong uncommitted working tree. Prompt R2a yêu cầu HEAD chứa fix nhưng cấm commit; không tự sửa yêu cầu này hoặc commit. Package build từ working tree đã freeze source SHA-256, compiler0.8.30/Prague/optimizer200; chỉ đủ để review, không có signing authorization. Cần giải quyết source/HEAD gate bằng scope riêng trước signing.

Fresh Sepolia read-only block **11852237**, hash `0xfc401472d65296431eb58dec4016bdebd8c2cdbfffbc9f9575a7008d364a868e`; chain11155111. Deployer nonce latest/pinned29, pending29; ETH balance2171189862122277018 wei. MockUSDC/old Registry/Coordinator/Staking đều có code. Standard CREATE **PREDICTED ADDRESS** `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`, code rỗng tại snapshot; **không phải deployed/canonical address**. Scan CREATE nonce0–28 của deployer không thấy runtime remediated trùng; không chứng minh absence toàn chain/other deployers/CREATE2/internal factories/alternate builds. Cần chốt phạm vi inventory trước signing.

Constructor source `constructor(IERC20 fundingToken_)`, ABI `constructor(address)`, arg duy nhất MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`. Dependency token nonzero/code, immutable fundingToken; không phụ thuộc Coordinator, không tạo escrow trong constructor. Runtime factory chứa toàn bộ creation bytecode escrow remediated. Historical initcode từ old broadcast replay bằng eth_call tại fresh block trả đúng runtime old Registry; runtime old không chứa creation bytecode mới. Registry không proxy/upgradable, nên factory cũ không thể tạo implementation mới.

**Simulation PASS**: eth_call exact unsigned creation tx trả runtime trùng byte-for-byte sau patch fundingToken immutable. Estimate **3209777 gas**, gas limit3851733 (20% margin), EIP1559 maxFee/maxPriority và max cost **0.008318170417125985 ETH** lưu trong package. Provider không hỗ trợ debug_traceCall; không claim trace/state-diff verification. Constructor source chỉ code-length check/set immutable, không gọi token, CREATE child, ghi project hoặc gọi old contracts. 78 targeted contract tests PASS/0 FAIL; fresh forced compile PASS. No blockchain write/sign/broadcast; old Registry/A/B/C/D/allowance giữ nguyên; D2 chưa tạo; production không đổi.

Evidence: [r2a-preflight.json](./evidence/phase3-secure-redeployment/r2a/r2a-preflight.json), [unsigned transaction](./evidence/phase3-secure-redeployment/r2a/r2a-registry-deployment-transaction.json), [simulation](./evidence/phase3-secure-redeployment/r2a/r2a-simulation.json), [exact signing summary](./evidence/phase3-secure-redeployment/r2a/r2a-signing-summary.txt), build/source digests, old-vs-new proof, git inventory và regression output trong cùng directory. Existing uncommitted changes preserved; không stage/discard/commit/push. Full audit vẫn BLOCKED. **Next action: WAIT FOR EXPLICIT MANUAL APPROVAL**, resolve source/HEAD + inventory scope; refresh nonce/chain/block/balance/fees/code/simulation trước signing; không dùng snapshot này như live authorization.


## 06/10/2026 — Local HIGH-1 checkpoint trước R2A

Checkpoint được phép tạo local commit `fix: enforce Phase 3 enrollment before activation`; không push/deploy/signing/blockchain writes hoặc production changes. Fresh validation: **129 contract / 415 frontend / 6 indexer PASS**; typecheck, lint (`tsc --noEmit`), frontend/Forge build, deployment-script typecheck, full `forge fmt --check`, `git diff --check` PASS. [Checkpoint scope và validation](./HIGH1_LOCAL_CHECKPOINT_2026-10-06.vi.md). Các counts/failures/R2A HEAD gate trước đó là historical. HIGH-1 source được freeze bằng checkpoint commit; runtime Sepolia vẫn chưa remediation. Có thể rerun R2A preparation trên HEAD mới, phải refresh preflight/nonce/fees/simulation và reassess inventory scope; unsigned payload cũ không phải authorization. Full-system audit/Gate4C vẫn BLOCKED; HIGH-2 chưa resolved.


### R2B — chuẩn bị unsigned (2026-10-06)

R2A Registry = LIVE: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`; runtime hash khớp frozen build. R2B Coordinator/Staking = PREPARED ONLY / READY FOR SIGNING, chưa deploy. Source HEAD `a5e7f7c043323d7757306da52d6c8a6842125706`; 129 contract tests PASS. Constructor Coordinator chỉ nhận NEW Registry và tạo một ReviewerStaking nội bộ.

Read-only simulation tại endpoint publicnode đã được user chấp thuận: eth_call PASS, Coordinator runtime khớp; gas estimate 5357864, gas limit 6429437, max fee 1965091742 wei/gas, priority fee 1000000 wei/gas, max cost 0.012634433554409254 ETH. Block 11852498; latest/pending nonce = 30. Coordinator dự đoán `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`; Staking dự đoán `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318` (CREATE từ Coordinator nonce 1). Chỉ là dự đoán, không phải địa chỉ canonical đã deploy.

Wiring/HIGH-1/economics đã kiểm tra; Registry projectCount vẫn 0. RPC tracing không khả dụng: child bindings được constructor kiểm tra; child runtime hash suy ra từ artifact/immutables, không quan sát trực tiếp. Không token movement/old deployment mutation dựa vào constructor source, không có state-diff trace. Không ký, không broadcast, không blockchain write. Dừng chờ explicit manual approval; phải refresh nonce/fees trước ký. Evidence và signing summary: `docs/evidence/phase3-secure-redeployment/r2b/`.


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
