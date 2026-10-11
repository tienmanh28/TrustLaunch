# Phase 3 — Wallet/session release candidate gate

**Decision: BLOCKED. No release candidate commit created.** The intended fixes coexist with extensive earlier application, dependency, D3 indexer and deployment configuration work. A commit of the current worktree would not contain exactly the requested frontend fixes. The user's sections 7 and 17 explicitly require stopping when unrelated implementation is mixed in; regression/build execution and commit preparation therefore stopped at classification. Only report/evidence files were added in this gate.

No reset, discard, staging, contract modification, live transaction, wallet signature, D2-M mutation, deployment or remote push occurred. Nothing was removed.

## 1. Initial repository state

- Repository: `/home/tienm/blockchain/TrustLaunch`
- Branch: `main`
- Base HEAD: `a5e7f7c043323d7757306da52d6c8a6842125706`
- HEAD subject: `fix: enforce Phase 3 enrollment before activation`
- Staged files: **0**.
- Modified tracked files: **95**; untracked individual files: **1,901**.
- Initial changed/untracked inventory: **1,996 files**, before this report/evidence was added.

The initial path, branch, HEAD, status and staged/unstaged/untracked lists were printed. Full per-file lists are saved in [gate evidence](evidence/phase3-wallet-session-release-candidate-2026-10-09/), including `git-status-before.txt`, `staged-files-before.txt`, `unstaged-files-before.txt`, and `untracked-files-before.txt`. Large terminal output was truncated by the tool; the saved lists retain the individual paths.

## 2. Complete change classification

Every initial changed/untracked file was read and fingerprinted. Text/binary status, size, line count, SHA256, tracked status and comparison with the saved wallet-audit source are recorded. [Complete per-file classification](evidence/phase3-wallet-session-release-candidate-2026-10-09/change-classification.md) and [machine-readable classification](evidence/phase3-wallet-session-release-candidate-2026-10-09/change-classification.json) cover all 1,996 paths. Classification is scope triage, not an exhaustive security review of every historical document or script.

| Class | Meaning | Files | Tracked | Untracked |
| --- | --- | ---: | ---: | ---: |
| A | Reviewer-discovery implementation containing intended hunks | 4 | 4 | 0 |
| B | Wallet/session implementation containing intended hunks | 11 | 10 | 1 |
| C | Tests and targeted audit harnesses | 42 | 15 | 27 |
| D | Documentation/evidence | 1,802 | 13 | 1,789 |
| E | Pre-existing implementation/configuration/assets/scripts outside release scope | 137 | 53 | 84 |
| F | Unknown category | 0 | 0 | 0 |

A/B classify the intended fixes in a file; they do **not** establish that every HEAD-relative hunk is intended. C/D include prior tests/evidence unrelated to this release. E includes implementation support/build resources as well as source. Nothing has been selected for staging.

Concrete blockers:

- `frontend/src/app/router.tsx` adds research routes and imports untracked intelligence pages.
- `frontend/src/features/intelligence/*` adds research/economic-model behavior unrelated to these fixes.
- Layout/UI, home/explore/project/demo pages and global CSS contain earlier redesign and accessibility work.
- `frontend/package.json` and `bun.lock` add font dependencies and D3 tooling/test changes.
- `frontend/src/indexer/store.ts`, `sync.ts`, `bun-sqlite.d.ts`, untracked `reviewerStore.ts`, and indexer scripts contain earlier D3 integration.
- Deployment/configuration, history modules, public history snapshot and pin are present as earlier changes. Discovery imports the untracked D3 history gateway: staging only the four discovery files would not reproduce the passing worktree from HEAD.
- `contracts/test/D2OfflinePreparation.t.sol` is a pre-existing untracked Solidity test. It was read for inventory, preserved and excluded; no Solidity file was edited by this gate.

The scope blocker is not resolved by blindly selecting 15 implementation files: several contain prior hunks or depend on prior uncommitted modules. A verified baseline representing the previously accepted application, followed by isolated fix patches, is needed before a deterministic frontend-only candidate can be validated. This gate does not reorganize or commit prior work automatically.

