# TrustLaunch final pre-production integration audit — 2026-10-08

**FINAL INTEGRATION QA = FAIL. Do not deploy this candidate.**

A verified P1 precision defect remains in Create Project. Existing transaction construction rounds unsupported decimal input; changing transaction argument construction is explicitly outside this audit's authorized scope. P2 draft loss also remains. Passing automated/browser checks do not override these findings.

This audit used the current uncommitted working tree, fresh dev and build-preview servers, isolated Chromium profiles, EIP-1193 mocks, new public RPC reads, and downloaded source documents. No production/preview deployment, external upload, commit, push, real wallet signature, or blockchain mutation was performed.

## A. Worktree and release inventory

- Branch: `main`.
- HEAD: `a5e7f7c043323d7757306da52d6c8a6842125706` (unchanged).
- Candidate: working tree, not a committed release. Full before/after status and SHA-256 inventories are in `inventory-before.json` and `inventory-after.json`.
- Pre-existing tracked changes include UX, theme, wallet, current-state reconciliation, ABI/configuration, deployment tools, dependency/lockfile updates and documentation. Pre-existing untracked application files include intelligence/guided modules, canonical deployment JSON, browser/audit scripts and local fixtures. An untracked contract test existed before this audit; it was not edited or executed.
- `frontend/package.json` and `frontend/bun.lock` already add font dependencies. They were not changed by QA. Build output was regenerated locally in `frontend/dist` and is not a deployment.
- Existing QA evidence was inventoried but was not used as proof of current readiness. New evidence is isolated in this directory; none of the previous evidence directories was overwritten.
- Source/configuration identity and protocol-sensitive files are checked against their **audit-start hashes**, not against an assumption that HEAD is the accepted deployment. The deployment addresses were independently read on Sepolia.

## B. Feature integration matrix

| Area | Fresh evidence | Result |
| --- | --- | --- |
| Guided UX | 545-test suite, mode persistence, five-stage wizard, role fixtures, preview dialogs | Core checks pass; precision FAIL and reload draft loss |
| Business Intelligence | 3 cases, 6 demos, catalog validation, downloaded PDF hashes, independent arithmetic, 53 rendered checks | PASS for audited financial inputs/outputs; source coverage PARTIAL |
| Theme | Computed navy/sidebar/violet tokens; fresh screenshots; 5-width dev/preview matrices | PASS for inspected views |
| Wallet | Mock browser regression, wallet unit/lifecycle tests | PASS with real-wallet limitation |
| Current state | Same-block D2 reads, pinned browser refresh/mode/deep-link checks | PASS |
| Navigation | Primary links now stay on Sepolia; demo links secondary; lifecycle/scroll checks | PASS after permitted fixes |

## C. Routing matrix

Router source: `frontend/src/app/router.tsx`. How It Works is `/#how-it-works`, not an invented page route. Invalid paths redirect to `/404`; invalid research/demo identifiers render explicit recovery content.

The final preview matrix tests the following actual paths at 375, 430, 768, 1024 and 1440 px. `routing-lifecycle.json` independently verifies direct deep links, hard refresh, Back and Forward for every listed route; actual internal navigation and scroll reset are checked for 13 meaningful destinations. The six Economic tabs also have internal/keyboard/reload coverage in intelligence browser evidence.

