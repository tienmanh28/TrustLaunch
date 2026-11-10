# P5-08 — Governance Dashboard local

**05/11/2026 · LOCAL PASS.** Base là P5-07 checkpoint local **`a8997d3c47fa2210160a7c4348d1555196a7ed97`**, đúng14 files đã review; không push/PR. P5-08 ở branch `feature/phase5-governance-frontend`, worktree `phase5-governance-frontend-20261105`, chưa stage/commit. P5-01 vẫn PARTIAL; Phase5 chưa PASS.

## Scope và cấu trúc

Chỉ **Full DApp development + Anvil31337**. Routes: `/governance`, `/governance/proposals`, `/governance/proposals/:governor/:proposalId`; Governor address nằm trong route để tránh nhầm proposal IDs giữa hai modes. Voting-only không có queue/execute. Production Full DApp và Portfolio Public đều loại module Governance development khỏi route graph/bundle.

`frontend/src/features/governance/` gồm `GovernancePage.tsx` (overview/list/detail/forms/preview), `useGovernance.ts` (wallet/session/read/transaction journal), `gateway.ts` (API discovery, fresh RPC, permissions, simulation và receipt verification), `config.ts`, `model.ts`, tests và generated `walletBindings.ts`. Tái dùng router, Sidebar, Button, walletProvider, sessionWalletTransport và runTransaction từ kiến trúc hiện có; không thêm dependencies hoặc sửa contracts/backend.

Bindings Governor/Timelock/config dùng P5-07 actual Foundry artifacts. Voting asset ABI/runtime profile được sinh từ actual **GovernanceVotesFixture**, chỉ fixture local; không giả ProjectToken hiện tại đã hỗ trợ ERC20Votes. Runtime, immutable sites, token/Timelock/config bindings phải khớp manifest trước khi hiển thị canonical state hoặc gửi action.

## Config / API

Thiếu/sai config thì không mount dashboard có khả năng gửi giao dịch. Cần explicit:

- `VITE_ONCHAIN_CHAIN_ID=31337`.
- `VITE_GOVERNANCE_RPC_URL`: credential-free HTTP loopback root URL của Anvil đang chạy.
- `VITE_GOVERNANCE_MANIFEST`: actual JSON deployment manifest P5-07; phải có Timelock-enabled sandbox stack. Không dùng guessed/example addresses.
- `GOVERNANCE_API_TARGET`: credential-free HTTP loopback root URL của P5-07 service. Vite DEV Full DApp proxy cố định `/api/governance`; target nằm server-side. Availability flag được Vite tính, không tin client-supplied flag.

Không fallback Sepolia. Các VITE config trên là public local addresses/config, không được chứa credentials. Proxy không được thêm vào Portfolio Public hoặc build production.

Dashboard gọi actual GET `/api/governance/proposals?limit=100&offset=…` để discovery/payload; dùng cùng P5-07 service, không có indexer hay write API thứ hai. Kiểm schema/chain/as-of canonical block, pagination cùng snapshot, proposal identity và metadata với getter. Sau đó đọc trực tiếp RPC tại pinned block: current state, quorum, snapshot votes/hasVoted, ETA/Ready/Done, config và wallet power. API503/RPC/reorg/mismatch xóa current view và chặn actions; không coi503 là empty list. Hiển thị API as-of và chain block, không gọi dữ liệu này finalized acceptance.

## Wallet và giao dịch

Initial inspection không gọi `eth_requestAccounts`; kết nối là button explicit. Hiển thị balance, current delegated power, delegate, threshold past votes và proposal snapshot power. Hỗ trợ self-delegation hoặc address khác qua actual `delegate(address)`. Balance không tự cấp voting power; vote dùng past delegated votes tại snapshot.

Luồng: **read → simulate → preview → user confirm → fresh preflight/session check → wallet request → hash → receipt/event/canonical verification → refresh**. Account/chain/provider change vô hiệu preview/session; không tự retry hoặc execute. Chỉ chain31337, value0, known destinations/functions. Gas dùng pending estimate cộng bounded local margin; từ chối vượt2,000,000 gas.

Proposal UI chỉ single immutable SandboxGovernanceConfig action `setDisplayPageSize(uint256)`, value0 ETH,36-byte calldata, parameter1–100. Không arbitrary target/calldata/ETH builder. Threshold dùng past votes; Against/For/Abstain chỉ khi Active, snapshot power>0, chưa voted. User descriptions render bằng React text, không HTML.

Queue chỉ Succeeded; execute chỉ Queued với actual Timelock Ready và chưa Done. Kiểm Governor role và từ chối open-role authority. Countdown dùng pinned chain timestamp, không browser clock. Verify actual transaction hash/from/to/input/value/chain và canonical receipt block; decode đúng event, proposal/operation identity, vote weight hoặc queue state; execution cần Governor Executed, Timelock Done, DisplayPageSizeChanged và actual config value. Submitted/pending không phải success.

