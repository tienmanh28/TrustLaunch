# TrustLaunch task-oriented UX design — 2026-10-11

Baseline: preview/phase3-authoritative-2026-10-11 @ 71b1f8202af9a955e11df54be827d4e7e4dd97c7. Audit and design completed before frontend edits. This document is the implementation contract; no protocol changes are authorized.

## Current route/UX map

| Route | Role/purpose | Entry → exit | Current primary/secondary actions | Context / confusion |
|---|---|---|---|---|
| / | Visitor discovery | Brand/sidebar → projects, roles, research | Discover / learn, create | Two repeated Discover CTAs; task links below explanatory content |
| /sepolia/projects | Visitor/contributor discovery | Home/sidebar/dashboard → detail/create | Project card / create, my projects, filters, pagination | No persistent role/task context; metadata loading distinct from chain state |
| /sepolia/projects/:projectId | All roles, live project hub | List/dashboard/reviewer → evidence, forms, reviewer | Existing getProjectNextAction / refresh, review, history | Multiple headings; summary, archived history precede current task; no semantic origin trail |
| /sepolia/dashboard | Creator/contributor portfolio | Sidebar/detail → live project | Continue / refresh, reviewer, discovery | Combined roles not explained; empty list and current/history need clearer distinction |
| /sepolia/reviewer | Reviewer work | Sidebar/project → invitation, project, evidence | Accept/decision per card / refresh, stake, rewards, history | Accepted count can misleadingly say no task when invitations exist; competing controls; deep links lose origin |
| /sepolia/evidence | Read-only evidence inspection | Project/review/form → originating project | Inspect original bytes / raw source, technical values | Query metadata is not authoritative chain state; project return loses dashboard origin |
| /sepolia/create | Creator draft/publication | Sidebar/list → created project | Existing step/form continuation / previous step, wallet | Clear existing four-step flow; missing stable contextual breadcrumb |
| /sepolia | All roles, configured standalone escrow | Fallback sidebar/direct → current actions | Existing state-derived guided CTA / advanced actions | Standalone vs Registry project needs clear distinction |
| /explore | Demo visitor/contributor | Demo disclosure/home → demo detail | Card/filter / reset | Must retain explicit demo context and not resemble live portfolio |
| /projects/:projectId | Demo project inspection | Explore/research/dashboard → founder/funding modal | Fund / creator view, evidence, economics | Prior dashboard/research origin lost; contextual task labels absent |
| /create | Demo creator draft | Demo sidebar → demo founder | Form create / back | Must retain local-only wording |
| /dashboard | Demo contributor portfolio | Demo sidebar/project → project/refund modal | Track/refund / discover | Must retain simulation labels and accounting logic |
| /founder/projects/:projectId | Demo creator milestone management | Demo detail/create → evidence/release modal/detail | Existing milestone actions / detail | Needs explicit return to project, no added protocol guidance |
| /activity | Demo historical activity | Demo sidebar/home → demo detail | Open project / filters | Historical, not live actionable work |
| /research | Visitor learning | Home/sidebar → research case/demo economics | Open case / demo examples | Retain reference-only sources; breadcrumb distinguishes research from funded projects |
| /research/:caseId | Visitor case inspection | Research → source/demo economics | Read case / sources, examples | Long branching references; explicit library return needed |
| /404 (+ unknown redirect) | All roles recovery | Invalid route → home/projects | Home / discover | Do not invent project or role context |

## Findings, ranked

HIGH: Project → review → evidence loses dashboard origin; project hub puts older activity before current workflow; multiple competing action appearances; accepted-review count mislabels pending-invitation workload.
HIGH: Reviewer cards intermingle action/identity/technical hashes, and historical/timeout controls compete with current work.
MEDIUM: Existing linear five-step journey can imply a required future sequence after rejection/refund. Replace presentation with observed project/milestone facts, explicitly branch on terminal state.
MEDIUM: Deep demo/research/creation routes lack shared meaningful breadcrumbs; duplicate heading levels and standalone-vs-project escrow context.
LOW: Repeated discovery CTA, variable empty/loading descriptions. Keep functionality, reduce visual weight.

## Role flows and CTA graph

