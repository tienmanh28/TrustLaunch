#!/usr/bin/env python3
"""Every v3 contract needs at least 95% branch coverage. Reads the lcov file of forge coverage.

    FOUNDRY_PROFILE=v3 forge coverage --report lcov --report-file cache-v3/lcov.info
    python3 test/v3/tools/check_coverage.py cache-v3/lcov.info
"""
import pathlib
import sys

MINIMUM = 95.0
CONTRACTS = {"ReviewerPool", "MilestoneEscrow", "ReviewCoordinator", "AppealCourt", "ProjectRegistry", "CredentialNFT"}


def main(path):
    seen, failed = set(), False
    for record in pathlib.Path(path).read_text().split("end_of_record"):
        lines = record.strip().splitlines()
        source = next((line[3:] for line in lines if line.startswith("SF:")), "")
        name = pathlib.PurePath(source).stem
        if not source.endswith(f"src/v3/{name}.sol") or name not in CONTRACTS:
            continue
        seen.add(name)
        branches = [line[5:].split(",") for line in lines if line.startswith("BRDA:")]
        missed = sorted({int(b[0]) for b in branches if b[3] in ("-", "0")})
        share = 100.0 * sum(b[3] not in ("-", "0") for b in branches) / len(branches) if branches else 0.0
        failed |= share < MINIMUM
        print(f"{name:18} branches {share:6.2f}%  ({len(branches)})" + (f"  missed at lines {missed}" if missed else ""))
    if seen != CONTRACTS:
        print("missing from the report:", ", ".join(sorted(CONTRACTS - seen)))
        failed = True
    return int(failed)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
