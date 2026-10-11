# Phase 3 — Wallet & Session Resilience Audit

Date: 2026-10-09 (Asia/Bangkok). **Overall: PARTIAL.** Local fixes pass regression and browser acceptance. Production remains incomplete because its reviewer page does not automatically discover the active D2-M review. No production deployment was permitted or performed.

Production: https://trustlaunch.pages.dev. Local acceptance: built Vite app at `http://127.0.0.1:4319`. Network: Sepolia, chain 11155111.

## Scope and safety

This was audit-first. Findings F1–F6 were recorded in [root-causes-before-fixes.md](evidence/phase3-wallet-session-2026-10-09/root-causes-before-fixes.md) before source fixes; F7 was appended before its transport fix. Saved failing reproductions establish the defects. Existing unrelated workspace changes were preserved; audit-specific source hashes identify changes independently of the dirty Git baseline.

Browser checks used an injected synthetic EIP-6963 wallet exposing the real Creator and Reviewer B addresses, with real read-only Sepolia RPC data. They exercised provider events and app recovery, not a human MetaMask extension or real signing. The synthetic wallet rejects signing/write methods. Public RPC forwarding permits only chain, block, code, balance, call and log reads. Creation and transaction tests use mocks; they do not submit live operations.

Live transactions: **0**. Wallet signatures: **0**. Contract changes: **0**. Indexer changes: **0**. Deployments: **0**. D2-M mutation: **NO**. Source hashes confirm Solidity and indexer source unchanged.

## Acceptance matrix

These are browser outcomes against the deployed production bundle and the fixed local build. Security race fixes are separately covered by deterministic tests; normal browser flows cannot prove the deployed source free of those races.

| Scenario | Production | Local fixed build | Evidence / interpretation |
| --- | --- | --- | --- |
| A. Initial public project, disconnected | PASS | PASS | Public data loads; no Creator role or enabled review decision |
| B. Connect Creator | PASS | PASS | Correct address and Creator context |
| C/H. Creator → Reviewer on project page | PASS | PASS | Role and identity update without reload |
| D/H. Reviewer → Creator on project page | PASS | PASS | Creator context restores |
| E. Creator hard reload and project route | PASS | PASS | Address and correct project recover |
| F/K. Reviewer direct entry, active-task discovery | FAIL | PASS | Production shows active count 1 but no D2-M task row |
| F. Reviewer hard reload, one active row | FAIL | PASS | Local recovers one task; no manual ID |
| D/K. Creator on reviewer page | PASS | PASS | No Reviewer B task or locked-stake card retained |
| C. Reviewer restored on reviewer page | FAIL | PASS | Production discovery gap persists |
| G. Provider disconnect | PASS | PASS | Privileged role clears; public project remains readable |
| G. Provider reconnect | PASS | PASS | Project identity/role recover |
| G. Site disconnect/reconnect | PASS | PASS | Wallet session recovers without writes |
| I. Project wrong chain | PASS | PASS | Wrong-network state; writes unavailable |
| I. Project return to Sepolia | PASS | PASS | Identity and project recover |
| I. Reviewer wrong chain and return | FAIL | PASS | Local active task recovers; production still omits it |
| J. Reviewer project deep link and reload | PASS | PASS | Correct route and role persist |
| L. Two tabs, account switch | PASS | PASS | Both synthetic providers receive account change; stale role clears |
| Route listener cleanup | PASS | PASS | Counts fall on unmount, no accumulation |
| Read-only request safety | PASS | PASS | Allowlisted methods only; no page errors |

Browser totals: **local 19 PASS / 0 FAIL; production 15 PASS / 4 FAIL**. Four production failures are manifestations of one discovery gap. Earlier `production-before.json` includes an additional harness failure: a site-disconnect button was inside collapsed details. The corrected harness opens the details before clicking; final results supersede that attempt.

The source invitation-discovery fix is preserved: local active review, reload, account restoration, network restoration and dedup pass. Production still displays “Danh sách có thể chưa đầy đủ” and a manual continuation button. That behavior is consistent with its old bounded scan, which ended before D2-M's proposal/acceptance events. D3 verified history prefix/cutoff and discovery implementation were not changed by this audit.

## Provider and listener architecture

`walletProvider.ts` discovers EIP-6963 providers, retains the selected provider when passed back, and supports the injected-provider fallback. Identity inspection uses explicit expected chain and bounded reads. `watchProviderChanges` subscribes to accountsChanged, chainChanged, disconnect, connect and the app's local session event, and returns cleanup. Connect triggers reinspection; disconnect and account/chain changes invalidate dependent state.

