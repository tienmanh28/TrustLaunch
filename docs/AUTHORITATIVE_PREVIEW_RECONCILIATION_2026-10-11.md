# TrustLaunch authoritative preview reconciliation — 2026-10-11

Status: clean local verification PASS. This report records source-of-truth analysis completed before integration, semantic reconciliation and local gates. The actual final commit, remote CI run and deployed preview URL are recorded in the final task response after push.

## Scope and source identities

The integration assembles existing verified work for preview review. Contracts, deployment identities, live Phase 3 state and production settings remain outside the mutation scope. The original checkpoint and UI recovery worktrees remain intact.

| Source | Exact commit | Location / branch |
|---|---|---|
| Checkpoint base | `0f5601096c74310822684daeed30188dc4ab71ae` | `/home/tienm/blockchain/TrustLaunch`; `checkpoint/phase3-2026-10-11` |
| Initial checkpoint | `0a632671e1ab2431baa2d5fd320101d5f54d8538` | Parent of the CI repair |
| UI recovery reference | `7991a4e2f7631771d42ca373002ec741454b7d0e` | `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery`; `recovery/ui-rc-20261010` |
| Shared ancestor / local main | `a5e7f7c043323d7757306da52d6c8a6842125706` | `main` |
| Remote main at inventory | `f1827f9787bda60a2731604ac13f5d201af0f5ad` | `origin/main` |
| New preview branch | Resolve the final branch HEAD; based on checkpoint above | `/tmp/trustlaunch-authoritative-preview`; `preview/phase3-authoritative-2026-10-11` |

Origin fetch/push URL: `https://github.com/tienmanh28/TrustLaunch.git`. At the initial inventory, remote branches were `origin/main` and `origin/checkpoint/phase3-2026-10-11`; `origin/HEAD` pointed to main. Checkpoint matched its upstream. Local main was one commit ahead of remote main and was not changed or pushed.

## Repository forensics before integration

The explicit all-ref commit graph shows checkpoint and UI recovery diverging from `a5e7f7c043323d7757306da52d6c8a6842125706`. Their merge base is that exact commit. `git rev-list --left-right --count checkpoint/phase3-2026-10-11...recovery/ui-rc-20261010` returned **2 / 14**: two checkpoint-only commits and fourteen recovery-lineage commits. Dates alone were not used to choose sources.

The original main-path worktree was on checkpoint, with **5 modified evidence files, 1,568 untracked files, and no staged files**. These 1,573 excluded files are preserved as local work. UI recovery was clean. Ignored artifacts and dependencies were inventoried separately; their presence is not evidence of clean-checkout reproducibility.

| Existing registered worktree | Branch | Exact HEAD | Inventory state |
|---|---|---|---|
| `/home/tienm/blockchain/TrustLaunch` | `checkpoint/phase3-2026-10-11` | `0f5601096c74310822684daeed30188dc4ab71ae` | Excluded local evidence present |
| `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery` | `recovery/ui-rc-20261010` | `7991a4e2f7631771d42ca373002ec741454b7d0e` | Clean |
| `/tmp/trustlaunch-financial-history-rc` | `phase3/financial-history-rc-20261009` | `37342be09740e819be7f5ffd1d6ce5a82e370533` | Existing registration; directory absent |
| `/tmp/trustlaunch-full-ui-rc` | `ux/full-ui-guided-rc-20261009` | `66fa23a9119acf9dcd507c92302f9a064e3fd0ed` | Existing registration; directory absent |
| `/tmp/trustlaunch-guided-ux-rc` | `ux/guided-beginner-rc-20261009` | `996f7331522af97b342a4a4e98efd021385cb411` | Existing registration; directory absent |
| `/tmp/trustlaunch-wallet-session-rc` | `phase3/wallet-session-rc-20261009` | `a865830190cb9a356870eb09952c429d9812c6f7` | Existing registration; directory absent |

The missing-directory registrations were retained. No cleanup, pruning, reset, stash, branch deletion or history rewrite forms part of the integration.

## Authoritative domain matrix

