# Phase 6 local readiness evidence — 2026-11-13

Curated, non-sensitive summaries of the 2026-11-13 final regression and evidence backup. Raw logs, browser JSON, screenshots and Chromium libraries stay outside Git in `~/trustlaunch-evidence/` (two verified copies; see `../../phase6-owner-review-2026-11-13/P6_EVIDENCE_PRESERVATION_REPORT.md`).

| File | Content |
|---|---|
| `REGRESSION-SUMMARY.json` | 36 steps, exit codes, durations and test counts |
| `regression-summary.tsv`, `regression-environment.txt` | Raw step list; HEAD/tree and tool versions |
| `run_final_regression.sh`, `full-lab-browser.config.mts` | Exact commands used (CI order plus Full-build lab suites) |
| `build-artifacts-sha256.txt` | SHA-256 of the 130 rebuilt `dist`/`dist-full` files (identical to the P6-POS-02 record) |
| `pos-checkpoint-audit-2026-11-12.json` | 17-check audit after the two PoS commits |
| `evidence-backup-report.json` | Inventory, manifest checks and copy verification of the `/tmp` evidence |

These are **local** results on source tree `7770b7ca` (HEAD `51f311fa`). They are not GitHub CI results.
