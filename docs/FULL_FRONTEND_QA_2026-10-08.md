# TRUSTLAUNCH FULL FRONTEND QA = READY FOR HUMAN REVIEW

Audit date: 8 October 2026, UTC+07:00. Local changes only; no deployment. Existing worktree changes were preserved. The final production build is available locally at http://127.0.0.1:4174.

## A. BUGS FOUND

### Reported View Project → Not Found

**SEVERITY:** MEDIUM (reported). **PAGE:** http://172.24.127.65:3000/sepolia/dashboard. **SYMPTOM:** user previously reached “Trang không tồn tại” after a Registry View Project action. **ROOT CAUSE:** not established: the original resulting URL/project ID was not captured, and every current local and production card passes. **FIX:** no speculative route rewrite; existing route patterns and Registry context mapping were retained. **FILES:** no route-definition change for this report. **STATUS:** PREVIOUSLY OBSERVED / NOT CURRENTLY REPRODUCIBLE.

Stale local bundle/HMR or older href generation remain possible historical explanations, not proven causes. Current full bytes32 parameters need no special encoding; all legacy hrefs retain ?registry=legacy. Direct URLs and refresh return HTTP 200 and render the intended project. Current loaders do not redirect pending data to the URL 404.

### Fixed defect 1

- **SEVERITY:** MEDIUM
- **PAGE:** Registry listing
- **SYMPTOM:** Creator, escrow and metadata showed Not available despite existing on-chain values.
- **ROOT CAUSE:** Live discovery deliberately returns IDs and an empty projects array; the new card UI never fetched the records.
- **FIX:** Populate card fields using existing verified readProject reads at the discovery block with concurrency 2; show a partial-read notice on failure. Discovery authority remains unchanged.
- **FILES:** [pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx](../frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx)

### Fixed defect 2

- **SEVERITY:** MEDIUM
- **PAGE:** Registry metadata and reviewer evidence
- **SYMPTOM:** IPFS Open used the generic ipfs.io gateway.
- **ROOT CAUSE:** evidenceLink hard-coded ipfs.io instead of the product gateway.
- **FIX:** Shared browser resource resolver uses the configured Pinata gateway; canonical ipfs:// text and copy values remain unchanged. HTTPS is retained, unsafe or absent URIs have no Open action. The escrow evidence card now also offers a valid Open action.
- **FILES:** [utils/resourceLink.ts](../frontend/src/utils/resourceLink.ts); [features/reviewer/ReviewDecisionCard.tsx](../frontend/src/features/reviewer/ReviewDecisionCard.tsx); [features/registry/RegistryProjectCard.tsx](../frontend/src/features/registry/RegistryProjectCard.tsx); [components/ui/EvidenceIntegrityCard.tsx](../frontend/src/components/ui/EvidenceIntegrityCard.tsx)

### Fixed defect 3

- **SEVERITY:** MEDIUM
- **PAGE:** All copy controls
- **SYMPTOM:** Copy failed in the specified insecure local preview; Registry success was only announced to screen readers; demo copy failures were silent.
- **ROOT CAUSE:** Direct Clipboard API calls had no fallback, Registry status had sr-only styling, and two demo handlers ignored false results.
- **FIX:** Use one rejecting clipboard helper with Clipboard API first and a temporary-textarea fallback; restore focus/selection and remove the textarea. Show visible success/error feedback. Copy full values, including canonical URIs.
- **FILES:** [utils/clipboard.ts](../frontend/src/utils/clipboard.ts); [utils/format.ts](../frontend/src/utils/format.ts); [components/ui/HashDisplay.tsx](../frontend/src/components/ui/HashDisplay.tsx); [features/registry/RegistryProjectCard.tsx](../frontend/src/features/registry/RegistryProjectCard.tsx); [features/registry/registry-project-card.css](../frontend/src/features/registry/registry-project-card.css); [features/reviewer/ReviewCards.tsx](../frontend/src/features/reviewer/ReviewCards.tsx); [features/reviewer/ReviewDecisionCard.tsx](../frontend/src/features/reviewer/ReviewDecisionCard.tsx); [features/reviewer/ReviewTransaction.tsx](../frontend/src/features/reviewer/ReviewTransaction.tsx); [pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx](../frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.tsx); [components/layout/Header.tsx](../frontend/src/components/layout/Header.tsx); [pages/ProjectDetailPage/ProjectDetailPage.tsx](../frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx)

