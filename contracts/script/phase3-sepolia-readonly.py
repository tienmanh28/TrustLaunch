"""Read-only, block-pinned preparation evidence. Requires Python 3 and cast; no keys.

Run from any directory: python3 contracts/script/phase3-sepolia-readonly.py
Only eth_chainId/getBlockByNumber/getCode/getBalance/getTransactionReceipt/eth_call.
RPC URL is never recorded, so provider credentials cannot enter evidence.
"""
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
URL = os.environ.get("SEPOLIA_RPC_URL", "https://ethereum-sepolia-rpc.publicnode.com")
OUT = Path(os.environ.get("PHASE3_BASELINE_OUTPUT", ROOT / "docs/evidence/phase3-sepolia/preparation/baseline.json"))
REGISTRY = "0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e"
TOKEN = "0xB6e887c91aEE5bF543545ccdF2Df717844ECd609"
WALLETS = {
    "deployer_creator": "0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce",
    "reviewer_a": "0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69",
    "reviewer_b_candidate": "0x87Dd4D01056B295dEAe4396d8A7603175361A270",
}


def rpc(method, params):
    payload = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
    result = json.loads(subprocess.check_output(
        ["curl", "--silent", "--show-error", "--fail", "--max-time", "20",
         "-H", "Content-Type: application/json", "--data-binary", "@-", URL],
        input=payload, text=True))
    if "error" in result:
        raise RuntimeError(f"{method}: RPC error {result['error'].get('code')}")
    return result["result"]


def calldata(signature, *args):
    return subprocess.check_output(["cast", "calldata", signature, *map(str, args)], text=True).strip()


def call(address, signature, *args):
    return rpc("eth_call", [{"to": address, "data": calldata(signature, *args)}, BLOCK])


def uint(address, signature, *args):
    return int(call(address, signature, *args), 16)


def verify_code(name, address, immutable_words):
    code = rpc("eth_getCode", [address, BLOCK]).lower().removeprefix("0x")
    artifact = json.loads((ROOT / f"contracts/out/{name}.sol/{name}.json").read_text())
    built = artifact["deployedBytecode"]["object"].lower().removeprefix("0x")
    if not code or len(code) != len(built):
        raise RuntimeError(f"{name}: bytecode length mismatch")
    masked = set()
    words = []
    for references in artifact["deployedBytecode"].get("immutableReferences", {}).values():
        observed = set()
        for ref in references:
            start, length = ref["start"] * 2, ref["length"] * 2
            if length != 64:
                raise RuntimeError("Unexpected immutable width")
            observed.add(code[start:start + length])
            masked.update(range(start, start + length))
        if len(observed) != 1:
            raise RuntimeError("Inconsistent immutable copies")
        words.extend(observed)
    if sorted(words) != sorted(immutable_words):
        raise RuntimeError(f"{name}: immutable mismatch")
    if any(a != b for i, (a, b) in enumerate(zip(code, built)) if i not in masked):
        raise RuntimeError(f"{name}: non-immutable bytecode mismatch")
    return {"address": address, "runtimeBytes": len(code) // 2,
        "runtimeMatchesArtifact": True, "immutableWords": words}


if int(rpc("eth_chainId", []), 16) != 11155111:
    raise RuntimeError("Wrong chain")
head = rpc("eth_getBlockByNumber", ["latest", False])
BLOCK = head["number"]
timestamp = int(head["timestamp"], 16)
binding = "0x" + call(REGISTRY, "fundingToken()")[-40:]
if binding.lower() != TOKEN.lower() or uint(TOKEN, "decimals()") != 6:
    raise RuntimeError("Wrong token binding or decimals")
registry = verify_code("ProjectRegistry", REGISTRY, [TOKEN[2:].lower().zfill(64)])
token = verify_code("MockUSDC", TOKEN, [])
constants = {name: uint(TOKEN, name + "()") for name in
    ["FAUCET_AMOUNT", "FAUCET_LIFETIME_CAP", "FAUCET_COOLDOWN"]}
if constants != {"FAUCET_AMOUNT": 1000000000, "FAUCET_LIFETIME_CAP": 10000000000, "FAUCET_COOLDOWN": 86400}:
    raise RuntimeError("Wrong faucet policy")
wallets = {}
for role, address in WALLETS.items():
    balance = uint(TOKEN, "balanceOf(address)", address)
    minted = uint(TOKEN, "faucetMinted(address)", address)
    last = uint(TOKEN, "lastFaucetAt(address)", address)
    wallets[role] = {"address": address, "ethWei": str(int(rpc("eth_getBalance", [address, BLOCK]), 16)),
        "tokenRaw": str(balance), "faucetMintedRaw": str(minted), "lastFaucetAt": last,
        "remainingLifetimeRaw": str(constants["FAUCET_LIFETIME_CAP"] - minted),
        "faucetReadyAt": last + 86400 if last else 0,
        "faucetCallableNow": minted < constants["FAUCET_LIFETIME_CAP"] and (last == 0 or timestamp >= last + 86400)}
count = uint(REGISTRY, "projectCount()")
projects = []
for index in range(count):
    project_id = call(REGISTRY, "projectIdAt(uint256)", index)
    record = call(REGISTRY, "getProject(bytes32)", project_id)
    # ABI return is one dynamic tuple: first word is its offset.
    offset = int(record[2:66], 16) * 2 + 2
    creator = "0x" + record[offset + 24:offset + 64]
    escrow = "0x" + record[offset + 64 + 24:offset + 128]
    projects.append({"index": index, "projectId": project_id, "creator": creator, "escrow": escrow,
        "recordRaw": record, "reviewer": "0x" + call(escrow, "reviewer()")[-40:],
        "projectState": uint(escrow, "projectState()")})
receipts = {}
manifests = [json.loads((ROOT / "contracts/deployments/sepolia/registry-manifest.json").read_text())["registry"],
    json.loads((ROOT / "contracts/deployments/sepolia/manifest.json").read_text())["contracts"]["mockUSDC"]]
for deployment in manifests:
    receipt = rpc("eth_getTransactionReceipt", [deployment["transactionHash"]])
    if not receipt or receipt["status"] != "0x1" or receipt["contractAddress"].lower() != deployment["address"].lower() or int(receipt["blockNumber"], 16) != deployment["blockNumber"]:
        raise RuntimeError("Deployment receipt does not match manifest")
    receipts[deployment["address"]] = receipt
if rpc("eth_getBlockByNumber", [BLOCK, False])["hash"] != head["hash"]:
    raise RuntimeError("Snapshot reorg; repeat all reads")
output = {"scope": "PREPARATION / READ ONLY / NOT SEPOLIA ACCEPTANCE", "chainId": 11155111,
    "blockNumber": int(BLOCK, 16), "blockHash": head["hash"], "blockTimestamp": timestamp,
    "registry": registry, "token": token, "faucetConstants": constants,
    "wallets": wallets, "projectCount": count, "existingProjects": projects, "deploymentReceipts": receipts,
    "archiveStateRequired": False, "publicTransactionsSent": 0}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(output, indent=2) + "\n")
print(json.dumps({"status": "READ_ONLY_BASELINE_PASS", "blockNumber": output["blockNumber"],
    "projectCount": count, "wallets": wallets, "output": str(OUT)}, indent=2))
