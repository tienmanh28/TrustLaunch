# TrustLaunch Roadmap

**Status:** Proposed sequencing for one developer
**Rule:** A phase is complete only when its acceptance criteria and tests pass. Planned features must remain labeled as planned in the UI.

## Current scope reconciliation — 2026-11-12, Phase 6 row updated 2026-11-13

Use [PROJECT_STATUS.md](../PROJECT_STATUS.md), the [status register](./STATUS_REGISTER.md) and the [reconciliation record](./STATUS_RECONCILIATION_2026-11-12.vi.md) for current delivery labels. The dated checkpoints, original criteria and the older "Baseline: Current Repository" description below retain their historical wording; they are not current phase-status claims.

| Item | Current scope / delivery |
|---|---|
| Phase 3 | Revised scope DONE / PASS WITH DOCUMENTED DEVIATION. Original scope PARTIAL; G1/G7 remain BLOCKED and outside portfolio scope. |
| Phase 4 | PARTIAL; five LIVE scenarios and advanced recovery Owner-deferred. Primary-overturn has submitted evidence successfully. Four historical policy deviations are retained. |
| Phase 5 | Owner-accepted Sepolia sandbox: 17 VERIFIED transactions + 1 OWNER-APPROVED SKIP. Production economics/treasury remain deferred. |
| Phase 6 | **IN PROGRESS — TECHNICAL ACCEPTANCE READY** on the feature branch; hosted/Owner acceptance pending. CredentialNFT v1 contract/deploy/mint and Hash Lab engineering/merge are technically delivered. Merkle, Signature/EIP-712, EVM Transaction, PoW and PoS labs are implemented and LOCAL/CI verified on the unmerged branch `feature/phase6-labs`, together with the CredentialNFT creator dashboard badge; not merged, not published, OWNER_ACCEPTANCE_PENDING. |
| Phase 6 decisions | CredentialNFT v1 has no revocation. ERC-4337/paymaster/gas sponsorship is outside scope by Owner decision. Other optional items are not added to the lab plan. |
| Detailed lab criteria | [Phase 6 acceptance matrix](./PHASE6_ACCEPTANCE_MATRIX.vi.md): new MVP criteria remain **PROPOSED** until the Owner accepts them. Implementation was carried out through separate Owner-assigned tasks (P6-MERKLE, P6-SIG, P6-EVM, P6-POW, P6-POS); the [traceability matrix](./phase6-owner-review-2026-11-13/P6_ACCEPTANCE_TRACEABILITY.md) maps each criterion to commits, tests and evidence. |
| Final learning PDF | Partial and not required under the Owner decision of 2026-11-09; the original deliverable specification below remains historical requirements context. |

The five labs are local frontend educational tools, without wallet requests, private keys, backend services, new smart contracts or blockchain transactions. All five run their computation in browser module Workers; PoS is a documented educational weighted-selection model, not Ethereum consensus. They reuse the existing `/lab` route and add no public route; no contract interface changes.

**Whole-project Definition of Done:** After all phases are accepted, audit the final repository, evidence, deployments and history; then deliver the Vietnamese editable Markdown learning guide and checked PDF specified in [the final learning deliverable specification](./FINAL_LEARNING_DELIVERABLE_SPEC.vi.md). During development, update the [learning/development journal](./DEVELOPMENT_JOURNAL.vi.md) and [decision log](./ARCHITECTURE_DECISIONS.vi.md) at meaningful milestones. This final deliverable is not a shortcut for any phase gate and is not yet complete.

**Acceptance checkpoint 2026-09-27:** Phase 1 PASS under the eleven criteria below; see the [criterion-by-criterion evidence report](./PHASE1_ACCEPTANCE_2026-09-27.vi.md). The [2026-09-26 audit](./PHASE_AUDIT_2026-09-26.vi.md) is retained as historical context. Phase 2 is now the active, unaccepted phase.

**Current acceptance checkpoint 2026-10-05:** Phase 2 PASS; the final [Project C public-origin / real-wallet gate](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md) is complete. Phase 3 has not started. Earlier dated open-phase statements are historical.

## Baseline: Current Repository

The repository currently provides a React Demo Mode plus a separate Sepolia Mode, locally tested Phase 1 Solidity, Foundry deployment/export tooling, receipt-verified success and refund flows on Sepolia, and a Phase 2 project registry/factory deployed on Sepolia. Both refund and terminal success states have browser Reload evidence; historical per-action success screenshots were not captured and are explicitly listed as a limitation. Phase 2 has Registry/create/detail/dashboard routes, an Anvil-verified gateway, and a tested rebuildable Bun/SQLite event indexer with localhost tooling/API. Three metadata files pass public exact-byte verification. Sepolia Projects A and B have receipt/Registry/escrow and browser Reload evidence PASS; Project C now has successful real-wallet creation, event/Registry/escrow/public metadata and actual production browser list/detail/deep-link/reload evidence PASS. The public read model uses live authoritative Registry/escrow RPC plus the independently replay-verified static historical snapshot; no hosted indexer is operated or required. Phase 2 is accepted following the composite Project C gate closure below.

The roadmap intentionally progresses from a small escrow contract to optional economic and UX layers.

## Phase 1 — Minimal Verifiable Milestone Escrow

