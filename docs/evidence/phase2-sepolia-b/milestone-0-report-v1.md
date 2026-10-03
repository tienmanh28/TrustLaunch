# Project B milestone 1 report

Criterion: Publish the Phase 2 project B milestone 1 report.

As of 2026-09-28, Project B was created on Sepolia by Registry transaction 0x74c87adb0514979cd47142d3b21120065032bd0d1f2b5023111bed632b76e5b6 at block 11794357. Its project ID is 0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435 and its independent escrow is 0x4358D56F29aEDb5Ddb630669D830594E16d54F51.

The canonical project metadata file has 293 bytes and Keccak-256 0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd. Public Pinata and Filebase gateway readback returned the same bytes at the verification checkpoint. The browser Reload checkpoint showed the same project ID, escrow, metadata commitment, Funding state, zero contribution, and two Pending milestones allocated 300 and 700 mUSDC.

The Registry event index contained ProjectCreated at block 11794357. A fresh Sepolia one-shot SQLite replay yielded the same two project and two activity rows as the existing local projection. These observations support project discovery and initial escrow isolation. They do not establish hosted indexer availability, a financial contribution, completed work beyond this report, or final Phase 2 acceptance.

Repository evidence: docs/PHASE2_PROJECT_B_SEPOLIA_RECEIPT_2026-09-27.vi.md; docs/PHASE2_PROJECT_B_BROWSER_RELOAD_2026-09-28.vi.md; docs/PHASE2_IPFS_PUBLIC_CHECK_2026-09-27.vi.md.
