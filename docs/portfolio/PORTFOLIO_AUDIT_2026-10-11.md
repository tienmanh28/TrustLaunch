# GitHub live-CV / portfolio audit — 2026-10-11

**Overall: PARTIAL.** Local presentation changes are prepared; nothing is committed, pushed or published. GitHub profile settings, descriptions, topics, visibility and pins are unchanged. All three owned GitHub repositories are **private**, despite the brief's assumption that they are public. The public profile cannot currently serve as a source-review portfolio.

## Observed state before edits

Authenticated GitHub API/CLI reads identified the account as `tienmanh28`. The profile name is Tiến Mạnh; bio is empty and website is unset. The public repository listing is empty. The profile repository `tienmanh28/tienmanh28` returns 404 and is not present in the authenticated owned-repository list.

| Repository | Visibility / branch | Description / topics | Finding |
|---|---|---|---|
| TrustLaunch | Private / main | Description: TrustLaunch; no topics; no homepage | Strong hero project, but root README still describes an old Phase 1 implementation and incorrectly treats later local features as planned |
| gia-pha | Private / main | Empty description/topics; configured Vercel homepage | Useful Web2 breadth; Vietnamese setup-focused README lacks a quick product overview; configured deployment returns 404 |
| html-ts-coffee-cu | Private / main | Empty description/topics/homepage | Course-derived practice; duplicated README structure and upstream-only clone command obscure ownership and learning scope |

All three are non-forks and non-archived according to GitHub metadata. Coffee nevertheless derives from Cyfrin course material; GitHub's non-fork flag does not prove original authorship. No additional public repositories, abandoned projects or duplicate repositories were discovered on this account. TSender remains local and was not created or published.

The remote TrustLaunch root contains `.gitattributes`, `.github`, `.gitignore`, the English/Vietnamese READMEs, contracts, docs and frontend. Internal directories are appropriate inside the repository, rather than separate portfolio entries. Local main contains substantial unfinished work and reports not yet on GitHub. UI Recovery is maintenance infrastructure, not another featured project.

The latest three observed TrustLaunch CI runs completed successfully; the newest observed remote SHA is `f1827f9787bda60a2731604ac13f5d201af0f5ad`. Local main HEAD is `a5e7f7c043323d7757306da52d6c8a6842125706`, with dirty work. Remote CI is not advertised as a pass for that local state. Recent messages already use `fix:` and `chore:` conventions. No historical messages were changed.

## Local changes and high-level diff

| Exact file | Change |
|---|---|
| `TrustLaunch/README.md` | Replace stale Phase 1 status with a dated pending Phase 3 boundary; explain implemented escrow/reviewer flow, add one architecture diagram, accurate module map and evidence navigation; retain setup/check commands |
| `TrustLaunch/docs/README.md` | Add overview/engineering/current-checkpoint navigation ahead of retained historical links |
| `TrustLaunch/docs/portfolio/PROFILE_README_DRAFT.md` | New English profile draft; role target, demonstrated stack, hero project, other projects, private-source caveat and GitHub-only contact |
| `TrustLaunch/docs/portfolio/PORTFOLIO_AUDIT_2026-10-11.md` | This review, claim sources, metadata proposals, publication plan and scorecard |
| `C:\Users\tienm\Downloads\gia-phả-gia-đình\README.md` | Prepend English product/stack/access-boundary overview; preserve Vietnamese operational instructions; mark deployment unavailable |
| `/home/tienm/html-ts-coffee-cu/README.md` | Short learning-focused README with Cyfrin attribution, actual local interaction scope, owned clone URL and accurate default JavaScript entry point |

No historical report, transaction evidence, application code, package file, lockfile or deployment configuration was edited. No numerical performance, adoption, test-count or security-audit claim was added. Exact diffs can be reviewed with `git diff -- README.md docs/README.md` in TrustLaunch and `git diff -- README.md` in Gia Phả and Coffee. New drafts must be reviewed as new files, not staged automatically.

## Claim-to-evidence register

This table covers the non-trivial project and technology claims added to the READMEs/profile draft. Role labels are career targets, not employment or experience claims.