**Decision status: PASS (closed 2026-09-27).** All eleven acceptance criteria below are mapped to contract tests, frontend gates, Sepolia receipts/events/state, and browser Reload evidence in the [Phase 1 acceptance report](./PHASE1_ACCEPTANCE_2026-09-27.vi.md). Deployed runtime bytecode matches the compiled artifacts, accounting for compiler immutable references. No new Sepolia transaction was needed solely for screenshots. Historical per-action UI images and browser version remain unrecorded. Phase 1 uses all-or-nothing funding, immediate permissionless activation at the exact goal, one immutable designated reviewer, one bounded resubmission, permissionless timeout exits, and pro-rata refunds of only never-credited escrow.

### Objective

Prove the central TrustLaunch claim with the smallest auditable testnet contract: assets are deposited, milestone evidence is committed, and funds move only through valid milestone decisions.

### Features

- one project per escrow deployment;
- one supported mock ERC-20 asset;
- immutable creator, deadlines, milestone allocations, and criteria hashes;
- contribution accounting;
- creator evidence hash/URI submission;
- one deliberately simple decision authority selected before implementation;
- pull-based creator withdrawal;
- terminal refund mode and contributor pull refunds;
- on-chain event history;
- explicit Demo Mode versus On-chain Mode.

### Smart contracts involved

- `MilestoneEscrow`;
- test-only `MockUSDC` (not protocol tokenomics).

No factory, staking, NFT, DAO, vesting, upgrade proxy, or ERC-4337.

### Frontend work

- EIP-1193 wallet connection using a typed EVM client;
- Sepolia configuration and wrong-network handling;
- contract reads, simulation, writes, receipt tracking, and decoded errors;
- real approve/contribute/evidence/finalize/withdraw/refund flows;
- UI labels that distinguish browser simulation from testnet state.

### Off-chain work

- static deployment manifest containing chain ID, address, ABI version, and deployment transaction;
- evidence upload may remain a simple URI input; the frontend computes a local hash;
- no required backend or database.

### Testing requirements

- unit tests for every transition and permission;
- revert tests for invalid state, deadline, zero amount, duplicate finalization, unauthorized release, and duplicate refund;
- fuzz tests for contribution/refund amounts;
- invariant tests for conservation, release bounds, and claim bounds;
- frontend tests for wallet and transaction states;
- one reproducible Sepolia smoke-test checklist.

### Acceptance criteria

- Contributor can approve and fund escrow with Mock USDC.
- Received-token accounting equals actual supported-token balance changes.
- Creator can submit a nonzero evidence commitment only for the active milestone.
- Unauthorized wallet cannot submit creator evidence or withdraw released funds.
- A valid decision can finalize a submitted milestone exactly once.
- Invalid milestone transitions revert with typed custom errors.
- Creator can withdraw no more than approved allocation.
- Eligible contributor can claim refund once; ineligible or repeated claims revert.
- `released + refundable/claimed + remaining balance` remains consistent with deposits under the supported token model.
- Frontend reload reconstructs authoritative state from contract reads/events rather than `localStorage` financial state.
- Foundry test suite and frontend build pass.

### Mock components

- project metadata and evidence file hosting may remain mock/static;
- existing multi-project catalog can remain Demo Mode;
- decision rule may use a designated test reviewer or minimal contributor threshold.

### Real on-chain components

- Mock USDC transfers;
- contribution accounting;
- evidence commitments;
- milestone states;
- release/refund settlement;
- emitted events.

## Phase 2 — Multi-project Registry and Event-driven Application

**Acceptance 2026-10-05: PHASE 2 = PASS.** [Project C post-transaction acceptance](./PHASE2_PROJECT_C_POST_TRANSACTION_ACCEPTANCE_2026-10-05.vi.md) closes the final composite gate: user-signed Sepolia receipt/event/actual escrow/canonical calldata, direct Registry/escrow and exact 403-byte public metadata readback, actual production live list/detail/new-tab deep-link/reload PASS. User confirmed Creator/Sepolia after reload and explicitly accepted the verified inner Registry call through MetaMask DelegationManager; literal outer transaction target remains documented correctly. Phase 3 has not started. The open-gate language in older dated checkpoints below is historical.

**Acceptance architecture decision 2026-10-04:** [Reconciliation chính thức](./PHASE2_ACCEPTANCE_ARCHITECTURE_RECONCILIATION_2026-10-04.vi.md) đã duyệt public read architecture: live Sepolia Registry/escrow RPC authoritative cho discovery, identity, current lifecycle/state, balances, financial state và permissions; checked-in independently replay-verified static snapshot cung cấp indexed history tới documented finalized cutoff. Bun/SQLite indexer đã implementation/test như local rebuildable replay/persistence, verification và snapshot-generation subsystem, không phải production authority. TrustLaunch không vận hành/claim hosted continuous production indexer trong Phase 2; các hosted-indexer gates cũ được giữ làm lịch sử nhưng đã **superseded/reconciled**. Events sau cutoff có thể partial tới lần regenerate + re-verify tiếp theo; fresh project vẫn discover ngay qua live Registry. Gate duy nhất còn lại là **REAL-WALLET / PUBLIC-ORIGIN PROJECT C ACCEPTANCE**; không bắt đầu trước khi documentation được duyệt.

