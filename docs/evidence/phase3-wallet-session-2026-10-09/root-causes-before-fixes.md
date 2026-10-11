# Root causes recorded before source fixes

Audit date: 2026-10-09. No live transactions or signatures. Findings below come from the saved pre-audit source; focused reproductions are added before changing implementation.

## F1 — P2: session change can be forgotten during escrow/creation preflight

`SepoliaGateway.execute` subscribes to provider/session changes only for `activate`. Other actions check the current signer before/after simulation, but an account/chain switch away and back during simulation restores matching current values without invalidating the earlier intent. `RegistryGateway.createProject` likewise checks current addresses/chain but has no session-change latch. Reviewer actions already have a hook generation predicate and do not share this omission. Event invalidation must cover all escrow/Registry actions and remain latched even after returning to the same account/network. This is a stale-intent issue, not proof a different account can silently sign: the existing final account/chain checks prevent that simpler case.

## F2 — P2: cached project display carries another account's metrics

`readCache.ts` keys an escrow snapshot by chain/token/escrow/deployment, not account, and serializes/restores the entire snapshot, including account, balance, allowance, contribution and refundClaimed. Fresh-action gates block writes, but a reload under another/disconnected wallet can initially display cached wallet-specific values. A project-global display cache must retain only public fields and clear account metrics on both write and legacy read.

## F3 — P2: account-only read can merge into a newer project block

`SepoliaEscrowPage.syncWallet` reads account fields at `snapshotRef.current.blockNumber`, then later does `setSnapshot(current => ({...current, ...values}))` without checking that `current.blockNumber` still matches that read. A concurrent full refresh can replace the public snapshot while the account read is pending, allowing old-block allowance/contribution/balance to be labeled as the new block. Capture the pinned snapshot and reject/retry the merge if its block/hash changed.

## F4 — P2: listener installation happens after asynchronous identity inspection

`OnchainWalletControl`, `SepoliaDashboardPage`, and create-page `WalletDiagnostics` install provider listeners only after `inspectSelectedWallet` has finished reading chain/accounts. A provider event between those reads and subscription is lost; a stale result may be displayed without a subsequent event. The create diagnostic also waits for a new inspection before clearing the old `onIdentity` value. Subscribe after provider selection but before identity reads; clear identity immediately on events and ignore cancelled results. Retain the selected provider across recovery to avoid silently selecting another injected wallet.

## F5 — P2: create form advertises readiness without a verified wallet/network

The “Kiểm tra và tạo dự án” button is disabled only for busy/submitted state. Disconnected, unresolved, wrong-chain and quarantined/other-wallet draft contexts still show an active write-flow button. The gateway preflight ultimately blocks the wrong signer/network, but the UI violates the unresolved-context readiness requirement. Disable the write-flow button until the diagnostic account/network and draft owner are verified. Keep raw authoring fields separately from signable transaction intent.

## F6 — P2: creation preflight/clear lacks session-bound intent identity

The create handler captures fields, but does not carry a session-valid predicate through metadata checks and Registry simulation. Draft cleanup after successful verification compares only field JSON; matching fields authored under a later account/session could be cleared by the old operation. Bind the preflight to wallet/chain/Registry/action/project and the current identity generation, reject changed sessions before proceeding, and clear only the matching stored draft owner/identity/fields. Existing raw drafts remain unsent authoring data and can be retained for explicit review.

## F7 — P2: asynchronous wallet dispatch after the final verification

Viem's `writeContract` performs additional asynchronous wallet work after the caller's final `verifySigner`/session check. A provider event during that work can invalidate the session, yet the eventual `eth_sendTransaction` forwarding has no final session predicate in the custom transport. This remains a stale-intent race even with the F1 latch. A targeted test emits accountsChanged away/back during this last wallet chain read. Guard signing-method forwarding synchronously at the selected-provider transport boundary; include existing reviewer generation predicates and the Registry/escrow latches. Reads must remain available and the fixed original account/chain/action must still be passed explicitly.
