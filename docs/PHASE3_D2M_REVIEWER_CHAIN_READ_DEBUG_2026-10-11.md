# TRUSTLAUNCH — REVIEWER FRESH CHAIN READ DEBUG

Overall: FAIL / diagnosis incomplete. No transaction or acceptance action performed.

The reported stale snapshot around block11888048 establishes a failed refresh, not the specific underlying exception. `useReviewerAccount.refresh` sets stale before inspecting the wallet and reading `ReviewerGateway.read`. Its catch retains the prior snapshot and displays the generic chain-read message. A 30-second watchdog can also enter this catch. `ReviewerInvitations` skips discovery while stale. This explains the missing invitation and action lock without establishing which wallet/RPC/validation call failed.

`ReviewerGateway.read` verifies RPC chain identity, block, bytecode, contract bindings, token decimals, staking policy, account balances/capacity/eligibility, reward and compensation credit, accounting consistency and canonical block hash. Any rejection aborts the snapshot. These financial/binding checks have not been weakened. Historical reviewer JSON is loaded separately; forcing its failure in prior testing did not suppress the pending invitation.

Read-only browser testing of the actual server at localhost:3001 used a synthetic Reviewer B provider; it cannot inspect the user's existing MetaMask session. Five repeated fresh account refreshes succeeded, with no generic chain-read failure or stale warning in the captured refresh results. The exact pending proposal is visible and the existing “Nhận đánh giá” button enabled. Captured RPC responses contained no RPC errors; 255 read-only RPC requests were observed. See [refresh capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/refresh-debug.json) and [screenshot](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/refresh-debug.png).

Reviewer principal100 mUSDC, locked0, active0 in the fresh browser snapshot. Transactions submitted0; wallet calls only eth_accounts/eth_chainId. No button to accept was clicked. No additional production fix is claimed because the exact failing call/error has not been reproduced. Existing proposal-ID display change is documented in the earlier UI-debug report.

Prior frontend validation: focused77 tests PASS; full checkout678 tests PASS; serving-worktree669 tests PASS; typecheck/build PASS in both. These results validate the prior display change, not a fix for this unconfirmed chain-read failure. This investigation added only a read-only diagnostic script and captured evidence.

Required remaining evidence: full value beside “Lỗi” under “Thông tin kỹ thuật” on the failing user's page. The hook retains the exception via readableError; this is necessary to distinguish wallet-provider failure, watchdog, RPC failure, contract read rejection and snapshot validation. Exact root cause, exact failing RPC and resolution in the user's session remain unverified.

## Follow-up: −32001 diagnosis and tested transport fix

User supplied the full old diagnostic: “Requested resource not found.” Installed viem `errors/rpc.ts` defines this exact shortMessage for `ResourceNotFoundRpcError`, code−32001. This identifies a JSON-RPC error class. It does not identify which request or provider returned it: the prior hook stored `readableError(cause)`, which prefers shortMessage over the detailed message. The original request cannot be reconstructed from the old shortMessage alone. No claim is made that the following injected request was the original user's request.

Confirmed transport defect: `retryableRpcError` in `frontend/src/blockchain/rpcTransport.ts` did not consider−32001 retryable, so a missing block/state resource immediately rejected a read without consulting the existing secondary endpoint. Because `ReviewerGateway.read` combines all snapshot reads in Promise.all, any such rejection reaches `useReviewerAccount.refresh`'s catch. It retains the previous snapshot and leaves stale=true. `ReviewerInvitations.load` refuses to discover while stale; existing cards, if already discovered, remain disabled by state.blocked. This is independent of historical JSON/indexer verification.

Minimal production change, applied to the chat checkout and the actual ui-recovery worktree serving port3001:

- Permit bounded retries and existing chain-verified fallback for−32001 on eth_call, eth_getCode, eth_getBlockByNumber and eth_getBlockByHash. Every retry preserves the exact original parameters/block; no latest substitution, stale-state acceptance or weakened binding/accounting check.
- Preserve provider error code/data, endpoint and full RPC request in RpcResponseError.
- For read failures, retain Error.message instead of viem's shortMessage in the page diagnostic. Signing/transaction error handling remains unchanged.

### Controlled browser regression (not the original user session)

Both runs load the actual localhost:3001 application with a synthetic read-only Reviewer B wallet, load the live proposal, then refresh. The test injects a response only for the staking bytecode check at the primary provider:

`POST https://ethereum-sepolia-rpc.publicnode.com/`

`{"method":"eth_getCode","params":["0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318","0xb5664b"]}`

Injected response: `{"code":-32001,"message":"header not found"}`. This call belongs to `ReviewerGateway.read`'s getCode validation. Resource identifier is the ReviewerStaking address at the pinned Sepolia block. The fixture is an RPC/block-state-resource failure, not an indexer HTTP failure, ABI mismatch, or missing application file.

Restoring only the old retry policy in the browser-loaded module recreates “Chưa đọc được chain” plus the stale warning and disabled acceptance. The improved diagnostic retains the exact endpoint and request. [Before capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/resource-before.json).

With the production fix, the same injected fault is retried twice on primary and succeeds on chain-verified Tenderly at the identical pinned block. Fresh snapshot succeeds; both warnings are absent; exact proposal0x06d2…9fd4 is visible and “Nhận đánh giá” enabled. Reviewer principal100, locked0, active0. [After capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/resource-after.json), [screenshot](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/resource-after.png). A real Tenderly−32005 rate-limit response occurred during this run and the preexisting bounded retry handled it successfully; it is not asserted as the original failure.

Separate live run with no injected fault also verifies exact proposal visible and acceptance enabled on port3001; principal100/locked0/active0. [Live capture](evidence/phase3-d2m-proposal-ui-debug-2026-10-11/resource-live.json). No acceptance button was clicked. Wallet methods onlyeth_accounts/eth_chainId; transactions0, signatures0.

### Validation

Focused RPC tests8 PASS, including identical pinned request through fallback, retained diagnostic context after all providers fail, wrong-chain verification, bounded deadlines and no fallback for contract revert. Full checkout680 tests/65files PASS. Actual served worktree671 tests/68files PASS. Typecheck and production buildPASS in both worktrees. No contracts changed, no commit/deployment, existing server preserved.

Implementation and controlled/live localhost validationPASS. Original user's exact failing request/endpoint and recovery in that user's MetaMask session remain unverified. Asked the user to reload and perform only “Đọc lại từ chain”, then confirm visibility or supply the new complete diagnostic. No further protocol step authorized or performed.