### Fixed defect 4

- **SEVERITY:** MEDIUM
- **PAGE:** Sepolia project detail
- **SYMPTOM:** Old project data and verified escrow UI could remain when navigating to an invalid project parameter.
- **ROOT CAUSE:** React reused the active detail component; invalid-parameter handling returned without clearing the previous project state.
- **FIX:** Key the active detail tree by project ID. Regression test confirms old escrow UI disappears when the parameter changes. This is separate from the un-reproduced reported 404.
- **FILES:** [pages/SepoliaProjectPage/SepoliaProjectPage.tsx](../frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx); [pages/SepoliaProjectPage/SepoliaProjectPage.lifecycle.test.tsx](../frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.lifecycle.test.tsx)

### Fixed defect 5

- **SEVERITY:** MEDIUM
- **PAGE:** Sepolia project detail
- **SYMPTOM:** A genuinely unknown project was labelled Live Sepolia unavailable.
- **ROOT CAUSE:** Every Registry read rejection used the same error presentation.
- **FIX:** Recognize the decoded UnknownProject revert for presentation only and show an unknown-project message. Invalid IDs, loading, RPC failure and URL 404 remain distinct.
- **FILES:** [pages/SepoliaProjectPage/SepoliaProjectPage.tsx](../frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx)

### Fixed defect 6

- **SEVERITY:** LOW
- **PAGE:** Legacy Registry
- **SYMPTOM:** No registry projects found appeared during pending reads, and an old status could survive a parameter change.
- **ROOT CAUSE:** The empty state was unconditional when the projects array was empty; loading/notice were not reset.
- **FIX:** Track pending reads, reset status on a new parameter, and distinguish loading from no matching legacy project. Legacy display remains read-only.
- **FILES:** [pages/SepoliaProjectPage/LegacyRegistryView.tsx](../frontend/src/pages/SepoliaProjectPage/LegacyRegistryView.tsx)

### Fixed defect 7

- **SEVERITY:** MEDIUM
- **PAGE:** Sepolia project detail console
- **SYMPTOM:** React emitted duplicate-child-key warnings for the canonical project ID.
- **ROOT CAUSE:** Activity and reviewer panels used the same sibling key.
- **FIX:** Use distinct activity/review keys, and descriptive enrollment/proposal keys. Final dev and production-build runs have zero warnings/errors.
- **FILES:** [pages/SepoliaProjectPage/SepoliaProjectPage.tsx](../frontend/src/pages/SepoliaProjectPage/SepoliaProjectPage.tsx); [features/reviewer/ProjectReviewerPanel.tsx](../frontend/src/features/reviewer/ProjectReviewerPanel.tsx)

### Fixed defect 8

- **SEVERITY:** LOW
- **PAGE:** Navigation CTAs throughout demo pages
- **SYMPTOM:** A navigation action contained both an anchor and an interactive button.
- **ROOT CAUSE:** Link/a wrappers rendered Button as a native button.
- **FIX:** Button can render a styled span for navigation wrappers, leaving one actual interactive anchor. Real action buttons remain buttons.
- **FILES:** [components/ui/Button.tsx](../frontend/src/components/ui/Button.tsx); [pages/HomePage/HomePage.tsx](../frontend/src/pages/HomePage/HomePage.tsx); [pages/NotFoundPage/NotFoundPage.tsx](../frontend/src/pages/NotFoundPage/NotFoundPage.tsx); [pages/ProjectDetailPage/ProjectDetailPage.tsx](../frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx); [pages/DashboardPage/DashboardPage.tsx](../frontend/src/pages/DashboardPage/DashboardPage.tsx); [pages/FounderDashboardPage/FounderDashboardPage.tsx](../frontend/src/pages/FounderDashboardPage/FounderDashboardPage.tsx); [components/layout/Header.tsx](../frontend/src/components/layout/Header.tsx)