**Revalidation 2026-10-04:** [Final performance và acceptance audit](./PHASE2_FINAL_PERFORMANCE_AND_ACCEPTANCE_2026-10-04.vi.md) PASS cho optimization: frontend 112, indexer 6, Foundry 38 tests; typechecks/build/public-runtime và production browser live/fallback/offline/F5 PASS. Không làm lại B financial flow. Các feature gaps được xử lý trong continuation cùng ngày; architecture question sau đó được chốt bởi reconciliation ở trên. Phase 2 chưa đóng vì còn composite Project C acceptance.

**Continuation 2026-10-04:** [Checkpoint](./PHASE2_CONTINUATION_2026-10-04.vi.md) bổ sung Sepolia portfolio/dashboard và historical indexed pagination; local tests/live read-only/synthetic-provider browser PASS. Pinata backend/UI/Worker adapter implementation + local tests PASS; chưa deploy. Frontend đạt checkpoint 134/134. Theo reconciliation hiện hành, các bước public-origin, real-wallet, create/receipt/readback/metadata của Project C hợp thành gate duy nhất còn lại; không làm lại B hoặc yêu cầu hosted indexer.

**Historical checkpoint 2026-10-03:** [Project B Creator Withdraw receipt and exact-block verification](./PHASE2_PROJECT_B_CREATOR_WITHDRAW_RECEIPT_2026-10-03.vi.md) **CLOSED**. Sepolia transaction `0xbf22e0b2…bb53fa` succeeded at block `11832649`; one B `CreatorWithdrawal` and one MockUSDC `Transfer` prove 1.000 mUSDC paid to Creator. Historical RPC confirms credit `1.000→0`, withdrawn `0→1.000`, B escrow `1.000→0`, Creator `900→1.900`, B Completed/Released 300+700, refunds 0, accounting invariants and A isolation. The Creator Withdraw signing gate has been consumed. At that checkpoint Phase 2 remained unaccepted and hosted indexing was still listed as open; the hosted-indexer portion is superseded by the 2026-10-04 reconciliation above.

**Latest checkpoint 2026-10-03:** [Finalize 1 browser closure](./PHASE2_PROJECT_B_FINALIZE_1_RECEIPT_2026-09-29.vi.md) **CLOSED**. Read-only historical RPC matches user-reported B escrow block `11832334` and B Registry/metadata block `11832333`: Completed, 1.000/1.000 mUSDC, credit 1.000, Released 300+700, refund 0. Independent A block `11832360` matches Funding/0, credit/refund 0, Pending 400+600. Both reported 2,000-block browser history windows contain zero on-chain logs; Finalize event block `11802504` predates them. Local indexer replay/API remains PASS; browser indexer UI unavailable. B/A blocks are not atomic. **Creator Withdraw signing gate CLOSED**; Phase 2 remains unaccepted and Phase 3 has not started. The paragraphs below retain earlier checkpoints as history.

**Creator Withdraw gate 2026-10-03:** [Read-only preflight](./PHASE2_PROJECT_B_CREATOR_WITHDRAW_GATE_2026-10-03.vi.md) at block `11832472` confirms Creator/Registry identity, B Completed/Released 300+700, withdrawable and escrow 1.000 mUSDC, no refund, A isolation, nonce 24/24, accounting and direct simulation PASS. **Signing gate remains CLOSED** until a fresh Project B browser Reload records selected Creator account/provider/chain and exact-block RPC comparison; no withdraw transaction sent.

**Historical Review 0 preparation:** [Read-only preflight](./PHASE2_PROJECT_B_REVIEW_0_PREFLIGHT_2026-09-28.vi.md), browser Reviewer account correction and [signing gate](./PHASE2_PROJECT_B_REVIEW_0_SIGNING_GATE_2026-09-28.vi.md) PASS before the user signed. The Review 0 receipt is reported above; remaining transactions begin with Finalize 0 only after post-review browser closure. Hosted continuous indexer and final acceptance audit remain open.

**Historical Review 0 account synchronization blocker 2026-09-28:** User selected Reviewer in MetaMask, but B escrow UI initially showed Creator after F5 and RPC Reload blocks `11797022`→`11797038`; recovery was also blocked while loading. [P2-WALLET-ACCOUNT-004](./PHASE2_REVIEW_0_WALLET_ACCOUNT_SYNC_BLOCKER_2026-09-28.vi.md) records the code fixes and later origin permission correction. Browser Reviewer role and exact-block RPC passed at `11800141`, enabling one review signature; see the latest receipt above. Phase 2 remains open.

**Financial readiness update:** [Whole-flow gas and evidence gate](./PHASE2_PROJECT_B_GAS_EVIDENCE_GATE_2026-09-28.vi.md) budgets 11 separate transactions at 5 gwei with 50% gas margin plus assumed smart-wallet overhead. Reviewer minimum recommended balance is 0.020 ETH versus ~0.00366 observed; creator minimum 0.025 ETH versus ~0.04455 observed. Two truthful report files have frozen exact local bytes and CID candidates, but Pinata upload and public readback are PENDING. Signing gate remains CLOSED; final read-only wallet/provider gate follows those prerequisites. Phase 2 is not PASS.