| Claim | Supporting local source / evidence | Boundary |
|---|---|---|
| Milestone ERC-20 escrow, contributions, creator credits and refunds | `contracts/src/MilestoneEscrow.sol` | Testnet/educational; not mainnet adoption |
| Registry and independent escrows | `contracts/src/ProjectRegistry.sol` | Implemented component, not a business traction claim |
| Proposals, review snapshots, acceptance and settlement | `contracts/src/ReviewCoordinator.sol` | Current local implementation; latest unpublished work disclosed |
| Reviewer principal, collateral and creator compensation ledgers | `contracts/src/ReviewerStaking.sol`, particularly `stake`, `settleLock` and `claimSlashCredit` | Settlement credits do not imply an immediate external payout |
| Bounded retry, terminal failure and strict timeout boundary | Escrow rejection/evidence logic; Coordinator deadline logic; `docs/PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_2026-10-11.md` | Attempt #2 accepted; timeout #2 not presented as executed |
| Evidence hashes and public IPFS readback | Escrow/Coordinator evidence fields; `frontend/scripts/verify-phase2-evidence.ts`; `docs/PHASE3_D2M_ATTEMPT2_ACCEPTREVIEW_PREFLIGHT_2026-10-11.md` | Hash integrity does not establish evidence quality or permanence |
| Recorded Sepolia acceptance; final Phase 3 gate pending | `docs/PHASE3_WAITING_WINDOW_PREPARATION_2026-10-11.md`; attempt #2 receipt report | Dated recorded state, not a new chain read in this portfolio task |
| Solidity 0.8.30 / Foundry | `contracts/foundry.toml`, `contracts/test/` | No mastery or external audit claim |
| React, TypeScript, Vite, Tailwind, viem, Bun | `frontend/package.json`, frontend wallet/RPC modules | Declared stack corroborated by source; no Wagmi claim |
| Event replay / SQLite indexer / historical snapshots | `frontend/src/indexer/`, `frontend/scripts/reindex-registry.ts`, `frontend/README.md` | Live rights read from chain; no root indexer service or required public API server |
| Unit/fuzz/invariant, frontend/indexer tests and CI | `contracts/test/`, frontend test files, `.github/workflows/ci.yml` | Suite existence and dated evidence; tests not rerun for documentation-only edits |
| Cloudflare-hosted demo reachable | `docs/PRODUCTION_RELEASE_ACCEPTANCE_2026-10-08.md` and HTTP 200 from the production URL during this audit | Reachability only; no full browser or wallet smoke test claimed |
| Gia Phả family views, search and admin separation | `src/App.tsx`, `src/domain/memberSearch.ts`, family/admin components | Public intro/auth routes; family-data routes require authentication locally |
| Gia Phả responsive UI | `src/index.css` breakpoints and application components | Implementation evidence, not a new visual QA pass |
| Supabase authentication/data, RLS and private photo signed URLs | `src/context/AuthContext.tsx`, `src/services/supabaseFamilyService.ts`, `src/services/supabaseStorageService.ts`, `supabase/schema.sql` | Policy implementation does not establish an independent security audit |
| Gia Phả Node prerequisite and commands | `package.json`: Node >=22.12.0 and existing scripts | Existing Vietnamese setup preserved |
| Coffee HTML/JS/TS/viem and local contract interactions | `index.html`, `index-js.js`, `index-ts.ts`, `package.json`, `fundme-anvil.json` | Course-derived; default entry point is JavaScript; not a polished production app |
| Cyfrin attribution | Original Coffee README and verified upstream repository links | Learning work, not claimed as original protocol design |

No education, employment, certification, user/revenue/funding, mainnet, contributor, performance or independent audit assertions were introduced. Skills are presented as demonstrated project tooling, not mastery. No phone, birth date, home address, email or wallet address was added to recruiter-facing content.

## External link observations

HTTP GET checks performed without signing, deployment or account mutation:

| Link | Result | Presentation decision |
|---|---|---|
| `https://github.com/tienmanh28` | 200 | Approved GitHub contact link |
| `https://trustlaunch.pages.dev` | 200, TrustLaunch page title | Reachable demo, with revision/acceptance caveat |
| `https://gia-pha-lake.vercel.app` | 404 | Remove from live-demo promotion; recommend later homepage metadata correction |
| `https://github.com/Cyfrin/html-ts-coffee-cu` | 200 | Preserve course attribution |
| `https://github.com/Cyfrin/foundry-fund-me-cu` | 200 | Preserve course attribution |
| Three owned repository links | Authenticated API confirms existence/private; unauthenticated HTTP GET returns 404 for each | Not accessible as public source links; draft explicitly discloses this |
| `https://github.com/tienmanh28/tienmanh28` | Authenticated API 404 | Profile README missing; no repository created |

The first browser-fetch tool could not fetch these sites; the HTTP observations above use a separate direct read-only GET. Do not confuse tool fetch limitations with actual site outages. Example configuration URLs in the retained Vietnamese setup are placeholders, not advertised live sites.

## Proposed profile and repository metadata — not applied

Headline: **Blockchain / Web3 Developer Intern candidate — Solidity, EVM and React/TypeScript**.

Bio: **Seeking Blockchain/Web3 Intern roles. Building Solidity and React/TypeScript projects with accounting tests and verifiable testnet workflows.**

