# P5-07 — Local Governance indexer và read API

**05/11/2026 · LOCAL PASS.** P5-06 được checkpoint local với đúng14 files tại **`af44638f94e636d6a29b851d8fe7a60c871fc8db`**. Không push/PR. P5-07 ở worktree riêng `phase5-governance-indexer-20261105`, branch `feature/phase5-governance-indexer`, base SHA đó, chưa commit/push. P5-01 vẫn PARTIAL; Phase5 chưa PASS.

## Kiến trúc / dữ liệu

Tái dùng Bun/SQLite, atomic page transactions, pagination, existing read-only RPC pool/fallback và HTTP request boundary; không đổi Registry/reviewer schema, synchronization hoặc API cũ. Governance có database riêng, namespace `gov_*`, từ chối mở database có legacy `index_meta`/`reviewer_meta`. Manifest khóa chain **31337**, deployment block, voting asset và các address/kind. Manifest/database identity không được đổi giữa các lần mở. Module/API chỉ development; script yêu cầu `GOV_INDEX_MODE=local`, từ chối NODE_ENV=production và chỉ listen `127.0.0.1`.

[`bindings.ts`](../frontend/src/indexer/governance/bindings.ts) được sinh từ **actual compiled Foundry artifacts**, full ABI của ProtocolGovernor, TimelockedProtocolGovernor, TimelockController, SandboxGovernanceConfig. Exporter có `--check`; immutable-aware runtime profiles được canonicalize theo offset để tránh phụ thuộc AST ID ordering. Current runtime/immutable sites phải khớp; canonical reads kiểm tra voting asset, Timelock/config bindings. Không đoán event/getter hoặc ghi vào contract.

Schema riêng:

| Table | Nội dung |
| --- | --- |
| gov_meta | Schema/chain/full deployment identity |
| gov_blocks | Retained canonical number/hash/parentHash/timestamp; last row là persistent cursor |
| gov_events | Address, block/tx hashes, transaction/log index, actual event name/decoded args, proposal/operation IDs và raw log |
| gov_states | Replaceable canonical-as-of read model, không là source of truth |
| gov_orphans | Giữ orphan log evidence khi rollback; không trộn vào canonical API history |

Event identity gồm **chain + address + transactionHash + logIndex**, không dùng transactionHash một mình. Cùng identity/cùng bytes là idempotent; khác bytes là conflict và rollback page. Unique block/log slot và Governor/proposal-created identity chống record mâu thuẫn. Financial uint256/proposal IDs/amounts lưu decimal TEXT/JSON strings; block sorting dùng padded decimal keys. Bounded pagination và uint8 enums là numbers; actual ERC-6372 uint48 clock được viem decode thành safe number rồi kiểm bounds và chuyển BigInt, không áp dụng cách đó cho tiền.

## Events và canonical reconciliation

Decoder dùng toàn bộ events thực trong ABI, bao gồm ProposalCreated, VoteCast/VoteCastWithParams, ProposalCanceled, ProposalQueued/Executed; CallScheduled/CallSalt/CallExecuted/Cancelled; DisplayPageSizeChanged; RoleGranted/RoleRevoked/RoleAdminChanged, MinDelayChange, TimelockChange và constructor settings events khi xuất hiện. Các event kế thừa nhưng unreachable ở voting-only Governor không được tạo giả. Event API có block timestamps, raw transaction/log references và decoded args.

Mỗi GET hợp lệ refresh history và reconcile ở **một pinned canonical block**:

- `getProposalId`, state, snapshot, deadline, proposalVotes, clock, proposalEta; verify proposal payload identity và snapshot/deadline với creation event.
- Quorum chỉ đọc khi snapshot đã thuộc quá khứ. Pending snapshot trả `quorum:null, quorumPending:true`, không giả zero hoặc coi revert là số liệu thật.
- Timelocked proposals map operation bằng actual `hashOperationBatch`, salt từ Governor identity/descriptionHash, predecessor0; đọc getOperationState/getTimestamp/isOperationReady/isOperationDone.
- Config đọc displayPageSize/Timelock binding. Voting-only records có `operation:null`; không mời queue/execute.

