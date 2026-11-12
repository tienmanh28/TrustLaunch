# Phase 6 final verification evidence — 2026-11-13

This directory contains small, non-sensitive summaries from the Codex takeover. Earlier readiness and checkpoint evidence remains unchanged in its original directories.

- `REGRESSION-SUMMARY.json`: 37-step CI-equivalent local regression, exact source HEAD/tree, versions, source stability, counts and SHA-256 of every raw log.
- `secret-scan.json`: targeted pattern scan of the new commit history, reviewed together with the diff. It is not an exhaustive detector.
- `preservation-audit.json`: ancestry of the required checkpoints and absence of contract/deployment/lab-source changes outside the authorized completion.
- `run_regression.py`: the runner used for this verification. It follows CI, then adds the Full-build lab suites, local credential browser suite and independent PoS checker. Existing Chromium/dependencies are prerequisites; it does not provision the browser.
- `REMOTE-OBSERVATION.json`: verified CI revision, run/jobs, Draft PR and skipped deployment identities; final documentation-head CI is recorded in the PR body.
- `SHA256SUMS`: integrity of the retained files in this directory, excluding this checksum file itself.

Raw evidence is retained, gitignored, in the Phase 6 worktree at `.verification/p6-codex-takeover-20261113/`. It includes the inherited diff, failing-before/passing-after regression, source manifest, full logs, browser machine results and a mobile dashboard screenshot. Cloudflare snapshots omit OAuth credentials and deployment environment variables. No raw credentials or private keys are committed.

Reproduce from the repository root, selecting a new output directory (the runner refuses to overwrite one):

```bash
python3 docs/evidence/phase6-final-2026-11-13/run_regression.py .verification/phase6-reproduction
```

On WSL, Chromium needs its system libraries; this run supplied the previously retained `LD_LIBRARY_PATH=/tmp/trustlaunch-p6-sig02/browser-libs`. CI installs browser system dependencies explicitly. Node/Bun/Foundry versions are pinned in CI; the local Python version is recorded without assuming it matches Ubuntu's unpinned Python.

The credential browser fixture deploys and issues only on a newly owned loopback Anvil instance, using unlocked test accounts. No public-chain transaction, hosted acceptance, deployment or Owner acceptance is produced by this runner.

Read the [final acceptance package](../../phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md) for the technical verdict, CI and release gates.
