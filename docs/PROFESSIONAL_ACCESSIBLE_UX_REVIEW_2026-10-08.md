# TrustLaunch professional and accessible UX review — 8 October 2026

This is a local refinement of the existing Guided UX. No deployment, signatures or state-changing blockchain transactions were performed. Existing unrelated workspace changes were retained.

## 1. Product principles

Use one product and one authoritative state model, with progressively disclosed technical proof. Current context and meaningful actions precede protocol implementation details. Preserve Space Grotesk, JetBrains Mono, logo, violet accents and navy surfaces within the existing visual system. No new protocol or accounting rules.

## 2. Beginner experience

Vietnamese display preferences explain Guided versus Advanced. Guided remains the persisted default. Visitors can browse without a wallet; onboarding now describes this directly. Creation starts with identity and description, then funding, milestones, reviewer setup and review. Dates use local date controls; reviewer periods display hours while retaining seconds internally.

## 3. Regular Web3 experience

Escrow, Sepolia, mUSDC, reviewer, token permissions and separate confirmations remain visible when useful. Funding is held in escrow. Completing a milestone creates a release credit; withdrawal moves tokens separately. This distinction remains in the existing journey and preview.

## 4. Technical experience

Advanced retains the full creation form and exact timing fields. Discovery retains identifiers, addresses, metadata links and independent expandable proof with exact copy controls. Project and reviewer contract details, hashes, event history, blocks and provenance remain available in existing technical sections. Mode preference changes presentation only.

## 5. Information architecture

Discovery leads with project evaluation, personal projects lead with involvement and next action, reviewer leads with its task queue, and creation leads with project planning. The display selector is a labelled two-option preference with pressed states. Detail views continue using the existing journey, role, Next Action Engine, transaction progress and authoritative reconciliation.

## 6. Project discovery

Live records are enriched with verified metadata and escrow state at the Registry discovery block. Cards show names, descriptions, funding totals, completed milestone counts and relevant review status. Proof is secondary. Partial reads explicitly show that verified progress is unavailable. Historical discovery retains its stale-source notice rather than fabricating current state.

## 7. My Projects

Created and contributed groups remain distinct. Guided cards show role and next action; actionable projects are ordered first, then waiting and ended projects. Exact account and block information is secondary. Existing portfolio totals remain pinned to a single authoritative block.

## 8. Reviewer

Current task status and invitations precede collateral management. Manual bytes32 lookup is expandable in Guided and open in Advanced. Active reviews remain above invitations. Empty-state copy explains where new tasks appear. Available collateral, locked collateral, rewards and project budget remain separate. Discovery incompleteness and errors are retained.

## 9. Create Project

Audit: identity, description, funding, two review periods, reviewer, metadata location, and three fields per milestone were simultaneously visible. A hybrid five-stage form reduces this overload while allowing direct stage selection and retaining all values when navigating. Advanced retains simultaneous field inspection. Existing validation and final create input construction remain unchanged; stage navigation does not request wallet access or submit transactions.

The review stage shows title, funding, funding deadline, milestone count, reviewer setup and reviewer budget. One Registry creation transaction is required here. Staking projects then need separate token approval, reviewer registration and later activation on the project page under the existing conditions. No action runs automatically.

## 10. Transaction experience

Existing previews, confirmations, progress, receipt recheck and post-confirmation refresh are preserved. Creator withdrawal previews additionally show withdrawable credit becoming zero and the wallet token increase. No target, function, args or value construction was changed. Creation still uses its existing final native confirmation after exact input validation; replacing that with a styled confirmation remains a future refinement.

## 11. Financial presentation

Reviewer reward is labelled as a wallet-wide claimable amount, separate from collateral. Unused reviewer budget is labelled as project-specific refundable budget. Creator compensation is labelled as compensation for an overdue reviewer. Escrow contributions and release credits remain separate. Translation changes do not modify financial action objects.

## 12. Mobile, tablet and desktop

