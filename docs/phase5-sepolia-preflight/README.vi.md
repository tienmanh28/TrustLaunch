# P5-10 — Sepolia sandbox acceptance preparation

**LOCAL preparation only; live Sepolia acceptance pending.** Contract base `39781ebcc048ac84c2a64f0494ed6f9a993406d6`; prior reviewed preflight HEAD `857bc9a342fc4f8442a74740ef3ca5835f96de3e`, DraftPR#8,6/6 CI PASS at that exact prior HEAD. New checkpoint/remote results are reported separately; never inherit CI PASS for modified code.

Owner has approved sandbox scope, CLM10000/fixed vesting1000/immutableB, dedicated TESTVOTE600D/400V, delay1block/period20/threshold1/quorum4%, Timelock3600s and single config20→30 action/value0, relative schedule, PublicNode/Tenderly read candidates and loopback origin candidate. This is not deployment/signing/spending approval. `OWNER-DECISION.proposed.vi.md` distinguishes every outstanding gate. P5-01 production decisions remain PARTIAL. Phase3/4 FULL PARTIAL, G1/G7 and advanced recovery remain unresolved. PROD-REPUTATION-001 OPEN; P509-03 LOW cross-tab/process coordination residual remains for existing wallet-enabled flows. No security certification or full Phase5 PASS.

## Separate development profile

Explicit `phase5-sepolia-readiness`, chain11155111, source39781ebc, opt-in, exact raw manifest SHA256, approved provider IDs/URLs/order and `http://127.0.0.1:4337` are required. Anvil31337 configs, gateways, indexer/database and existing Full DApp behavior remain unchanged. No chain-flag substitution, production route change or implicit RPC fallback/retry.

Dedicated local frontend/API binds only127.0.0.1:4337. Exact Host/Origin, cross-site rejection, declared routes, JSON-only <=4096-character metadata POST, no-store/nosniff/CSP guards apply. Only the bundled client is served; no file/RPC forwarding endpoint. Public output remains `dist`, Full DApp remains isolated in `dist-full`; this service is not a Pages artifact.

### Wallet interaction

Page load never enumerates accounts or requests a wallet. Only an explicit MetaMask account-selection button invokes eth_requestAccounts, then validates eth_accounts/eth_chainId11155111. No automatic network switch, signing or send method exists. Another injected provider is not silently selected. Wallet warnings must be respected; origin approval does not prove wallet reputation is clean.

