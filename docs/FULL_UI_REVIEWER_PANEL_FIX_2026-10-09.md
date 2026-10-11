# TrustLaunch reviewer panel production regression fix — 2026-10-09

Overall: READY after completion of the recorded browser gates. Local patch RC only; deployment and push are outside this task.

Base deployed commit: `0bc6808ff325d27e78bfb760c8dc205e8b4e74a4`.
Worktree: `/tmp/trustlaunch-full-ui-rc`.

React sibling key collisions let stale DOM survive historical/live transitions. HistoricalActivity, ProjectReviewerPanel, and ReviewerHistoryPanel shared a project-ID key. The production reproduction produced three reviewer panels after hydration and five after Registry refresh, including a frozen loading panel. There is one intended reviewer workflow component: ProjectReviewerPanel.

The implementation changes only three keys in SepoliaProjectPage.tsx: `historical-activity:${projectId}`, `project-review:${projectId}`, and `financial-history:${projectId}`. Hooks, wallet/session logic, RPC, styles, contracts, and protocol behavior are unchanged. Eight regression tests fail against the deployed source and pass against the patch.

Validation already completed and preserved: focused tests 252 PASS; frontend 590 PASS; indexer 6 PASS; TypeScript, lint, build, and public-runtime checks PASS. No additional implementation edit was made during continuation, so these checks were not repeated. Build artifacts and both source hashes were verified against patch-build-identity.json.

The final browser matrix passed 45 checks across 375, 768, and 1440px for active, absent, and completed reviewer states. Cold hydration, cached reload, Registry refresh, Reviewer → Creator → Reviewer switching, guided mode, advanced mode with expanded details, and financial history passed. Exactly one reviewer workflow panel, zero orphan loading panels, and one distinct financial-history panel were present after successful reads. Financial rows were present with unique event IDs. No horizontal overflow, page errors, console errors, fixture errors, or unexpected outbound requests were reported. Wallet fixture calls were limited to eth_accounts and eth_chainId. Existing production acceptance evidence additionally covers reviewer auto-discovery and session behavior; this patch does not change those implementations.

Continuation completed the first unfinished gate: deterministic browser provider outages at all three widths. Primary HTTP429 with a healthy secondary provider restored ready reviewer and financial-history panels. Both providers returning HTTP429 produced exactly one reviewer panel with an explicit unavailable alert, no stuck loading state, and no transaction controls. With live Registry verification unavailable, financial history is withheld rather than presented as verified. Restoring provider responses and refreshing restored one ready reviewer panel and one financial-history panel. Recovery includes the existing 30-second provider cooldown. Injected HTTP429 console resource errors are expected and retained separately from JavaScript page errors.

Simultaneous provider outage: LIMITATION. Fresh live readiness requires a working provider; fail-closed presentation and recovery pass, but successful live reads during total provider outage are not promised. These are local synthetic browser fixtures, not new production availability evidence or wallet-signing acceptance.

The initial continuation harness sampled an unsettled dual-outage transition and failed its panel-state assertion. Diagnostic capture and the subsequent complete matrix established the settled error state and recovery; no application source edit was made. Earlier expanded-selector harness failure remains in temporary session evidence.

Exact implementation review: three additions and three deletions in one application file; unrelated implementation changes 0. All 156 protected files match the base. Solidity/contracts changed NO; protocol behavior changed NO. Prior unrelated untracked production acceptance documentation remains untouched and excluded from this patch commit.

D2-M before/after read-only fixture state is equal (blocks 11876491 and 11876527). D2-M mutated NO; live transactions 0; wallet signatures 0; deployments 0; pushes 0.

Evidence: [reviewer-panel-fix-2026-10-09](evidence/reviewer-panel-fix-2026-10-09/). Raw browser RPC traces and full screenshots remain under `/tmp/trustlaunch-reviewer-panel-fix/`; committed summaries omit large repeated RPC payloads. The evidence harness uses the recorded deterministic chain fixture and intercepts external requests.

Patch RC identity: the single local commit containing this document, the three key changes, eight regression tests, and their evidence. Obtain its hash with `git log -1 --format=%H -- docs/FULL_UI_REVIEWER_PANEL_FIX_2026-10-09.md`.

Next if ready: deploy ONLY this exact patch RC and rerun the previously failing production project-detail/reviewer acceptance plus critical smoke regression. STOP; no deployment performed here.