## 3. Seven wallet/session defect fixes

All saved `source-after.json` frontend/contract-source hashes from the wallet audit match current files. Consequently prior evidence remains relevant to the same source, but is not a fresh release-candidate run. All seven findings were P2; none required contract changes.

| Fix | Root cause and files | Behavioral impact | Proof from prior audit | Production status |
| --- | --- | --- | --- | --- |
| F1 | Escrow latch covered only activation; Registry checked current identity without event latch. `gateway.ts`, `registryGateway.ts` | Account/chain/disconnect event during any preflight permanently invalidates that intent, even after switching back | `sessionPreflight.test.ts`: escrow account/chain/disconnect and Registry account/chain simulation races | Normal production transitions tested; rare race not reproduced live; fix not deployed |
| F2 | Project-global cache retained account metrics. `readCache.ts` | Save/legacy restore strips account, wallet/token balance, allowance, contribution and refund flag | `readCache.test.ts` legacy sanitation | Source defect established; no live cached-wallet exploitation attempted |
| F3 | Deferred account read merged into newer public block. `SepoliaEscrowPage.tsx` | Pin account read to public block; discard/retry mismatching merge | `SepoliaEscrowPage.lifecycle.test.tsx` concurrent deferred read/full refresh | Deterministic local reproduction; not forced in production |
| F4 | Subscription installed after awaited identity read; old identity remained during create reinspection. `OnchainWalletControl.tsx`, `SepoliaDashboardPage.tsx`, `SepoliaCreateProjectPage.tsx` | Subscribe before inspection, clear immediately, ignore stale completion, retain selected provider | `OnchainWalletControl.session.test.tsx`, dashboard race test, create metadata event test | Normal production behavior passes; narrow listener race only tested locally |
| F5 | Create readiness allowed disconnected/wrong-chain/quarantined drafts. `SepoliaCreateProjectPage.tsx` | Button and handler require verified account/chain and accepted matching owner | Create-page readiness tests | Pre-fix source established; no live create/signing flow used |
| F6 | Create metadata/simulation intent and successful draft clearing lacked generation identity. Create page and `registryGateway.ts` | Original account/chain/Registry/project/action and generation bound through dispatch; clear only identical draft in same session | Create-page metadata switch and delayed successful creation/draft preservation tests | Source finding; no live transaction used to reproduce |
| F7 | Viem awaits wallet work after caller's final check. `walletProvider.ts`, gateway, Registry, reviewer, review and financial-claim gateways | Session predicate checked at actual signing-method forwarding boundary | Real Viem mocked dispatch test emits account switch on fourth chain read, proves no `eth_sendTransaction` and zero residual listeners | Not deployed; race tested without a live wallet signature |

Raw authoring fields may remain across account changes; they are quarantined/revalidated, not a reusable signable intent. An already forwarded wallet prompt cannot be cancelled by these predicates. Explicit original account/chain remain required. Escrow block merge checks block number, not same-height reorg hash.

## 4. Reviewer auto-discovery review

Intended implementation: `reviewDiscovery.ts`, `ReviewerInvitations.tsx`, `ReviewCards.tsx`, `ReviewDecisionCard.tsx`. Intended tests include `reviewDiscovery.test.ts`, `ReviewLifecycle.test.tsx`, `SepoliaReviewerPage.test.tsx` and the targeted discovery harnesses.

Source inspection confirms:

- Both proposal and acceptance topics identify generic connected-reviewer candidates.
- Verified D3 history seeds candidates only; live-tail scanning continues beyond its finalized cutoff through a pinned current block.
- Invalid/unavailable/future prefix falls back to deployment replay.
- Bounded pages continue automatically; scan pagination is distinct from ten-card display pagination.
- Lowercase Project ID set and deterministic sorting deduplicate candidates.
- Reload reconstructs from verified history plus live tail; account/version aborts prevent stale publication.
- Current status comes from pinned contract hydration, not historical entries alone.
- No D2-M identifier/reviewer hardcoding occurs in the discovery implementation. Fixture IDs in test harnesses assert generic results, not seed them.

