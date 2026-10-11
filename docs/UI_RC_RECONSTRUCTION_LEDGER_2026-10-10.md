# UI RC reconstruction ledger — 2026-10-10

Base: `66fa23a9119acf9dcd507c92302f9a064e3fd0ed`.
Branch: `recovery/ui-rc-20261010`.
Worktree: `/home/tienm/blockchain/TrustLaunch-worktrees/ui-recovery`.

Source: `/home/tienm/.codex/sessions/2026/10/09/rollout-2026-10-09T17-00-28-01a1201b-64f9-74d3-af95-a5121a4d9275.jsonl`.
Git metadata (excluding immutable object storage), source-log copy, main-file fingerprints, selected operation bodies, and operation journal are preserved beside this worktree in `ui-recovery-evidence-20261010`.

Recovery is limited to selected UI-source edits. No entire session was replayed. Line 961 failed before writing; line 966 is used instead. At line 1123 only the complete new controller, CSS and test bodies are recovered; the failed integration Python block is skipped in favor of line 1132. Line 1284 corrects the project-card closing tag. Browser scripts, temporary backup copies, historical test commands, and deployment operations are excluded. Line 1740 is executed as its inspected source transformation, without recreating its temporary executable.

HIGH means explicit source text and subsequent corrections exist in the log. It does not assert byte-for-byte equality with the missing final worktree: that snapshot is unavailable. Validation must establish equivalent behavior.