Stage navigation wraps into two columns on mobile; buttons are at least 44 pixels tall. Technical sections collapse, long values retain wrapping, and existing scrollable dialog focus management remains. Browser checks cover 375, 430, 768, 1024 and 1440 pixels. Evidence at 375, 768 and 1440 includes home, discovery, personal projects, viewer/Creator fixtures, reviewer empty/active fixtures, creation main/review stages, transaction preview and advanced fixture.

## 13. Technical preservation and D2

The existing D2 reconciliation/lifecycle and Next Action tests remain intact. D2 reference: Completed project, Released milestone, 1 mUSDC Creator withdrawal credit, 10 mUSDC reviewer reward and 10 mUSDC available reviewer budget. Reviewer B reference: principal/available 100 mUSDC, locked 0, active 0, claimable reward 10 mUSDC. Screenshot fixtures show completed Creator and reviewer balance contexts. These are regression fixtures, not a fresh production readback.

## 14. Validation

Frontend: 454 tests across 49 files pass. Indexer: 7 tests pass. Typecheck and lint use the repository's same `tsc --noEmit` command. Production build passes. Tests retain lifecycle, transaction payload, authority and accounting assertions; obsolete English-copy assertions were updated to their Vietnamese equivalents. New tests cover persisted display preference, unchanged displayed state across modes, staged creation and absence of wallet requests during stage navigation.

Browser QA blocks every non-local request and never confirms a wallet action. Local fixture preview buttons do not call transaction runners. `visual-qa.json` records overflow, focus, Escape and page errors. Evidence lives in `docs/evidence/professional-accessible-ux-2026-10-08/`.

## 15. Perspective review and limitations

- Visitor: understands the funding model and can browse; no wallet is needed for reading.
- Contributor: sees funding, milestone verification and escrow protections in the existing detail journey.
- Creator: completed D2 fixture prioritizes withdrawal credit; personal cards show actionable status.
- Reviewer: sees tasks before collateral tools; reward remains separate from principal.
- Experienced user: can inspect approvals, transaction consequences and explorer references.
- Auditor/developer: can open contracts, exact hashes, raw timing and provenance without changing the underlying state.

Screenshots are local and offline. Live discovery and personal portfolio therefore include unavailable-data states. Creator/reviewer/advanced screenshots use the existing local QA fixture rather than authenticated live production screens. The advanced fixture is not a complete screenshot of every technical panel. No real human user study was performed; six-perspective review is an implementation review. Some secondary action labels remain conventional English. Existing native creation confirmation remains dense. Creation stage transitions permit draft navigation; full validation happens through the unchanged submission path. This pass preserves homepage layout and the existing lifecycle explanation rather than redesigning them.

## Local preview

From the repository root:

```sh
cd frontend
bun run dev -- --host 127.0.0.1 --port 3011 --strictPort
```

URL: http://127.0.0.1:3011/

Do not deploy before human visual review.

## Files changed by this refinement

- `frontend/src/features/guided/GuidedMode.tsx` and new `GuidedMode.test.tsx`
- `frontend/src/features/guided/TransactionPreview.tsx`
- `frontend/src/components/ui/ProtocolFlow.tsx`
- `frontend/src/features/registry/RegistryProjectCard.tsx`
- `frontend/src/features/reviewer/ReviewerInvitations.tsx`
- `frontend/src/features/reviewer/FinancialClaimCards.tsx`
- `frontend/src/features/reviewer/ReviewLifecycle.test.tsx`
- `frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx` and its test
- `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx`
- `frontend/src/pages/SepoliaDashboardPage/SepoliaDashboardPage.tsx`
- `frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx` and its test
- `frontend/src/index.css`
- New `frontend/scripts/professional-qa.cjs`
- This review and the evidence directory

Workspace-wide `git diff --check` reports existing whitespace in unrelated milestone/demo page files; those files were not edited in this refinement. Repository `lint` is TypeScript checking, not an ESLint command.