| Domain | Checkpoint | UI recovery | Other source | Authoritative source and reason |
|---|---|---|---|---|
| A. Contracts / protocol | Current shared protocol | Identical `contracts/src` | Every other local branch has the same source | Checkpoint; retain current source and deployment identities |
| B. Frontend application logic | Newer BI/research, legacy registry and state/accessibility protections | Newer evidence and presentation helpers | Financial-history lineage under recovery | Semantic union; preserve checkpoint behavior while adding compatible recovery features |
| C. Visual UI / theme / responsive | Older purple accent and navy sidebar | Approved blue theme, glass sidebar, beginner-first panels, action/link styling | Guided/full-UI ancestors | UI recovery presentation layered on checkpoint; no new branding or font-family redesign |
| D. Reviewer dashboard / flow | Latest direct validation, account and indexed-history behavior | Latest presentation and pruned-history fix | Wallet-session ancestor | Preserve shared discovery/account core and checkpoint history; port newer layout and controls |
| E. Evidence Viewer | Existing integrity/link behavior | Viewer, safe raw links, canonical CID/path validation, bounded gateway fallback | Evidence-specific recovery commits | UI recovery viewer plus checkpoint integrity/protocol semantics |
| F. Project list/detail | Current legacy-source routing and correctness | Pagination/back controls, readable descriptions, both-project parity | Guided/full-UI ancestors | Recovery presentation with checkpoint source/routing guards and phase-state logic |
| G. Wallet/connect/reconnect | Current session/reconnect core | Same protected core; newer controls | Wallet-session RC | Preserve byte-identical wallet/session core; port presentation only |
| H. Indexer | Reviewer event store, identity isolation, API and sync protections | Older indexer lacking those additions | Other local branches also lack checkpoint additions | Checkpoint in full |
| I. Tests | Waiting-window/offline tests, indexed history and timeout tools | Additional UI/viewer/interactions tests | Earlier suites inherited | Union of meaningful tests; retain checkpoint suites and add recovery regressions |
| J. CI | Foundry 1.8.4 and clean artifact dependency repair | Older workflow | None newer | Checkpoint `0f5601096c74310822684daeed30188dc4ab71ae` unchanged |
| K. Docs / Phase 3 evidence | Latest operational evidence/checkpoints | Additional UI recovery narratives | Existing local excluded evidence | Checkpoint documentation retained; add seven non-overwriting recovery narratives |
| L. Portfolio README/docs | Current portfolio audit/draft and README | Older documentation | None newer | Checkpoint; profile draft remains a draft |
| M. Deployment config | Current canonical config, pins and runtime verification | Same deployment core but weaker runtime checker | Existing Cloudflare Git integration | Checkpoint configuration and checks; production branch/settings unchanged |
| N. Tooling/scripts | Timeout #2 readonly/preflight/verify and diagnostic tools | Older scripts; additional guided QA helper | None newer | Checkpoint operational tooling; selected UI QA support only where required |

`contracts/src` was compared against all local branches and was identical. UI recovery lacks `contracts/test/D2MWaitingWindow.t.sol` and `D2OfflinePreparation.t.sol`, accounting for 45 and 1 checkpoint tests respectively. `MilestoneEscrow.t.sol` has identical non-whitespace content across initial checkpoint, CI repair and UI recovery.

Recovery would also remove `frontend/src/indexer/reviewerStore.ts`, its eighteen tests, reviewer event ingestion, the reviewer-history API and database namespace protections. Its `check-public-runtime.ts` omits checkpoint checks for the canonical Phase 3 stack and reviewer history integrity pin. These regressions explain why replacing the entire repository or frontend tree is unsuitable.

## Verified recovery lineage

All abbreviated commit identifiers in the request were resolved uniquely. This is the actual chronological recovery path, all descending from the shared ancestor:

| Exact commit | Relevant behavior |
|---|---|
| `a865830190cb9a356870eb09952c429d9812c6f7` | Reviewer discovery and wallet session recovery |
| `37342be09740e819be7f5ffd1d6ce5a82e370533` | Canonical financial history |
| `996f7331522af97b342a4a4e98efd021385cb411` | Guided beginner UX |
| `0bc6808ff325d27e78bfb760c8dc205e8b4e74a4` | Combined full UI recovery |
| `66fa23a9119acf9dcd507c92302f9a064e3fd0ed` | Distinct reviewer/history component keys, preventing duplicate panels |
| `373aaba8243389ceb83aa225e943a70ebeb6f338` | Reconstruction of approved UI source |
| `b1746a823a1cf58027a3b42c8a820658c38c1e3e` | Blue homepage theme and card system |
| `367f0142bee6b6f1d701468fc46def9530de34fa` | Unified link styling |
| `f9142e5fc7ef2cb3a9bd6110b708cf3006e1966e` | Evidence Viewer |
| `fd65960bac43e3e1ae8a7aaf60efdbec1e38f1c9` | Global interactive action polish |
| `95a89f3f35fb39d6205b0f6e28c79fa9d904aa9e` | Pagination and back-action fixes |
| `2f84c8ee2a9760aaeb2ade8a4005c0475e8d4f10` | IPFS retrieval and gateway resolution |
| `82ffbcdda8cc356e983f395341607b573ca705c7` | Readable and visually consistent detail pages for both projects |
| `7991a4e2f7631771d42ca373002ec741454b7d0e` | Current invitations survive unavailable historical logs |