### Fixed defect 9

- **SEVERITY:** LOW
- **PAGE:** Repeated form fields
- **SYMPTOM:** Repeated labels could generate duplicate IDs and misdirect labels or descriptions.
- **ROOT CAUSE:** Input/Select/Textarea derived IDs from label text.
- **FIX:** Use React useId unless an explicit ID is provided; business validation is unchanged.
- **FILES:** [components/ui/Input.tsx](../frontend/src/components/ui/Input.tsx); [components/ui/Select.tsx](../frontend/src/components/ui/Select.tsx); [components/ui/Textarea.tsx](../frontend/src/components/ui/Textarea.tsx)

### Fixed defect 10

- **SEVERITY:** LOW
- **PAGE:** Demo tabs
- **SYMPTOM:** Inactive tabs could not be reached by keyboard.
- **ROOT CAUSE:** Roving tabIndex was present without Arrow/Home/End handlers.
- **FIX:** Add ArrowLeft/ArrowRight/Home/End navigation, unique per-instance IDs and a visible focus outline.
- **FILES:** [components/ui/Tabs.tsx](../frontend/src/components/ui/Tabs.tsx)

### Fixed defect 11

- **SEVERITY:** MEDIUM
- **PAGE:** Shared modals
- **SYMPTOM:** Keyboard focus escaped dialogs; changing inline onClose callbacks could refocus the dialog while typing.
- **ROOT CAUSE:** Shared modal had no focus trap and its effect restarted whenever onClose identity changed.
- **FIX:** Trap visible enabled controls, retain the latest close callback without resetting focus, cancel pending focus frames, restore overflow/focus on close, and share this behavior with reviewer confirmations. No transaction action was invoked.
- **FILES:** [components/ui/Modal.tsx](../frontend/src/components/ui/Modal.tsx); [features/reviewer/ReviewConfirmation.tsx](../frontend/src/features/reviewer/ReviewConfirmation.tsx)

### Fixed defect 12

- **SEVERITY:** MEDIUM
- **PAGE:** Demo activity, milestones, founder and detail
- **SYMPTOM:** Explorer icons opened the app itself in a new tab.
- **ROOT CAUSE:** getExplorerUrl intentionally returns a demo fragment, but callers presented it as an explorer link.
- **FIX:** Render accurate demo identifiers as text instead of fake explorer actions. Actual Sepolia links still use existing address/tx helpers.
- **FILES:** [pages/ActivityPage/ActivityPage.tsx](../frontend/src/pages/ActivityPage/ActivityPage.tsx); [pages/ProjectDetailPage/ProjectDetailPage.tsx](../frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx); [pages/FounderDashboardPage/FounderDashboardPage.tsx](../frontend/src/pages/FounderDashboardPage/FounderDashboardPage.tsx); [features/milestones/MilestoneTimeline.tsx](../frontend/src/features/milestones/MilestoneTimeline.tsx)

### Fixed defect 13