**Faucet gate update 2026-09-28:** User funded reviewer wallet; RPC confirms `0.053659573705840619 ETH`, token 0, pending nonce 7, faucet simulation PASS. Both report CIDs now pass exact bytes/hash/criteria through Pinata and Filebase. [Snapshot and A/B isolation baseline](./PHASE2_PROJECT_B_FAUCET_FINAL_GATE_2026-09-28.vi.md) are saved. The exact `window.ethereum` provider/account in the signing browser remains to be checked; no faucet signature or transaction yet. Phase 2 remains open.

**Browser gate failure and fix:** Project B escrow UI showed `0x87dd4d…61a270` on Sepolia rather than the intended reviewer. [P2-WALLET-ACCOUNT-003](./PHASE2_WALLET_ACCOUNT_MISMATCH_2026-09-28.vi.md) identifies divergent `window.ethereum` versus EIP-6963 selection in code. Escrow now uses selected provider consistently, displays full account/provider and checks account both before and after simulation. Tests/typecheck/build PASS; real-browser Reload/readback with reviewer is still required. Signing gate FAIL; Phase 2 not accepted.

**Browser recheck and faucet gate:** User-provided Project B Reload/readback image at block `11795384` shows full reviewer, MetaMask EIP-6963 UUID and Sepolia `11155111`; mismatch no longer appears. Fresh [RPC baseline](./PHASE2_PROJECT_B_FAUCET_SIGNING_GATE_2026-09-28.vi.md) at `11795393` confirms reviewer balance/nonce, faucet eligibility/simulation and unchanged A/B. Gate PASS for **one user-signed faucet only**; receipt and per-transaction verification still PENDING. Phase 2 remains open.

**Faucet receipt update:** User signed one faucet transaction `0x519075d0…09c9e`; [receipt/on-chain/indexer checkpoint](./PHASE2_PROJECT_B_FAUCET_RECEIPT_2026-09-28.vi.md) PASS at block `11795421`. Reviewer got 1.000 mUSDC; allowance/contribution and escrow B remained zero, A unchanged, indexer 2 projects/2 activity. Browser A/B Reload after faucet is still required before approve. Phase 2 remains unaccepted.

**Post-faucet browser/read-only approve preparation:** [Project B Reload](./PHASE2_PROJECT_B_POST_FAUCET_BROWSER_AND_APPROVE_PREP_2026-09-28.vi.md) at block `11795520` shows reviewer 1.000 mUSDC, Funding/0, allowance/contribution/credit 0. RPC `11795532` matches; approve exactly 1.000 mUSDC to B simulates successfully, A RPC remains unchanged, indexer 2/2. Project A browser Reload for this transaction remains PENDING. Form defaults to 100 mUSDC, so future approve must explicitly enter 1.000. No approve signature yet.

**Historical Approve signing gate update:** User-provided Project A Reload image at block `11795533` completes browser isolation after B faucet; A escrow still Funding/0, credit/refund/allowance/contribution 0. [Final read-only gate](./PHASE2_PROJECT_B_APPROVE_SIGNING_GATE_2026-09-28.vi.md) at RPC block `11795576` confirms reviewer 1.000 mUSDC and `0.053090883279210071 ETH`, nonce 8/8, B allowance 0, A/B unchanged, `approve(B escrow, 1,000,000,000 raw)` simulation PASS; independent local replay block `11795578` has 2 projects/2 creation activity. At that checkpoint, one **user-signed Approve on Project B only** was next. Receipt/event/state/indexer/browser A+B then had to be verified before contribute. Hosted indexer and remaining public financial E2E are still open; Phase 2 is not PASS.

**Approve receipt update:** [Transaction/Approval/on-chain/indexer proof](./PHASE2_PROJECT_B_APPROVE_RECEIPT_2026-09-28.vi.md) PASS. No token Transfer occurred; B allowance is exactly 1.000 mUSDC, A allowance 0; A/B funding/accounting unchanged and reviewer has 1.000 mUSDC. Direct B.contribute(1.000) simulation PASS, but browser Reload A+B after Approve is still required before **one** Contribute signature. Do not treat successful approval as funding.

**Unplanned contribution checkpoint:** [Full tx/receipt/events/accounting/indexer report](./PHASE2_PROJECT_B_CONTRIBUTE_UNPLANNED_RECEIPT_2026-09-28.vi.md) establishes one real B contribution from reviewer despite the earlier closed gate. Goal reached does not auto-activate. Creator `activateProject()` read-only simulation PASS, but user has since confirmed the prior signature and A browser isolation has passed. [Creator Activate read-only preflight](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) PASS; browser provider/account for Creator on B remains before asking for a new signature.

**Activate signing gate update:** Project B browser now shows full Creator on MetaMask EIP-6963/Sepolia with Funding 1.000/1.000. Final [read-only gate](./PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) confirms creator nonce 19/19, ETH `0.044547086602380511`, B state/escrow 1.000, A unchanged, simulation/gas estimate PASS and local indexer 2/3. Only one Creator `activateProject()` signature is prepared; event/state/accounting/indexer/browser A+B verification follows before evidence submission. Phase 2 remains open.

