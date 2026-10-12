# Contextual return UX — 2026-10-12

Review branch remains `ux/homepage-storytelling-2026-10-12`; starting commit `b1771fd9a234a1e5a2f19cdb0ebbb4c87b7104aa`. Preview only. Main and production are not authorized to change.

The homepage's demo-activity link previously discarded the reader's location inside the collapsed technical explanation. The breadcrumb correctly linked to `/`, but there was no separate way to resume reading.

## Implementation

- `features/taskFlow/HomeActivityLink.tsx` preserves `/activity` as the real link destination and passes a fixed React Router location-state marker. A normal same-tab activation first replaces the originating homepage history entry with `/#smart-contract-escrow`, then pushes `/activity`. This makes browser Back meaningful without adding an extra source entry or guessing with `navigate(-1)`. Modified/new-tab clicks retain native link behavior and carry no contextual state.
- `features/taskFlow/TaskContext.tsx` adds “← Quay lại Smart Contract Escrow” before the existing activity breadcrumb only when that activity entry has the recognized marker. The return destination is a fixed local constant, never an arbitrary state URL. Breadcrumbs and other routes are unchanged.
- `features/taskFlow/task-flow.css` applies the existing secondary-link design, a minimum 44px touch target and wrapping to the new control.
- `pages/HomePage/HomePage.tsx` gives the existing escrow heading the semantic ID, opens its containing disclosure when that hash is requested, and focuses the heading without initiating a second scroll. Ordinary homepage loads retain the existing guided/advanced disclosure behavior.
- `pages/HomePage/home-storytelling.css` adds CSS scroll margin for the sticky header and a theme-token focus indicator. There are no pixel scroll positions or JavaScript header offsets.
- `features/taskFlow/HomeActivityReturn.test.tsx` adds ten integration cases covering source context, return target/disclosure/focus, breadcrumb top behavior, absent or invalid context, browser history, retained reload state, modified clicks, and unchanged activity search/reset behavior.

The existing hash destination handling in `RouteScrollReset` is reused unchanged. Its top-of-route reset now explicitly uses `behavior: instant`, replacing the temporary inline-style workaround around `behavior: auto`. Browser QA found that the workaround still animated through the demo page in Chromium with normal motion. The corresponding scroll-reset tests now assert instant behavior. This preserves the intended immediate route reset and keeps “Trang chủ” at the top. There is no new global scroll-restoration system, persistence store, route, dependency or business behavior.

Reload uses the browser's existing history-entry state. If that state is absent, the contextual control is absent; the normal home breadcrumb remains. Direct visits, fresh tabs and unrelated navigation never receive a fabricated origin.

## Validation and review evidence

- Focused homepage/task-flow/scroll integration run: **71 passed**, including **10 new navigation tests**, **12 homepage tests**, **47 existing task-flow tests** and **2 existing scroll tests**.
- Full frontend: **949 tests / 86 files passed**.
- Typecheck, production build and public-runtime gate passed. Existing large-chunk build warning remains.
- Browser scenarios cover homepage → activity, keyboard return, visible heading below sticky header, stable landing, breadcrumb → top, direct activity in a new tab, browser Back/Forward, and both contextual/direct reloads.
- Required viewport matrix: 320, 375, 390, 430, 768, 1440 in light/dark, with reduced motion; additional 390/1440 checks use normal motion. Final hosted-preview results and URL are recorded in the owner handoff.
- Local artifacts: `/home/tienm/blockchain/TrustLaunch/.contextual-return-qa/`, including test logs, screenshot pairs, browser measurements and before/after production observations.

ActivityPage and demo event data are untouched. Contracts, ABIs, addresses, wallet/transaction logic, RPC, reviewer, indexer, project-card/state logic, header, sidebar, footer and public routes are unchanged. No Sepolia transaction or wallet signature is required or requested.

This is a contextual-return addition to the already-reviewed homepage narrative, not a page redesign. Stop for owner review after the verified preview; do not merge main.