- **SEVERITY:** MEDIUM
- **PAGE:** Demo project resources
- **SYMPTOM:** Six websites failed DNS; six repositories returned 404; three PDF buttons pointed to #; seeded proof resources were presented as published documents.
- **ROOT CAUSE:** Mock fixtures contain example URLs and placeholder documents.
- **FIX:** Seeded resources display as clearly labelled non-interactive Demo placeholders; absent/invalid PDFs have an unavailable message. Non-seeded valid HTTPS/IPFS resources can still open. No URLs or data were invented.
- **FILES:** [components/ui/DemoResourceLink.tsx](../frontend/src/components/ui/DemoResourceLink.tsx); [pages/ProjectDetailPage/ProjectDetailPage.tsx](../frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx); [pages/FounderDashboardPage/FounderDashboardPage.tsx](../frontend/src/pages/FounderDashboardPage/FounderDashboardPage.tsx); [features/milestones/MilestoneTimeline.tsx](../frontend/src/features/milestones/MilestoneTimeline.tsx); [index.css](../frontend/src/index.css)

### Fixed defect 14

- **SEVERITY:** MEDIUM
- **PAGE:** Reviewer project links / route scroll
- **SYMPTOM:** The URL changed to #review but the review section remained thousands of pixels below the viewport.
- **ROOT CAUSE:** RouteScrollReset skipped hashes; React Router pushState does not perform native anchor navigation. Async chain reads also resize content above the target.
- **FIX:** Resolve lazy anchor destinations and follow initial layout changes for at most 10 seconds. Stop immediately on wheel, touch, pointer or keyboard input; clean up observers. Ordinary path navigation still resets to top.
- **FILES:** [components/layout/RouteScrollReset.tsx](../frontend/src/components/layout/RouteScrollReset.tsx); [components/layout/RouteScrollReset.test.tsx](../frontend/src/components/layout/RouteScrollReset.test.tsx); [index.css](../frontend/src/index.css)

### Fixed defect 15

- **SEVERITY:** LOW
- **PAGE:** Drawer and demo wallet dropdown
- **SYMPTOM:** Escape did not close these panels; wallet details used menu semantics without menu items.
- **ROOT CAUSE:** Missing Escape handler and inappropriate region role.
- **FIX:** Support Escape and label wallet details as a region. Existing outside-click/navigation close behavior remains.
- **FILES:** [components/layout/Sidebar.tsx](../frontend/src/components/layout/Sidebar.tsx); [components/layout/Header.tsx](../frontend/src/components/layout/Header.tsx)

### Fixed defect 16

- **SEVERITY:** LOW
- **PAGE:** URL 404 and demo unknown project
- **SYMPTOM:** 404 copy implied a project migration; missing demo projects were described as missing on-chain projects.
- **ROOT CAUSE:** Copy conflated unknown URLs, demo slugs and Registry projects.
- **FIX:** Use accurate unknown-URL/demo-project text and link the 404 projects action to the live listing.
- **FILES:** [pages/NotFoundPage/NotFoundPage.tsx](../frontend/src/pages/NotFoundPage/NotFoundPage.tsx); [pages/ProjectDetailPage/ProjectDetailPage.tsx](../frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx)

## B. ROUTING

**VALID ROUTES:** `/`, `/explore`, `/projects/:projectId` (demo slug), `/create` (demo), `/dashboard` (demo), `/founder/projects/:projectId` (demo), `/activity` (demo), `/sepolia`, `/sepolia/projects`, `/sepolia/projects/:projectId` (Registry bytes32 ID), `/sepolia/reviewer`, `/sepolia/dashboard`, `/sepolia/create`, `/404`. Unknown paths redirect to `/404`. How It Works is the existing `/#how-it-works` section, not a separate route. Legacy detail uses `/sepolia/projects/:projectId?registry=legacy`. Unknown registry query values remain unsupported and expose no actions.

**BROKEN LINKS FOUND / FIXED:** demo explorer fragments, three fake PDF actions, seeded project-resource URLs, and reviewer anchor scrolling. No undefined internal route was found in the final rendered-link inventory. Registry cards suppress View Project for malformed IDs; valid current/legacy route generation is unchanged.

