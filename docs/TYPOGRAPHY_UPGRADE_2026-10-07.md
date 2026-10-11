TRUSTLAUNCH TYPOGRAPHY UPGRADE = PASS

PRIMARY FONT: Space Grotesk (variable, native weights 300–700; display uses 700).
TECHNICAL FONT: JetBrains Mono (variable).

FONT LOADING METHOD: Fontsource npm packages bundled by Vite into local hashed WOFF2 assets. No Google Fonts runtime requests. Both packages use font-display: swap. Latin and Vietnamese primary subsets are preloaded; extended Latin is included. No font binaries added to source control.

TYPOGRAPHY: Shared Tailwind font families and display/page/section/card/body/label/technical size tokens. Responsive headings, compact wordmark, readable body spacing, 600-weight buttons and active navigation. Financial amounts and state counts use Space Grotesk with tabular numerals. Hashes, technical links, addresses, and address inputs use JetBrains Mono; existing truncation, titles, copy controls, and values are preserved.

VIETNAMESE SUPPORT VERIFIED: Visually inspected Đánh giá, Dự án, Bằng chứng, Người đóng góp, Có thể dùng, Đang bảo đảm đánh giá, Yêu cầu rút, and ă â ê ô ơ ư đ. Chromium CSS.getPlatformFontsForNode reports all 93 sample glyphs from the custom Space Grotesk font, with no fallback font, at 375, 768, 1440, and 1920 pixels. The variable font's internal family name is “Space Grotesk Light”; computed body weight is 400, headings 700.

BROWSER QA: 40 loaded route/viewport combinations checked: Home (including How It Works), Explore, demo Dashboard, Project Detail, Reviewer, both Create Project pages, Activity, on-chain Projects, and on-chain Dashboard. No document horizontal overflow or button text overflow. Contribution dialog, wallet panel/faucet controls, and mobile navigation inspected. The mobile dialog overflow probe flagged only its empty icon close button; visual inspection showed no text clipping. Screenshots are in /tmp/trustlaunch-typography. External requests were blocked for deterministic local QA; live chain-backed states, evidence and review dialogs were audited in source rather than exercised with a real wallet. No transactions submitted.

TESTS: PASS — bun run test, 44 test files / 427 tests.
TYPECHECK: PASS — tsc --noEmit.
LINT: PASS — bun run lint (this repository defines lint as tsc --noEmit; no separate ESLint script).
BUILD: PASS — bun run build; preloads correctly rewritten to local production assets.

Scope: UI typography and font dependencies only. Existing workspace edits preserved. No deployment performed.

FILES CHANGED BY THIS TASK:

- `frontend/package.json`
- `frontend/bun.lock`
- `frontend/index.html`
- `frontend/src/main.tsx`
- `frontend/src/index.css`
- `frontend/src/components/ui/Tabs.tsx`
- `frontend/src/features/contributions/ContributeModal.tsx`
- `frontend/src/features/projects/ProjectCard.tsx`
- `frontend/src/features/voting/VoteModal.tsx`
- `frontend/src/features/milestones/MilestoneTimeline.tsx`
- `frontend/src/components/layout/Header.tsx`
- `frontend/src/pages/NotFoundPage/NotFoundPage.tsx`
- `frontend/src/pages/FounderDashboardPage/FounderDashboardPage.tsx`
- `frontend/src/pages/DashboardPage/DashboardPage.tsx`
- `frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx`
- `frontend/src/pages/CreateProjectPage/CreateProjectPage.tsx`
- `frontend/src/pages/ActivityPage/ActivityPage.tsx`
- `frontend/src/pages/ExplorePage/ExplorePage.tsx`

- This report and text/JSON QA evidence in `docs/evidence/typography-upgrade-2026-10-07/`.
