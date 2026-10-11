# D2 evidence index

`00-preparation/` contains preparation and published metadata evidence; `01-create/` contains D2-A creation evidence; `02-budget-approval/` contains D2-B fresh allowance readback and unsigned approval simulation/signing preparation. D2-B has no public approval transaction or signature. Files named `local-only` must never be submitted.

Gate directories (`01-create` and `02-budget-approval` now contain evidence; later gates remain future):

- `01-create/`
- `02-budget-approval/`
- `03-enrollment/`
- `04-funding/`
- `05-activation/`
- `06-reviewer-staking/`
- `07-proposal/`
- `08-acceptance/`
- `09-evidence/`
- `10-decision/`
- `11-timeout-retry/`
- `12-finalization/`
- `13-claims/`

Directory numbering is a filing scheme. Protocol execution requires evidence submission before proposal and acceptance. See [Vietnamese plan](../../../PHASE3_D2_ACCEPTANCE_PLAN.vi.md).

Reproduce offline payload: `cd frontend && bun scripts/r5-d2-offline.ts`.
Reproduce isolated EVM: `cd contracts && forge test --match-contract D2OfflinePreparationTest -vv`.
Recorded R4 pinned count0 proves unused slug at block11852614 only; no new RPC collection was performed in R5. Fresh Sepolia reads and simulations remain future gates.