**Project A Sepolia checkpoint:** Local frontend/indexer configuration matches the verified manifests. Project A transaction `0xf18bf797…e74845` succeeded at block `11793952`; receipt, event, Registry record, escrow terms/state, metadata and local indexer catch-up PASS. The user reported direct-link/F5 browser output matching RPC at snapshot block `11794047`, so the functional Reload checkpoint PASS; original screenshots have not been attached to the workspace. Project B has not been created. See [Project A receipt](./PHASE2_PROJECT_A_SEPOLIA_RECEIPT_2026-09-27.vi.md) and [browser checkpoint](./PHASE2_PROJECT_A_BROWSER_RELOAD_2026-09-27.vi.md).

**Implementation status:** `ProjectRegistry` and its independent-escrow tests are implemented locally. Frontend Registry ABI, canonical ID/metadata hash utilities, read gateway, discovery/detail routes, pre-signing input validation, create transaction gateway, a separate create form, and per-project Phase 1 escrow integration are implemented locally. Vite dev has an explicit Anvil chain mode with RPC chain checks and local metadata support; it does not label Anvil data as Sepolia. The Anvil smoke flow uses the frontend builder/ABI to create two projects, reads both through the frontend gateway, verifies metadata and milestone criteria, and confirms that snapshots/events remain isolated by escrow. Browser evidence covers the create form with MetaMask, receipt/Registry/escrow, direct link/Reload, RPC fallback while indexing lags, and local project isolation; subsequent indexer catch-up was verified via CLI/API, without another browser action. The form supports manual HTTPS/IPFS metadata and a content-addressed local Anvil upload/readback path. A SQLite event indexer and read-only API are integrated for discovery/activity with RPC fallback. **Public IPFS pinning, Sepolia Registry deployment, hosted/continuous indexing and public end-to-end acceptance remain open.** See [Phase 2 registry design](./PHASE2_REGISTRY_DESIGN.md), [browser create evidence](./PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md), and [public preflight](./PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md).

**Earlier browser failure:** The Anvil browser create checkpoint failed before signing because the form-observed wallet chain differed from expected `31337` while MetaMask UI showed Anvil. Browser diagnostics confirmed the selected EIP-6963 MetaMask provider returned chain `11155111` while its account matched the creator and MetaMask UI showed Anvil. The app now re-discovers MetaMask instances, selects an expected-chain instance if present, offers a verified local `wallet_switchEthereumChain`/conditional `wallet_addEthereumChain` flow, and re-reads the same provider. See [failure and fix report](./PHASE2_WALLET_BROWSER_FAILURE_2026-09-27.vi.md). Public metadata hosting and testnet deployment follow local browser acceptance.

**Browser wallet gate update 2026-09-27:** After explicit switch and readback, the user observed `eth_chainId = 31337`, creator account `0xf39F...2266`, one connected EIP-6963 MetaMask candidate. This closed the wrong-chain **pre-signature browser gate** before the later create transaction. The deeper reason the MetaMask popup previously differed from the provider response remains undetermined. See the [failure case study](./PHASE2_WALLET_BROWSER_FAILURE_2026-09-27.vi.md) and [development journal](./DEVELOPMENT_JOURNAL.vi.md).

**Browser create update 2026-09-27:** The user signed one Anvil `createProject` transaction after checking chain/creator/Registry/reviewer/goal/allocations/metadata. Receipt `0x45f80f6c95588baf2e3047224515880f2574bfe1e77184b79c37e968f124e742` succeeded at block 3 with one `ProjectCreated` event. Registry has one project, ID `0xa674232c69da764f9a16e6c2371b2269da00a396f6255dac373a1a4077d02ab8`, and escrow `0xCafac3dD18aC6c6e92c921884f9E4176737C052c`; getter values and exact HTTP metadata hash match. The indexer was held at block 2 until browser fallback evidence was collected, then replayed as described below. See [on-chain report](./PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md).

**Direct-link/indexer update 2026-09-27:** Browser Reload preserved the project ID, escrow, verified metadata/criteria, `Funding` state and zero contribution. While indexer was at block 2, the browser list showed one project from Registry RPC. Replay then advanced SQLite/API to block 3 with one project and one `ProjectCreated`; a second replay left counts unchanged. The actual frontend discovery function, run twice with live API/RPC, selected `indexer` and the same ID/creator/escrow/metadata URI. The gateway now verifies indexed IDs and immutable Registry records, not only count, before labelling indexed data verified; 50 frontend tests, 2 indexer tests, typecheck and build pass. Browser UI label after catch-up has not been captured, but no extra wallet/browser action is needed for the same source-selection evidence. Public deployment and complete Phase 2 acceptance remain open. See [evidence report](./PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md).

**Public deployment preparation:** A dedicated Registry deployment script reuses the already verified Phase 1 Sepolia MockUSDC address and checks expected chain/token code; `forge build` passes. It has **not** been broadcast. Sepolia signing, receipt/bytecode/manifest verification, public metadata availability, hosted indexer and public end-to-end evidence remain open. The local Anvil results must not be presented as public deployment evidence.