- Visitor: Home → live discovery → project summary → understand progress/evidence. Wallet is optional until an authorized action.
- Contributor: Discover → project → existing funding preview → wallet confirmation → readback → track → eligible refund preview. No simulated eligibility added.
- Creator: My projects/create → project current task → existing evidence/reviewer setup → wait → existing finalization/retry/withdrawal where available.
- Reviewer: Needs attention → current invitation/accepted review → evidence → contextual return → existing accept/decision confirmation → result. Deadline and collateral remain visible.

Graph: Home → Projects → Project hub → {Current task, Evidence, History, Advanced}; My projects → Project hub; Reviewer → Current task → Evidence → same Project review; Project hub → same originating dashboard. Research/demo keep separate entry/return roots. No automatic writes, signing, transitions or navigation based on cached eligibility.

## Architecture and action hierarchy

Shared presentation-only TaskContext provides breadcrumbs, semantic return, role/network/wallet labels, objective and secondary navigation. ProjectWorkflow renders name/status/current milestone from already-read snapshot, explicit fresh/stale qualifier and observed-state progress. Navigation suggestions point to existing sections; existing getProjectNextAction remains unchanged and owns guided action choice.

One visually prominent task CTA per page: existing GuidedProject action on live project; first current invitation/review section navigation on reviewer dashboard; existing create form continuation; existing discovery/home action. Other per-card actions remain reachable as secondary controls. Both approve and reject decisions get equal secondary visual weight: presentation must not bias reviewer outcome. Confirmation dialogs retain their own primary final-confirm button.

Existing blocked flags, predicates, execute handlers, transaction previews, addresses, arguments, roles, API and read paths remain unchanged. Navigation origin is an allowlisted URL hint, never an authorization or role input. No transaction revalidation is moved into the presentation layer.

## Breadcrumb and return model

- Projects > Project X > Milestone 1 (ID 0) > Evidence.
- Reviewer Dashboard > Project X > Milestone 1 > Evidence; return to exact project review, then dashboard.
- My projects > Project X; preserve origin through evidence URI query context.
- Research > case; Demo projects > project > Creator actions.

Explicit local allowlisted paths only. No generic browser-back dependence, external return destinations or inferred project from evidence URI. Evidence breadcrumb metadata remains labelled supplied context, not fresh chain verification.

## Context and progress

Compact sticky project strip: verified name/fallback ID, observed project status, current milestone ordinal and ID/status, actual role from existing mapper, configured network, wallet when read, fresh/stale label. Unknown fields stay unknown; stale values never gain verified styling. Deadline/attempt/collateral remain in reviewer cards.

Progress lists observed facts, not a guaranteed sequence: funding status; current milestone state; review state if supplied; terminal Completed/Refundable shown independently. Rejected is a branch with observed rejection count, not automatic approval/finalization. No fake completed steps or claimed retry entitlement.

## Current, history, advanced

Reviewer: Needs attention (pending), Active reviews, Historical decisions; old proposal/history scan failures still degrade independently. Stake/capacity summary remains accessible, financial management and diagnostics disclosed below current work.
Project: summary/context → existing current task → current milestone/review → accounting/evidence → archived/on-chain financial history → technical details. Preserve all lower panels and authorizations.

## Mobile/accessibility and examples

320/375/390/430: wrapping breadcrumb and context chips, no address/hash overflow, 44px controls, no horizontally forced stepper. Sticky strip stays compact and is non-sticky on short/narrow screens when it would obscure content. Semantic breadcrumb nav with aria-current, visible focus, labelled anchors, unchanged modal focus traps.

Before: Reviewer → hash-labelled project → evidence → generic project list return; owner must reconstruct role and task.
After: Reviewer → project/milestone review context → evidence with reviewer-origin trail → same project review → Reviewer dashboard.

Before: Project overview → historical archive → five future stages → several competing buttons.
After: Project context → one existing current task CTA → observed state facts → applicable role panels → history/advanced separately.

## Gates

Regression tests for local origin allowlists, semantic crumbs, unknown/stale states, snapshot role/current milestone, progress terminal branches, current/history grouping and preserved guards. Full baseline tests, focused reviewer/evidence/reconnect/timeout/indexer, pinned Foundry, typecheck/lint/build, unchanged byte-level protected domains, actual CI and Cloudflare preview, desktop/mobile interaction checks, zero transaction/signature methods. Main and production unchanged. Owner review only; no merge.