Prior full regression covered open invitations, active reviews, reload, account changes, continuation beyond the initial 20,000-block window, duplicates and D3 history. Current source remains identical to that audit checkpoint. **Source review: PASS; fresh candidate gate: NOT RUN/BLOCKED.**

## 5. Wallet/session security review

The audited source clears or marks stale account-dependent role, allowance, balances, reviewer stake, invitation/active-review sections and action readiness. Selected provider retention, early subscription, cancellation/generation guards and cleanup address stale wallet address/results and listener multiplication. Wrong-chain/unresolved states gate writes. Unsigned prepared intent clears on identity change; pending hashes retain original sender/action/chain. Explicit original signer checks surround simulation; session latches/generation predicates protect switch-away/back and actual signing dispatch. Exact matching cleanup protects later drafts.

No new runtime vulnerability was established in this gate. Residual classifications: P0 **0**, P1 **0**, P2 **1 operational release-integrity blocker** (mixed scope and unresolved reproducible baseline, not a newly demonstrated wallet exploit), P3 **2** (known bundle advisory and undeployed production discovery gap). The seven prior P2 defects are fixed locally; production is not asserted to contain those fixes.

## 6. D2-M safety review

Read-only discovery/recovery effects invoke reads, not execution. Decision, timeout, stake and claim execution remain behind explicit UI actions/confirmation; project creation runs only from the user submission handler. No new auto-submit, auto-timeout, auto-review, auto-retry or auto-claim path was found in the reviewed fixes. Deploying these frontend fixes does not itself change contract state, but the mixed worktree is **not certified as a release candidate**.

No live checks were run in this gate. Prior audit fixture comparison matched meaningful state exactly at blocks 11873651 and 11873670: attempt #1 active, principal/locked 100 mUSDC, available/pending 0, active count 1, deadline **06:27:24 11/10/2026 UTC+07**. This is prior evidence, not a new claim about the current head. This task performed no RPC write, signature or wallet interaction and did not mutate D2-M.

## 7. Regression disposition

Per explicit STOP instruction, **fresh focused/full frontend, indexer, TypeScript/lint, build and local browser release checks were NOT RUN** after confirming mixed implementation. Running them on the mixed tree would not establish a clean candidate.

Prior wallet audit evidence, with all saved source hashes still matching:

| Check | Prior result | This release gate |
| --- | --- | --- |
| Focused discovery checkpoint | 105 PASS | NOT RUN |
| Focused signing/session preflight | 81 PASS | NOT RUN |
| Full frontend, including Phase 1/2 UI suites | 654 PASS / 63 files | NOT RUN |
| Indexer | 25 PASS | NOT RUN |
| Local browser | 19 PASS | NOT RUN |
| Production browser | 15 PASS / 4 FAIL | NOT RUN |
| TypeScript / lint | PASS (`tsc --noEmit`) | NOT RUN |
| Build | PASS | NOT RUN |

No live Sepolia write tests executed. New release tests must run against the isolated candidate, rather than borrowing a pass from this mixed source tree.

## 8. Build/bundle review

Existing production-mode build output is preserved at `docs/evidence/phase3-wallet-session-2026-10-09/build.txt`; this gate did not fetch a fresh production-site bundle or rebuild. Recorded main asset: `frontend/dist/assets/index-jTP7ANUm.js`, **674.69 kB**, Vite gzip **207.47 kB**. Current artifact is **674,697 bytes**, SHA256 `ada47a11e98b345c87d51aeee3533ea302b728f5c66799a9b2815f033e625aa5`.

Prior build succeeded with the known >500 kB chunk advisory (P3). No failed chunks were reported. Prior browser checks had no page errors; missing-asset absence was not separately reverified in this gate. Expected clean-candidate chunk equivalence cannot be assessed without a clean baseline. No bundle optimization performed. `inventory-summary.json` also records a separate Python gzip measurement using default level 9; it is not the Vite gzip figure.

## 9. Release diff and identity

There is **no approved release diff, snapshot or commit**. Current tracked HEAD-relative diff is **2,670 additions / 1,137 deletions**, spanning all 95 modified tracked files, and excludes untracked content. It must not be called the intended release diff.