| Route | Direct/render/overflow/title | Visible heading |
| --- | --- | --- |
| / | PASS | Nền tảng gọi vốn minh bạch cho các dự án Web3 |
| /#how-it-works | PASS | Nền tảng gọi vốn minh bạch cho các dự án Web3 |
| /explore | PASS | Khám phá chiến dịch gọi vốn |
| /create | PASS | Khởi tạo chiến dịch gọi vốn Escrow |
| /dashboard | PASS | Bảng điều khiển cá nhân (Contributor Dashboard) |
| /activity | PASS | Dòng sự kiện On-chain toàn hệ thống |
| /founder/projects/opentrace | PASS | OpenTrace |
| /sepolia | PASS | Tiến độ và khoản đóng góp |
| /sepolia/projects | PASS | Khám phá dự án |
| /sepolia/dashboard | PASS | Dự án của tôi |
| /sepolia/reviewer | PASS | Nhiệm vụ Reviewer |
| /sepolia/create | PASS | Tạo dự án gọi vốn |
| /research | PASS | Nghiên cứu kinh doanh |
| /research/openai | PASS | OpenAI |
| /research/golden-gate | PASS | Golden Gate |
| /research/vinhomes | PASS | Vinhomes |
| /projects/opentrace | PASS | OpenTrace |
| /projects/opentrace?tab=economics | PASS | OpenTrace |
| /projects/desci-water-grid | PASS | DeSci Water Sensor Network |
| /projects/desci-water-grid?tab=economics | PASS | DeSci Water Sensor Network |
| /projects/zk-id-vault | PASS | ZeroKnowledge Identity Vault |
| /projects/zk-id-vault?tab=economics | PASS | ZeroKnowledge Identity Vault |
| /projects/aurora-gas-profiler | PASS | Aurora Layer 2 Gas Profiler |
| /projects/aurora-gas-profiler?tab=economics | PASS | Aurora Layer 2 Gas Profiler |
| /projects/peer-tutor-guild | PASS | Decentralized Peer Tutor Guild |
| /projects/peer-tutor-guild?tab=economics | PASS | Decentralized Peer Tutor Guild |
| /projects/ecochain-regenerative | PASS | EcoChain Regenerative Agriculture |
| /projects/ecochain-regenerative?tab=economics | PASS | EcoChain Regenerative Agriculture |
| /research/invalid | PASS | Không tìm thấy nghiên cứu |
| /projects/invalid | PASS | Không tìm thấy dự án |
| /invalid | PASS | Trang không tồn tại |

Live D2 path: `/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`, tested independently with real read-only RPC and a simulated account. Offline route matrices deliberately block external data and establish shell/error-state readiness, not live financial verification.

## D. Guided and Advanced

- Same shared snapshot supplies both presentations. Pinned D2 browser checks assert Completed/Released in Advanced and the corresponding Vietnamese completed state in Guided.
- Toggle, local preference persistence, reload, route changes and wallet account switches are tested.
- Exact addresses, IDs, hashes and history remain in technical disclosures; guided amounts and next actions remain sourced from the current contract snapshot.
- No historical fixture is substituted for failed live authorization. Unit reconciliation coverage tests stale cache, older RPC responses, account/network invalidation and receipt readback.

## E. Wallet critical gate

`wallet-browser.json` has 13 passing mock checks. `security-transaction-test-map.json` indexes the actual passing tests, including timeout lock retention, late settlement, provider boundaries and session invalidation.

| Scenario | Verification |
| --- | --- |
| Rapid clicks / pending request / route changes | Mock browser and unit tests: one shared request |
| External MetaMask pending request (-32002) | Vietnamese pending explanation; explicit recovery; no automatic retry |
| User rejection / approval | Mock browser and unit tests |
| Already authorized / passive restoration / hard refresh | Mock/unit; no permission prompt on passive reload |
| Provider absent / unauthorized provider | Unit tests distinguish discovery from account authorization |
| Account switch / disconnect / chain switch events | Mock browser and lifecycle tests |
| Sepolia / wrong network | Mock browser and wrong-chain preflight coverage |
| UI timeout with extension request still open | Fake-timer unit tests keep shared lock until actual settlement |
| Recovery after late settlement | Unit and browser late approval checks |

Mock providers refuse transaction/signature methods. Automated real Coc Coc + MetaMask verification was **NOT PERFORMED**. The user's previous successful real-wallet check is historical context only. No `wallet_requestPermissions` retry was introduced.

## F. Role workflows

Creator D2 next action and 1 mUSDC credit, reviewer available stake/reward and empty active reviews, and wallet-free viewer rendering were freshly exercised. Contributor funding/refund, reviewer invitations/active evidence/deadline/collateral and creator evidence/finalization states use the current fixture/model/gateway/component suites. All transactions remain mocked.

Preview opening is distinct from execution: creator buttons opened pre-sign dialogs; Continue/sign/settlement was never selected. Five-width creator and reviewer screenshots, viewer evidence and 35 local visual-fixture checks are available. No real protocol state was manufactured.

## G. Create Project wizard — FAIL