| Repository | Proposed description | Proposed topics |
|---|---|---|
| TrustLaunch | Educational milestone funding protocol with escrow, staked reviews, verifiable evidence and Sepolia acceptance testing. | solidity, ethereum, web3, foundry, react, typescript, sepolia, ipfs |
| gia-pha | Vietnamese family-tree web application with React, Supabase authentication and admin management. | react, typescript, supabase, family-tree |
| html-ts-coffee-cu | Cyfrin-derived Web3 frontend practice with JavaScript/TypeScript, viem and local Anvil interactions. | javascript, typescript, viem, learning-project |

Proposed pin order: **TrustLaunch → gia-pha → html-ts-coffee-cu**. Private repositories do not provide public recruiter source access; evaluate publication separately before applying this plan. No need to fill six slots. Keep the private status unchanged until explicitly approved.

Clutter classification: TrustLaunch and Gia Phả **KEEP / review public-release readiness**; Coffee **KEEP as attributed learning work**, with optional later public release. None should be deleted or archived solely for appearance. No abandoned repository was identified. An optional Coffee name such as `web3-coffee-practice` could improve clarity; it is not required and was not applied. No repository rename is necessary for the draft.

## Recruiter scan simulation for the proposed content

- **10 seconds:** name, internship/fresher target, Solidity/EVM/React stack and TrustLaunch as the primary project.
- **30 seconds:** escrow/reviewer problem, a reachable frontend, explicit acceptance boundary and Web2/learning breadth; private-source limitation is visible.
- **2 minutes:** architecture diagram, separate accounting ledgers, test/evidence navigation and learning attribution. Current local work is distinguished from remote CI and deployment.

This is an editorial simulation, not recruiter feedback or measured hiring performance. The actual public profile remains unchanged.

## Editorial scorecard

Scores are subjective presentation ratings of the inspected material and proposed documentation, not skill or security certifications. The AFTER column assumes the draft is later approved and presented to a reviewer with source access; it is not a score for today's unchanged public profile.

| Dimension | Before /10 | Proposed /10 |
|---|---:|---:|
| First impression | 2 | 7 |
| Technical clarity | 3 | 8 |
| Credibility | 8 | 9 |
| Project depth | 7 | 8 |
| Recruiter scanability | 2 | 8 |
| Visual cleanliness | 5 | 8 |
| Role alignment | 2 | 9 |
| Evidence quality | 6 | 8 |
| Average | **4.4** | **8.1** |

Remaining weaknesses: no public source access/profile README, broken Gia Phả deployment, stale Vietnamese root README not yet reconciled, unpublished local implementation/evidence, pending final Phase 3 live acceptance and no dedicated privacy-reviewed product screenshot. One architecture diagram is included; existing evidence screenshots were not copied/promoted without reviewing their personal/wallet data. No decorative badges or misleading green CI badge was added for private/uncommitted work.

## Publication plan requiring explicit approval

1. Review these exact documentation diffs and the profile draft. Approve commits separately per repository; do not stage unrelated dirty work.
2. Decide whether and what to expose publicly. This needs a separate repository-wide data/security review; this task scanned only new recruiter-facing content, not every historical artifact. Do not flip private repositories to public automatically.
3. Approve creation of `tienmanh28/tienmanh28` as a public profile repository with only the approved root `README.md`. Copy the draft there, update its dated/private-access caveats to match the approved state, then commit/push only with explicit authorization. Do not initialize unrelated files or publish other projects.
4. Apply the proposed bio, descriptions, topics and pins only after approving those GitHub mutations. Correct the broken Gia Phả homepage only after identifying a valid destination.
5. Review public demo behavior, local/remote revision differences and one privacy-safe screenshot; finish the live acceptance gate separately. Do not change chain state for presentation.
6. Keep dated evidence intact. Use future messages such as `docs: clarify reviewer collateral accounting`, `test: cover deadline equality`, `fix: preserve recent invitations on pruned history`; do not rewrite history.

No commit/push, profile creation, visibility change, external metadata update, deployment change or blockchain transaction is authorized by the draft itself.

## Completed validation

- Six changed/new Markdown files checked: balanced fenced blocks, no trailing whitespace, and all 46 relative Markdown links resolve locally.
- Recruiter-facing old-username matches: zero. The 26 existing historical matches across the main and UI Recovery worktrees remain outside this edit set.
- Scoped credential-shape check: no matches in changed documents. No personal email, phone, birth date or wallet identity was added. This is not a security certification of the entire repository or historical artifact collection.
- Scoped `git diff --check`: PASS in all three edited repositories. Exact proposed patch saved separately at `/tmp/portfolio-readme-review-2026-10-11.patch` for review.
- Pre/post hashes match for non-README working diffs, refs/branches/tags, index entries, staged diffs, worktree registrations and local Git configuration in all inspected worktrees. Root identities remain unchanged. Existing unfinished application work is preserved.
- Application tests/builds were not rerun because the changes only affect documentation; no test success for this task's application revision is claimed.
- No commit, push, repository creation, visibility change, external metadata update, deployment or chain operation was performed.