**LEGACY PROJECT BEHAVIOR:** A/B/C and old D all have genuine read-only detail views with Registry identity and live escrow state. Old D remains explicitly historical/superseded. No wallet action or Phase 3 reviewer transaction tree is added to the legacy view. The same current/legacy project ID is never silently mapped across Registries.

**DEEP LINK REFRESH:** all five project routes pass left click, open in new tab, direct address-bar navigation and hard refresh locally and in production. The final build also revisits 20 page URLs and refreshes each. Cloudflare already serves SPA deep links successfully; no fallback/static/asset routing change was needed.

### Every visible Registry View Project action

Four legacy cards are visible in the exact local dashboard. D2 is the additional current card in the live Registry listing. Production hides the dev-only dashboard legacy section; its equivalent cards are visible under Registry history in `/sepolia/projects`. Production was inspected read-only and was not updated.

| PROJECT ID | CLASS | LOCAL HREF | LOCAL RESULT | REFRESH RESULT | PRODUCTION HREF | PRODUCTION RESULT |
|---|---|---|---|---|---|---|
| `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4` | Legacy Phase 2 | `/sepolia/projects/0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4?registry=legacy` | PASS · exact ID · click/new tab/direct | PASS · HTTP 200 | `/sepolia/projects/0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4?registry=legacy` | PASS · exact ID · click/new tab/direct/refresh |
| `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` | Current Phase 3 / D2 | `/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` | PASS · exact ID · click/new tab/direct | PASS · HTTP 200 | `/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` | PASS · exact ID · click/new tab/direct/refresh |
| `0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9` | Historical / superseded old D | `/sepolia/projects/0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9?registry=legacy` | PASS · exact ID · click/new tab/direct | PASS · HTTP 200 | `/sepolia/projects/0x6d1f81fc6f445188a2e11c40c21d7d48bf24d7a840b3ef77661b4ce2fcea1da9?registry=legacy` | PASS · exact ID · click/new tab/direct/refresh |
| `0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b` | Legacy Phase 2 | `/sepolia/projects/0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b?registry=legacy` | PASS · exact ID · click/new tab/direct | PASS · HTTP 200 | `/sepolia/projects/0x75610bab15b1cb674db46812973d520769b32995a4bde920a2c5e0de1d65730b?registry=legacy` | PASS · exact ID · click/new tab/direct/refresh |
| `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435` | Legacy Phase 2 | `/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy` | PASS · exact ID · click/new tab/direct | PASS · HTTP 200 | `/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy` | PASS · exact ID · click/new tab/direct/refresh |

Full resulting origin-qualified URLs and individual action results are in [route-comparison.json](evidence/frontend-qa-2026-10-08/route-comparison.json).

## C. EXTERNAL LINKS

- **IPFS:** canonical `ipfs://CID` remains stored/displayed/copied unchanged. Open resolves generically through `https://lime-active-goose-564.mypinata.cloud/ipfs/CID`.
- **ETHERSCAN:** actual Sepolia addresses use `/address/`, transactions use `/tx/`. No block Open action is currently rendered (NOT APPLICABLE). Demo hashes are text, not falsely asserted on-chain links.
- **METADATA:** all five real generated metadata Open URLs returned HTTP 200. Missing/invalid resources have no external button.
- **EVIDENCE:** the real D2 evidence gateway URL returned HTTP 200. Reviewer and escrow evidence Open share the browser resolver. Hashing/verification semantics were not modified; opening a resource is not presented as proof of its hash.

## D. INTERACTIONS