Project pages legitimately have three subscribers per provider event (topbar and page consumers); Reviewer B's reviewer page has two; Creator on that page can have one. “Once” means once per active consumer, not one total listener across the application. Final browser evidence records these stable counts and reduction on route changes. Reconnect does not accumulate listeners. The topbar focused test also proves full cleanup on unmount.

Topbar, dashboard and create diagnostics now subscribe after selecting the provider and before asynchronous identity reads. They clear old identity during refresh and ignore cancelled results. Retaining the selected provider avoids silently falling back to another injected wallet during recovery. Reviewer hook generation guards and account-specific discovery abort/version checks already reject stale responses.

## State invalidation and storage

| State | Identity / storage scope | Invalidation and recovery |
| --- | --- | --- |
| Wallet address, native/token balance, allowance, contribution, refund status | Selected provider + account + chain, in-memory | Immediately clear/mark stale on events; re-read verified account at pinned block |
| Creator/reviewer role and project eligibility | Account + chain + project + fresh chain state | Re-derived from verified identity; unresolved/wrong-chain actions disabled |
| Reviewer principal/locked/available/pending, active count | Reviewer account + chain + block | Hook generation rejects obsolete reads; fresh snapshot replaces state |
| Invitations and history | Account + chain + coordinator/deployment + project/event identities | Account/version-scoped discovery; abort obsolete work, dedup canonical rows |
| Public escrow display cache | Chain + token + escrow + deployment, session storage | Sanitized on both save and legacy restore; no account metrics retained |
| Raw create authoring draft | Per-tab `trustlaunch:create-draft:v1`, payload carries account, chain, Registry | Other-wallet/incompatible drafts quarantined; restore requires matching context or explicit discard |
| Unsigned transaction intent | Original account + chain + project/Registry + action + session generation | Invalidated by identity events; final simulation and dispatch checks |
| Submitted transaction hash | Original sender/action/chain retained in memory | Keep pending hash for readback; switching wallet cannot relabel it as a new sender |
| Public metadata / project logs | Project/content/deployment identity; not wallet authority | May remain available disconnected; cannot establish transaction readiness |

Create drafts intentionally retain raw authoring fields across changes. Those fields are not a reusable signed intent: submission rebuilds input after verification, captures the session generation and original account, validates unchanged fields before dispatch, and binds the deterministic Registry project identity/slug and action. Successful verified creation clears only the same session, unchanged current fields and exactly matching stored draft. An older operation cannot clear a later wallet's draft. Reviewer and project drafts similarly pass their original action/project/account and generation predicate; stale unsigned state clears while already-submitted hashes remain recoverable.

Read dedup is generation-scoped in the reviewer hook; discovery rows are canonical and deduplicated. A new generation may overlap an old read, but obsolete responses cannot publish contradictory state. Browser tests demonstrate no listener accumulation; they do not assert that every public RPC request is unique.

## Snapshot consistency

Public/project reads are pinned to a block; reviewer reads carry block number/hash/timestamp and validate deployment/chain. Project account-only refresh previously could merge values from block N into a concurrently refreshed public snapshot at N+1. The fix captures the public block and retries/discards if that block changed, with a functional-state guard at merge. The focused deferred-response test forces this race and proves the older values cannot acquire the newer block label.

The escrow snapshot type exposes a block number, not a block hash. Consequently this fix checks block equality; the pre-fix finding's suggested “block/hash” comparison was broader than that type supports. This audit does not add same-height reorg detection. Account identity/version guards reject old-account responses. Chain transitions clear readiness and trigger fresh verification. Public cached values are display-only and stripped of account fields; they cannot grant write authority.

## Findings and fixes

Severity counts refer to findings discovered, including fixed findings: **P0 0; P1 0; P2 7; P3 1**. No demonstrated direct theft or silent different-account signature; existing explicit account/chain checks already prevented that simpler case. P2 findings concern stale intent, privileged readiness, misleading wallet data and snapshot races. P3 is the observed deployment/release gap.

| ID | Severity | Root cause | Applied fix |
| --- | --- | --- | --- |
| F1 | P2 | Escrow only latched provider changes for activation; Registry only checked current identity | Latch any provider/session change across every escrow/create preflight, including switch-away-and-back; cleanup in finally |
| F2 | P2 | Project-global cache serialized wallet-specific metrics | Clear account, balances, allowance, contribution and refund flag on save and legacy read |
| F3 | P2 | Deferred account read merged into advanced public block | Pin and guard account merge; retry when public snapshot advances |
| F4 | P2 | Listener attached after awaited identity read; create kept old identity during reinspection | Subscribe before inspection, clear immediately, cancel stale results, retain selected provider |
| F5 | P2 | Create readiness button active for disconnected/wrong-chain/quarantined draft | Disable and guard submission until account, chain and draft ownership verified |
| F6 | P2 | Metadata/simulation intent and success cleanup lacked session binding | Carry session predicate through create flow and gateway; exact matching draft cleanup |
| F7 | P2 | Viem can await wallet reads after final caller check | Guard signing-method forwarding at selected provider transport using escrow/Registry latch and reviewer generation predicate |
| F8 | P3 | Deployed reviewer discovery differs from passing local source | Documented only; production deployment forbidden |