These commits provide provenance, not an instruction to cherry-pick the whole lineage. Several are broad reconstruction commits. The chosen strategy starts at checkpoint and transfers allowlisted additions/presentation files, then reconciles mixed files by behavior.

## Integration decisions and conflict policy

Preserve checkpoint research routes, BI features, legacy registry links and truthful testnet/product wording while restoring recovery navigation, homepage and project presentation. Keep checkpoint input IDs, modal focus trap, stable close callback, cancellation and overflow restoration. Keep tab instance IDs and Arrow/Home/End keyboard navigation. Evidence additions must preserve recorded bytes and original hash comparison; display-text extraction must never select contract destinations or imply live authorization.

The pruned-history discovery implementation already exists byte-for-byte in both checkpoint and recovery for `reviewDiscovery.ts` and its tests. The protected account, RPC fallback, wallet provider and reconnect core also match. Preserve that core: old `eth_getLogs` failures degrade history independently, while the specific current invitation requires fresh direct chain validation before acceptance. Cached history alone cannot enable an action.

Completed semantic resolutions:

- Recovery blue glass/sidebar/home/layout and action/link styles coexist with checkpoint research routes, homepage research entry and BI engine.
- Recovery Evidence Viewer and strict CID/public gateway resolution replace the older external-only evidence presentation; legacy Registry routing and full-value clipboard fallback remain.
- Project descriptions and acceptance criteria use recovery readability components. Escrow/project/reviewer current snapshot synchronization, refresh invalidation, enrollment verification, exact amount parsing, decision/form gating and original wallet session behavior remain from checkpoint.
- Recovery finalized/project financial history is additive; checkpoint indexer/pin/namespace protections and historical read-only views remain.
- Input unique IDs, Tabs keyboard behavior and centralized Modal focus trapping remain. Recovery duplicate local focus traps and simulated transaction explorer links were not restored.
- The recovered header popovers share exclusivity and Escape focus restoration, including wallet diagnostics; existing connect/reconnect logic and advanced errors remain. Browser pointer testing found the recovered tools menu covering the absolutely positioned wallet trigger. The trigger now stays beside the wallet button in the header row, with only its content positioned below. A labelled compact 44px disclosure is retained on narrow screens.

An additional real hydration regression reproduced a surviving history coupling: `discoverInvitations` hydrated an old closed proposal through `readProjectReview`, whose optional `eth_getLogs(ProposalClosed)` read threw `pruned history unavailable; eth_getLogs ProposalClosed`. This rejected the candidate batch containing a directly verified current invitation. The optional close-reason enrichment now records `proposalHistoryError`, keeps the close reason unknown, and exposes history degradation independently. Two real-hydration regressions prove the current invitation survives this failure and mandatory current proposal reads still fail closed. No contract or transaction semantics changed.

[Exact changed-file provenance](AUTHORITATIVE_PREVIEW_FILE_PROVENANCE_2026-10-11.md) records every changed path and its source/resolution. All 1,573 original excluded files match their pre-task hashes; neither original worktree was switched or edited. No excluded app/protocol source paths were found. Exclusions are logs/browser artifacts/patches/binaries (1,419), local diagnostic/account metadata (120), one-off operator/debug/QA scripts (27), isolated POCs/local QA (6), and an unused brand master (1).

## Foundry 175 / 172 discrepancy resolved

This discrepancy comes from Foundry invariant campaign grouping, not deleted tests, test filtering, branch content or weaker configuration.

The original Foundry **1.7.1** log reports `MilestoneEscrowInvariantTest` as four passing tests. The clean **1.8.4** log reports one passing campaign and explicitly prints PASS for all four predicates:

- `invariantConservationOfFundingAsset`
- `invariantRefundRightsAreFullyBacked`
- `invariantReleaseRightsAreFullyBacked`
- `invariantReleasedAndRefundableNeverExceedContributions`

Every other suite count is identical. Normalizing function-name parentheses in the two logs produces the same set of **175 passing function names**. Thus **175 − 4 + 1 = 172** reported test campaigns. Both runs contain fourteen suites. The four predicates remain covered with 256 invariant runs and depth 64; no configuration reduction was made.

