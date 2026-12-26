#!/usr/bin/env python3
"""The v3 contracts are frozen: their compiled code must be the one pinned in deployments/v3-bytecode.json.

    forge build src/v3 && python3 script/v3/check_bytecode.py            # from contracts/, with FOUNDRY_PROFILE=v3
    python3 script/v3/check_bytecode.py --print                          # what the current build would pin

Even a comment or an import changes the metadata hash at the end of the code, so any edit in src/v3 is noticed.
initcode is without constructor arguments. runtime is the artifact with every immutable still zero: the deployed code
has the real values there, so blank those ranges before comparing with a chain.
"""
import json
import os
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
PINNED = ROOT / "deployments/v3-bytecode.json"
NAMES = ["ReviewerPool", "ReviewCoordinator", "AppealCourt", "MilestoneEscrow", "ProjectRegistry", "CredentialNFT"]


def keccak(code):
    # From stdin: the initcode is longer than one command line argument may be.
    cast = os.environ.get("CAST", "cast")
    return subprocess.run([cast, "keccak"], input=code, capture_output=True, text=True, check=True).stdout.strip()


def built(name):
    artifact = json.loads((ROOT / f"out-v3/{name}.sol/{name}.json").read_text())
    target = artifact["metadata"]["settings"]["compilationTarget"]
    if target != {f"src/v3/{name}.sol": name}:
        sys.exit(f"{name}: the artifact was built from {target}")
    entry = {}
    for kind, field in (("initcode", "bytecode"), ("runtime", "deployedBytecode")):
        code = artifact[field]["object"]
        if "_" in code:
            sys.exit(f"{name}: unlinked library in the {kind}")
        entry |= {f"{kind}Keccak256": keccak(code), f"{kind}Bytes": len(code) // 2 - 1}
    ranges = [r for places in artifact["deployedBytecode"].get("immutableReferences", {}).values() for r in places]
    return entry | {"immutableBytes": sum(r["length"] for r in ranges)}


def main():
    now = {name: built(name) for name in NAMES}
    if "--print" in sys.argv[1:]:
        print(json.dumps(now, indent=2))
        return
    pinned = json.loads(PINNED.read_text())["contracts"]
    wrong = [name for name in sorted(set(pinned) | set(now)) if pinned.get(name) != now.get(name)]
    for name in wrong:
        print(f"{name}: pinned {pinned.get(name)}\n{' ' * len(name)}  built  {now.get(name)}")
    if wrong:
        sys.exit("src/v3 is frozen. A change needs a decision of the Owner, a new review and a new pin.")
    print(f"{len(now)} contracts are exactly the pinned ones")


if __name__ == "__main__":
    main()