Seven defect fixes span eleven frontend implementation files: walletProvider, gateway, registryGateway, reviewerGateway, reviewGateway, financialClaims, readCache, SepoliaEscrowPage, SepoliaDashboardPage, SepoliaCreateProjectPage, and OnchainWalletControl. The complete precise file list is [audit-source-changes.json](evidence/phase3-wallet-session-2026-10-09/audit-source-changes.json). No indexer fix was required.

The signing boundary permits reads while invalidated but refuses transaction/signature forwarding. It cannot cancel a wallet prompt already handed to the extension; explicit original account/chain and wallet confirmation remain relevant. This task never opened such a prompt.

## UI states and tests

Disconnected, loading/reinspection, connected, wrong-network, syncing/stale, read error and degraded RPC are handled by identity diagnostics, snapshot freshness and existing public-read error/fallback states. New deterministic tests target the transition gaps, cache sanitation, snapshot race, creation readiness, metadata-time invalidation and late draft clearing. Existing reviewer lifecycle tests cover wrong-chain transitions, delayed reads, pending hashes, account switching, retries and discovery. Runtime degraded-RPC recovery was not separately injected in production; coverage there is source/unit evidence.

Validation:

- Frontend: **654 PASS**, 63 files (641 baseline plus 13 focused new cases).
- Indexer: **25 PASS**; unchanged source.
- Signing/preflight focused suite: **81 PASS**, 3 files.
- Earlier broad focused session suite: **80 PASS**, 6 files, before the additional final-dispatch test.
- TypeScript / lint (`bun run lint`, `tsc --noEmit`): **PASS**.
- Production build (`bun run build`): **PASS**.
- Browser: **34 PASS / 4 FAIL** across final local/production runs; local 19/19.

Added coverage includes account changes during identity inspection, switch-away/back during simulation, disconnect/reconnect invalidation, Registry account/chain latch, actual Viem's late dispatch window, wallet cache sanitation, concurrent public/account snapshot refresh, disconnected/wrong-chain creation gating, metadata-time event rejection, and preventing old successful operations from clearing another session's draft. Full regression retains D3 history and invitation-discovery tests.

## D2-M read-only guard and evidence

Project: `0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840`.
Escrow: `0xebc61474A89301946C830dC016c228a406515bD9`.
Creator: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`.
Reviewer B: `0x87Dd4D01056B295dEAe4396d8A7603175361A270`.

Before/after pinned public reads record active review state 1, attempt 1/2, deadline `1791674844` (**06:27:24 11/10/2026 UTC+07**), principal 100 mUSDC, locked 100, available 0, pending withdrawal 0 and active reviews 1. Comparison includes review/proposal identity, evidence, milestone, lock, project budget and reviewer funds. Before block 11873651 and after block 11873670 have exactly identical meaningful fixture state; block/hash/timestamp advance normally. Saved comparison: `fixture-comparison.json`.

Evidence directory: [phase3-wallet-session-2026-10-09](evidence/phase3-wallet-session-2026-10-09/). It contains final browser JSON and screenshots, fixture before/after JSON, source hashes, audit-only changes, baseline Git status, pre-fix reproductions and test/build logs. Browser harness: `frontend/scripts/wallet-session-audit-browser.cjs`; fixture reader: `frontend/scripts/wallet-session-fixture-readonly.ts`.

## Limitations and disposition

A synthetic provider validates the app's event handling and real public reads, not human MetaMask permission prompts, extension internals, cross-device propagation or real transaction completion. Two-tab synchronization models provider events using shared synthetic state. Live writes, approvals, rejection, timeout, claims and deployment were excluded. No same-height reorg guarantee was introduced. The first fixture guard was captured during the audit, rather than before every audit read; allowlisted methods and source review independently establish this work never wrote to the fixture.

**Local code acceptance: PASS. Production end-to-end acceptance: FAIL for reviewer discovery. Overall: PARTIAL.** Production must receive the invitation-discovery and session fixes in a separately authorized deployment, then repeat the matrix; this report does not perform that next step.

NEXT: Continue Phase 3 non-time-dependent final acceptance preparation while waiting for D2-M timeout #1. Stop after this report; no timeout action performed.
