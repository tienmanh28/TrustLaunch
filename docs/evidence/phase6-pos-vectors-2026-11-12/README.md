# PoS golden vectors — provenance (P6-POS-01)

These files make the PoS lab fixtures reproducible without the original `/tmp` workspace.

| File | What it is |
|---|---|
| `generate_pos_vectors.py` | The exact generator used on 2026-11-12 to produce `frontend/src/features/lab/posModel.fixtures.ts`. Byte-identical to the original; its SHA-256 `747c9cf983426a2413e87616fdc244f18f6134672107a579bbb56719cad91872` is the `referenceScriptSha256` recorded inside the fixture. Python stdlib only; it never imports TypeScript or viem. |
| `independent_pos_check.py` | A second, read-only re-derivation written separately from the specification in `posModel.ts`. It reads the fixture literals and recomputes snapshots, intervals, draws, rejection traces, the 1024-round sequence and the cutoff mappings. |
| `independent_pos_check-2026-11-12.txt` | Its recorded output: 736 checks, 0 failures (Python 3.14.4, OpenSSL 3.5.5). |

The fixture header still names the original location `/tmp/trustlaunch-p6-pos01-20261112/generate_pos_vectors.py`. That comment was left unchanged on purpose: the fixture file's SHA-256 (`de3e16e9…`) is recorded in the P6-POS-01/02 evidence. This folder is the durable copy of that script.

## Reproduce

Read-only check (safe to run from the repository root):

```bash
python3 -I docs/evidence/phase6-pos-vectors-2026-11-12/independent_pos_check.py frontend/src/features/lab/posModel.fixtures.ts
```

**Do not run `generate_pos_vectors.py` in place.** Its `OUT` and `FIXTURE` constants are absolute paths from the original workspace, and it overwrites the fixture file. To regenerate, copy it to a scratch directory, point both constants at scratch paths, run it, and compare the output with the committed fixture.

This is the lab's educational weighted-selection convention, not Ethereum Beacon Chain consensus.
