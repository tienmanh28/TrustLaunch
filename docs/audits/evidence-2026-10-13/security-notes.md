# Security source review — 2026-10-13

Audit only: inspected contract sources, existing security/invariant tests, frontend transaction/evidence boundaries, CI and deployment source. No source fixes, key/config-secret reads, deployment, RPC mutation or transaction. Findings below are static evidence; tests were inventoried, not rerun by this reviewer. Root audit may supply execution evidence separately. This is not a comprehensive independent smart-contract audit.

## Findings

### SEC-01 — Legacy/custom review period can truncate a deadline (P2, confirmed static; live impact unverified)

- Anchors: `contracts/src/MilestoneEscrow.sol:139`, `:273`, `:389`; `contracts/src/ProjectRegistry.sol:98`; `frontend/src/blockchain/registry.ts:69`.
- Constructor and frontend term validation allow every nonzero period up to uint64.max. Registry forwards those values unchanged. Explicit `uint64(block.timestamp + reviewPeriod)` and retry equivalent discard high bits. Example at timestamp T>1 with period 2^64−1: stored review deadline becomes T−1. Approval then fails `DeadlinePassed`, while public timeout immediately becomes callable. This is arithmetic proof, no live invocation.
- Preconditions: creator chooses extreme custom/legacy terms; contributors fund that specific project. This does not let an outsider mutate existing immutable periods or steal someone else's contribution. Immediate timeout/refundable behavior harms liveness and renders stated period misleading.
- Canonical Coordinator path is excluded: fixed 48-hour periods enforced by `ReviewCoordinator.sol:227`, and epoch guard `:486`. Standard frontend defaults are 172800/259200 seconds. No affected deployed immutable terms verified here; do not label active deployment compromised.
- Proposed mitigation, approval required: reject unsupported upper bounds and check timestamp addition before casts; mirror limits in term UI. Regression risk: rejects formerly permitted configurations; immutable deployed contracts require separate migration decisions. Suggested boundary tests max−T, max−T+1 for both review and retry, plus canonical enrollment path.

### SEC-02 — Independent identity is not enforced by address exclusion (P2 design/trust risk, confirmed)

- Anchors: `contracts/src/MilestoneEscrow.sol:138`, `contracts/src/ReviewCoordinator.sol:467`, `contracts/src/ReviewerStaking.sol:195`, `contracts/src/mocks/MockUSDC.sol:61`.
- Different addresses can be controlled by the same creator; creator proposes reviewer and reviewer approves/rejects. Stake slash penalizes timeout, not dishonest approvals. Test-token faucet cap is per address and is not Sybil-resistant.
- Preconditions: malicious creator controls a second wallet and fulfills collateral requirements, and contributors treat reviewer approval as proof of quality. No access-control/reentrancy exploit established. Current Mock USDC has no real monetary value; production economic assurances must not be inferred.
- Proposed mitigation: explain trust assumptions accurately; independent assignment/identity/governance would be a separately approved protocol change. Regression risk high for protocol changes; copy clarification low.

### SEC-03 — Public-runtime check is narrower than a general secret scanner (P2 verification gap, confirmed)

- Anchor: `frontend/scripts/check-public-runtime.ts:8`.
- Existing check scans JS assets for local APIs, specific Pinata bindings and localhost provider, plus snapshot integrity/canonical addresses. It does not scan all public asset formats or general private-key/cloud credential patterns. PASS proves those targeted conditions, not absence of every secret.
- Preconditions: a secret is introduced through another public asset, literal or VITE variable; no leaked secret established in this review. Vite config keeps proxy targets server-side (`frontend/vite.config.ts:6`).
- Proposed mitigation: independently inventory public variables and scan complete distributable files with redacted outputs; maintain build allowlist for public env keys. Regression risk low if scanner is reporting-only; false positives must be classified.

### SEC-04 — Hosting CSP/security-header posture needs live verification (P3 hardening candidate, not confirmed vulnerability)

- No `frontend/public/_headers` found. This alone cannot establish absent headers: Cloudflare account/rules can supply them. Verify response headers read-only before declaring finding. Strict CSP must account for inline theme bootstrap, RPC and IPFS gateways; indiscriminate policy can break wallets or evidence retrieval. No XSS demonstrated.

## Positive controls and limitations

### SEC-05 — Two high advisory matches in tooling; public runtime exposure not established (P2)

- Root audit provided `dependency-audit.json` with sharp 0.35.4 / GHSA-wq5f-xc86-pv6w (patched >=0.35.5) and source-map-js 1.2.1 / GHSA-68fv-2mgg-jv7q (patched >=1.2.2), and verified primary advisories.
- Reachability inspected here: sharp enters through Wrangler→Miniflare (`frontend/bun.lock:580`, `:732`). No direct imports in application source/scripts found. Static Pages has no demonstrated image-processing runtime; attack would require malicious SVG reaching affected librsvg in tool/emulator image transformation. Normal browser rendering is not evidence of sharp invocation.
- source-map-js enters through PostCSS and @tailwindcss/node (`frontend/bun.lock:256`, `:620`); no browser application imports found. Crafted indexed sourcemap parsed by build tooling could cause denial of service; no visitor-triggered frontend parsing path demonstrated.
- Rank project remediation P2 toolchain maintenance, retain upstream high advisory labels separately. Threat boundary is developer/CI processing untrusted build inputs, not proven live site remote exploitation. Prefer compatible parent updates/minimum fixed versions under approval, lockfile integrity and build verification. No package edits or exploit payloads run. Residual transitive runtime reachability needs bundle/dependency tracing before absolute non-exposure claims.

- Escrow contribution/withdraw/refund uses nonReentrant; liabilities updated before payout, principal/refund ledgers avoid double claims. Remaining-pool final claimant gets rounding dust. No fund-conservation exploit identified statically (`MilestoneEscrow.sol:359`).
- Staking enforces coordinator-only locks, 100-token collateral, 4 concurrent slots, pending-withdraw exclusion and 48-hour wait; exact inbound/outbound deltas rollback unsupported token behavior (`ReviewerStaking.sol:111`, `:162`, `:186`, `:216`).
- Coordinator snapshots bind chain/deployment/project/escrow/milestone/attempt and evidence; fresh role/stake checks, reserved reward accounting, decision forwarding plus postconditions, one-time settlement, and timeout reconciliation are present. Collateral does not prove evidence quality.
- Existing tests include escrow conservation/release/refund invariants; staking custody/liability invariant; Coordinator conservation/consent/locks invariant; callback, false/no-return, bad delta, no-op transfer, overflow and rollback tests. Foundry configuration is fuzz 512 and invariants 256×64. No new test/source edits made.
- Frontend `reviewGateway.ts:88` verifies provider/account/network/session before and after fresh reads and simulation, then checks canonical receipt block. `transactions.ts:73` preserves confirmation-unknown hash instead of falsely marking success. Other gateway wrappers were sampled; not every UI action independently executed.
- Evidence loader accepts bounded 1 MB plain text/markdown/JSON, omits credentials/referrer, validates IPFS redirects and hashes original bytes (`evidenceViewer.ts:27`, `:69`). Unsafe URI protocols rejected by `resourceLink.ts`. No executable HTML rendering identified by source search.
- CI permissions are contents:read. Broadcast scripts read keys through Foundry only; this review inspected source without reading any key material or invoking broadcast.
- No conclusion about live bytecode matching these sources, RPC operator integrity, browser-extension compromise, or current external dependency advisories. These need separate evidence. Do not promote static review to production security certification.