The pinned [Foundry 1.8.4 runner](https://github.com/foundry-rs/foundry/blob/v1.8.4/crates/forge/src/runner.rs#L287-L297) counts compatible merged predicates as one campaign anchor. Its [selection implementation](https://github.com/foundry-rs/foundry/blob/v1.8.4/crates/forge/src/runner.rs#L374-L426) merges predicates with matching invariant configurations. This matches the observed logs.

Local audit inputs: `/tmp/trustlaunch-checkpoint-foundry.log` and `/tmp/trustlaunch-ci-clean-forge-test.log`. The invariant source and `foundry.toml` were identical between the original checkout and clean export. Their SHA-256 values were respectively `380e32524939f3a7e2f27dc7d00d8297c1a1f46300cceeb0386f31b4e7696606` and `557817a14d7d601e3a882543e08c3ba2e7a6701995a8c3065c8f9466f9af5d80`.

## Preserved CI requirements

Both CI jobs use pinned Foundry **v1.8.4**. The frontend job explicitly builds contracts before running frontend tests, because timeout tooling reads generated ABI, deployed runtime bytecode, immutable references and compiler source metadata. `contracts/out` is generated in CI and remains excluded from Git. Contract formatting remains compatible with the pinned formatter.

Required final gates: clean initial absence of artifacts; contract build; `forge fmt --check`; `forge test`; full frontend tests; reviewer/pruned-history, evidence, reconnect and timeout-tool subsets; indexer tests; TypeScript/lint; production build; deployment/pinning/Phase 2 script checks and public-runtime verification. Counts and actual conclusions must be recorded from the integration run.

## Added archival narratives

These seven documents were copied unchanged from UI recovery, only after proving their destination paths did not exist. Existing documentation was not overwritten. They describe earlier local validations and do not replace current acceptance gates. Historical links may refer to evidence retained in the original recovery worktree; binaries, screenshots and operator logs are not duplicated by this documentation transfer.

- [Full UI recovery](FULL_UI_RECOVERY_GUIDED_UX_RC_2026-10-09.md)
- [Reviewer panel fix](FULL_UI_REVIEWER_PANEL_FIX_2026-10-09.md)
- [Guided UX RC](GUIDED_UX_RELEASE_CANDIDATE_2026-10-09.md)
- [UI reconstruction ledger](UI_RC_RECONSTRUCTION_LEDGER_2026-10-10.md)
- [IPFS retrieval root cause](evidence/IPFS_EVIDENCE_RETRIEVAL_ROOT_CAUSE_2026-10-10.md)
- [Project content readability](evidence/PROJECT_CONTENT_READABILITY_2026-10-10.md)
- [Two-project detail parity](evidence/TWO_PROJECT_DETAIL_VISUAL_PARITY_2026-10-10.md)

## Final verification and release record

| Gate | Result |
|---|---|
| Integration HEAD / commits | Final branch HEAD reported after authorized normal commits |
| Foundry fmt / tests | PASS; pinned 1.8.4; 172 campaigns / 14 suites, all 175 function names retained |
| Frontend full / focused tests | PASS; 814 tests / 76 files; reviewer 282, evidence 62, reconnect 19, timeout tooling 14 (subsets of full suite) |
| Indexer | PASS; 25 tests / 3 files / 77 assertions |
| Typecheck / lint / build / runtime checks | PASS; lint is the repository's `tsc --noEmit`; all CI script checks PASS; existing large-bundle advisory only |
| Clean-checkout reproducibility | PASS; tracked base export plus reviewed deltas initially had no out, node_modules or .env; frozen install and pinned contract build regenerated artifacts in isolation |
| Desktop / mobile browser comparison | PASS; 48 route/width checks per baseline and integration, widths 320/375/390/430/768/1440; no horizontal overflow/runtime errors; offline RPC and deterministic external evidence scenario. Additional 20 browser interactions PASS with controlled ABI-valid readonly Registry/evidence data, including six-width header clicks/Escape/focus/overflow, pagination, mobile navigation, demo modal focus/long inputs and evidence plaintext/mismatch/retry/back. Signing and transactions blocked |
| Protected worktree and excluded-file preservation | PASS; original statuses and all 1,573 hashes unchanged |
| Secrets/generated/local-only files excluded | PASS; reviewed source/test/Markdown allowlist; no contracts/out, .env, .wrangler, screenshots or account metadata; no credential-pattern matches |
| Preview-only push / actual GitHub CI | Post-push result and immutable run URL recorded in final task response |
| Cloudflare preview URL / HTTP response | Post-push deployment URL and HTTP check recorded in final task response |
| Production unchanged | Baseline production deployment 409a3266-trustlaunch (source 66fa23a); compare identity after push, without settings mutation |

Production remains designated as `https://trustlaunch.pages.dev` on branch `main`. This task does not authorize merging or pushing main, changing production settings, accepting a review, executing timeout/settlement, moving funds, or any Sepolia transaction. No chain mutation is needed for repository reconciliation. Final merge readiness remains **NOT YET** until the verified preview has been reviewed and the user explicitly approves a later merge.
