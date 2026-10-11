# TrustLaunch guided UX — human review, 8 October 2026

## Problem and implementation

The live project workspace exposed developer controls, hashes and several unrelated actions at once. This change adds a presentation layer over the existing contract reads and action availability functions. It preserves the current visual system, handlers, transaction arguments, approval sequencing, evidence hashing and deployment configuration.

`GuidedModeProvider` wraps the application layout. Guided is the application default. The mode toggle persists only `trustlaunch.presentation`; a dismissible introduction persists only `trustlaunch.onboarding`. Neither contains wallet secrets or protocol state. Components mounted without this provider retain the detailed legacy presentation for existing consumers and regression tests.

## Roles and next action

`projectRole` uses the connected wallet, Creator, escrow reviewer, coordinator assigned/proposed reviewer and the wallet contribution at the current snapshot. It does not grant permissions. Viewer covers disconnected users and connected users without a project role; permissionless actions remain governed by the existing availability functions.

`getProjectNextAction` prioritizes wallet connection and network, an assigned review requiring a decision, reviewer reward credit, Creator release credit, contributor refund, finalization, evidence submission, direct legacy review, timeout, activation and funding. If none applies, the card explains that no action is currently required. Creator Funding guidance describes monitoring funding rather than recommending a self contribution. Advanced retains that legal capability.

Coordinator data is passed to guidance only when its block matches the verified escrow block. Decision guidance additionally uses existing `decisionReasons`, including assignment, attempt, state, deadline and collateral checks. Reward guidance links to the reviewer dashboard; reward is separate from principal and Creator credit.

The guided project card has one main action. Opening funding or evidence inputs removes the duplicate card action. Approve/Reject appear only in the actual reviewer decision workflow. Reviewer budget and timeout cleanup are disclosure sections. Staking management is secondary on the reviewer dashboard. Portfolio presents one project to continue with; its amounts and guidance come from its existing live portfolio snapshot.

## Journey and current state

`projectJourney` derives Funding, Evidence, Review, Finalize and Payout from current project/milestone state and Creator withdrawable credit. Each step has explanation text and an explicit symbol as well as color. Failed/refundable states receive attention styling and refund guidance. Rejected evidence receives attention styling. Multi-milestone projects show the current milestone number and total; the journey refers to the current milestone, not evidence that every prior/future milestone was completed.

Released with outstanding Creator credit leaves Payout current. Released with zero outstanding credit completes Payout. It does not derive progress from indexed events or transaction history. Unknown protocol states retain a readable fallback rather than inventing a transition.

Existing escrow request-generation, wallet-generation and block-monotonicity guards remain. The parent also rejects older shared snapshots. Coordinator reads are pinned to the shared escrow block, checked against project state, current milestone and milestone state, and hidden/blocked when they disagree or a refresh fails. Historical activity is a collapsed, explicitly historical section and cannot supply actionable state.

Cached escrow data remains marked unverified/stale. Failed refresh retains the last known snapshot with its block and disables financial actions. A new preview/form is cleared when wallet, network or snapshot block changes.

## Transactions

`TransactionPreviewDialog` uses the existing accessible `Modal`. Every escrow `execute` button now prepares the exact original `ContractAction` object. Only Continue passes that same object to the original `gateway.execute(account, action, setTx)` implementation. No gateway, ABI, target, argument, ETH value or signing implementation was changed.

Preview copy distinguishes token approvals, transfers, finalization credits, evidence registration, activation and refund opening. It shows role, short wallet, actual configured network, one transaction in the current step and the actual token or escrow target plus approval spender in technical details. Approval and contribution remain separately authorized actions. It does not estimate gas.

Existing reviewer decisions, invitations, enrollment, staking and financial claims retain their pre-existing confirmation dialogs; the shared reviewer dialog now adds configured network, transaction count and gas/next-step explanation. Review decisions present the evidence acknowledgement, rationale, distinct Approve/Reject choices and confirmation summary. The native Create confirmation is retained with its existing complete transaction terms; Guided replaces Unix deadline entry with a local date/time input while preserving the same Unix-second values passed into input construction.

Existing transaction status updates and receipt readback are preserved. Confirmed escrow and reviewer actions now explain completion and readback; the newly derived action card displays the next step. Failed/unknown receipts are never presented as successful. Manual reads remain available. No second transaction is automatically submitted.

## Components and pages

New: GuidedModeProvider/useGuidedMode, ModeToggle, Onboarding, GuidedProject (role badge, ProjectJourney and next-action card), getProjectNextAction/projectRole/projectJourney, TransactionPreviewDialog/actionPreview, DeadlineDisplay.

Reused: Modal focus trap/Escape/focus restoration, Button, ProjectFundingOverview, EvidenceIntegrityCard, copy controls, reviewer confirmation/decision/financial/staking components, existing transaction statuses, shared chain snapshot and action availability.

Changed routes: Home/How It Works, live Sepolia project, standalone Sepolia escrow, Sepolia portfolio, Sepolia reviewer dashboard and Sepolia Create. AppLayout adds the mode selection and introduction across routes. Explore and registry list behavior are retained and included in browser QA. Demo-specific transaction flows remain demo experiences; the protocol guidance applies to the live Sepolia workspace.

Home now explains five separate stages and what people and contracts each do. Technical protocol labels in its visual flow appear in Advanced. Create guided deadline fields show local date/time; Advanced preserves raw Unix entry. Current guided escrow overview uses human statuses and one-based milestone numbering.

