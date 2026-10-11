D2 metadata v2 is the only canonical payload candidate. Its filename is artifact revision 2; the preserved `version: 1` is the compatible metadata schema version.

Exact UTF-8 bytes (no BOM or newline): `d2-metadata-v2.json`. The manifest records byte length, SHA256, keccak256, JSON text, and exact hexadecimal bytes. Public readback bytes and the HTTP verification record are retained separately.

Canonical ProjectInput: `d2-project-input.canonical.json`. Unsigned createProject calldata: `d2-calldata.unsigned.json`. Reviewer budget is an expectation of 20 mUSDC / 20000000 raw; it is not a createProject ABI field. Fresh Sepolia preflight remains to be performed.

V1 is HISTORICAL DRAFT / SUPERSEDED. Its file is unchanged and its original hashes are retained in `d2-metadata-v1.historical.json`. Original preparation records are preserved in `history-v1-draft/`; local-only input/calldata are superseded. Do not publish v1 or run the historical `r5-d2-offline.ts` preparation script for canonical use.

This task made one successful off-chain upload. No signatures, broadcasts, blockchain writes, or D2 creation occurred.