Local Owner UI: mở đúng `http://127.0.0.1:4337` trong browser profile đã bật extension MetaMask. Nút **Connect MetaMask** ở đầu trang; passive [EIP-6963 discovery](https://eips.ethereum.org/EIPS/eip-6963) và injected fallback không xin quyền tài khoản. Provider labels là tự khai báo, không chứng minh danh tính/reputation của extension; không tải provider icons. Nếu có nhiều MetaMask providers, Owner phải chọn rõ provider. Trang không tự dùng ví đã authorized.

Owner tự chọn Sepolia trong MetaMask, click **Connect MetaMask**, rồi chấp thuận quyền xem tài khoản. Chọn **Connected public account** → **Use selected account for D/B/V**. Muốn dùng account chưa được cấp quyền, Owner chọn/cấp quyền account đó trong MetaMask và click Connect lại. Sau khi chọn đủ ba địa chỉ khác nhau, xác nhận riêng từng role, xác nhận ownership và test-only, rồi **Confirm public roles**. Không còn nhập tay địa chỉ trong UI này; API vẫn chỉ nhận public metadata theo guards cũ. **Read nonce / balances (2 RPCs)** dùng endpoint read-only hiện có để đối chiếu latest/pending nonce và balance; budget có thể vẫn UNKNOWN khi chưa có approved cap. Account/chain/provider change xóa xác nhận và kết nối hiện tại, giữ địa chỉ đã gán để review; không tự reconnect. Chỉ Owner mới có thể xác nhận quyền kiểm soát tài khoản; mock/browser evidence không thay thế consent thật.

Thông báo ngay cạnh **Confirm public roles** liệt kê checkbox/địa chỉ còn thiếu hoặc trùng nhau và chỉ báo **Public roles confirmed** sau khi server lưu đúng ba địa chỉ, signing/execution vẫn false. Đổi account hoặc Connect lại xóa confirmations theo guard cũ: tick đủ D, B, V, ownership và test-only **sau lần đổi account cuối cùng**. Sau refresh, click **Read readiness** cạnh nút Confirm để nạp lại các public addresses đã lưu; thao tác này không xin quyền ví và không tự tick hay xác nhận thay Owner.

**Read nonce / balances (2 RPCs)** có pending/result/error riêng. Trong khi một RPC action của tab đang chạy, các nút RPC bị khóa; click lặp không tạo request mới hay che kết quả bằng BUSY. Mỗi provider read có deadline cứng10s bao gồm body JSON, toàn bộ network check45s, browser55s. Timeout abort work, trả BLOCKED với mã/diagnostic an toàn, giải phóng controls và chỉ cho retry bằng click thủ công; không fallback/retry tự động hoặc chấp nhận kết quả muộn. Health hiển thị active/last network operation và log chỉ ghi provider ID/method/HTTP/classification/latency, không RPC response body, credentials hoặc wallet request params. Session/role change trong lúc đọc hoặc pinned block quá cũ làm bỏ kết quả; hai RPC, canonical-block/nonce/pending/balance/fee guards vẫn bắt buộc. Balance/nonce có thể đã quan sát được trong khi budget readiness vẫn UNKNOWN do chưa có approved ceiling.

Owner selects public D/B/V addresses and confirms ownership/control plus test-only/no-real-assets custody. D gets600TESTVOTE, V400, B is distinct immutable beneficiary; optionalK is separately assigned. No historical financial actor or Anvil fixture is automatically reused. Address format/session observation and Owner attestation are not cryptographic ownership proof. Actual wallet checks/nonce/pending/balance remain PENDING until real accounts are supplied. No private key, seed or export is requested/stored.

accountsChanged/chainChanged/disconnect, refresh, role/window changes invalidate unsubmitted previews; they never clear known or unknown submissions. Connect calls cannot issue concurrent duplicate prompts. When a session exists, preview checks the intended actor against its active account/chain. A dormant Owner-controlled MetaMask handoff is prepared and defaults OFF. Separate activation requires a reviewed approval file bound to the clean candidate, manifest, roles, window, expiry and all18 spending caps. There is no server broadcast transport or HTTP activation endpoint. See [Owner signing workflow](OWNER_SIGNING_WORKFLOW.vi.md); no activation is authorized by local tests.

### Local metadata and journal

GET health/network/state/events; POST roles/window/preview/reconcile/unknown/invalidate/claim operate only on local public metadata or independent chain reads. POST is not blockchain write permission. Roles/window freeze after an actual/unknown submission. Unknown endpoints, arbitrary target/calldata/RPC forwarding and server sign/send/fund requests are denied. Claim is a durable local one-shot handoff only after separate activation; it records UNKNOWN before the browser may request one MetaMask transaction.

A global actual-session process lock prevents competing processes; stale locks STOP startup for reviewed recovery. Journal writes use file/directory fsync. The local journal lives under ignored `.verification/p5-10-live-session/P510-<manifestSHA>.public.json`, mode0600, atomic replacement. It stores public addresses, manifest/session identity, unsigned previews, known hashes and receipt/post-state evidence. Corrupt/mismatched journal blocks startup; unknown transactions are never discarded or auto-replayed. Preview/session state is not transaction authority; before any later live action independently revalidate current chain/account/nonce/budget. Existing wallet-flow cross-tab/process residual risk has not been silently closed.

States: PREPARED (unsigned only), INVALIDATED (unsubmitted preview), SUBMISSION_UNKNOWN (including missing/one-sided receipt), REVERTED (never PASS), RECEIPT_VERIFIED_POSTSTATE_PENDING (receipt success is insufficient), VERIFIED (one transaction's canonical assertions only, never full acceptance). Late hashes can bind an invalidated/unknown preview for read-only reconciliation. Duplicate/unknown/reverted steps block replay. No journal-reset or automatic resubmit endpoint.

## Unsigned transaction package

`MANIFEST.proposed.json` pins8 source/ABI/creation/runtime/immutable-reference/compiler descriptors. `verify-phase5-package.ts` checks local artifact identities, compiler0.8.30/optimizer200/Prague/ipfs and constructor/event/dependency definitions. Local templates do not prove live deployments. Actual addresses/creation blocks/hashes/witnesses remain null until canonical receipt evidence exists; final manifest approval remains null.

Five external deployments: ProjectToken→ProjectVestingVault→GovernanceVotesFixture→ProtocolGovernor→SandboxGovernanceBootstrap. Exact approve/fund follows vault verification. Bootstrap atomically creates Timelock/config/restricted Governor, grants/verifies roles, renounces admin and verifies again; no separate external child/role transactions. Child addresses come from actual receipt/getters, agree with parent CREATE nonce1/2/3, and only become persistent bindings after runtime/role/post-state checks. Earlier receipts are rechecked before dependent writes.

`phase5Execution.ts` constructs only the18 approved unsigned intents from pinned ABI/bytecode/fixture/bindings; value0, exact allowance1000, immutable config target/one setter30 action, fixed descriptions/proposal IDs. Unknown dependencies/window/proposal IDs block encoding. Intent digest binds calldata/context/session revision; no API accepts an arbitrary transaction body.

Independent simulation uses eth_call, eth_estimateGas, common block/hash, ABI/runtime/immutable checks for dependencies, latest/pending nonce agreement, balance, fresh fees and block gas limit. Material estimate disagreement or changed nonce/session stops preparation. Proposed margins/fees never become approved caps. Creation simulation runtime provides immutable witnesses for subsequent actual-code comparison; source/ABI/creation template identities remain pinned.

Receipt reconciliation cross-checks exact hash/from/to/input/value/nonce/chain, canonical block, success/revert, scoped events and gas cost. Deployments require actual runtime/immutable agreement with the bound simulation. Exact getters/balances/proposal/snapshot/vote/timing/role assertions are separate from receipt success. Missing assertions/bindings keep POSTSTATE_PENDING and dependent writes blocked. Bootstrap/final role checks additionally replay the full canonical Timelock role history in bounded chunks, requiring the expected atomic6 role events and no later mutations/unknown members. Future child/runtime bindings still require actual evidence and review; no live roles are declared verified now.

## Schedule and18-row ledger

T0 is unset until wallets/RPC/final manifest/budget/window approval. Approved planning offsets: fund cutoff+3h,start+4h,cliff+5h,end+8h,reconciliation+9h; funding buffer1h. `generate-phase5-window.ts` takes an explicit future UTC anchor with>=15min lead and emits proposed UTC/ICT/unix values. It never modifies the manifest, approves a calendar window or uses live time-warp. Old unapproved Nov6 draft remains retired. Missed/inadequate windows require STOP and a newly reviewed plan, never silent retiming after approval.

`TRANSACTION_LEDGER.proposed.json` has18 ordered rows, actors/network/function, null live nonce/target/calldata/estimate/cap/hash, planning references, expected transitions and required receipt evidence. UI health overlays actual prepared quotes/hashes/evidence when available. A subtotal of historical proposed previews is not a complete current budget; exact cumulative maximum and approved ceiling remain null until sufficient reviewed quotes/caps exist.

Anvil setup reference13,993,257gas and lifecycle engineering envelope2,450,000gas are not live estimates. Proposed20% gas/10% total reserve remain unapproved. Historical39wei sample is retained separately. Fresh read-only sample05Nov2026 17:37UTC (06Nov00:37ICT): PublicNode/Tenderly chain11155111/common block12071009/hash `0xcd555c1fd723227eecc832a46bfd141c4b4e54f7a62d86e1490397ad8e173d80`; historical12070535/hash independently reverified;34 reads including feeHistory PASS, freshness11s at first observation. BaseFee23wei/tip3wei gives planning2×base+tip49wei, not a signing ceiling. Refresh exact unsigned-payload/nonce/state/fees and obtain per-tx/wallet/cumulative ceilings before any live action. No wallet is funded by this service.

## Commands (from frontend)

Review the exact file SHA256 first; a digest supplied without human/source review is not approval.

```sh
bun scripts/verify-phase5-package.ts ../docs/phase5-sepolia-preflight/MANIFEST.proposed.json <reviewed-manifest-sha256>
bun scripts/generate-phase5-window.ts
# Optional proposed window only: pass an Owner-proposed exact future YYYY-MM-DDTHH:MM:SSZ
P510_OPT_IN=1 P510_PROFILE=phase5-sepolia-readiness P510_MANIFEST=../docs/phase5-sepolia-preflight/MANIFEST.proposed.json P510_MANIFEST_SHA256=<reviewed-manifest-sha256> bun scripts/serve-phase5-sepolia.ts
```

Use MetaMask only on the same trusted machine/origin. Do not use public tunnels, keys in env/files/browser forms or trustlaunch.pages.dev for this wallet workflow. Ctrl-C stops the service. Read-only CLI remains available with explicit `--opt-in --profile phase5-sepolia-readiness --chain-id 11155111`, candidate SHA, manifest SHA and origin. `--read-network` is opt-in; production runtime is rejected.

## Verification and Git/Cloudflare gate

Reuse prior contract/local EVM acceptance evidence because contract sources/dependencies are unchanged. New targeted tests cover schedule/roles/unsigned intents, exact simulation, budget/nonce guards, duplicate/unknown/late receipts, post-state and role-history failures, MetaMask account changes and HTTP boundaries. A separate offline Playwright scenario exercises the actual UI with a mock MetaMask and isolated fixture journal; all upstream RPC is disabled. Test fixture addresses never populate the actual live-session journal. Existing Full DApp browser suite selection remains unchanged.

Public31-file baseline must remain byte-identical; typechecks, offline package verification, targeted unit/browser checks and exact-candidate remote CI are required. All prior CI coverage is preserved; new script/browser checks are additive. Existing compiler/chunk/signature-cache and Node20-action annotations remain disclosed.

Before any push, read current Cloudflare project/skip policy and verify `[CF-Pages-Skip]` on the actual commit subject (not PR title alone), plus Public-only frontend/dist build. Never alter Cloudflare settings or deploy from this task. Update only the existing preflight branch/DraftPR#8; preserve main/v1.0.0/PR#6/#7, prior worktrees, original18 entries and seal94/48files/33finalized/A-B-C-r2/recovery.

Current Owner checkpoint: review the exact candidate/manifest/window/budget/workflow packet. D/B/V selection, ownership/test-only attestation and funding are already recorded locally; do not repeat them from historical checklist text. Codex prepares fresh nonce/balance/fee checks and the exact step1 quote before any signing request. Final manifests, live ceilings, wallet-write enablement and each transaction require separate explicit approval. No Sepolia ACCEPTANCE PASS exists yet.

## Final execution preparation

The current source prepares the disabled signing workflow, exact caps and receipt-derived dependency continuation; it does not deploy. Read [OWNER_SIGNING_WORKFLOW.vi.md](OWNER_SIGNING_WORKFLOW.vi.md) and the non-executable [approval example](OWNER-APPROVAL.example.json). Actual D/B/V funding/attestations, candidate/manifest hashes and Nov7 or later schedule proposals are kept in the local Owner packet; historical PENDING/sample values above are not current RPC observations. No reconfirmation of already recorded ownership is inferred from tests. One consolidated Owner review must approve activation and each live transaction still requires its own MetaMask confirmation.

The fixed-cap fee policy explicitly treats provider feeHistory reward percentiles as non-authorizing diagnostics; their observed divergence is disclosed, not claimed resolved. Canonical basefee/block/nonce/runtime/receipt agreement stays mandatory. Final live evidence endpoint requires18 actual verified receipts and does not auto-mark Phase5 PASS.