## Validation

- Frontend: 452 tests passed across 48 files.
- Indexer: 7 tests passed across 2 files.
- Typecheck: `tsc --noEmit` passed.
- Lint: `npm run lint` passed (this repository's lint command is TypeScript checking, not a separate ESLint pass).
- Production build: `npm run build` passed.
- Existing tests were retained. Escrow transaction tests now explicitly assert no gateway execution before preview confirmation and exact original account/action arguments afterward. A reconciliation test targets the escrow refresh after the project section order changed.
- New derivation tests cover Creator Funding/InProgress, assigned/direct reviewer decisions, approval/finalization, Released/credit, Completed/no credit, reviewer reward, contributor refunds, disconnected/wrong network, and preview object preservation.
- Existing stale-state regression tests cover Active/Approved to Completed/Released, delayed older responses, delayed historical data and failed shared refresh.

Raw outputs: `docs/evidence/guided-ux-2026-10-08/{frontend-tests,indexer-tests,lint-typecheck,build}.txt`.

## Visual and usability QA

`frontend/guided-qa.html` and `frontend/scripts/guided-qa.tsx` are a local Vite fixture entry, excluded from the default production build. They mount real presentation components with clearly labeled fixtures. They have no gateway or wallet provider and execute no chain transactions. The fixture success callback only changes React state.

`frontend/scripts/guided-qa.cjs` captures the fixture Creator, viewer, reviewer, active decision, technical disclosure, preview and success states. It also visits actual Home, Explore, Registry list, Create and Reviewer routes. External requests are blocked; unexpected RPC sends/signatures are rejected. No wallet is injected.

At 375, 768 and 1440 pixels, all 30 page/fixture cases have zero horizontal overflow. Browser report has zero page errors and zero forbidden requests. Keyboard focus stays in the preview; Escape closes the decision dialog. Creator mobile journey and transaction preview were visually inspected. The primary instruction and action remain legible; details are secondary.

Screenshots (relative to repository root):

- `docs/evidence/guided-ux-2026-10-08/1440-creator.png` — Creator guided card and complete journey; includes next action.
- `docs/evidence/guided-ux-2026-10-08/project-journey.png` — journey close-up.
- `docs/evidence/guided-ux-2026-10-08/creator-next-action.png` — Creator next-action card.
- `docs/evidence/guided-ux-2026-10-08/375-creator.png` — mobile Creator guidance.
- `docs/evidence/guided-ux-2026-10-08/1440-viewer.png` — viewer project component.
- `docs/evidence/guided-ux-2026-10-08/1440-reviewer.png` — reviewer fixture dashboard.
- `docs/evidence/guided-ux-2026-10-08/1440-decision.png` — active review fixture.
- `docs/evidence/guided-ux-2026-10-08/1440-advanced.png` — technical disclosure fixture.
- `docs/evidence/guided-ux-2026-10-08/transaction-preview.png` — withdrawal preview fixture.
- `docs/evidence/guided-ux-2026-10-08/success-fixture.png` — simulated withdrawal success and new zero-credit guidance.
- `docs/evidence/guided-ux-2026-10-08/review-decision-preview.png` — reviewer Approve confirmation fixture.
- `docs/evidence/guided-ux-2026-10-08/page-home.png`.
- `docs/evidence/guided-ux-2026-10-08/page-explore.png`.
- `docs/evidence/guided-ux-2026-10-08/page-projects.png`.
- `docs/evidence/guided-ux-2026-10-08/page-create.png`.
- `docs/evidence/guided-ux-2026-10-08/page-reviewer.png`.

Full browser results: `docs/evidence/guided-ux-2026-10-08/visual-qa.json`.

## D2 reference and limits

The user-provided Completed/Released + 1 mUSDC Creator credit is reproduced as an explicitly labeled fixture: four complete journey stages, Payout current, “Rút 1 mUSDC.” Reviewer fixture shows zero active reviews, 100 mUSDC available principal and 10 mUSDC reward credit. These are QA inputs, not newly verified live D2 reads. No withdrawal, reward claim or budget cleanup was executed.

Screenshots of connected financial/decision states are component fixtures, not a real connected-wallet integration capture. Public route screenshots run offline. Live Sepolia verification and human visual review remain before deployment. Financial success is tested/mocked only. No live gas/signature UX was exercised. Existing financial confirmations retain action-specific designs; the new escrow preview has not replaced the native Create confirmation. Onboarding is a short dismissible explanation, not a spotlight tour. Full historical payout totals are not inferred from current financial buckets. Creator, reward, budget and contributor balances remain separate.

The QA runner uses browser binaries/libraries already available in `/tmp`; on another machine set `PLAYWRIGHT_MODULE` and `CHROMIUM_EXECUTABLE`. The local fixture entry must never be mistaken for a production project.

## Safety and preview

Changes made for this task: no smart-contract changes, no business-rule/gateway/ABI semantics changes, no canonical deployment/address changes, no indexer semantics changes. The repository already contained unrelated uncommitted changes when work started; they were preserved. State-changing transactions: 0. Wallet signatures: 0. Production deployments: 0.

Start local preview:

```bash
cd /home/tienm/blockchain/TrustLaunch/frontend
npm run dev -- --host 127.0.0.1 --port 3010
```

App: http://127.0.0.1:3010/

Safe fixture: http://127.0.0.1:3010/guided-qa.html?view=creator

The local server is running in this session. Do not deploy until human review.
