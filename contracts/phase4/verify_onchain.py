#!/usr/bin/env python3
"""Rebuild the Phase 4 contracts and compare them with the code running on Sepolia. Read-only: no key, no transaction.

solc hashes source paths and remappings into the last bytes of the bytecode. The contracts were built in
phase4/contracts beside contracts/, so this script recreates that layout before it builds.

    FORGE=/path/to/forge-1.8.4 python3 contracts/phase4/verify_onchain.py [--layout EMPTY_DIR]

--layout keeps the recreated folder and prints the Sourcify commands to run in it. Nothing is submitted.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
RPCS = ("https://ethereum-sepolia-rpc.publicnode.com", "https://sepolia.gateway.tenderly.co")
COORDINATOR = "0x6FF9916902d9b1009c9a06073568c46F3cD26454"
TARGETS = [  # contract, source path in the original layout, address
    ("ChallengeCoordinator", "src/ChallengeCoordinator.sol", COORDINATOR),
    ("ChallengeFactory", "src/ChallengeFactory.sol", "0x93f06e534e60e2111f007514CC285D5B322Da4Ef"),
    ("ReviewerStaking", "../../contracts/src/ReviewerStaking.sol", "0x584429e674BEd53f6ad5F20fe3691024D9f7D311"),
    ("ChallengeEscrow", "src/ChallengeEscrow.sol", "0x7E75C1282F75Aa91F20eB66C6078ea551033C2A0"),
    ("ChallengeEscrow", "src/ChallengeEscrow.sol", "0xD9E6566bac34a95782E1C7c01C42015F114ba89b"),
    ("ChallengeEscrow", "src/ChallengeEscrow.sol", "0x59c6e6C3325260d454947582168c043Ca89904d0"),
]
COORDINATOR_GETTER = "0x0a009097"  # coordinator()


def rpc(url, method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    request = urllib.request.Request(
        url, body, {"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        answer = json.load(response)
    if "result" not in answer:
        raise SystemExit(f"{url}: {answer}")
    return answer["result"]


def immutable_names(artifact_dir):
    """AST id -> variable name, for every state variable in the build."""
    names = {}

    def walk(node):
        if isinstance(node, dict):
            if node.get("nodeType") == "VariableDeclaration" and node.get("mutability") == "immutable":
                names[str(node["id"])] = node["name"]
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    for path in artifact_dir.glob("*.sol/*.json"):
        walk(json.loads(path.read_text()).get("ast"))
    return names


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--layout", type=Path)
    args = parser.parse_args()
    root = args.layout or Path(tempfile.mkdtemp(prefix="phase4-"))
    root = root.resolve()
    if root.exists() and any(root.iterdir()):
        raise SystemExit(f"{root} is not empty")
    project = root / "phase4/contracts"
    shutil.copytree(HERE / "src", project / "src")
    shutil.copytree(HERE / "deps/src", root / "contracts/src")
    shutil.copy(HERE / "foundry.original.toml", project / "foundry.toml")
    forge = os.environ.get("FORGE", "forge")
    version = subprocess.check_output([forge, "--version"], text=True).splitlines()[0]
    print(version)
    subprocess.run([forge, "build", "--ast", "--quiet"], cwd=project, check=True)

    names, ok = immutable_names(project / "out"), True
    for name, _, address in TARGETS:
        codes = [rpc(url, "eth_getCode", [address, "latest"]) for url in RPCS]
        if name != "ChallengeCoordinator":
            linked = {rpc(url, "eth_call", [{"to": address, "data": COORDINATOR_GETTER}, "latest"])[-40:].lower()
                      for url in RPCS}
            ok &= linked == {COORDINATOR[2:].lower()}
        live = bytearray.fromhex(codes[0][2:])
        built = json.loads((project / f"out/{name}.sol/{name}.json").read_text())["deployedBytecode"]
        local = bytearray.fromhex(built["object"][2:])
        values = {}
        for ref, places in built["immutableReferences"].items():
            for place in places:
                start, end = place["start"], place["start"] + place["length"]
                values.setdefault(names[ref], set()).add(live[start:end].hex())
                local[start:end] = live[start:end]
        # Every copy of one immutable must hold the same value, and all other bytes must be equal.
        same = codes[0] == codes[1] and local == live and all(len(v) == 1 for v in values.values())
        ok &= same
        print(f"{'MATCH' if same else 'DIFFERENT'} {name} {address} "
              f"{len(live)} bytes, sha256 {hashlib.sha256(live).hexdigest()}")
        for key, value in values.items():
            print(f"    immutable {key} = 0x{value.pop().lstrip('0') or '0'}")
    if args.layout:
        print(f"\nSourcify, run in {project}:")
        for name, source, address in TARGETS:
            print(f"  {forge} verify-contract --chain sepolia --verifier sourcify {address} {source}:{name}")
    else:
        shutil.rmtree(root)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
