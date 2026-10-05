# Phase 3 Sepolia — Gate 1 read-only preflight

Ngày 2026-10-06, Asia/Saigon. Chỉ Gate 1; không giao dịch công khai, không ký, không faucet, không approve/transfer, không deploy, không đổi frontend config. Evidence: [gate1](./evidence/phase3-sepolia/gate1/).

## 1. HEAD / repository

Branch `main`; HEAD và local `origin/main` = `ee4f6412bce0a6f033553a02af9f225a936fd299`. Tracked tree sạch trước và sau checks. Chỉ untracked baseline được phép: `frontend/poc/`, brand PNG, `docs/PHASE3_FRONTEND_DESIGN.vi.md`; sau Gate 1 thêm report/evidence được yêu cầu. Không fetch: xác nhận remote-tracking ref locally, không khẳng định remote server mới nhất. `git diff --check` PASS. Tag Phase 2 vẫn `bbecdf2819d6aec0b6c4b5ee9311a34e0b08ee40`.

## 2. Chain

RPC domain `ethereum-sepolia-rpc.publicnode.com`, không ghi credential/path/query. Chain **11155111**, pinned block **11850386**, hash `0x91cc2b879c13db3a0c795bd75fd79f80d762bb58cfbb2b9047033d5efcfd8c66`, Unix timestamp 1791222876. Reads thành công; canonical hash rechecked. Sandbox DNS ban đầu fail; network-enabled read-only retry PASS. [Baseline](./evidence/phase3-sepolia/gate1/baseline.json), [extra checks](./evidence/phase3-sepolia/gate1/extra-checks.json).

## 3. Registry

`0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`: code 13669 bytes, runtime matches artifact với tất cả immutable slots verified. `fundingToken()` đúng token canonical; `projectCount()` = 3; projectIdAt/getProject/reviewer/projectState đều đáp ứng. A Funding, B Completed, C Funding. Existing records, states, deployment receipts và bindings bằng preparation snapshot; không drift trong các trường đã đọc, không claim audit mọi storage slot.

## 4. MockUSDC

Canonical từ preparation + deployment manifests: `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`. Code 2050 bytes, exact artifact match. Name `TrustLaunch Mock USDC`, symbol `mUSDC`, decimals 6. Faucet 1000/call, cooldown 86400s, lifetime cap 10000; final mint bị giới hạn remaining cap. Creator remaining10000, A/B remaining9000; cả ba callable tại block snapshot. Không faucet hôm nay. Token source exact-transfer phù hợp Registry/Coordinator/Staking; Staking constructor checks decimals6.

## 5. Deployment graph

Actual `ReviewCoordinator(ProjectRegistry registry_)` lấy token từ Registry và `new ReviewerStaking(token,address(this))`. Actual child constructor `(IERC20 token_, address coordinator_)`; không yêu cầu coordinator code tồn tại khi đang construction. Không circular dependency, missing argument hay source drift (tracked baseline sạch). Một top-level Coordinator creation, child internal CREATE, không separate staking deployment.

## 6–9. Wallet / ETH / token / faucet

|Role|Public address|Sepolia ETH|mUSDC hiện tại|Upfront cần|Token status|
|---|---|---:|---:|---:|---|
|deployer_creator|`0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`|2.178864334538767447|1900.000000|42.000000|READY|
|reviewer_a|`0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69`|1.048961567707540096|0.000000|100.000000|NEEDS FAUCET|
|reviewer_b_candidate|`0x87Dd4D01056B295dEAe4396d8A7603175361A270`|1.064829423306108664|100.000000|100.000000|READY|

Deployer = Creator = contributor tối thiểu = cleanup caller. Observer riêng chưa configured/documented: không invent address; không cần cho minimal plan. Public addresses parse và RPC balances thành công. Requirement: Creator budgets 2×20 + contributions 2×1 =42; A principal100 reuse; B principal100; **242 mUSDC** tổng upfront. Creator1900 và B100 READY. A0 thiếu100, **NEEDS FAUCET**, future one call1000 đủ; cooldown/cap hiện cho phép. Không cộng balance Creator để giả định A đủ, không transfer. Chưa đủ role balances cho acceptance execution hôm nay; faucet capacity không bị blocked.

ETH: cả ba **likely sufficient**, không cần top-up theo snapshot và plan. Safe `eth_estimateGas` cho exact Coordinator creation + Registry constructor arg, value0, from Deployer, pinned block = **5,336,678 gas**. Current `eth_gasPrice` sample 952719133 wei; pinned base fee 1071639304 wei khác sample vì thời điểm khác. Minh họa reserve 2 gwei: deployment ~0.010673356 ETH; đây là giả định, không exact fee quote. Với conservative planning allowance 2M gas mỗi non-deploy tx và 2 gwei (không phải estimate cho từng tx), Creator 28 tx ~0.112 ETH + deployment, A11 tx ~0.044 ETH, B3 tx ~0.012 ETH; balances >1 ETH đủ margin lớn tại snapshot. Tổng plan43 tx gồm future faucet. Future maxFee/gas phải estimate lại trước mỗi signature; không bảo đảm fee tương lai.

**MANUAL DEPLOYER WALLET CONTROL = PASS**: người dùng xác nhận thủ công account Deployer/Creator hiện đang kiểm soát trong MetaMask khớp full public address `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` trong report. Verification method = **MetaMask account/address match**. Ghi nhận ngày 2026-10-06, Asia/Saigon; xác nhận của người dùng này chỉ chứng minh wallet control, không phải kiểm chứng on-chain hoặc bằng chữ ký. Không gửi transaction, không yêu cầu message signature, không lộ/lưu private key hay seed. [Manual-control evidence](./evidence/phase3-sepolia/gate1/manual-wallet-control.json).

