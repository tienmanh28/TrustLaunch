# Built-app browser gates

From `frontend`: `bun install --frozen-lockfile`, `bunx playwright install --with-deps chromium`.

Portfolio Public gates: `bun run build`, `bun run test:portfolio-browser`. These cover the entire public shell, approved/deep-linked routes, excluded direct URLs, mobile navigation, and absent/already-authorized mock providers with no provider calls or transaction writes.

Preserved Full DApp regressions: `bun run build:full`, `bun run test:browser`, then `bunx --no-install playwright test --config final-ux.browser.config.ts`. These configs explicitly serve **dist-full**, not the public artifact. Full DApp output is not a publication target.

Pinned Playwright and axe are dev-only. Config launches the production build on loopback; CI refuses to reuse an existing server. Tests use isolated contexts, external requests blocked, and a test-only JSON-RPC responder. Pagination fixtures exercise the compiled Registry gateway (chain/code/token/count/IDs and multicall ABI), with totals 0/1/20/21/41. Project metadata/detail reads intentionally fail and are not presented as verified chain snapshots. No source module replacements, real provider, signing, upload or live transactions.

Native history/scroll/disclosures, 3 editorial cases, 21 storage/recovery scenarios and 48 readonly R2 scenarios retain their original assertions. Browser output directories are overridden into ignored `test-results`; owner evidence files are preserved. AA axe scans cover 20 routes in both themes, landmark assertions are separate. Menus cover 7 widths and a short viewport. Broken DOM fixtures prove landmark/name detectors reject defects; they are not shipped in app assets. JSON result and failure traces are CI artifacts. Retries are zero; failures block the gate.

This is Chromium lab coverage, not Safari, VoiceOver, field performance or wallet signing acceptance. R10 records other engines/devices separately.

Keep each tested artifact unchanged while its browsers run. Rebuilding the same directory concurrently can remove imported chunks and invalidate the run. Public and Full builds use separate directories, and CI builds each before its corresponding browser gate.

R10 device coverage: `QA_ENGINE=webkit bunx playwright test --config playwright.device.config.ts` after installing Playwright WebKit and host libraries. This config selects only tests using the requested browser fixture; legacy CJS wrappers always use Chromium and are excluded. `QA_WEBKIT_EXECUTABLE` optionally supplies a local launcher when libraries are extracted into an isolated directory; record the actual engine version and launcher arrangement in evidence. Default CI runs all release and device tests in Chromium. No tests sign or send transactions.

Device scenarios add Project B/Evidence/history/reading positions, all 3 editorial modals with exact URL/focus/inert/scroll checks, reduced motion, 7 responsive widths, slow failed fonts, keyboard focus-visible, denied storage and lazy failures with explicit recovery. CSS root-font 200% at 320px is a deterministic text/reflow proxy; it does not certify Safari zoom, iPhone hardware or VoiceOver. External source readability/current RPC state still require owner acceptance on a new authorized Preview.

Reproduce performance separately: `PERF_OUTPUT=/tmp/mobile-performance.json node scripts/mobile-performance.cjs`. Run only on a fixed build without concurrent tests/builds: 3 first-visit + 3 returning cold contexts, CPU4x/RTT150ms/1.6Mbps,390x844. The runner aborts external requests; report this as lab data, never live-network performance.


WebKit 27.2 retained a rejected dynamic module in the same page across reload in this lab (both abort and HTTP503/no-store fixtures); a fresh tab loaded it. Recovery keeps explicit reload and adds a user-initiated same-page new-tab link with unsaved-memory warning. The device gate checks this fallback on WebKit and normal reload recovery on Chromium; no automatic retry/reload or fixture error filtering. This is an engine-specific limit to verify on owner Safari.

Offline route scans return synthetic unavailable HTTP/JSON-RPC responses with valid CORS instead of inspector-aborting RPC. This preserves failure UI and the no-pageerror assertion; every write/sign/account/switch method remains forbidden. Font/chunk fault tests inject their specific failures separately. Device config uses its own `test-results-device-<engine>` directory so concurrent engines cannot erase each other's traces.

CredentialNFT creator dashboard (Phase 6, local and CI): `PATH="$HOME/.foundry/versions/v1.8.4:$PATH" bunx --no-install playwright test --config playwright.credential.config.ts`. `scripts/serve-credential-fixture.ts` owns a fresh loopback Anvil on a random port, runs `scripts/setup-credential-anvil.ts` (one eligible Completed and one Refundable project, both unissued) and serves the Full DApp **dev** build, because CredentialNFT is wired only into development builds. The injected wallet answers only `eth_chainId`/`eth_accounts`; `issue()` is sent by the test from an unlocked Anvil account. Any non-loopback request fails the suite.

Full feature publication: `bun run build:publication` checks the wallet-free root and separate `/owner/` artifact, composes them into `dist`, and verifies the recursive asset scan and explicit Pages rewrites. `bun run test:publication-browser` uses an owned loopback static server with the same page rules. The test covers discoverability, direct refresh, responsive routes, existing Demo lifecycle, vesting/governance unsigned previews, explicit identity-only wallet access and invalid/unavailable CredentialNFT reads. `TRUSTLAUNCH_PUBLICATION_URL=https://trustlaunch.pages.dev` selects hosted verification with no local server. `scripts/verify-publication-live.mjs` additionally verifies the real finalized D2 credential and metadata without wallet calls. Run browser suites sequentially on a stable artifact; each uses a distinct result directory.

The original CredentialNFT Anvil suite still covers development minting. The owner-review build uses a separate sealed production read profile and never enables that development mint configuration.
