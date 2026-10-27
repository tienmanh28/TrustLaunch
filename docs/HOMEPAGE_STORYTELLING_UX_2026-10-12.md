# Homepage storytelling review — 2026-10-12

Baseline: `main` / `origin/main` at `bcad25f9241cdc6f30d6a6a329a0eaf855937ff8` after fetch.
Review branch: `ux/homepage-storytelling-2026-10-12`.
Scope: homepage presentation and editorial content only. Preview only; owner review is required before any merge or production deployment.

## Narrative and preservation decisions

The homepage now explains the product, presents real funding failures, connects four problems to TrustLaunch's approach, explains five workflow steps, shows existing testnet projects, retains onboarding and research, then offers the three existing role actions.

| Existing content | Treatment and reason |
| --- | --- |
| Hero headline and benefits illustration | Preserved. Supporting copy clarifies milestone funding; one in-page “Tìm hiểu TrustLaunch” link replaces premature application CTAs. |
| Why TrustLaunch | Moved after the problem; expanded to four problem/response pairs, including reviewer evaluation and explicit limits on guarantees. |
| Workflow | Adds project creation to the existing four steps. Release and conditional refund semantics remain intact. Desktop arrows become a vertical flow on smaller screens. |
| ProtocolFlow and technical education | Preserved verbatim, including advanced-mode disclosure, escrow explanation, qualifications, and destinations. |
| Testnet discovery | Moved after education; component, exact heading/support copy, project IDs, artwork, status, progress, calls and actions unchanged. |
| Demo discovery | Preserved verbatim, including separate-data disclosure and destinations. |
| Onboarding | Same portal and behavior, placed after projects so guidance follows the main story. |
| Research | Retained title and destination; description explains the available educational material. |
| Role cards | Existing content/destinations preserved, moved to the end, with a short transition. |
| Final duplicate CTA section | Consolidated into the role section. Its “Bắt đầu với TrustLaunch” message and testnet invitation remain; its project/create destinations already exist in the adjacent role cards. This avoids two consecutive sets of identical actions. |
| Header, sidebar, footer, theme and global navigation | Untouched. |

## Factual sources

Editorial cases are static: no new network requests, APIs, wallet calls or blockchain reads.

- **Evolved Apes:** [U.S. DOJ, June 6, 2024](https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam). NFT proceeds promised for a videogame; website closure and unfulfilled game promise are attributed to the indictment. No invented loss amount or current judicial outcome.
- **Baller Ape Club:** [U.S. DOJ case record](https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan). The card attributes the alleged termination, website deletion and taking of investor funds to DOJ; approximately $2.6 million is attributed to DOJ. No conviction claim.
- **AnubisDAO:** [Chainalysis, December 16, 2021](https://www.chainalysis.com/blog/2021-crypto-scam-revenues/). Nearly $60 million raised, with funds leaving the liquidity pool about 20 hours later. No claim identifying a perpetrator or judicial outcome.

Each card provides a named source and accessible external link. A shared note distinguishes DOJ allegations from convictions. The solution section explicitly says the system cannot guarantee honesty, project success or freedom from loss.

## Files

- `frontend/src/pages/HomePage/HomePage.tsx`: section order, hero CTA, clearer educational copy and consolidated closing CTA.
- `frontend/src/pages/HomePage/HomeProblemCases.tsx`: semantic static case cards, source links and transition into the solution.
- `frontend/src/pages/HomePage/homepageCases.ts`: sourced editorial copy isolated from live project data.
- `frontend/src/pages/HomePage/home-storytelling.css`: homepage-scoped layout, theme-aware warning accents and responsive five-step workflow; no project-card selectors or new animation.
- `frontend/src/pages/HomePage/HomePage.storytelling.test.tsx`: seven narrative, source, real-card integration, route, disclosure, theme-semantic and no-network editorial checks.
- This document: preservation rationale, sources, validation and review scope.

## Validation

- Baseline frontend: 932 tests / 84 files passed.
- Updated frontend: **939 tests / 85 files passed**.
- Homepage-specific: **7 passed**; existing discovery tests remain unchanged.
- Focused suites: theme **14**, task flow **47**, project display + homepage **26**, wallet/reconnect **19**, reviewer **300**, create UX **106**, all passed.
- Indexer: **25 passed**. Foundry v1.8.4: formatting, build and **172 tests / 14 suites passed**.
- TypeScript, deployment/phase2/pinning script typechecks, build and public-runtime check passed.
- Existing Vite >500 kB chunk warning remains; no new dependency. Total emitted JavaScript increases 6,081 bytes (2,114 bytes gzipped), approximately 0.46% raw / 0.52% gzip across JS assets.
- Browser checks: **320, 375, 390, 430, 768 and 1440** in light and dark; no horizontal overflow. Case cards stack and workflow is vertical at mobile/tablet widths. New/retained primary homepage and source/role links meet 44 px touch height.
- Hero in-page navigation and focus transfer, keyboard source access, visible focus, technical disclosure and theme toggle passed. Sampled new card text contrast is at least **5.85:1 light / 8.14:1 dark**. Reduced-motion hero pseudo-elements have no animation/transform; existing hover states remain active.
- Live D2 and D2-M cards render genuine existing reads, names, statuses and links without synthetic browser data. Browser recorded **zero write attempts, zero transactions, zero signatures, zero uncaught page errors**.
- Existing tracked frontend, contract and Cloudflare files are byte-identical to baseline except HomePage.tsx. All new runtime files are homepage presentation/editorial files. All 1,880 previously recorded unrelated workspace file hashes remain unchanged.

Local review evidence: `/tmp/trustlaunch-homepage-storytelling-2026-10-12/` contains gate logs, source-safety results, production observations, accessibility results and a browser report. The `browser/` directory contains full-page captures at all six widths in both themes, plus individual hero/problem/solution/workflow/project/research/role and project-card captures at 1440 and 390.

Remote CI, the exact review commit, preview URL and post-deployment production comparison are reported in the handoff after publishing this branch. This document deliberately does not claim those future results.

Owner acceptance self-review: the product is explained before homepage application actions; sourced real problems precede the solution; all four solution claims answer those problems; five workflow steps precede unchanged projects; research and role actions follow. Mobile follows the same story. Ready for owner visual review once preview verification completes; **not authorized to merge main**.