**Local deployment-path gate 2026-09-27:** On a separate Anvil chain, wrong chain and EOA-token inputs were rejected; valid dry-run and one local broadcast succeeded. Live receipt/code/getters and exported Registry manifest/ABI were verified, including runtime bytecode and immutable token. Export rejects wrong RPC chain/token/stale manifest. Frontend gateway and indexer read the generated local deployment identity. The pending `readModel` metadata-hash comparison was finalized and live-tested against the earlier browser project. Foundry 37/37, frontend 50/50, indexer 2/2, typecheck/build PASS. Sepolia remains unbroadcast; see [local deployment evidence](./PHASE2_REGISTRY_DEPLOY_LOCAL_2026-09-27.vi.md) and [public metadata design](./PHASE2_PUBLIC_METADATA_DESIGN.vi.md).

**Sepolia read-only preflight and IPFS preparation 2026-09-27:** Phase 1 deployment receipts identify the same deployer `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`. Public RPC confirmed chain `11155111`, receipt/manifest/code/token relationships, six token decimals, a funded deployer, and a successful Registry constructor gas estimate with `value=0`; no Phase 2 transaction was sent. Two canonical JSON files (305/293 exact bytes) and their Keccak-256 hashes are committed for pinned IPFS. The frontend now retries a second gateway only for retrieval failure and rejects mismatched bytes; regression tests cover both paths. **Pin status, CID, public readback, Sepolia Registry deployment and public E2E remain PENDING.** See [preflight/IPFS evidence](./PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md).

**Independent work while IPFS pinning is blocked:** Pinata account verification has prevented CID/pin evidence; no replacement host or simulated PASS is used. Audit found and fixed Sepolia frontend acceptance of HTTPS loopback/private metadata URLs and indexer replay's silent acceptance of changed payload at an existing event key. The indexer now has sequential watch polling with cursor/log-block hash checks, conflict rejection, Sepolia manifest/token preflight, and read-model range/event validation. Local fixtures pass the same frontend metadata fetch/hash gate without claiming public availability. See the [criterion-by-criterion Phase 2 audit](./PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md) and [public E2E procedure](./PHASE2_PUBLIC_E2E_PROCEDURE.vi.md). **Phase 2 remains open; Phase 3 has not started.**

**Indexer hardening integration:** A fresh Anvil full-flow again produced two projects with project A Completed/1,000 mUSDC withdrawn and project B Funding/zero. The revised replay reconstructed identical 2-project/12-activity SQLite projections in two fresh databases; replaying A did not duplicate rows. `index:watch` advanced its cursor from block 17 to an empty block 18 without inventing activity. Sepolia indexer startup without a verified Registry manifest was rejected before RPC/database work. These are local evidence only; see [hardening report](./PHASE2_INDEXER_HARDENING_2026-09-27.vi.md).

**API exposure gate:** `serve:indexer` now rejects `METADATA_DIR` on Sepolia and rejects a missing/mismatched Registry manifest. Negative CLI checks PASS; production reverse proxy/hosted read-only API remains PENDING and must expose only `/api/indexer/*`. See the [security model](./SECURITY_MODEL.vi.md).

**Indexer milestone 2026-09-27:** A Bun/SQLite event projection now records `ProjectCreated` and escrow activity, checks schema/chain/Registry identity and cursor block hash, and provides a replay command. Synthetic log tests verify fresh-database equivalence and idempotency. Live Anvil replay of two projects and one contribution into two fresh databases now gives identical projection tables. Browser integration, metadata hosting, public Registry deployment, and end-to-end acceptance remain open; Phase 2 is not PASS. See [indexer checkpoint](./PHASE2_INDEXER_CHECKPOINT_2026-09-27.vi.md).

**Read-model integration 2026-09-27:** The SQLite projection now has a localhost read-only API for project discovery and per-project activity. Frontend validates API identity and compares project count against Registry RPC, falls back to RPC when indexing lags/fails, and labels API-only results unverified when RPC fails. Project detail, metadata commitments, and financial state remain RPC-verified. Local API/Anvil and frontend fallback tests pass; browser integration and continuous/hosted indexer remain open. See [integration report](./PHASE2_READ_MODEL_INTEGRATION_2026-09-27.vi.md).

**Local metadata checkpoint 2026-09-27:** The Anvil create form can upload exact metadata bytes to a localhost content-addressed service, read back the URI, and verify the Keccak-256 hash before signing. Store tests and HTTP readback pass. Browser create was later verified at the separate checkpoint above; public IPFS availability remains open. See [metadata checkpoint](./PHASE2_METADATA_LOCAL_CHECKPOINT_2026-09-27.vi.md).

**Anvil full-flow 2026-09-27:** An optional integration smoke path now creates two Registry projects, funds/activates/submits/approves/finalizes/withdraws the first to `Completed` with 1,000 mUSDC while the second remains `Funding` at zero. Replay into two fresh SQLite databases reconstructs identical 2-project/12-activity projections. This is local automated evidence, not browser or Sepolia acceptance. See [full-flow report](./PHASE2_ANVIL_FULL_FLOW_2026-09-27.vi.md) and [single browser checkpoint](./PHASE2_BROWSER_CHECKPOINT_2026-09-27.vi.md).

**Earlier RPC-only checkpoint:** With explicit user authorization, a separate one-project RPC flow created one project on a fresh Anvil Registry, served real local JSON metadata, verified the receipt, Registry record, milestone commitments, and `Funding`/zero-contribution escrow state. That RPC run alone did not satisfy browser form signing; a later browser checkpoint did. See [RPC report](./PHASE2_ONE_PROJECT_RPC_REPORT_2026-09-26.vi.md) and the browser create evidence above.