Scope inventory: intended hunks in **15 implementation files** (4 discovery, 11 wallet/session); **42 test/support files** across the full tree; **1,802 docs/evidence files** across prior work; **137 unrelated implementation/support files** preserved and excluded from candidate preparation. The precise additions/deletions per tracked path are saved in `tracked-diff-numstat.txt`. No files were staged; no candidate includes any unrelated file because no candidate was created.

Contracts changed by this gate: **NO**. Pre-existing untracked Solidity test: **YES, excluded**.
Indexer implementation differs from HEAD: **YES, pre-existing and outside candidate scope**. Indexer changed by this gate: **NO**.
Frontend contains intended changes: **YES**. Frontend changed by this gate: **NO**.
Documentation/evidence added by this gate: this report plus its evidence directory.

Branch and HEAD remain unchanged. Commit: **NOT CREATED**. No push or deployment. Per-file fingerprints are an inspection identity, not a deployable release identity. A later task must establish the accepted baseline and isolate intended hunks/dependencies while preserving earlier work, then run the full gate before committing.

## 10. Exact future post-deploy acceptance plan

Deploy only a separately authorized exact candidate after this blocker is resolved. Use read-only synthetic/provider-event checks plus human extension checks where available; never sign, decide, timeout, retry or claim D2-M during acceptance.

Four currently failing production checks, individually:

| Check | Route / account | Old production behavior | Expected new result |
| --- | --- | --- | --- |
| Reviewer direct entry / automatic discovery | `/sepolia/reviewer`, Reviewer B `0x87Dd4D01056B295dEAe4396d8A7603175361A270` | Active count 1 and locked stake 100, but no D2-M task; partial/manual continuation | Exactly one D2-M active task, attempt 1/2, matching deadline; manual Project ID input empty |
| Reviewer hard reload / no duplicate active row | Same route/account, hard reload | Task still omitted | Automatically recover exactly one matching active row, stake 100 total/100 locked/0 available |
| Reviewer restored on accountsChanged | Same route; Creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` → Reviewer B without reload | Address/stake recover, task missing | Creator state invalidated; Reviewer B task discovered automatically; no manual ID |
| Reviewer wrong chain and back | Same route/account; Sepolia → other chain → Sepolia | Wrong-chain state handled, task still absent after return | Disable writes off Sepolia; fresh reviewer read and one task restored on return |

Also repeat all 19 local lifecycle scenarios on production: disconnected public D2-M deep link, Creator connection/reload, project Creator→Reviewer→Creator, provider and site disconnect/reconnect, Reviewer project deep link/reload, Creator on reviewer page with no stale Reviewer B stake/task, two-tab account changes and route cleanup. Explicitly assert active D2-M discovery with empty manual ID.

Directly affected by F1/F6/F7: use mocked/offline browser signing rejection tests for account/chain/disconnect during metadata, simulation and late dispatch. Do not reproduce these by sending a live transaction. F2: seed a legacy display cache offline and reload with another/no account; account fields must clear. F3: delay an account read while refreshing public block; no mixed-block label. F4: event during inspection must win; reconnect listener counts stable. F5: disconnected/wrong-network/unresolved/draft-mismatch creation button disabled. F6: delayed original-session success must not clear a later session draft, tested offline. Preserve D3 history/dedup and Phase 1/2 read-only UI regression.

If D2-M state has changed independently before future deployment, assert its then-current pinned canonical state rather than hardcoding an expired acceptance expectation. No automatic timeout action is part of this plan.

## 11. Blockers and final decision

**BLOCKED** by unrelated implementation and unresolved clean baseline/release identity. No tests failed in this gate because they were intentionally not run after the STOP condition. Prior passing tests do not override this blocker. No commit, push, production deploy or D2-M action is authorized by this report.

Next required work is scope isolation against a verified accepted baseline, under a separate instruction that permits that reconciliation. Only after the clean gate is READY should a separate authorization deploy the exact candidate and rerun the production matrix. Stop after this report.