Pending/Active/Defeated/Succeeded có thể đổi khi block clock tiến **không có transaction/event**. Timelock Waiting→Ready cũng do timestamp. API đọc getter, không suy state từ last event. Schema nhận cả Expired theo actual Governor enum; các pinned modules này không tự expire queued operations và không có event Expired được indexer tự phát minh.

`operation.timestamp=1` khi Done là **sentinel**, không phải execution time; response có `timestampMeaning` và `readyAt:null`. `eta` của proposal giữ queue ETA; execution time lấy từ actual CallExecuted block timestamp. Role events là history, không thay fresh hasRole checks nếu milestone sau cần kiểm permissions để gửi transaction.

## Reorg / RPC / freshness

Pages tối đa50 blocks. Đọc headers trước query, đối chiếu address-scoped eth_getLogs với logs trong **toàn bộ receipts của từng transaction/block**; thiếu page/log/receipt hoặc duplicate conflict thì không advance page cursor. Recheck headers và previous cursor trước atomic commit. Empty pages cũng pin hash. Không dùng một post-query hash để hợp thức hóa response của fork cũ.

Khi cursor hash khác RPC: tìm common retained ancestor → archive orphan logs → rollback blocks/events/snapshots phía trên → replay canonical branch → reconcile current state. Header thay trong ingestion/reconciliation gây lỗi thay vì success. Head RPC ngắn hơn cursor trả503, chờ branch coverage; không coi provider lag là lý do phục vụ state cũ hoặc xóa history. Cursor corruption cũng fail closed. Sau restart, manifest identity/cursor/history vẫn tồn tại.

Chỉ một writer/process cho mỗi DB; concurrent API requests chia sẻ một in-flight refresh. RPC pool có chain checks, read-only method filter, pinned retries/fallback; URLs chỉ credential-free HTTP loopback, nguồn phải trả Anvil chain31337. Fallback không phải independent-RPC quorum hoặc LIVE acceptance. Vẫn tin source cung cấp một chain view trung thực/coherent; receipt parity/hash rechecks không chứng minh dữ liệu trước RPC Byzantine/ABA fork hoặc DB bị người có filesystem access sửa. Chưa có finality/cross-chain/indexer audit certification.

## API contract cho P5-08

| GET endpoint | Nội dung |
| --- | --- |
| `/api/governance/proposals?offset=0&limit=50` | Canonical proposal records, phân biệt Governor kind |
| `/api/governance/proposals/:governor/:proposalId` | Payload, state, snapshot/deadline, vote totals, quorum, ETA/operation và creation transaction |
| `/api/governance/events?offset=0&limit=50` | Canonical logs/args/timestamps/proposalId/operationId để nối vote/queue/execute references |
| `/api/governance/sandbox` | Current configuration và pinned as-of block |
| `/api/governance/health` | Fresh canonical/index cursor và scoped contracts |

Envelope: `schemaVersion:1`, `chainId:31337`, `status:'canonical-as-of'`, `finalized:false`, `asOf:{number,hash,parentHash,timestamp}`, `data`. BigInt fields đều strings. Limit1–100, offset0–100000; unknown/duplicate query params bị từ chối. POST/PUT/DELETE/PATCH trả405; không wallet signing, metadata upload, arbitrary execution hoặc arbitrary contract-read route. Không trả RPC URLs/raw native errors. RPC/reconciliation lỗi trả **503 unavailable**, không kèm cached financial/proposal state như current data. Unknown route/proposal trả404; invalid query400.

P5-08 cần Full DApp **development only**, dùng string/BigInt và scope `(chainId,governor,proposalId)`, hiển thị as-of/finality/quorum-pending/503 rõ ràng. Event history không cấp eligibility/authority; trước write phải fresh chain/account/permissions/simulation/confirmation và verify receipt/state trực tiếp. Block voting deadlines khác second-based ETA. Không thêm queued cancel CTA vì policy P5-06 vẫn Pending-only. Không import backend/Bun SQLite vào public/browser bundle hoặc thêm wallet controls vào Portfolio Public.

