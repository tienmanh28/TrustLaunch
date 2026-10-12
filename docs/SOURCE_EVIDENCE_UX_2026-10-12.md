# Source Evidence UX — 2026-10-12

Branch: `ux/homepage-storytelling-2026-10-12`. Starting commit: `78514e833be1570fb38cf82e87ce3e6318a78af1`. Preview only; no production deployment or main merge is authorized.

## Scope and behavior

The three homepage case cards now open an in-app evidence modal instead of immediately leaving TrustLaunch. Each modal provides the publisher, original title and publication date, a concise evidence summary, explicit legal scope, the visible original URL and a safe external-link action. The UI warns that external websites may limit access and does not promise availability.

The existing shared `Modal` supplies dialog semantics, Escape handling, focus containment, body scroll lock, backdrop close and focus restoration. Source content adds no runtime fetch, Web3 read, transaction or route. Opening and closing a modal does not change browser history or the current URL. The existing Smart Contract Escrow contextual-return flow remains intact.

## Verified editorial sources

- **Evolved Apes — primary:** U.S. Attorney's Office, Southern District of New York, “Three United Kingdom Nationals Charged In Connection With ‘Evolved Apes’ NFT Scam,” June 6, 2024. The summary treats every described act as an allegation and retains DOJ's presumption-of-innocence qualification.
- **Evolved Apes — alternative:** the nine-page `U.S. v. Atcha et al.` indictment PDF linked by that same DOJ release.
- **Baller Ape Club — primary:** DOJ Criminal Division victim-notification case page, `United States v. Le Anh Tuan`. The modal attributes the project closure, website deletion and approximately $2.6 million figure to the indictment/DOJ and does not state a conviction.
- **Baller Ape Club — alternative:** DOJ Office of Public Affairs archived enforcement release dated June 30, 2022. It independently repeats those allegations, amount and presumption-of-innocence notice.
- **AnubisDAO — primary:** Chainalysis, “Crypto Scams: 2021 Rug Pulls Put Revenues Near All-Time High,” December 16, 2021. The modal limits the statement to Chainalysis's blockchain analysis and does not assign identity or a judicial outcome.
- **AnubisDAO — alternative:** none shown. No alternative was added because this review did not establish a second source with comparable authority and precision.

All URLs were opened and their supporting text checked on 2026-10-12. Verification means the source and content were confirmed during review; it is not a promise that a third-party site will remain reachable from every region or browser.

## Files and validation

- `homepageCases.ts`: adds verified citation metadata, summaries, legal qualifications and two vetted alternative URLs.
- `SourceEvidenceModal.tsx`: renders the in-app evidence reader using the existing accessible modal.
- `HomeProblemCases.tsx`: changes each “Xem nguồn” external link into a dialog control.
- `home-storytelling.css`: responsive, theme-token-based evidence presentation.
- `SourceEvidenceModal.test.tsx` and `HomePage.storytelling.test.tsx`: source integrity, dialog lifecycle, focus restoration, external-link safety, history/scroll safety and theme semantics.

Final test, browser, CI and preview evidence is saved under `/home/tienm/blockchain/TrustLaunch/.source-evidence-qa/` and summarized in the owner handoff after deployment.
