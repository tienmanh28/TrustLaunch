# TrustLaunch task-oriented UX release report — 2026-10-11

Authoritative baseline: `preview/phase3-authoritative-2026-10-11` at `71b1f8202af9a955e11df54be827d4e7e4dd97c7`.
Dedicated branch/worktree: `ux/task-oriented-flow-2026-10-11`, `/tmp/trustlaunch-task-ux`.
Final commit, immutable CI run and Cloudflare URL are recorded in the final task response after preview-only publication. No merge is authorized.

[Pre-implementation route map, CTA graph, ranked confusion audit and design](TASK_ORIENTED_UX_DESIGN_2026-10-11.md).

## Current problems and role flows

HIGH: project/review/evidence links lost dashboard origin; older activity interrupted current work; multiple actions competed visually; accepted-review count could imply no pending invitations.
MEDIUM: the old linear journey implied future steps after terminal failure; deep routes lacked human context and explicit return; full evidence metadata dominated inspection.
LOW: duplicate Home discovery emphasis and ambiguous empty/partial-list wording.

Visitor: Home → discovery → project summary → progress/evidence.
Contributor: discover → understand → existing funding preview/confirmation → track → eligible refund.
Creator: my projects/create → current milestone → existing evidence/reviewer setup → wait/retry/finalize/withdraw when allowed by unchanged rules.
Reviewer: needs attention → current invitation/accepted review → project/milestone/evidence → same project review → existing accept/decision confirmation → result/dashboard.

## Navigation, context and action hierarchy

- Shared semantic breadcrumb/route objective across all existing routes; demo, research and live work remain clearly distinct. No router/framework/dependency migration.
- Allowlisted `from=reviewer|portfolio|projects` hints retain the originating dashboard through project and evidence links. They never select wallet, permissions, contracts or transaction arguments.
- Project context displays supplied/verified name or ID fallback, observed status, milestone ordinal plus contract ID/status, actual snapshot role, configured network and wallet. Freshness is explicit. When assignment is still being read, role stays unknown rather than being labelled a verified viewer.
- Compact sticky context on desktop/mobile; short viewports use normal flow to avoid obscuring content. Mobile wallet identity remains in the existing header; redundant snapshot wallet and secondary anchors are reduced. Addresses and hashes remain copyable/full in technical sections.
- Project summary → existing task → progress/accounting → current review → historical activity. The new wrapper exposed an old CSS `order` rule; scoped ordering now makes visual and keyboard/DOM hierarchy agree.
- One prominent current-task CTA in guided workflow views. Waiting projects get a read-only tracking link. Reviewer priority is current invitation, otherwise active review, otherwise navigation to recorded reward/assets. All existing card controls remain reachable with secondary visual weight; approve and reject receive equal weight. Confirmation dialogs preserve their existing final-confirm action.
- Evidence inspection keeps the exact canonical byte loader/hash comparison and raw source links. Its metadata is disclosed; the human trail and exact project-review return stay visible. Query context explicitly remains supplied context, not freshly validated chain data.
- Reviewer invitations, active reviews, historical decisions, asset management and diagnostics are separated. Partial discovery remains partial, never a claim that there are no tasks. Old-history degradation remains independent from directly validated current tasks.

## Primary action model (presentation of existing rules)

| Observed state / role | Main task | Existing control / next consequence |
|---|---|---|
| No wallet / wrong network | Connect / switch | Existing wallet flow; no new authorization path |
| Funding / contributor or eligible viewer | Fund | Existing allowance/amount checks and separate contribution confirmation |
| Funding / creator | Track / activate when existing mapper permits | Existing enrollment and activation guards |
| Active, evidence eligible / creator | Submit or retry evidence | Existing file/hash/URI and deadline checks |
| Submitted / creator | Track reviewer status | Existing reviewer setup/proposal controls remain available below |
| Pending invitation / invited reviewer | Inspect current invitation/evidence | Existing directly revalidated accept flow; exact collateral/deadline unchanged |
| Accepted review / assigned reviewer | Inspect and decide | Existing acknowledgement/rationale/confirmation; no outcome bias |
| Approved / eligible caller | Finalize | Existing permissionless finalization preview; no automatic transfer |
| Creator credit | Withdraw | Existing withdrawal handler and exact amount/accounting |
| Refundable / eligible contributor | Claim refund | Existing contribution/refund guards and calculation |
| Waiting or completed without available action | Track | Read-only progress navigation; no invented transaction |

`getProjectNextAction`, state/permission predicates and their priority remain byte-identical. This table describes UI destinations, not new availability rules.

Breadcrumb example: Reviewer Dashboard → D2-M → Milestone 1 (ID 0) → Evidence → exact Project review → Reviewer Dashboard.
Portfolio example: My projects → Project → current task; evidence returns to the same portfolio-origin project.
Demo Creator example: Demo projects → Project → Creator actions → Project.

Progress presents observed project status, current milestone status and recorded rejection count. It does not assert a guaranteed six-stage lifecycle or automatic retry, settlement, payout or refund.

