#!/usr/bin/env python3
"""Ask real Sepolia nodes what the five v3 deployment transactions would cost. Reads only: nothing is signed or sent.

    FOUNDRY_PROFILE=v3 forge build
    python3 script/v3/check_deploy_gas.py                 # from contracts/

The code of the token and of the VRF wrapper must be the one pinned in deployments/v3-dependencies.json.

The deployer's real address and pending nonce are used, so every constructor argument is the one a real deployment
would have. Transactions 2 to 5 depend on contracts that are not there yet. For those the script first asks the node
to run the earlier creation with eth_call, takes the runtime code it returns, and places it at the predicted address
with a state override. ProjectRegistry reverts unless all bindings are right, so its success also proves the order,
the predicted addresses and the arguments.

Limits: the overridden contracts have empty storage (no constructor of v3 reads storage of another one), the
transactions are measured one by one on the latest block, and gas rules can change before the deployment.
"""
import json
import pathlib
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

CONTRACTS = pathlib.Path(__file__).resolve().parents[2]
CHAIN = json.loads((CONTRACTS / "deployments/chains.json").read_text())["chains"]["11155111"]
PINS = json.loads((CONTRACTS / "deployments/v3-dependencies.json").read_text())
WRAPPER = PINS["vrfWrapper"]
RPCS = CHAIN["rpcs"][:2]
TX_CAP = 1 << 24          # EIP-7825; under EIP-8037 it covers execution gas only
BAD_BINDING = "0x740e72c2"      # selector of IProjectRegistry.BadBinding()
MAX_INITCODE = 49_152
MAX_RUNTIME = 24_576
HEADROOM = (13, 10)       # gas limit = estimate x 1.3


def rpc(url, method, params):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    request = urllib.request.Request(url, body, {"content-type": "application/json", "user-agent": "curl/8"})
    with urllib.request.urlopen(request, timeout=60) as response:
        answer = json.load(response)
    if "error" in answer:
        raise RuntimeError(f"{method}: {answer['error']}")
    return answer["result"]


def creation_code(name):
    path = CONTRACTS / f"out-v3/{name}.sol/{name}.json"
    if not path.exists():
        sys.exit(f"missing {path}: run FOUNDRY_PROFILE=v3 forge build first")
    return json.loads(path.read_text())["bytecode"]["object"]


def address_at(deployer, nonce):
    out = subprocess.run(["cast", "compute-address", deployer, "--nonce", str(nonce)], capture_output=True, text=True, check=True)
    return out.stdout.split()[-1]


def keccak(data):
    return subprocess.run(["cast", "keccak"], input=data, capture_output=True, text=True, check=True).stdout.strip()


def initcode(name, *arguments):
    return creation_code(name) + "".join(a[2:].lower().rjust(64, "0") for a in arguments)


def measure(url, deployer, token):
    if int(rpc(url, "eth_chainId", []), 16) != PINS["chainId"]:
        raise RuntimeError("not the pinned chain")
    block = rpc(url, "eth_blockNumber", [])
    nonce = int(rpc(url, "eth_getTransactionCount", [deployer, "pending"]), 16)
    for target, pinned in ((token, PINS["fundingTokenCodeHash"]), (WRAPPER, PINS["vrfWrapperCodeHash"])):
        if keccak(rpc(url, "eth_getCode", [target, block])) != pinned:
            raise RuntimeError(f"the code at {target} is not the pinned one")
    pool, coordinator, court, registry, credential = (address_at(deployer, nonce + i) for i in range(5))
    steps = [
        ("ReviewerPool", pool, initcode("ReviewerPool", token, WRAPPER, coordinator, court)),
        ("ReviewCoordinator", coordinator, initcode("ReviewCoordinator", pool, registry, court)),
        ("AppealCourt", court, initcode("AppealCourt", pool, coordinator)),
        ("ProjectRegistry", registry, initcode("ProjectRegistry", token, WRAPPER, pool, coordinator, court)),
        ("CredentialNFT", credential, initcode("CredentialNFT", coordinator)),
    ]
    lines = [f"\n{url}\n  block {int(block, 16)}, deployer {deployer}, pending nonce {nonce}"]
    rows, placed = [], {}
    for i, (name, address, data) in enumerate(steps):
        overrides = {**placed, deployer: {"nonce": hex(nonce + i)}}
        call = {"from": deployer, "data": data}
        estimate = int(rpc(url, "eth_estimateGas", [call, block, overrides]), 16)
        limit = estimate * HEADROOM[0] // HEADROOM[1]
        runtime = rpc(url, "eth_call", [{**call, "gas": hex(limit)}, block, overrides])
        size, runtime_size = (len(data) - 2) // 2, (len(runtime) - 2) // 2
        if not 0 < runtime_size <= MAX_RUNTIME or size > MAX_INITCODE:
            raise RuntimeError(f"{name}: runtime {runtime_size}, initcode {size}")
        placed[address] = {"code": runtime}
        rows.append((name, estimate))
        lines.append(f"  {name:18} {address}  estimate {estimate:>11,}  limit {limit:>11,}  "
                     f"above 2^24: {'yes' if limit > TX_CAP else 'no '}  initcode {size:,}  runtime {runtime_size:,}")
    # A foreign transaction shifts the nonce: the registry would land on another address and must refuse to exist.
    # Nonce + 5 is the first one whose address is not already taken by the overrides above.
    shifted = {**placed, deployer: {"nonce": hex(nonce + 5)}}
    try:
        rpc(url, "eth_estimateGas", [{"from": deployer, "data": steps[3][2]}, block, shifted])
    except RuntimeError as error:
        if BAD_BINDING not in str(error):
            raise
        lines.append("  registry at a shifted nonce is refused with BadBinding()")
    else:
        raise RuntimeError("ProjectRegistry accepted a shifted nonce")
    lines.append(f"  total {sum(gas for _, gas in rows):,}")
    print("\n".join(lines))
    return nonce, rows


def main():
    deployer, token = CHAIN["roles"]["deployer"]["address"], PINS["fundingToken"]
    with ThreadPoolExecutor() as workers:
        results = list(workers.map(lambda url: measure(url, deployer, token), RPCS))
    if results[0] != results[1]:
        print("\nthe two providers disagree")
        return 1
    print("\nboth providers agree")
    return 0


if __name__ == "__main__":
    sys.exit(main())