The one-project browser procedure is documented in [PHASE2_ONE_PROJECT_BROWSER_FLOW.vi.md](./PHASE2_ONE_PROJECT_BROWSER_FLOW.vi.md). Its setup script deploys only MockUSDC and ProjectRegistry, verifies an empty registry, and prints frontend config; it leaves signing to the development wallet in the browser.

### Objective

Turn the single escrow proof into a coherent multi-project testnet application without changing its custody guarantees.

### Features

- canonical project registry/factory;
- deterministic project identifiers;
- metadata commitment/versioning policy;
- multi-project discovery and portfolio;
- indexed activity and project projections;
- real transaction history.

### Smart contracts involved

- `ProjectRegistry` or minimal factory;
- Phase 1 `MilestoneEscrow` implementation.

### Frontend work

- create-project flow deploys/registers an escrow;
- project routes resolve canonical contract addresses;
- list/detail/dashboard consume indexed data with RPC verification for critical balances;
- paginated activity and robust empty/error/loading states.

### Off-chain work

- lightweight event indexer and database projection;
- metadata/evidence upload service or IPFS pinning integration;
- re-index-from-genesis command and schema versioning.

### Testing requirements

- factory/registry access and uniqueness tests;
- integration tests across registry and escrow;
- indexer replay/idempotency tests;
- end-to-end create → fund → submit → settle flow.

### Acceptance criteria

- A user can create two independent projects and discover both from registry events.
- Duplicate identifiers or invalid parameters are rejected deterministically.
- One project's accounting cannot affect another project.
- Deleting the local database and replaying events reconstructs the same projection.
- Frontend direct links load the correct project after refresh.
- Mock project data is visually and technically isolated from On-chain Mode.

### Mock components

- reviewer decisions remain the Phase 1 simplified mechanism;
- moderation and notifications may be simulated.

### Real on-chain components

- project registration/deployment;
- all escrow and milestone financial state;
- event-derived project/activity history.

## Phase 3 — Reviewer Registry, Reviews, and Bounded Staking

### Objective

Add accountable human review without mixing reviewer economics into escrow custody.

### Features

- reviewer registration and eligibility;
- deposit, lock, unlock, and delayed unstake;
- assigned review rounds and one effective review per reviewer;
- separately funded reward pool;
- separate principal/reward balances;
- basic reviewer performance history;
- no subjective slashing yet.

### Smart contracts involved

- `ReviewerStaking`;
- `ReviewCoordinator`;
- escrow integration through a narrow result interface.

### Frontend work

- reviewer dashboard;
- stake/unstake and locked-balance views;
- review assignment, evidence inspection, decision submission;
- reward source and claim breakdown.

### Off-chain work

- reviewer profile metadata;
- assignment assistance if selection cannot be fully deterministic;
- conflict-of-interest declarations;
- notifications for review deadlines.

### Testing requirements

- principal/reward accounting invariants;
- lock/withdraw deadline fuzz tests;
- duplicate review and ineligible reviewer reverts;
- reward insolvency tests;
- malicious token/reentrancy tests at external-call boundaries.

### Acceptance criteria

- Reviewer deposits 100 tokens and principal is recorded as 100.
- Active review locks only its configured amount and blocks withdrawal of that amount.
- A review can be submitted once per reviewer/round.
- Finalization unlocks principal independently from rewards.
- A 10-token reward produces 100 principal plus 10 reward when no slashing occurred.
- New review rounds cannot promise rewards that are not funded.
- Escrow accepts results only from its configured coordinator.

### Mock components

- reputation score may be an indexed heuristic;
- reviewer identity remains off-chain/profile based;
- rewards use a pre-funded demo pool.

### Real on-chain components

- stake principal and locks;
- review round decisions/results;
- funded reward liabilities and claims.

## Phase 4 — Challenges, Objective Slashing, and Reputation

### Objective

Introduce a bounded dispute window and make selected reviewer faults economically accountable without claiming to automate subjective truth.

### Features

- challenge bond and deadline;
- counter-evidence commitment;
- explicit resolver model;
- permissionless deterministic finalization;
- objective slashing conditions;
- event-derived reviewer/project reputation.

### Smart contracts involved

- extended `ReviewCoordinator` or a separate `DisputeResolver` if responsibilities warrant it;
- `ReviewerStaking` slashing interface;
- escrow challenge-window integration.

### Frontend work

- challenge creation and consequences;
- evidence comparison;
- countdowns and finalization eligibility;
- reputation explanation rather than a context-free score.

### Off-chain work

- dispute evidence storage;
- resolver/auditor workflow;
- transparent reputation projection and methodology.

### Testing requirements

- deadline boundary tests;
- challenge bond accounting;
- no double resolution/slashing;
- slashing never exceeds locked principal;
- griefing and denial-of-service scenarios;
- property tests for challenge/finalization exclusivity.

### Acceptance criteria

