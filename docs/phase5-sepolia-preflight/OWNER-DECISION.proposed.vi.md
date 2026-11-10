# P5-10 — Consolidated Owner decision record

Source contracts: `39781ebcc048ac84c2a64f0494ed6f9a993406d6`. Approval source: Owner **P5-10 Sepolia Acceptance Readiness master task**. Approval below covers **sandbox test configuration only**, never funding/signing/deployment, mainnet or production financial policy. Final manifest `ownerApproval` remains null; execution/signing remain false.

| # | Decision | Recorded status | Exact scope / remaining gate |
| --- | --- | --- | --- |
| 1 | Sandbox acceptance scope | APPROVED_TEST_CONFIGURATION_ONLY | Optional token/vesting/claim, dedicated voting asset/delegation, restricted Timelock/config, read-only API, dev-only UI. No escrow/treasury custody or production wallet site. P5-01 FULL PARTIAL persists. |
| 2 | Test allocations | APPROVED_TEST_CONFIGURATION_ONLY | P510 Test Project/CLM supply10000, fixed vesting1000 to immutable B; separate TESTVOTE1000 split D600/V400. D/B/V assignments and attestations are recorded in the ignored Owner packet; no addresses are published here. |
| 3 | Governance policy | APPROVED_TEST_CONFIGURATION_ONLY | Delay1 block,period20,threshold1TESTVOTE,quorum4%; minDelay3600s; one config.setDisplayPageSize20→30 action,value0,bounds1–100. No production policy approval. |
| 4 | Relative schedule | APPROVED_TEST_CONFIGURATION_ONLY | Fund cutoffT0+3h,start+4h,cliff+5h,end+8h,reconciliation+9h. T0 only after wallets/RPC/final manifest/budget/window approval. Exact UTC/ICT PENDING. |
| 5 | Wallet assignments | OWNER_ATTESTED_LOCAL_PACKET | D deployer/funder/proposer; B distinct immutable beneficiary; V distinct voter/keeper; K optional distinct keeper. Public addresses only; no keys/seed/export; no reuse of historical financial actors. |
| 6 | RPC candidates | APPROVED_READ_ONLY_CANDIDATES | PublicNode/Allnodes + Tenderly only; independent operators, no automatic substitution. Historical and fresh probes kept separate; no claim of cryptographic independence or permanent Alchemy outage. |
| 7 | Local origin candidate | APPROVED_DEV_TEST_CANDIDATE | http://127.0.0.1:4337 only; separate local readiness frontend/API; explicit MetaMask connect and prepared signing workflow OFF until separate Owner activation. No automatic wallet connect; wallet writes remain gated. PROD-REPUTATION-001 OPEN. |
| 8 | Gas and signing budget | PENDING |18tx plan; Anvil measurements/engineering envelopes/live fee snapshot distinguished. Exact unsigned payload estimates, per-tx/per-wallet/total caps and reserve require approval. No funding/spend authority. |
| 9 | Transaction procedure | PENDING_TRANSACTION_AUTHORIZATION | Final source/CI/manifest/roles/nonce/balance/fees→simulation→preview→individual Owner approval→wallet confirmation→receipt/log/state reconciliation. Unknown outcome STOP; no automatic retry. |

## Final address-only checklist

| Role | Address / uniqueness | Chain/session | Nonce / pending / balance | Ownership / test-only assets | Gas requirement |
| --- | --- | --- | --- | --- | --- |
| D deployer/funding source | PENDING, nonzero valid checksum, distinct B/V/K | PENDING11155111 | PENDING dual RPC latest/pending/pinned balance | PENDING Owner confirmation | Approved D gas ceiling + reserve |
| B immutable beneficiary | PENDING, distinct D/V/K | PENDING11155111 | PENDING | PENDING Owner confirmation |0ETH to receive permissionless claim; needs approved budget only if signing |
| V voter/default claim keeper | PENDING, distinct D/B/K | PENDING11155111 | PENDING | PENDING Owner confirmation | Approved V gas ceiling + reserve |
| K optional claim keeper | PENDING/unassigned | PENDING if assigned | PENDING if assigned | PENDING if assigned | Reassign keeper budget only after approval |
| Observer | No address/key needed | Dual RPC11155111 | N/A | No custody |0 on-chain gas |

Address formatting proves neither ownership nor absence of real financial assets. No address generated or borrowed. No nonce is reserved/consumed.

Still requires explicit Owner approval: actual wallets/ownership; final deployment manifest and immutable witnesses; exact UTC/ICT window; live gas ceilings and signing budget; Sepolia wallet-write enablement; every individual deployment/funding/lifecycle transaction. P509-03 LOW cross-tab/process coordination risk remains; review before wallet-write enablement. Sandbox scope approval does not silently approve this residual risk. No live transaction is authorized by this document or by a local/remote test PASS.


## Single pending Owner checkpoint

Open the development-only `http://127.0.0.1:4337` in the browser profile with MetaMask enabled, on the same trusted machine. Manually select Sepolia, click **Connect MetaMask**, choose an authorized public account and use **Use selected account for D/B/V**. Repeat account selection/reconnection as needed, then explicitly confirm each role plus ownership/control and test-only/no-real-assets custody before **Confirm public roles**. D receives600TESTVOTE; V400; B is the distinct immutable beneficiary. **Read nonce / balances (2 RPCs)** observes only the confirmed public addresses; it never funds or approves spending. No seed/private key/export or signature is requested by this account-selection step.

Tick all five confirmations after the last account switch/reconnection. Inline feedback names missing confirmations and reports **Public roles confirmed** only after verified local server acknowledgement. After a refresh, **Read readiness** restores already-saved public addresses for Owner review; confirmations remain unchecked and require Owner action. This never requests wallet permissions or grants signing/execution authority.

T0 remains null. The generator can prepare a candidate future window only after an Owner-proposed UTC anchor; generating timestamps never approves the window. Final manifest, actual deployed bindings, schedule, transaction/wallet/cumulative gas ceilings and per-transaction signing approvals remain separate gates. The UI currently cannot send/sign/fund; a prepared preview is not authority. After addresses are selected, independent nonce/pending/balance/fee reads and an exact step1 unsigned quote can be prepared before asking for any irreversible action.

## Prepared signing workflow — new review gate

The local Owner has already supplied/attested public D/B/V roles and funding evidence in the ignored checkpoint packet. Historical PENDING fields above remain a generic checklist, not a statement that those actions must be repeated. The packet for the exact new candidate supersedes stale nonce/gas/window proposals.

Code now prepares an OFF-by-default MetaMask workflow with one-shot durable handoff, actual receipt-derived bindings, timing/confirmation/nonce/cumulative-budget checks and final canonical evidence aggregation. Review [OWNER_SIGNING_WORKFLOW.vi.md](OWNER_SIGNING_WORKFLOW.vi.md). This source update is not approval to activate. Owner should review candidate/manifest, exact window/availability, gas/fee/wallet/total caps, confirmations and workflow activation together in one checkpoint; Codex completes the technical configuration afterward. Individual transactions remain separately confirmed in MetaMask. No private keys, autonomous signing, server broadcasts or production publication.