## Local testing / chạy service

Từ worktree root: `cd contracts && forge build`; sau đó trong `frontend`: `bun install --frozen-lockfile`, `bun run check:governance-bindings`, `bun run lint`, `bun run test:governance-indexer`.

Tests tạo Anvil process mới `--silent`, unlocked local accounts, actual GovernanceVotesFixture/ProtocolGovernor/SandboxGovernanceBootstrap và actual HTTP read API. Tái dùng owned-Anvil fixture infrastructure; không đọc/in private keys. Fixtures là local-only; không tái dùng addresses/DB làm Sepolia manifest. `scripts/governance-anvil-fixture.ts` export helper để setup môi trường local đang chạy; test dừng process thuộc chính nó khi hoàn tất.

Service riêng: chạy `bun run serve:governance-indexer` với **GOV_INDEX_MODE=local**, **GOV_INDEX_MANIFEST** (JSON manifest của fixture được review), **GOV_INDEX_DB** (SQLite riêng), **GOV_INDEX_RPC_URLS** (1–2 loopback URLs, phân tách comma), optional **GOV_INDEX_API_PORT** (default8790). Không có production defaults hoặc auto-start/deployment. Service fail closed nếu thiếu/sai config. Manifest là `{chainId:31337,deploymentBlock:"...",votingAsset:"0x...",contracts:[{kind,address},...]}`; timed deployment cần đúng một Timelock/config; không dùng example/guessed addresses.

| Verification hoàn tất | Kết quả |
| --- | --- |
| Unit/data quality/API boundary | **17 PASS**: real ABI, uint256 lớn, malformed/foreign logs, identity, duplicates/conflicts, atomicity, cursor corruption, rollback/fork/stale state và write rejection |
| Actual Anvil integration | **3 PASS**: HTTP lifecycle + eventless states + voting-only/cancel/replay; truncated/failing RPC/fallback/wrong chain/runtime; actual reorg/orphan rollback + persistent DB restart |
| Existing indexer regression | **198 PASS**, giữ toàn bộ suites cũ |
| Typecheck / generated bindings | PASS |
| Portfolio Public build/runtime/assets guards | PASS; không chạy unrelated browser suites |

Observed local proof: Timelocked proposal được vote → Succeeded → queue Waiting → Ready sau ETA → Executed/Done; config20→30, API vote total khớp direct canonical read. Replay không thêm duplicate records; voting-only proposal Defeated không có transition event; proposal riêng Canceled đúng policy. Reorg thật dùng evm_snapshot/revert, replacement branch và archive orphan; old proposal không còn được API phục vụ. Test đầu phát hiện clock uint48 decoder và một fixture target nhầm Governor; đã sửa trước các completed PASS runs, không gán failed attempts thành PASS.

CI bổ sung ABI consistency và dedicated Bun backend tests; Vitest chỉ exclude Bun-specific Governance tests để chạy bằng đúng runner, không bỏ coverage. **Chưa có remote CI cho P5-07 vì chưa commit/push.** Page/receipt auditing và reconcile-all-proposals mỗi GET ưu tiên correctness cho corpus local nhỏ, chưa tối ưu throughput/large history; không là production backend SLA. Public bundle-size warning và contract lint diagnostics lịch sử không được coi là đã đóng bởi backend work này.

Không sửa contracts, supply/vesting/escrow permissions, Portfolio Public routes hoặc production/Cloudflare. Giữ main/tag, PR#6, roadmap, seal94/33finalized/A-B-C-r2 và original untracked files. **PROD-REPUTATION-001 OPEN**, FULL Phase3/4/G1/G7/recovery chưa hoàn thành. **P5-07 LOCAL PASS**, sẵn sàng P5-08 integration review; dừng trước P5-07 commit/push, merge/deployment/LIVE transactions.
