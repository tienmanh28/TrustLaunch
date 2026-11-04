# Recruiter demo guide

Allow about five minutes. Use the local production preview in [README.md](./README.md#local-setup) to inspect this candidate; hosting may serve an older revision. No wallet, ETH, token or transaction is required.

## 1. Overview — `/`

Read the milestone-funding explanation, use navigation and switch themes. Demo Mode's simulated address/balance is not a real wallet connection or on-chain balance.

## 2. Browse — `/explore`

Open a simulated project and inspect its read-only description, illustrative amounts and milestones. Public Demo detail has no funding/voting/wallet controls. Catalog data and localStorage are simulations, not blockchain execution.

## 3. Historical walkthrough — `/demo/journey`

Follow Project B through funding, evidence, review, finalization and Creator withdrawal. Expand receipt details and inspect explorer links. Approval, finalization and withdrawal are separate transitions.

The journey is dated history, not current balances. Its refund example is explicitly hypothetical and did not occur in Project B. Released amounts are excluded from the refund pool; a full refund is not guaranteed.

## Inspect Sepolia without a wallet

Choose **“Xem dự án Sepolia · chỉ đọc”** from the journey, or open:

```text
/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy
```

| Identity | Expected value |
|---|---|
| Network | Ethereum Sepolia, chain ID 11155111 |
| Registry | `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| Project B escrow | `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` |
| Token | MockUSDC, 6 decimals; no monetary value |

This dedicated legacy view has no funding, review, payout or refund forms. It reads Registry identity and escrow getters through the public read-only transport at a common block. Its notice must identify a **live block** before describing the shown state as live. Expand **“Thông tin kỹ thuật”** to see full addresses, then compare identities with the [Registry manifest](./contracts/deployments/sepolia/registry-manifest.json) and the journey's explorer links.

If RPC fails, the view may show an integrity-pinned **historical snapshot** or an unavailable notice. Neither is current-state proof. Retry later; do not fabricate data, connect a wallet or transact to make the demo succeed.

Portfolio Public has no wallet connection controls or transaction navigation. Header, Sidebar, Footer, breadcrumbs and error recovery stay within its allowlist. Direct URLs to create/reviewer/dashboard/funding/claim pages render a blocked-page message without mounting the Full DApp page. The legacy view is limited to the exact Project B identity and `registry=legacy`; missing, active or duplicate Registry selectors are blocked.

Allowed routes: `/`, `/explore`, `/demo/journey`, read-only Demo information at `/projects/:projectId`, `/research`, `/research/:caseId`, the exact legacy Project B link above, and the Project B evidence viewer with its approved URI/hash. Other routes are blocked. Changing URL parameters or localStorage cannot activate Full DApp mode.

An already-authorized wallet does not change the presentation or trigger provider reads/prompts. The separate Full DApp artifact retains the original workflows for local regression, not this public walkthrough.

## 4. Technical review

Use [EVIDENCE_INDEX.md](./EVIDENCE_INDEX.md) for CI, Foundry/frontend/browser checks, manifests and dated receipts. Fixture tests are not actual Owner-wallet acceptance; one receipt does not establish all scenarios. Phase 1–2 have historical acceptance; original Phase 3 and Phase 4 remain PARTIAL. Recovery is stopped and excluded.

## Safety

Do not connect a wallet, approve allowances, sign or broadcast during this demo. **PROD-REPUTATION-001 remains OPEN:** the reported MetaMask domain warning has no verified resolution. Do not disable wallet protection; this no-wallet walkthrough does not resolve it.

The candidate is not published or hosted-accepted. Source access follows existing repository permissions; visibility is unchanged.
