# Wallet connection reconciliation — 08/10/2026

WALLET CONNECTION RECONCILIATION: PASS (automated regression and simulated-provider browser checks). Real Coc Coc + MetaMask verification is unavailable in this environment.

## Root cause

Connection entry points used independent state and guards. My Projects did not set a connection guard, Reviewer waited only eight seconds, and Create/Project detail used the 120-second reconnect helper. A timeout stops the UI's wait but cannot cancel a MetaMask permission request. A later click or route change could therefore call eth_requestAccounts again while MetaMask was still processing permission for the same origin. MetaMask can report this as wallet_requestPermissions pending even though this application's code calls eth_requestAccounts; no explicit wallet_requestPermissions call was found.

The onchain header previously hid the demo wallet control and had no real wallet control. Account authorization was also inferred from error strings in My Projects; its connection failures disappeared into a generic update error.

## Files changed for this task

- frontend/src/blockchain/walletConnectionState.ts (new)
- frontend/src/blockchain/walletReconnect.ts
- frontend/src/blockchain/walletReconnect.test.ts
- frontend/src/blockchain/walletProvider.ts
- frontend/src/features/wallet/OnchainWalletControl.tsx (new)
- frontend/src/components/layout/Header.tsx
- frontend/src/features/reviewer/useReviewerAccount.ts
- frontend/src/pages/SepoliaDashboardPage/SepoliaDashboardPage.tsx
- frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx
- frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.test.tsx
- frontend/src/pages/SepoliaReviewerPage/SepoliaReviewerPage.test.tsx
- frontend/src/pages/SepoliaEscrowPage/SepoliaEscrowPage.tsx
- frontend/src/pages/SepoliaEscrowPage/WalletRecoveryControls.tsx
- frontend/src/visual-fidelity.css
- frontend/scripts/wallet-reconciliation-browser.cjs (new)
- This report and docs/evidence/wallet-reconciliation-2026-10-08/*

The workspace contained substantial existing changes before this task. The list above describes this task's additions; a full git diff includes unrelated prior work.

## Connection flow fix

All explicit onchain connection paths now use reconnectWallet: header, My Projects, Reviewer, Create and project detail (via SepoliaGateway.connect). One tab-wide lock is acquired before provider discovery. The selected provider receives one eth_requestAccounts call with no wrapper retries. eth_accounts and eth_chainId verify the returned account and network. Initial loading and reload use passive reads and never prompt for permissions.

The lock survives route unmounts and UI timeouts. It is released when the actual provider request settles, independently of whether the originating component still exists. Late approval emits a shared session event, so mounted routes and the header refresh their passive wallet state. EIP-6963 discovery remains MetaMask-preferred and deduplicates provider instances; provider transport connectivity is displayed separately from account authorization.

Create submission now reads authorized accounts passively instead of requesting permission as a side effect of submission. Its existing transaction confirmation and payload construction remain in place.

## Pending request handling

Concurrent calls fail before sending another provider request. A provider -32002 response records an externally pending request and prevents subsequent connection calls. After handling the existing MetaMask dialog, users can explicitly use Đọc lại ví (header or Create) or Cập nhật dự án của tôi to allow recovery. No cancellation API is assumed. Reload loses in-memory request tracking, but makes only passive reads; if a later explicit connect encounters the old extension request, -32002 establishes the pending guard again.

Local disconnect hides account authorization across routes without revoking extension permissions. Reload can restore an account still authorized in MetaMask. Transport disconnect events clear usable account state; connect/accountsChanged events permit fresh reads. Account and chain changes continue to invalidate account-specific project and Reviewer reads.

## Error message improvements

Pending: “MetaMask đang có yêu cầu kết nối chờ xử lý. Mở tiện ích MetaMask để chấp thuận hoặc hủy yêu cầu đó, rồi bấm Đọc lại ví. Không cần bấm kết nối thêm.”

Rejection: “Bạn đã từ chối kết nối ví. Khi sẵn sàng, bấm Kết nối ví và chấp thuận trong MetaMask.”

Timeout: explain that the request remains pending and instruct users to inspect MetaMask before reading again.

Missing provider: instruct users to enable MetaMask and reload. A detected provider without an authorized account is described as awaiting account permission, never as requiring wallet installation.

Wrong network: My Projects gives a concrete Sepolia recovery step; Create retains its explicit network switch. Connection failures in Guided Mode use Vietnamese recovery copy. Raw connection diagnostics remain available in Advanced Mode in Create, Reviewer, header and project detail.

## My Projects / Reviewer / Create

My Projects retains its disconnected card on permission errors, adds connection busy state, and refreshes after approval. Wrong chain clears live portfolio values.

Reviewer uses the same 120-second reconnect coordinator rather than an independent eight-second request. Account switching invalidates the previous snapshot before reading the new account. Existing Reviewer role/action validation remains unchanged.

Create retains draft fields on pending, rejection and transport failures. Connection requests are explicit. Wallet checks and submission account checks are passive; no account authorization means submission stops before transaction construction proceeds.

## Test results

- Frontend: 54 files, 539 tests passed, including original exact MetaMask error, concurrent calls before discovery resolves, external pending guard/recovery, timeout lock retention and late settlement.
- Indexer: 7 tests passed; metadataStore regression coverage also runs in the frontend suite.
- TypeScript/lint: bun run lint passed (this repository's lint command is tsc --noEmit; no separate ESLint script is configured).
- Production build: passed; existing large-chunk advisory remains.
- Local browser at http://127.0.0.1:3020: 13 checks passed with Chromium and a simulated EIP-6963 MetaMask provider. Checks cover pending error translation, rejection recovery, rapid clicks/route changes, project detail pending-state persistence, Creator approval, Reviewer B account switching, Create account synchronization, wrong network, local disconnect, passive reload, allowed wallet methods, and Glass Blue cards/mobile overflow.
- Real Creator and Reviewer B MetaMask sessions: not tested. Those addresses were used only in the simulated provider; component/gateway suites use controlled fixtures. These results do not establish live portfolio balances or real extension confirmation behavior.

## Secondary visual cleanup

Business Research cards, metrics, hero and notice surfaces use Glass Blue tokens. Headings and KPI values use dark ink; cards retain their content/source links. Desktop and 375px screenshots are saved in the evidence folder. Browser checks confirm no horizontal overflow at 375px.

## Known limitations

Coc Coc is not installed/available, and the Chromium checks use a simulated provider rather than the MetaMask extension. Manual verification of real extension approval/rejection and real Creator/Reviewer B sessions remains necessary. Tracking is per tab; browser tabs cannot cancel another tab's wallet dialog. External pending recovery requires the user to handle the MetaMask dialog before explicitly reading again.

No contracts, deployed addresses, economics, escrow/funding logic, protocol permissions or transaction payloads were changed by this task. No deployment was performed.

STATE-CHANGING TX: 0
WALLET SIGNATURES: 0
PRODUCTION DEPLOYMENTS: 0