## Logic immutability proof

Read-only audit compared **139 protected files byte-for-byte**, including all contract sources/tests/config/scripts, contract ABIs/addresses/chain IDs, frontend blockchain gateways/state/decision rules, wallet authorization/session code, indexer, existing guided state mapper, deployment assets/config and CI. Zero mismatches.

Parsed AST comparison of every existing `onClick`, `onChange`, `onAction`, `onContinue`, `onRetry`, `onClose` and `disabled` expression in changed TSX files found **all unchanged**. Targets, arguments, write handlers, roles, guards, signing previews and readback behavior remain unchanged. New code only reads already available snapshot data or constructs allowlisted local navigation paths. Evidence byte retrieval/validation functions remain unchanged; only navigation metadata/return allowlist was extended.

No Sepolia transaction, signature, `eth_requestAccounts`, decision, acceptance, timeout, refund or compensation action was issued. Original main/checkpoint/recovery/authoritative-preview worktrees and excluded files remain intact. Existing worktrees are retained; one dedicated worktree was added.

## Validation record

- Foundry 1.8.4: fmt/build PASS; **172 campaigns / 14 suites**, zero failed/skipped (all 175 predicate/function names retained as documented in baseline).
- Full frontend: **861 tests / 77 files**, including 47 new task-flow regressions. Final source rerun and remote CI result are recorded at publication.
- Focused reviewer: **296 tests / 17 files PASS**; evidence **62 / 4 PASS**; reconnect **19 / 3 PASS**; timeout tooling **14 / 1 PASS**.
- Indexer: **25 tests / 3 files / 77 assertions PASS**.
- Typecheck/lint and production build PASS. Lint is repository `tsc --noEmit`; unchanged existing bundle-size advisory.
- Deployment/Phase 2/pinning script checks and production-runtime verification PASS. Frozen dependency install and fresh pinned contract build generated artifacts only in this isolated worktree; no dependency, lockfile or ABI changes.
- Browser: 20 existing controlled interaction regressions PASS; 13 live-public route/width captures HTTP 200 with no runtime errors/overflow. Only Reviewer B read-only account/chain wallet responses were injected; chain and evidence reads were real.
- Contextual navigation: 18 live read-only checks at 320/375/390/430/768/1440, including Reviewer → Project → Evidence → exact Project review → Reviewer; no overflow, signature or transaction methods. Final visual-order recheck recorded after publication.
- Live read-only checkpoint retained principal **100 mUSDC**, locked **100**, available **0**, active **1**, compensation **10** and accepted attempt #2 deadline **2026-10-13 07:01:36 +07**. Acceptance is already complete; no pending fixture was invented for browser testing. Pending/blocked/closed/wrong-reviewer cases are covered by regression fixtures.

Local logs, JSON, AST proof and screenshots: `/tmp/trustlaunch-ux-audit/`; generated artifacts and browser binaries are not committed.

## Owner review checklist

On desktop and phone, follow Reviewer → project → evidence → return, then explore My projects and the Creator/Contributor flow without confirming a transaction.

- Can I tell where I am and which project/milestone this is?
- Can I identify my actual wallet role and network?
- Is one next task obvious, with other actions secondary?
- Can I return to the originating dashboard/project review?
- Are current work and history separated?
- Do I understand the next consequence before any wallet confirmation?

Merge readiness: **NOT YET**. Review this UX preview and give separate explicit approval before any merge to main. Production branch/settings and deployment identity must remain unchanged.

## Changed files

- `docs/TASK_ORIENTED_UX_DESIGN_2026-10-11.md`
- `docs/TASK_ORIENTED_UX_REPORT_2026-10-11.md`
- `frontend/src/components/layout/AppLayout.tsx`
- `frontend/src/features/evidence/EvidenceAction.tsx`
- `frontend/src/features/evidence/evidenceViewer.ts`
- `frontend/src/features/guided/GuidedProject.tsx`
- `frontend/src/features/reviewer/ProjectReviewerPanel.tsx`
- `frontend/src/features/reviewer/ReviewCards.tsx`
- `frontend/src/features/reviewer/ReviewDecisionCard.tsx`
- `frontend/src/features/reviewer/ReviewerInvitations.tsx`
- `frontend/src/features/taskFlow/ProjectContextHeader.tsx`
- `frontend/src/features/taskFlow/TaskContext.tsx`
- `frontend/src/features/taskFlow/TaskFlow.test.tsx`
- `frontend/src/features/taskFlow/navigation.ts`
- `frontend/src/features/taskFlow/task-flow.css`
- `frontend/src/pages/EvidencePage/EvidencePage.tsx`
- `frontend/src/pages/HomePage/HomePage.tsx`
- `frontend/src/pages/SepoliaDashboardPage/SepoliaDashboardPage.test.tsx`
- `frontend/src/pages/SepoliaDashboardPage/SepoliaDashboardPage.tsx`
- `frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx`
- `frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx`
- `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx`