Five stages render without overflow at all five widths. Guided/Advanced switching preserves the mounted form; draft input survives switching stages. Slug, constructor bounds, reviewer/creator identity, positive goals/allocations, allocation sum, ordering of deadlines and exact metadata/evidence hashes have fixture regression coverage.

**P1 QA-001:** `SepoliaCreateProjectPage.tsx` uses `parseUnits(goal, 6)` and `parseUnits(item.allocation, 6)` without rejecting extra fractional digits. Offline reproduction runs the same existing input builder and demonstrates accepted rounded terms:

| Entered amount | Amount constructed |
| --- | --- |
| 1000.0000004 | 1000 |
| 1000.0000005 | 1000.000001 |
| 0.0000005 | 0.000001 |
| 1.1234567 | 1.123457 |

Evidence: `precision-reproduction.ts` and `create-precision-reproduction.json`. No gateway, provider or transaction is involved. This violates the explicit no-silent-precision-loss gate. Transaction parsing/arguments were **not changed**.

**P2 QA-002:** entered `audit-draft` remains across wizard steps but becomes the empty string after hard refresh in both final matrices. The component uses in-memory state and has no persisted create draft. This remains unresolved; human acceptance or separately scoped remediation is required. No draft persistence feature was added during this audit.

## H. Business research and source verification