- An approval cannot release funds until its challenge window expires.
- A valid challenge freezes only the affected milestone settlement.
- A challenge can be resolved exactly once.
- Losing/winning bond disposition follows a documented, tested rule.
- Slashing occurs only for enumerated, provable conditions and never exceeds locked stake.
- If no challenge is filed, anyone can finalize after the deadline.
- Reputation can be recomputed entirely from canonical events plus documented off-chain inputs.

### Mock components

- final subjective arbitration may use a documented demo multisig;
- unique-human/Sybil resistance remains experimental.

### Real on-chain components

- challenge bonds/windows;
- dispute status;
- bounded slashing and settlement outcome.

## Phase 5 — Project Token Vesting and Limited Protocol Governance

### Objective

Demonstrate post-funding token distribution and narrowly scoped governance only after escrow/review accounting is stable.

### Features

- optional project ERC-20 token;
- fixed allocations and linear/cliff vesting;
- beneficiary claim dashboard;
- governance for shared protocol parameters and treasury only;
- timelocked parameter changes.

### Smart contracts involved

- project token for a documented use case;
- `VestingVault` or factory;
- governance/timelock contracts only if the governed surface is real.

### Frontend work

- vesting timeline, vested/releasable/released values;
- claim flow;
- proposal lifecycle and parameter diff view.

### Off-chain work

- proposal metadata and discussion links;
- treasury reporting and governance indexing.

### Testing requirements

- vesting math fuzz tests across start/cliff/end boundaries;
- total allocation conservation;
- governance snapshot/quorum/timelock tests;
- malicious proposal and unauthorized execution tests.

### Acceptance criteria

- Beneficiary cannot claim before the configured release condition.
- Total released never exceeds funded allocation.
- Anyone may trigger release only if assets always go to the beneficiary.
- Governance cannot alter individual escrow balances or milestone results.
- Parameter changes execute only after successful vote and timelock.
- Token purpose, supply, reward source, treasury, and vesting assumptions are documented before deployment.

### Mock components

- market value and exchange listings are never simulated as guaranteed;
- tokenomics may remain a labeled design proposal.

### Real on-chain components

- demo token balances and vesting claims;
- narrowly scoped governance execution.

## Phase 6 — Credentials, Advanced UX, and Research Lab

### Objective

Add portfolio differentiation without weakening the core protocol: verifiable credentials, optional account abstraction, and educational cryptography/consensus tools.

### Features

- achievement/reviewer attestations or non-transferable NFT credentials;
- optional ERC-4337 gas sponsorship and batched calls;
- hashing, signature, Merkle tree, PoW, PoS, and EVM transaction learning tools;
- marketplace only for a legitimate transferable access/license asset, not reputation.

### Smart contracts involved

- `CredentialNFT` only if attestations cannot meet the use case;
- optional attestation resolver;
- optional smart-account/paymaster integration;
- no custom consensus contract for PoW/PoS simulations.

### Frontend work

- credential verification and revocation display;
- sponsored-transaction consent and fallback UX;
- interactive research visualizations using browser workers for expensive computation;
- explicit separation between educational simulations and protocol security.

### Off-chain work

- credential metadata and issuer policy;
- paymaster sponsorship policy/monitoring;
- educational datasets/content.

### Testing requirements

- credential authorization, non-transferability, and revocation tests;
- signature/domain/replay tests;
- paymaster abuse limits and fallback-path tests;
- deterministic hash/Merkle vectors;
- performance tests that keep PoW simulation off the UI thread.

### Acceptance criteria

- A credential can be independently verified and its issuer/purpose identified.
- Reputation credentials cannot be sold or transferred.
- Revoked credentials are clearly reported.
- Sponsored operations are domain-bound, rate-limited, and fall back to normal wallet transactions.
- Hash/signature tools match published test vectors.
- PoW and PoS tools are labeled educational and do not claim to secure TrustLaunch.
- Every optional feature links back to funding, verification, reputation, or education.

### Mock components

- PoW/PoS are local educational simulations;
- sponsorship may use a testnet-only budget;
- marketplace liquidity/pricing is not fabricated.

### Real on-chain components

- credentials/attestations where justified;
- testnet account-abstraction operations where enabled;
- all prior escrow, reviewer, challenge, vesting, and governance modules.

## Cross-phase Delivery Rules

- Never describe a roadmap item as implemented before code, tests, and a reproducible deployment exist.
- Keep ABI and deployment manifests versioned with contract source.
- Prefer immutable, narrowly scoped contracts; document any upgrade path and administrator.
- Each phase adds threat-model entries and invariant tests before adding UI polish.
- Do not reuse browser mock balances or random transaction hashes in On-chain Mode.
- Preserve a deterministic Demo Mode for recruiter walkthroughs when testnet/RPC services are unavailable.

## Phase 2 B Finalize 1 receipt — browser closure complete (2026-10-03)

[Finalize 1 machine and browser verification](./PHASE2_PROJECT_B_FINALIZE_1_RECEIPT_2026-09-29.vi.md) PASS: receipt block `11802504` has one B `MilestoneFinalized(1,700 mUSDC)` event, B Completed/credit 1.000 and A unchanged. Local indexer/API has exactly one Finalize 1 activity. User-reported B/A Reload blocks and history windows match historical RPC at each exact block; checkpoint CLOSED on 2026-10-03. Creator Withdraw signing gate CLOSED; no later transaction authorized.
