# Human-friendly Phase 3 project display

Baseline: `ui/native-light-dark-theme-2026-10-11` at `92a802db7eda99c7fb0c3a13f3f9bc4b71a5e50c`.
Branch: `ux/human-friendly-phase3-project-display-2026-10-11`.

One presentation adapter keys the two aliases by canonical project ID. It never modifies verified metadata, registry records, milestone criteria, or application state. Unknown projects retain their original presentation. Fixture labels and fetched canonical titles/descriptions remain in technical disclosures. Homepage and Sepolia discovery share the card; detail, dashboard and reviewer headings use the same adapter. `/explore` contains unrelated mock projects and its search/filter code is unchanged.

The existing status sentence remains byte-identical and state-derived. Tests exercise completed, submitted, awaiting evidence, rejected, refundable and funding states for both IDs. Awaiting/rejected states retain the baseline's generic next-step sentence. Neither fixture receives a permanent status override. Missing state retains the existing unverified-state notice.

Local checks pass: 888 frontend tests in 80 files (875 baseline + 13 added); theme 14; task flow 47; reviewer 300 (296 baseline + 4 added); evidence 62; wallet 19; timeout 14; indexer 25; Foundry 172 in 14 suites. Typecheck, lint, all three CI script typechecks, build, public-runtime and Foundry formatting pass. See logs and JSON counts.

`source-safety.json` proves the baseline merge base, unchanged protected code, byte-identical status logic, and byte-identical compiled CSS. No contracts, protocol, chain data, wallet code, routes, handlers, indexer or theme code changed. No Sepolia transactions or signatures were requested.

`browser.cjs` captures actual browser pages with read-only RPC/wallet guards. `browser/report.json` records live state, technical values and friendly headings. At capture D2 was completed (1/1); D2-M was active/submitted (0/1). Light and Dark desktop cards, both expanded technical panels, both detail headings and the 390px cards are included. No synthetic RPC data is injected.

Cloud deployment is preview-only. Final CI, immutable preview hash verification, production/main reconciliation and the complete owner report are recorded alongside this evidence after the branch commit. Production and main must remain unchanged.

Not ready to merge: WAIT FOR OWNER APPROVAL + FUNCTIONAL/UX VALIDATION + FINAL AUTHORITATIVE RECONCILIATION.
