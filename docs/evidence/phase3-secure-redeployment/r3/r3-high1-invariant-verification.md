# R3 — HIGH-1 architecture and local regression

Source checkpoint: `a5e7f7c043323d7757306da52d6c8a6842125706`.
Fresh build: isolated `git archive HEAD contracts` under `/tmp/trustlaunch-r3-frozen`; Forge 0.8.30 / Prague / optimizer 200. No worktree contract or frontend edits. See `build.txt`, `regression-tests.txt`, source SHA-256 and immutable substitutions in `r3-live-bytecode.json`.

## Exact invariant and trust boundary

For an escrow created by NEW Registry **with immutable reviewer = NEW canonical Coordinator**, Funding → Active requires both `totalContributed == fundingGoal` and `NEW Coordinator.isEnrolledEscrow(escrow) == true`.

1. `ProjectRegistry.createProject` (`contracts/src/ProjectRegistry.sol:77`) embeds and executes `new MilestoneEscrow`. Exact deployed Registry runtime contains the freshly compiled remediated escrow creation bytecode; direct factory has no proxy, implementation pointer, setter, owner or upgrade path.
2. Escrow constructor (`MilestoneEscrow.sol:148`) reads reviewer `registry()` by STATICCALL; requires that Registry equal constructor caller and have code, then checks reviewer `token()` equals escrow funding token. It freezes `reviewer` and `enrollmentRegistry` as immutables.
3. Creator calls `ReviewCoordinator.registerProject` (`ReviewCoordinator.sol:213`). Registry identity must exist; caller must be creator; duplicate registration rejected. `_identity` checks Registry reverse mapping, escrow creator, reviewer == this Coordinator, token binding. Escrow must be Funding, first milestone Pending, no prior attempt; review/retry periods must each be 172800 seconds.
4. Budget is `2 * milestoneCount * 10e6`. Coordinator records accounting, transfers exactly that budget from creator and checks exact received balance. Only then does it write `isEnrolledEscrow[identity.escrow] = true` (`ReviewCoordinator.sol:238`). Revert rolls back accounting, transfer and acknowledgement atomically. There is no public acknowledgement setter or escrow acknowledgement callback.
5. `MilestoneEscrow.activateProject` (`MilestoneEscrow.sol:227`) is permissionless, checks Funding/full funding, then queries its immutable reviewer for its own address. False/malformed/missing/reverting response fails closed. Only after those checks does the unique assignment to Active occur (`MilestoneEscrow.sol:240`).

Direct callers, stale frontend activation calldata and malicious frontend activation calldata cannot bypass this guard on a canonical-bound escrow. Another escrow's acknowledgement does not help. Random callers cannot register on behalf of the creator. A wrong Coordinator cannot alter the canonical Coordinator's mapping; its `_identity` also rejects an escrow whose reviewer is another Coordinator. Wrong Registry/token bindings reject creation. Duplicate enrollment reverts `AlreadyRegistered`.

**Scope limit:** the Registry deliberately accepts legacy EOA/contract reviewers without the Coordinator API. Those escrows have `enrollmentRegistry == address(0)` and retain Phase 2 behavior. The Registry does not enforce a canonical reviewer allowlist, and a malicious contract implementing the API can lie about its own enrollment. Therefore this is not a universal claim about every escrow from the new Registry or arbitrary reviewer input. A malicious frontend that substitutes a legacy/custom reviewer creates a different trust configuration; future local frontend/D2 verification must read back `reviewer == NEW Coordinator` and `enrollmentRegistry == NEW Registry`. No D2 exists in R3, so that project-specific acceptance remains pending.

## Fresh local adversarial regression

Full isolated checkpoint suite: **129 passed, 0 failed, 0 skipped; 12 suites**. Exact output in `regression-tests.txt`. Tests include fuzzing and invariants; all executions local, no fork RPC or broadcast.

| Requirement | Exact passing test |
|---|---|
| Funded, unenrolled activation reverts; failed budget transfer leaves no acknowledgement; duplicate registration rejects; funded + enrolled activates | `testAtomicRegistrationFailureAndActivationRequiresEnrollment` |
| Enrolled, unfunded activation rejects; funding and enrollment do not autoactivate | `testEnrollmentAndFundingRemainSeparateFromActivation` |
| Raw direct activation cannot borrow another acknowledgement | `testRawActivationCannotBorrowAnotherEscrowsAcknowledgement` |
| Random caller cannot acknowledge | `testThirdPartyCannotAcknowledgeEnrollment` |
| Wrong Coordinator/escrow reviewer cannot enroll | `testWrongEscrowReviewerCannotEnroll` |
| Coordinator from another Registry rejected | `testCoordinatorBoundToAnotherRegistryCannotCreate` |
| Wrong token rejected | `testCoordinatorWithWrongTokenRejected` |
| Missing enrollment API fails closed | `testOldCoordinatorWithoutProofFailsClosed` |
| Phase 2 EOA reviewer activates without enrollment | `testLegacyEOAActivationNeedsNoEnrollment` |
| Legacy contract reviewer activates without enrollment | `testLegacyContractReviewerWithoutCoordinatorAPIRetainsActivation` |

No separate acknowledgement transaction exists in this design. Wrong Coordinator resistance is established through immutable target selection, absence of a setter, `_identity` source checks and the wrong-reviewer regression, rather than an invented acknowledgement API test.

## Evidence limits

R3 proves architecture, fresh artifact equality, live immutable bindings and initial state; it does not establish public end-to-end acceptance without creating a project. Constructor child creation is established by exact initcode, single `new ReviewerStaking`, CREATE nonce/address, live runtime and getters. No transaction trace/state-diff is claimed. Full-system audit remains BLOCKED; production HIGH-2 and remaining MEDIUM findings remain open.