SessionStorage journal được ghi trước wallet dispatch, giữ prepared context/hash qua reload và khóa mọi action khi kết quả chưa rõ. Corrupt/unavailable storage fail closed. Có hash thì reconcile read-only; chưa có hash thì giữ unknown, cần kiểm tra lịch sử ví, không tự gửi lại. Không lưu private keys. Không có cross-tab/process locking hoặc tự khôi phục journal sau khi người dùng xóa browser storage.

## Kiểm chứng local

Từ worktree: build `contracts` bằng pinned Forge1.8.4; trong `frontend` chạy `bun install --frozen-lockfile`, `bun run check:governance-wallet-bindings`, `bun run lint`. Kiểm thử UI local bằng `bun run test:governance-browser`; config tự mở fixture owned Anvil, actual contracts, P5-07 in-memory SQLite/API và Vite Full DApp tại loopback4336, rồi đóng processes do nó tạo. Mock injected wallet chuyển các yêu cầu đã giới hạn tới unlocked local Anvil accounts, không đọc keys. Muốn xem tương tác thủ công, chạy `bun scripts/serve-governance-ui-fixture.ts`; chỉ kết nối test wallet local.

| Verification trên candidate | Kết quả |
| --- | --- |
| New unit/component tests | **37 PASS**: model/config/payload/API boundary, overview/detail/power/delegation/previews/vote/Timelock/transaction/session/journal |
| Impacted wallet/session/presentation/Sidebar/transaction regressions | **105 PASS** |
| Public asset guard regressions | **25 PASS**; tổng Vitest **167 PASS**,0 fail |
| Actual Governance browser/Anvil | **5 PASS** lifecycle/negative cases; thêm **1 PASS** route refresh/mobile smoke ở run riêng |
| Portfolio Public browser regression | **5 PASS**, absent/already-authorized provider, direct blocked URLs, deep links/refresh/mobile/desktop |
| Forge build, TypeScript, generated bindings | PASS; không chạy lại unrelated Solidity/backend suites không đổi |
| Public/Full builds và runtime/assets guards | PASS; Governance development không có trong production bundles |

Actual browser proof: UI self-delegate0→600 TESTVOTE → propose → snapshot vote For → Succeeded → queue Waiting → advance ETA/Ready → execute **config20→30**. API trả Executed/Done và For600×10^18; đúng5 wallet submissions, duplicate vote/execute bị khóa, không automatic connect. Receipt reconciliation sau reload không gửi thêm transaction. Voting-only không có execution; wrong chain, zero snapshot power, invalid101, rejection, account switch, API503 và untrusted description được kiểm tra.

Completed reports nằm ở ignored `.verification/p5-08/`; không đưa fixture manifests, logs, local paths hoặc historical recovery evidence vào public artifact. Các lần test đầu đã phát hiện fetch receiver binding, local checkpoint-write gas underestimate và fixture branch-head coverage; đã sửa trước các PASS runs. Pending receipt test chấp nhận safe pending/confirmation-unknown khi RPC bị gián đoạn, chỉ công nhận success sau read-only reconciliation. Không biến failed attempts thành PASS.

Public `dist`: **31 files, byte-for-byte identical** baseline P5-07/P5-04;0 added/removed/changed. Full artifact vẫn `dist-full`, không publish. CI bổ sung actual generated-binding check và dedicated local Governance browser suite, giữ existing checks; **chưa có remote CI cho P5-08**. Build vẫn có existing chunk>500kB warning; Forge diagnostics lịch sử không được coi là đã giải quyết.

## Giới hạn / P5-09

Local fixture trust model, chưa có independent RPC quorum/finality guarantee hoặc LIVE/Sepolia acceptance. Discovery tối đa dưới1000 records; description cho writes1–1000 ký tự; unknown voting-only payload chỉ đọc, không được vote/execute từ UI. Bounded sequential reads ưu tiên correctness cho corpus local nhỏ, chưa có production scalability/SLA. Journal/session và wallet failure handling cần adversarial review tiếp.

P5-09 cần review threat model/API→RPC trust, role/runtime/payload guards, chain/account changes trong mọi lifecycle stage, reorg/replacement/pending/no-hash và multi-tab behavior; chạy consolidated security/regression trên exact reviewed candidate trước P5-10. Deferred token economics, quorum/timing/treasury policy vẫn chưa được chốt cho production.

Không thay escrow/Vesting custody/ProjectToken supply/financial permissions; không Sepolia transactions, production changes hoặc deploy. Giữ main/v1.0.0/PR#6, worktrees, roadmap, seal94/33finalized/A-B-C-r2 và original18untracked. **PROD-REPUTATION-001 OPEN; FULL Phase3/4/G1/G7/advanced recovery chưa hoàn thành.** Không tuyên bố production financial security certification. P5-08 LOCAL PASS, sẵn sàng P5-09 review; dừng trước stage/commit/push/merge/deploy/LIVE.