| File | Log lines | Feature | Recovery method / later correction | Confidence |
|---|---|---|---|---|
| `frontend/src/components/layout/Header.tsx` | 1132 | C | Reconstructed hunks from confirmed logged edits; latest correction 1132 | HIGH |
| `frontend/src/components/layout/HeaderPopovers.test.tsx` | 1123, 1154 | C | Logged file body plus confirmed corrections; latest correction 1154 | HIGH |
| `frontend/src/components/layout/HeaderPopovers.tsx` | 1123 | C | Logged file body plus confirmed corrections; latest correction 1123 | HIGH |
| `frontend/src/components/layout/Sidebar.tsx` | 1377, 1664 | E/I | Logged file body plus confirmed corrections; latest correction 1664 | HIGH |
| `frontend/src/components/layout/sidebar-glass.css` | 1664, 1691, 1740 | I/J | Logged file body plus confirmed corrections; latest correction 1740 | HIGH |
| `frontend/src/features/guided/Guidance.test.tsx` | 966 | A | Reconstructed hunks from confirmed logged edits; latest correction 966 | HIGH |
| `frontend/src/features/guided/GuidedMode.tsx` | 966 | A | Reconstructed hunks from confirmed logged edits; latest correction 966 | HIGH |
| `frontend/src/features/registry/RegistryProjectCard.test.tsx` | 1309, 1326 | D | Reconstructed hunks from confirmed logged edits; latest correction 1326 | HIGH |
| `frontend/src/features/registry/RegistryProjectCard.tsx` | 1275, 1284 | D | Reconstructed hunks from confirmed logged edits; latest correction 1284 | HIGH |
| `frontend/src/features/registry/registry-project-card.css` | 1275, 1740 | D/J | Reconstructed hunks from confirmed logged edits; latest correction 1740 | HIGH |
| `frontend/src/features/wallet/OnchainWalletControl.tsx` | 966, 1132 | B/C | Reconstructed hunks from confirmed logged edits; latest correction 1132 | HIGH |
| `frontend/src/guided-ux.css` | 966, 986, 1123, 1163, 1229 | A/B/C | Logged file body plus confirmed corrections; latest correction 1229 | HIGH |
| `frontend/src/index.css` | 1740 | J | Reconstructed hunks from confirmed logged edits; latest correction 1740 | HIGH |
| `frontend/src/pages/HomePage/HomePage.tsx` | 1452, 1504 | F/G/H | Logged file body plus confirmed corrections; latest correction 1504 | HIGH |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.test.tsx` | 1452 | F/G/H | Logged file body plus confirmed corrections; latest correction 1452 | HIGH |
| `frontend/src/pages/HomePage/HomeProjectDiscovery.tsx` | 1452 | F/G/H | Logged file body plus confirmed corrections; latest correction 1452 | HIGH |
| `frontend/src/pages/HomePage/home-beginner-first.css` | 1452, 1504, 1523, 1558, 1592, 1620, 1625, 1740 | F/G/H | Logged file body plus confirmed corrections; latest correction 1740 | HIGH |
| `frontend/src/pages/SepoliaProjectsPage/SepoliaProjectsPage.tsx` | 966 | D | Reconstructed hunks from confirmed logged edits; latest correction 966 | HIGH |
| `frontend/src/visual-fidelity.css` | 1740 | J | Reconstructed hunks from confirmed logged edits; latest correction 1740 | HIGH |
| `frontend/package.json` | Current user request §14 | Dev server | New hunk: dev command uses port 3001 and strictPort; no deployment configuration changed | HIGH |
| `docs/UI_RC_RECONSTRUCTION_LEDGER_2026-10-10.md` | Current user request §6 | A–J | New provenance and validation record | HIGH |

## Stage 1 validation

PASS: 30 focused tests across 7 files; full configured frontend suite 592 tests across 62 files; TypeScript/lint and production build pass. Build retains its existing >500 kB bundle warning.

Browser PASS: 24 page/mode/viewport checks (375, 768, 1440; home, discovery, project detail, reviewer; Beginner and Expert). Mock-only RPC/wallet fixtures refuse writes and signature requests; no outbound RPC reaches the network. Header exclusion/outside-click/Escape/focus return, account switching, 2-line project descriptions, single reviewer panel, mobile inert drawer, focus-visible and reduced motion pass. See adjacent `reconstruction-browser.json` and screenshots. The initial focus check used pointer modality; the test was corrected to establish keyboard modality before verifying focus-visible.

All saved main-file fingerprints match. Contracts, indexer, blockchain modules and router have no diff from the exact base. Latest homepage-theme changes from main have not been transferred.


## Stage 2 — latest homepage-theme reconciliation

Reconstruction commit: `373aaba8243389ceb83aa225e943a70ebeb6f338`.

Source: the surviving main worktree's four approved theme files. Full comparisons are preserved in adjacent `homepage-source-comparison.json`.

- `ProtocolFlow.tsx`: apply only the four-step/icon/arrow-removal patch; preserve mode behavior and protocol caveats. Exact source hunk, HIGH confidence.
- `Footer.tsx`: transfer only the informational icon and notice style hook. Retain RC footer wording, feature list, destinations, and network/create-path behavior. Exact source hunks, HIGH confidence.
- `HomePage.tsx`: retain RC's existing four process items, three benefits, roles, hero and final CTA. Reduce duplicate process education links to one keyboard-operable summary, preserving its id and Expert disclosure behavior. Adapted source hunk, HIGH confidence.
- `visual-fidelity.css`: adapt approved icy-card/footer surfaces, separators, spacing, focus/link/touch states and responsive layout to RC selectors and blue tokens. Preserve all recovered generic blue colors and glass sidebar. Adapted hunks, HIGH confidence. Apply informational notice styling to compact footers too so the Info icon has the same meaning on every page.

No old main homepage layout, purple palette, outdated footer information architecture, or unrelated main modifications were copied.

Final validation PASS: configured full frontend suite 592 tests / 62 files; TypeScript/lint and production build pass. Final browser validation passes 24 page/mode/viewport checks with no JavaScript or fixture errors. Process grid is 1/2/4 columns at 375/768/1440; benefit grid is 1/3/3; footer/body backgrounds remain icy blue; informational strip is rgb(229, 242, 255); the redundant process anchor is removed. A–J checks remain passing. Final screenshots and `final-browser.json` are preserved in the adjacent evidence directory.

Protected-source diff from exact base is empty for contracts, indexer, blockchain modules and router. All saved main-file fingerprints still match. Browser wallet calls are limited to eth_accounts and eth_chainId; RPC methods are reads only. Transactions/signatures/pushes/deployments: 0.

Runtime plan: start only this validated worktree using its strict-port dev script on 3001. An ignored `.env.development.local` will contain only public addresses/block numbers taken from this worktree's unchanged canonical deployment manifest; it supplies the existing DEV environment inputs without altering source or deployment configuration. No secret or main environment file is copied. Production behavior remains unchanged.
