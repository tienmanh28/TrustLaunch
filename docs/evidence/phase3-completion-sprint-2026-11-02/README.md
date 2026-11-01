# Phase 3 sprint evidence — curated commit scope

These files retain the successful local validation and exact archived-scope evidence from the 02/11/2026 sprint. The original eight evidence-tool tests passed then; final review adds one archive-snapshot regression, with **9/9 PASS** recorded in `../phase3-final-freeze-2026-11-02/`.

Original G1 and G7 remain **BLOCKED**. Revised-scope acceptance applies only to the exact artifact and exceptions bound to existing Owner approval; no approval, provenance or new authority is created here.

The full historical archive and Owner-source inputs remain outside this checkout. Use `docs/PHASE3_EVIDENCE_INDEX.json` with an explicit evidence root. CI tests use synthetic fixtures and need no external archive, RPC or credential.

Raw first-launch browser failures/traces, old formatter diagnostics, duplicate intermediate verification outputs, verbose API fixture output, local email-thread metadata, full Phase 4 isolation inventory and the initial patch/diff inventory are preserved on disk but excluded from Git by a directory-specific allowlist. They are not deleted or rewritten. `VALIDATION-SUMMARY.json` is the historical full command record; some detailed raw log paths intentionally remain local. The API validation result and reproduction command remain in that record.

The final commit allowlist, reviewed file hashes, secret scan and read-only Phase 4 preservation result are in the final-freeze folder. Use its commit plan instead of the historical sprint patch as the current proposed diff.