Reviewer A/B control vẫn cần xác nhận trước participation ở gate tương ứng; Reviewer B vẫn candidate, cần voluntary inactivity consent trước E. Các điều kiện này thuộc gate sau, không cản Gate 1 hoặc Coordinator deployment.

## 10. Script validation

`forge build` PASS (compilation cached, không source change); deploy script compiled và offline `forge script script/DeployPhase3.s.sol:DeployPhase3 --sig 'runLocalRehearsal()' --offline` PASS, **không --broadcast / không RPC**. Python AST syntax PASS. Logs trong evidence. Warnings Foundry trace parsing/signature-cache write và timestamp lint không làm checks fail.

`run()` đọc REGISTRY_ADDRESS/FUNDING_TOKEN_ADDRESS, pin Sepolia canonical values, EXPECTED_CHAIN_ID default11155111, PRIVATE_KEY + EXPECTED_DEPLOYER_ADDRESS phải match. Chỉ creation Coordinator giữa startBroadcast/stopBroadcast (cheatcode không gửi public tx khi CLI không broadcast); child extraction staking(), bindings/constants/policyHash verified; output event DeploymentPrepared gồm coordinator/staking/policyHash. Không faucet/token write hoặc extra top-level deploy ở production run. `runLocalRehearsal()` có mock token/registry/project/faucet/approve/register chỉ trong disposable offline EVM; **không dùng entry này ở Gate 2**. Offline gas10,415,559 gồm fixtures, không dùng làm exact Sepolia deployment cost. Không đọc private key để chạy rehearsal: public dummy key1 only.

## 11. Frontend config

Actual `frontend/src/blockchain/config.ts` keys: `VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS`, `VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS`, `VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK`. Example EMPTY; local .env/.env.local và process UNSET. readReviewerConfig trả null nếu missing/zero/invalid addresses; optional block phải numeric >= Registry deployment block. Future source: successful deployment receipt lấy Coordinator + block, `staking()` lấy child, verify bindings trước cấu hình. Existing Registry/token config reused. Không additional Phase3 address và không sửa env/production.

## 12. D/E fixture

Slugs `phase3-sepolia-d` / `phase3-sepolia-e-timeout` unused cho canonical Creator: Registry deterministic existence-probe IDs không nằm trong toàn bộ3 existing records. Probe IDs trong evidence chỉ để collision check, không assigned fixture IDs. D/E chưa created tại snapshot; manifest projectId/escrow/coordinator/metadataURI vẫn null. Metadata bytes329/361 và keccak hashes MATCH. Goal/allocation1 mUSDC, một milestone100%; budgets20/project; funding T0+7days, submission T0+14days; review/retry172800s đáp ứng48h. Metadata local ready, chưa public pin; fresh deadlines/URI/hash bắt buộc trước create gate. Tier B cần real wait; không warp public chain.

## 13. Phase 2 protection

Không mutation A/B/C, Registry, deploy records, history/tag hay frontend; pinned records match preparation. Không staging/commit/push. Chỉ tạo Gate1 report/evidence, Foundry ignored cache/artifacts từ checks. Không public write RPC method; duy nhất reads + eth_estimateGas.

## 14. Findings

- **BLOCKER (0):** manual Deployer wallet-control verification PASS theo xác nhận của người dùng; không còn blocker Gate 1.
- **HIGH (0):** không unresolved technical HIGH. Giữ sequencing enroll-before-full-funding khi Gate D/E tới.
- **MEDIUM (1):** A thiếu100 mUSDC; NEEDS FAUCET future gate trước staking, không cản Coordinator constructor (không cần token funding).
- **LOW (0):** không finding LOW mới.
- **INFO (1):** frontend Phase 3 addresses/deployment block intentionally unset trước deployment, đúng expected sequencing.

Điều kiện thực thi gate sau (không thêm Gate 1 findings): A/B control và B scenario consent cần check trước participation; metadata cần pin và refresh deadlines trước create gate; gas/balance cần fresh checks trước signature. Phase 2 untouched.

**Finding counts: BLOCKER: 0 / HIGH: 0 / MEDIUM: 1 / LOW: 0 / INFO: 1.**

## 15. Exact next signing gate

Manual MetaMask verify Deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` đã PASS. Gate 2 vẫn cần explicit Gate 2 authorization và fresh Sepolia/HEAD/code/balance/gas checks trước signing; việc đóng Gate 1 không authorize deployment. Sign **một contract-creation transaction**, value0, exact ReviewCoordinator artifact constructor Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`; child Staking tạo internal trong constructor. Dừng sau receipt/readback để verify Coordinator/child/bindings/policy. Không dùng local rehearsal entry, không create project/faucet/approve hay frontend production edit trong deployment gate.

**PHASE 3 SEPOLIA GATE 1 = PASS**

**BLOCKERS = 0**

**READY FOR GATE 2 — REVIEWCOORDINATOR DEPLOYMENT**

Dừng tại đây trước mọi Sepolia write. Lần đóng Gate 1 này chỉ cập nhật report và manual-control evidence; không RPC, faucet, deploy, frontend config edit, commit hoặc push. Các checks kỹ thuật PASS dựa trên evidence snapshot hiện có, không claim đã chạy lại hoặc refresh chain state.

**PHASE 3 SEPOLIA ACCEPTANCE = NOT STARTED**

**PHASE 3 = IN PROGRESS**