| Feature | Final status | Evidence / scope |
|---|---|---|
| Copy full project ID, creator, escrow and canonical metadata | FIXED | Actual insecure-preview fallback exercised; visible success; failure path covered by tests |
| Other hash/address/transaction copy controls | FIXED | Shared helper and full-value regression tests; connected wallet read UI inspected |
| View Project | PASS | Five exact IDs, both origins, four navigation modes |
| Technical details | PASS | Multiple cards expanded independently; full values present |
| Sidebar / drawer / close controls | FIXED | Route links valid, drawer toggles and Escape exercised |
| Wallet details / copy / close | FIXED | Full-value copy feedback and region semantics; read-only public address provider used |
| Ordinary route scroll reset | PASS | Home → Explore, Explore → Activity, Registry → Reviewer return to top |
| Reviewer #review / How It Works anchors | FIXED | Reviewer target at ~110px after loading; user interaction cancels follow-up adjustment |
| Tabs / search / filters | FIXED / PASS | Arrow/Home/End switch tabs; absent search result and reset exercised |
| Demo project documents/resources | FIXED | Placeholder PDFs and seed URLs no longer imply a published resource |
| Modals | FIXED | Open, keyboard focus, typing focus, Escape, focus/scroll restoration; no confirmation submitted |
| Accordion / details toggles | PASS | Native independent details controls exercised |
| Funding / review / stake / claim / finalize / create submit | NOT APPLICABLE to execution | UI and guards inspected; transaction handlers never invoked |

Each final page has a control/link inventory in [build-browser.json](evidence/frontend-qa-2026-10-08/build-browser.json). Disabled controls are **INTENTIONALLY DISABLED**; non-state-changing controls exercised above are **WORKING**; repaired **BROKEN** actions are listed in A; seeded resources are now accurately labelled **DECORATIVE**. Transaction execution is outside this audit: enabled/disabled presentation and existing behavioral tests were reviewed, not real signing behavior.

## E. RESPONSIVE

| Width | Result | Scope |
|---|---|---|
| 375 | PASS | Page matrix and fully loaded Registry/D2, expanded technical values |
| 430 | PASS | Same |
| 768 | PASS | Same |
| 1024 | PASS | Same |
| 1440 | PASS | Same; desktop sidebar and card grids |

Final build: 55 page/width combinations; zero document horizontal overflow. Separate read-only checks loaded all five real Registry cards and D2 detail, opened technical disclosures, and checked all five widths (10 additional cases). Mobile and desktop screenshots are saved in the evidence directory. Space Grotesk normal UI and JetBrains Mono technical strings were checked; the Vietnamese font subset is bundled and the requested glyph string passed browser font loading checks. Screenshot inspection found no glyph clipping or obvious misalignment in the sampled layouts.

## F. CONSOLE / NETWORK

- **ERRORS BEFORE:** duplicate React sibling-key errors on project detail; 12 seeded project resource destinations fail DNS/HTTP 404; fake demo PDF/explorer actions open app fragments; incorrect public IPFS Open gateway. The first broad production page visit itself had no uncaught exception.
- **ERRORS AFTER:** zero console errors, warnings, or uncaught page exceptions in the final 20-page production-build sweep; no duplicate IDs or nested interactive navigation controls in that inventory.
- **FAILED REQUESTS AFTER:** zero non-aborted failed requests, zero HTTP ≥400 responses, zero forbidden RPC methods in the final-build sweep. Navigation-cancelled requests are excluded. Five metadata HEAD checks and the D2 evidence HEAD check all returned 200.
- RPC architecture, transport policy and indexer semantics were left intact. The frontend enrichment uses existing verified reads. No runtime request pointed to an unintended localhost backend.
- These are observations for the audited sessions, not a guarantee that external RPC/IPFS services cannot fail later.

## G. TESTS

| Check | Result |
|---|---|
| FRONTEND | PASS · 46 files / 436 tests |
| INDEXER | PASS · 7 tests / 25 expectations |
| TYPECHECK | PASS · independent `tsc --noEmit` |
| LINT | PASS · repository `npm run lint` (currently TypeScript checking) |
| BUILD | PASS · `npm run build` |

Regression coverage includes full-value clipboard/fallback/error cleanup, generic IPFS/HTTPS resolver, malformed Registry action suppression, current/legacy href mapping, route-scroll anchors including delayed targets and user cancellation, and clearing the previous verified project on parameter changes. Existing transaction/activation/enrollment/reward/configuration tests were retained. Logs are saved as tests.txt, indexer.txt, typecheck.txt, lint.txt and build.txt.