- OpenAI: historical commitments, announced investment and valuation remain distinguished from cash received, revenue and profit. Missing revenue/profit/ROI remain unknown. Fresh official web retrieval supports the 2015 commitment, 2025 announcement, historical ownership split and 2026 capital announcement. See [Introducing OpenAI](https://openai.com/index/introducing-openai/), [March funding update](https://openai.com/index/march-funding-updates/), [Our structure](https://openai.com/our-structure/), and [Scaling AI for everyone](https://openai.com/index/scaling-ai-for-everyone/).
- Golden Gate: fresh public PDF downloaded (18,828,189 bytes), checksum matches the catalog, audited/consolidated scope and B02/B03 page references inspected. Financial figures are not assigned to one restaurant or Vuvuzela.
- Vinhomes: fresh public PDF downloaded (14,179,264 bytes), checksum matches, million-VND normalization and consolidated/parent profit distinction inspected. These are not individual project/buyer returns.
- `source-fetch.json`, downloaded PDFs and freshly extracted pages preserve independent evidence. `catalog.json` records every input, source, period, unit and formula.
- PARTIAL DATA COVERAGE is visible; no missing input was filled with zero or invented profitability.
- Direct HTTP access and reading source claims are distinct. Some direct URLs return 403, including OpenAI via Python; the four cited OpenAI pages were retrieved separately by the web tool. Other failed direct sources are **NOT VERIFIED in this fresh audit**, even if their catalog records describe a previous review. Historical source verification labels were not blindly promoted to a fresh QA PASS.

| Source / endpoint | Fresh HTTP | Scope |
| --- | --- | --- |
| openai-founding | 403 | NOT VERIFIED by direct HTTP |
| openai-funding | 403 | NOT VERIFIED by direct HTTP |
| openai-structure | 403 | NOT VERIFIED by direct HTTP |
| openai-products | 403 | NOT VERIFIED by direct HTTP |
| golden-gate-ir | 200 | Retrieved; claim verification separate |
| vinhomes-ir | 403 | NOT VERIFIED by direct HTTP |
| who-water | 403 | NOT VERIFIED by direct HTTP |
| gs1 | 200 | Retrieved; claim verification separate |
| w3c-vc | 403 | NOT VERIFIED by direct HTTP |
| ethereum-gas | 200 | Retrieved; claim verification separate |
| unesco | 200 | Retrieved; claim verification separate |
| fao-soil | 403 | NOT VERIFIED by direct HTTP |
| openai-2025-funding | 403 | NOT VERIFIED by direct HTTP |
| claude | 200 | Retrieved; claim verification separate |
| gemini | 200 | Retrieved; claim verification separate |
| gdpr | 403 | NOT VERIFIED by direct HTTP |
| vn-personal-data | 200 | Retrieved; claim verification separate |
| bis-chips | 200 | Retrieved; claim verification separate |
| production-root | 200 | Retrieved; claim verification separate |
| production-deep-link | 200 | Retrieved; claim verification separate |
| d2-metadata | 200 | Retrieved; claim verification separate |
| d2-evidence | 200 | Retrieved; claim verification separate |
| pinning-cors | 204 | Retrieved; claim verification separate |

## I. All six demos

OpenTrace, DeSci Water Sensor Network, Zero-Knowledge Identity Vault, Aurora Layer 2 Gas Profiler, Decentralized Peer Tutor Guild, and EcoChain Regenerative Agriculture were tested through their actual slug routes and Economic tabs. The catalog validates milestone/profile correspondence, economic costs/funding/contributor rights, risks, learning questions and source references. Funding/escrow/milestone baseline assertions remain unchanged.

The intelligence browser run has 221 passing checks at all five widths, including economics reload, keyboard tabs, existing milestones, no state mutation and explicit missing-profit display. An additional isolated browser check verifies six seeded projects are restored after clearing demo keys, and unchanged state on ordinary reload. This is **mock/localStorage data**, never fresh Sepolia financial state. Main demo routes now show a simulation notice; demo creation no longer claims to deploy a real contract.

## J. Independent financial engine

- Exact decimal operations use BigInt; engine tests cover unit/currency/scope/period mismatch, invalid input, missing values, negative/zero denominators, exact large values and rounding, and dated IRR/XIRR limitations.
- Independent Python Decimal calculation recomputes all 8 rendered ratios from source inputs with half-away-from-zero/half-up rounding; all agree.
- All 15 Golden Gate/Vinhomes reported input values were located in fresh source pages; Vinhomes units were divided by 1,000,000 to match the original reported units. PDF excerpts preserve row/sign/context for human inspection.
- `financial-ui-browser.json`: 53 passing checks compare raw rendered KPI disclosures, 8 visible percentage outputs, financial table values, chart coverage and demo reload/reset.
- No investor/project ROI, NPV or cash flow was inferred from company profit. IRR numerical root support is tested with synthetic fixtures; there are no fabricated case IRRs.
- Limits: exhaustive numerical proof/fuzzing and independent recomputation of every synthetic IRR root were not performed; current real-case outputs are verified independently.

## K. Visual and responsive QA

Final dev and preview matrices each have 199 passing checks and zero recorded page exceptions. Live D2 creator/transaction previews cover all five widths; reviewer dashboards include mobile/tablet/desktop; local fixtures cover active-review and public views.

| Width | Final shell/research/demo/wizard | Live D2/preview |
| --- | --- | --- |
| 375 | PASS | PASS |
| 430 | PASS | PASS |
| 768 | PASS | PASS |
| 1024 | PASS | PASS |
| 1440 | PASS | PASS |

Computed sidebar color: `rgb(0, 23, 53)`; accent token: `#5f2cff`. Workspace itself is transparent over the light blue shell; screenshots confirm the light glass workspace, not a dark workspace. Browser `colorScheme: dark` checks remain light. Coc Coc browser force-dark was not available and was not treated as an application CSS defect.

Meaningful actual screenshots are in this directory. Some early screenshots captured a drawer transition while changing viewport; final matrix screenshots use reduced motion and are the authoritative responsive set. Screenshots were visually inspected for research/mobile, D2/desktop and demo creation/mobile; every individual screenshot did not receive a separate manual review. No approved mockup files were supplied for a new pixel-by-pixel comparison.

## L. Fresh D2 live read-only reconciliation

Chain: 11155111. Pinned block: **11867303**. Block hash: `0xc3f47f07f4718bf1c14adc2ced966d766ba0241bdff006aa78f1dc3d0b7346dd`.

Project ID: `0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38`.
Escrow: `0xbAbc80760486Bd170580Cedb21E36883d338ee43`.
Creator: `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`.
Reviewer B: `0x87Dd4D01056B295dEAe4396d8A7603175361A270`.
Registry: `0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547`. Staking: `0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318`. Coordinator: `0x7526bDd1F33f98fb30FA60eaeA404A2023713555`. Token: `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`.

| Observation | Raw | Decoded / expected |
| --- | --- | --- |
| Project | 3 | Completed |
| Milestone 0 | 5 | Released |
| Creator release credit | 1000000 | 1 mUSDC |
| Escrow token balance | 1000000 | 1 mUSDC |
| Creator token balance | 1879000000 | 1879 mUSDC |
| Reviewer reward | 10000000 | 10 mUSDC |
| Available stake | 100000000 | 100 mUSDC |
| Locked stake | 0 | 0 |
| Active reviews | 0 | 0 |
| Budget available | 10000000 | 10 mUSDC |
| Budget reserved | 0 | 0 |
| Budget closed | False | false |

`live-d2-readonly.json` contains decoded snapshots, contract records, block details and the finalization receipt. `rpc-transcript.json` contains raw RPC requests/responses. `rpc-safety-summary.json` confirms 19 state-read RPC requests at the pinned block (including multicalls), no mismatched state-read block tags and no signing/write methods.

`browser-pinned-d2.json` independently constrains latest/block-number reads to this fresh block and verifies initial load, manual refresh, Advanced, Guided, navigation away/back, deep-link reload and wallet disconnect. Its mock provider only returns account/chain reads; its RPC guard rejects non-read requests. This uses live public RPC at the chosen block, not fixture financial values. Historical panels do not override current state.

## M. Security and transaction regression

No P0 vulnerability was identified within performed checks. One P1 amount-construction defect was verified (QA-001); this is a release-blocking financial-integrity finding, not a claimed exploit against production.

- React text rendering; no `dangerouslySetInnerHTML` or direct `window.open` found in application source.
- Public metadata CID/HTTPS restrictions and private-host/credential rejection; exact Keccak verification; mismatch does not silently fall through to another gateway.
- Demo resource links filter unsafe schemes through `resourceLink`; external resources use safe rel attributes. User-authored evidence remains text/URLs, not executable HTML.
- Wallet provider identity, account, chain and session generation are rechecked before/after simulation. Current-state and receipt tests cover stale proposal/review attempts, changed roles, reverted/unknown confirmations and no resend.
- Local environment secret-like values were compared privately against bundle bytes. No matching sensitive values found; only variable names/boolean results are emitted. No values from secret-bearing environment files appear in evidence.
- Public RPC transport refuses write methods, has deadlines/failover/cooldown and coalesces in-flight reads. Mock transaction tests return fixed hashes/receipts; they do not produce cryptographic wallet signatures.

| UI action | Construction reviewed / regression evidence |
| --- | --- |
| Approve → Contribute | Token approve(spender escrow, amount); escrow contribute(amount); separate actions; gateway/lifecycle fixtures |
| Reviewer acceptance | Coordinator assignment/acceptance; reviewer identity, evidence attempt and collateral freshness; reviewGateway fixtures |
| Approve/reject decision | Exact coordinator review context/args; role/network/rationale/session guards; decision fixtures |
| Finalize | Escrow finalizeMilestone(current ID); permission/state gates and receipt reconciliation |
| Creator withdrawal | Escrow withdrawReleasedFunds(); credit/creator recheck; preview only in browser |
| Reviewer reward claim | Coordinator claimRewards(); fresh reward availability and account/session checks |
| Budget close/refund | Coordinator closeProjectBudget(project ID) / claimProjectRefund(project ID); terminal/cleanup/creator/current-amount checks |

Transaction code/ABI/configuration remained byte-identical to the audit-start candidate. The only `registry.ts` edit is a fetch abort signal; ID/hash/constructor/ABI semantics are unchanged. Existing pre-audit transaction code changes were inventoried rather than assumed authorized by a git diff alone. Automated regression evidence maps to the actual 545-test execution in `security-transaction-test-map.json`.

Limitations: no penetration test, dependency advisory database audit, exhaustive corrupted-localStorage schema fuzzing, or real extension signing flow. No invasive requests against production were made.

## N. Pinning, IPFS and metadata

Existing gateway metadata/evidence GETs return HTTP 200 with CORS. `metadata-integrity.json` verifies metadata bytes against the Registry hash and evidence bytes against the released milestone hash. Canonical IPFS URIs are preserved.

Pinning Worker OPTIONS returns HTTP 204 and the exact allowed production origin; configuration has `UPLOAD_ALLOWED_ORIGIN = https://trustlaunch.pages.dev`. No upload, mutation, token use or secret update was made. Write-side authorization and upload behavior are **NOT TESTED live**; handler/worker/upload module fixtures pass.

A stalled metadata gateway previously had no deadline and could prevent fallback indefinitely. QA adds an 8-second per-gateway abort signal. A focused test demonstrates timed-out fallback followed by exact hash verification; integrity mismatch behavior remains unchanged. With four gateways, total failure may still take roughly four timeout windows; no new performance guarantee is implied.

## O. Performance and reliability

Measured local preview route load-to-heading samples with external requests intentionally blocked range from 96 to 1026 ms in the recorded matrix run; these are local measurements, not Internet/Core Web Vitals claims. Final matrix samples provide the actual latest run values.

Build emits a >500 kB chunk warning: the main entry is 674.22 kB uncompressed (207.33 kB gzip; see exact final build log). The total JavaScript asset inventory is around 1.21 MB. Lazy page chunks are present. This is a P3 optimization observation, not a load-time guarantee.

Fresh unit tests verify RPC deduplication, no duplicate StrictMode initial reads, no focus/visibility burst reload, stale response rejection, mounted-provider listener cleanup and unknown-transaction handling. Metadata timeout was corrected. A heap/leak profiler and production-network performance benchmark were **NOT PERFORMED**.

## P. Accessibility

Verified native semantic links/buttons, ARIA mode/step state, source disclosures, table caption/row headers, chart textual values, keyboard economics tabs, mobile drawer Escape, reduced-motion rendering, and modal focus containment/Escape. Browser fixtures never press the pre-sign continuation.

A missing h1 on invalid demo-project pages was fixed; fresh title and invalid-route browser checks pass. Full screen-reader testing, a quantitative contrast audit for every foreground/background pair, and automated axe/WCAG certification were **NOT PERFORMED**. These are explicit verification limitations, not a claimed accessibility certification.

## Q. Hosting readiness

- Existing project target remains `trustlaunch`, domain `https://trustlaunch.pages.dev`.
- Local production build command: `bun run build` from `frontend`; output: `frontend/dist`.
- No root `404.html` in build. Cloudflare documents default SPA fallback in that case: [Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/). Fresh existing-production root and `/research/openai` GETs both return HTTP 200 with matching HTML checksums. This verifies existing fallback, not that the new bundle has been deployed.
- Asset URLs are root-relative, Vite chunks load through the local preview, and canonical production chain/configuration ignores localhost RPC/address overrides. No server-only secret was found in the bundle.
- Existing Pages dashboard build settings and server-side environment were **NOT independently accessed**. Static configuration and public origin checks establish readiness within available read-only access; they are not an authenticated Cloudflare settings audit.
- IPFS origins and pinning CORS match known production components. Live pinning writes remain not tested.
- No Pages project was created; no deployment/preview upload occurred.

## R. Automated checks and execution environment

Environment: Linux, Bash, Bun 1.4.2, Node v24.19.0, installed dependencies from the existing workspace, headless Chromium from the existing local Playwright installation. Local server ports were isolated (final dev 3132, final preview 3133). No dependency install or lockfile change was needed.

| Command | Final result | Evidence |
| --- | --- | --- |
| `bun run test -- --reporter=default --reporter=json --outputFile=../docs/evidence/final-integration-qa-2026-10-08/vitest-final.json` | 545/545 PASS, 55 files, exit 0 | vitest-final.json; frontend-tests-final.log/.exit |
| `bun run test:indexer` | 7 PASS, 25 assertions, exit 0 | indexer-tests-final.log/.exit |
| `bun run lint` | PASS, exit 0 | typecheck-final.log/.exit |
| TypeScript | Same `tsc --noEmit` command as lint, PASS | No separate ESLint configured |
| `bun run build` | PASS, exit 0; chunk-size warning | build-final.log/.exit |
| Final dev matrix | 199 checks PASS | dev-matrix.json/.log/.exit |
| Final production preview matrix | 199 checks PASS | preview-matrix.json/.log/.exit |
| Full route lifecycle | 44 checks PASS | routing-lifecycle.json |
| Intelligence browser | 221 checks PASS | browser.json |
| Financial UI | 53 checks PASS | financial-ui-browser.json |
| Visual fixtures | 35 checks PASS | fixture-browser.json |
| Wallet browser | 13 checks PASS | wallet-browser.json |
| D2 pinned browser | 8 checks PASS | browser-pinned-d2.json |

Initial fresh suite: 539 frontend tests/54 files, 7 indexer tests. Final suite: 545/55. Exactly six added tests: one title lifecycle, one stalled-gateway fallback, four demo-route notices. Existing primary-navigation test gained assertions without increasing test count. No assertion was weakened and no test was silently excluded beyond the package's existing indexer separation.

Earlier audit harness attempts are retained. They include a module path correction, restricted-network/local-port launch failures resolved through authorized read-only/local-server escalation, a same-document hash-navigation `null` response, a selector that accidentally picked a hidden checkbox, and a preview request during a rebuild. The missing project-page h1 was a real product defect and was fixed. Final matrices use fresh isolated servers and pass; earlier failed attempt artifacts are not presented as passing evidence.

## S. Defect register

| ID | Priority | Finding | Disposition |
| --- | --- | --- | --- |
| QA-001 | P1 | Create goal/allocation accepts excess decimals and silently rounds transaction amounts | UNRESOLVED; blocks release; forbidden transaction construction untouched |
| QA-002 | P2 | Create draft lost on hard refresh | UNRESOLVED; human acceptance/remediation required |
| QA-003 | P2 | Primary My Projects/Create destinations changed to demo from Home/Research | FIXED; primary Sepolia links consistent; demos secondary |
| QA-004 | P2 | Demo create language claimed Sepolia contract deployment | FIXED; route simulation notice and truthful creation subtitle |
| QA-005 | P2 | Metadata gateway had no deadline, could prevent fallback indefinitely | FIXED; per-gateway timeout and regression |
| QA-006 | P3 | Browser title identical on every route | FIXED; current page heading drives title, lazy mount/navigation tested |
| QA-007 | P3 | Invalid demo project recovery lacked h1 | FIXED; heading/title/browser regression |
| QA-008 | P3 | Production entry exceeds 500 kB warning threshold | DOCUMENTED; no bundling redesign |

## T. Known limitations

Partial research coverage; some source URLs freshly unavailable or only retrieved without claim-by-claim verification. No live pinning write validation, real Coc Coc extension automation, screen-reader certification, complete contrast/heap/advisory audit, authenticated Cloudflare settings access, or exhaustive malformed-storage/fuzz test. These limits are not hidden behind unit-test PASS results. All financial outputs used by the three current case pages have independent arithmetic checks, and company financial scope remains explicit.

## U. Deployment blockers

1. P1 QA-001 must be remediated and independently retested. This audit intentionally stops at the transaction-construction safety boundary.
2. P2 QA-002 needs an explicit human decision or authorized remediation.
3. Human review of the extensive uncommitted candidate and applicable verification limitations is required; no automatic deployment approval is inferred.

## V. Recommendation, changed files and safety

**Recommendation: FAIL — keep production unchanged.**

Files changed/added by QA:

- `frontend/src/components/layout/AppLayout.tsx`
- `frontend/src/components/layout/Sidebar.tsx`
- `frontend/src/components/layout/FinalCleanup.test.tsx`
- `frontend/src/components/layout/RoutePageTitle.tsx`
- `frontend/src/components/layout/RoutePageTitle.test.tsx`
- `frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx`
- `frontend/src/pages/CreateProjectPage/CreateProjectPage.tsx`
- `frontend/src/blockchain/registry.ts`
- `frontend/src/blockchain/registry.test.ts`

Also created: this report and `docs/evidence/final-integration-qa-2026-10-08/` (scripts, logs, JSON, actual screenshots, downloaded public PDFs/extracts and checksums). Local dist was regenerated. No unrelated user work was discarded or overwritten.

Smart contract changes: NONE. Protocol changes: NONE. Transaction signatures/targets/args/values changed: NONE. Deployed addresses/canonical configuration changed: NONE. State-changing transactions: 0. Real wallet signatures: 0. Token transfers/approvals: 0. Creator withdrawal, reviewer reward claim and budget close/refund: NOT EXECUTED. Commits: 0. Pushes: 0. Production/preview deployments: 0.

**Exact next human step:** review QA-001 and authorize a narrowly scoped frontend validation fix that rejects more than six token decimals while preserving all accepted valid transaction arguments. Decide how to handle QA-002. Rerun affected and global gates afterward. Deployment approval is a later, separate decision; this failed candidate must not be approved for deployment now.