## H. BLOCKCHAIN SAFETY

**STATE-CHANGING TX: 0. WALLET SIGNATURES: 0. D2-J: PAUSED / UNCHANGED.**

Before block 11865245 and after block 11865393 have identical audited state (see [d2-comparison.json](evidence/frontend-qa-2026-10-08/d2-comparison.json)). Before/after reads compare the review, staking lock, aggregate locked stake, reward credit, milestone and project state at explicit Sepolia blocks. Expected state: review Accepted (1), no decision recorded, Reviewer B lock Locked (1), locked stake 100,000,000 raw = 100 mUSDC, reward credit 0, milestone Submitted (2), project Active (1), no finalization. The provider and browser RPC guards reject transaction/signature methods. No deployment was performed. No files under contracts/**, deployed addresses, ABI semantics, transaction sequencing, wallet signing behavior, accepted R4/HIGH-2 safeguards, economics or on-chain data were changed by this pass.

## I. REMAINING KNOWN ISSUES / LIMITS

- The earlier local View Project → 404 remains **PREVIOUSLY OBSERVED / NOT CURRENTLY REPRODUCIBLE**. Its historical cause cannot be proven without the original resulting URL/bundle state; no project ID was invented.
- Production still contains the reproducible presentation defects fixed here until a separately authorized deployment. Production was not deployed during QA.
- Seeded demo resources have no published project/PDF artifacts. They are now explicitly unavailable/decorative rather than broken actions.
- Legacy detail is intentionally a limited read-only compatibility view; Phase 3 review/write controls are unavailable there. No missing legacy title/reviewer/evidence values are fabricated.
- Blockchain signing, transaction execution and real wallet-extension dialogs were intentionally not tested. Public accounts were injected through a provider that rejects signing to inspect connected read states.

## Final page checklist

| Page / feature | Status |
|---|---|
| `/` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia/projects` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia/dashboard` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia/reviewer` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia/create` · direct access + refresh | PASS · HTTP 200 |
| `/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38` · direct access + refresh | PASS · HTTP 200 |
| `/explore` · direct access + refresh | PASS · HTTP 200 |
| `/dashboard` · direct access + refresh | PASS · HTTP 200 |
| `/create` · direct access + refresh | PASS · HTTP 200 |
| `/activity` · direct access + refresh | PASS · HTTP 200 |
| `/projects/opentrace` · direct access + refresh | PASS · HTTP 200 |
| `/projects/desci-water-grid` · direct access + refresh | PASS · HTTP 200 |
| `/projects/zk-id-vault` · direct access + refresh | PASS · HTTP 200 |
| `/projects/aurora-gas-profiler` · direct access + refresh | PASS · HTTP 200 |
| `/projects/peer-tutor-guild` · direct access + refresh | PASS · HTTP 200 |
| `/projects/ecochain-regenerative` · direct access + refresh | PASS · HTTP 200 |
| `/founder/projects/opentrace` · direct access + refresh | PASS · HTTP 200 |
| `/404` · direct access + refresh | PASS · HTTP 200 |
| `/unknown-qa-route` · direct access + refresh | PASS · HTTP 200 |
| Create and reviewer forms: labels, disabled state, validation rendering | PASS · inspected without submission |
| Enrollment / Activate / rewards / migration safeguards | PASS · retained regression suite; no live execution |
| Contract/business/economic changes | NOT APPLICABLE · prohibited and not performed |
| Deployment | NOT APPLICABLE · explicitly deferred |

Evidence directory: [frontend-qa-2026-10-08](evidence/frontend-qa-2026-10-08/). Reproduction scripts are included; they use the existing Playwright/Chromium installation under /tmp and the existing library directory.
