#!/usr/bin/env python3
"""Independent read-only check of the Owner's steps 9-20 on Sepolia.

Uses only the Python standard library: its own keccak256, ABI decoding and JSON-RPC client, no code from the website.
Every read goes to two RPC providers at the same finalized block and must match. Nothing is signed or sent.
The signer is recovered from the raw signed transaction with `cast decode-transaction` (Foundry), not taken from the RPC.

  python3 docs/evidence/v2-deploy-20261223/verify_owner_steps.py [--block N]
"""
import json, pathlib, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache

HERE = pathlib.Path(__file__).resolve().parent
RPCS = {"publicnode": "https://ethereum-sepolia-rpc.publicnode.com", "tenderly": "https://sepolia.gateway.tenderly.co"}
CREATOR, REVIEWER, DEPLOYER = "0x3ca48bd05892e03db071f3acd704ab1d578471ce", "0x87dd4d01056b295deae4396d8a7603175361a270", "0x778e766f6a761914e1b5363108f4f2a3f732f008"
WHO = {CREATOR: "creator", REVIEWER: "reviewer", DEPLOYER: "deployer"}
TOKEN, ESCROW = "0xb6e887c91aee5bf543545ccdf2df717844ecd609", "0x74bcfa26bcc989bb72f185a16452f2ccbd9968f6"
STAKING, COORD = "0x1c7691f52e918240c6c60cf42848fa2e2d9ad746", "0xb799944e3110574bb2d6a00dce78b49ada914008"
NFT, REGISTRY = "0xdaa6a38ec9aab0b87a4279ed7219d499405ed5af", "0xa85edaa3a1d3d6f2dac3eaaae58992d2b55c4619"
MANAGER = "0xdb9b1e94b5b69df7e401ddbede43491141047db3"
PROJECT = "0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96"
EVIDENCE = "0xc20d07e38298676eeaac30c1c9093e81f46818008b7dc25c3828f5ec950d6c28"
EVIDENCE_URI = "ipfs://bafkreidxdacr4oh4ys5nj6m7mb4ab3jhlj47ad65erfdf6opurtdktlqci"
RATIONALE = "0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8"
CORE_BLOCK, M = 12398558, 10**6
ZERO = "0x" + "00" * 32


def keccak(data: bytes) -> str:
    rc, r = [], 1
    for _ in range(24):
        c = 0
        for j in range(7):
            if r & 1: c ^= 1 << ((1 << j) - 1)
            r = (r << 1) ^ (0x171 if r & 0x80 else 0)
        rc.append(c)
    rol = lambda v, n: ((v << n) | (v >> (64 - n))) & (2**64 - 1) if n else v
    s, rate = [[0] * 5 for _ in range(5)], 136
    p = bytearray(data) + b"\x01" + b"\x00" * (-(len(data) + 1) % rate); p[-1] |= 0x80
    for off in range(0, len(p), rate):
        for i in range(rate // 8): s[i % 5][i // 5] ^= int.from_bytes(p[off + 8 * i:off + 8 * i + 8], "little")
        for c in rc:
            q = [s[x][0] ^ s[x][1] ^ s[x][2] ^ s[x][3] ^ s[x][4] for x in range(5)]
            d = [q[(x - 1) % 5] ^ rol(q[(x + 1) % 5], 1) for x in range(5)]
            s = [[s[x][y] ^ d[x] for y in range(5)] for x in range(5)]
            x, y, cur = 1, 0, s[1][0]
            for t in range(24):
                x, y = y, (2 * x + 3 * y) % 5
                cur, s[x][y] = s[x][y], rol(cur, ((t + 1) * (t + 2) // 2) % 64)
            s = [[s[x][y] ^ (~s[(x + 1) % 5][y] & s[(x + 2) % 5][y] & (2**64 - 1)) for y in range(5)] for x in range(5)]
            s[0][0] ^= c
    return "0x" + b"".join(s[i % 5][i // 5].to_bytes(8, "little") for i in range(4)).hex()


assert keccak(b"") == "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470"
sel = lambda sig: keccak(sig.encode())[:10]
top = lambda sig: keccak(sig.encode())
word = lambda v: f"{v:064x}" if isinstance(v, int) else v.lower().removeprefix("0x").rjust(64, "0")
pad = lambda a: "0x" + word(a)


POOL, PAIR = ThreadPoolExecutor(5), ThreadPoolExecutor(12)  # outer work, then one thread per provider
def rpc(name, method, params): return json.loads(_rpc(name, method, json.dumps(params)))
@lru_cache(None)
def _rpc(name, method, params):
    params = json.loads(params)
    for attempt in range(6):
        try:
            body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
            req = urllib.request.Request(RPCS[name], body, {"content-type": "application/json", "user-agent": "curl/8"})
            out = json.load(urllib.request.urlopen(req, timeout=30))
            if "error" in out: raise RuntimeError(out["error"])
            return json.dumps(out["result"])
        except Exception as cause:
            if attempt == 5: raise RuntimeError(f"{name} {method}: {cause}")
            time.sleep(2 * (attempt + 1))


checks = []
def check(area, text, ok, seen=None):
    checks.append({"area": area, "check": text, "ok": bool(ok), "seen": seen})
    print(("ok   " if ok else "SAI  ") + area + ": " + text + ("" if ok else f"  (đọc được: {seen})"))
def both(method, params, same=True):
    a, b = PAIR.map(lambda n: rpc(n, method, params), RPCS)
    if same and a != b: check("RPC", f"{method} {json.dumps(params)[:90]} giống nhau", False, [str(a)[:200], str(b)[:200]])
    return a if same else (a, b)

@lru_cache(None)
def signed_tx(tx_hash):  # raw bytes as signed, and what Foundry recovers from them
    raw = subprocess.run(["cast", "tx", tx_hash, "--raw", "--rpc-url", RPCS["publicnode"]], capture_output=True, text=True).stdout.strip()
    decoded = json.loads(subprocess.run(["cast", "decode-transaction", raw], capture_output=True, text=True).stdout or "{}")
    return raw, json.loads(decoded) if isinstance(decoded, str) else decoded  # cast 1.7.1 and 1.8.4 print the JSON inside a JSON string, 1.10.1 prints it plainly
def warm(tx_hash):  # fill the cache in parallel; the checks below read from it
    signed_tx(tx_hash); both("eth_getTransactionByHash", [tx_hash], same=False); r = both("eth_getTransactionReceipt", [tx_hash], same=False)[0]
    if r: both("eth_getBlockByNumber", [hex(int(r["blockNumber"], 16)), False], same=False)

words = lambda h: [h[2:][i:i + 64] for i in range(0, len(h) - 2, 64)]
class Raw(bytes):
    def n(self, i): return int.from_bytes(self[i:i + 32], "big")
def dyn(b, base, slot):  # dynamic bytes/string at head `slot` relative to base
    o = base + b.n(base + 32 * slot); return bytes(b[o + 32:o + 32 + b.n(o)])
def dyn_list(b, slot):
    o = b.n(32 * slot); return [dyn(b, o + 32, i) for i in range(b.n(o))]

# step, wallet, transaction, contract, function, exact arguments (None = checked separately below)
STEPS = [
    (9, CREATOR, "0x27fa5fd5db7c30260bf6d7aad9d55488f558469a21658fb6977978cbb7203279", ESCROW, "activateProject()", ""),
    (10, REVIEWER, "0x734efd78f75ce2a6bbd515fe21e7dce8e630cabce27f615671438fb2ab15d0d2", TOKEN, "faucet()", ""),
    (11, REVIEWER, "0x9f39bea17c6937ee19754d8f942307e161232ef78b0376a000f3124bb4cebeb4", TOKEN, "approve(address,uint256)", word(STAKING) + word(100 * M)),
    (12, REVIEWER, "0x00db22a391a1065b0bf7b49ebb7b1e74368500527165e4b6ad8e22c092b9a34c", STAKING, "stake(uint256)", word(100 * M)),
    (13, CREATOR, "0x6c75442477ae1896a941e57fa05d650edab0441b43559d43d13f98d1ae54e892", ESCROW, "submitEvidence(uint256,bytes32,string)", None),
    (14, CREATOR, "0xb5c542b60f2d11389ae35892028e6b812b4c0fa2d44d9355964df9b71b46186d", COORD, "proposeReview(bytes32,uint256,address)", word(PROJECT) + word(0) + word(REVIEWER)),
    (15, REVIEWER, "0x9766fd53b09d3f4579249dadfa8dbc77f08061527d42bafe7f42f2c0bae09539", COORD, "acceptReview(bytes32)", None),
    (16, REVIEWER, "0xe1ba058a6b5fa8c03df5c85744544b39bfe9f786dd68b031f055f82c2e2bdfcd", COORD, "recordDecision(bytes32,bool,bytes32)", None),
    (17, DEPLOYER, "0x98dc8fe44b7f0d38bdecb8f67026a21fc4344a1d443c708f01fc5d09b729a875", ESCROW, "finalizeMilestone(uint256)", word(0)),
    (18, DEPLOYER, "0x769861b957cc794e905df97b062907b65667db1b8a7607d348e2a666b94960ac", NFT, "issue(bytes32)", word(PROJECT)),
    (19, CREATOR, "0x7cded87dd9d18688d1a146e177bf384d0b3909058508ae87c155853c429c04c9", ESCROW, "withdrawReleasedFunds()", ""),
    (20, REVIEWER, "0xf8137a0b58aab38bde143c0873dc2a761a9e89ff7f0b9341f243b0ff555105b7", COORD, "claimRewards()", ""),
]


def markdown(r):
    code = lambda v: f"`{v}`"
    out = ["# Đối chiếu độc lập bước 9 đến 20 trên Sepolia", "",
           f"Đọc lúc {r['checkedAt']} tại block đã finalized **{r['finalizedBlock']}** (`{r['blockHash']}`), so giữa hai nhà cung cấp RPC: {', '.join(r['rpcs'])}.",
           f"Kết quả: **{r['passed']} mục đạt, {r['failed']} mục sai.** Script chỉ đọc, không dùng code của website: [verify_owner_steps.py](verify_owner_steps.py). Dữ liệu đầy đủ: [owner-steps-onchain.json](owner-steps-onchain.json).", "",
           "Trạng thái: PASS_CANDIDATE. Testnet, token thử; ba ví demo do cùng một người giữ, nên đây là bằng chứng về luồng chạy, không phải về nhiều bên độc lập.", "",
           "## 12 giao dịch", "", "| Bước | Người ký thật | Hàm | Block | Gas | Loại | Đường gửi | Giao dịch |", "|---|---|---|---|---|---|---|---|"]
    out += [f"| {s['step']} | {s['wallet']} | {code(s['call'])} | {s['block']} | {format(s['gasUsed'], ',').replace(',', '.')} | {s['type']} | {'gói qua DelegationManager' if s['path'] != 'direct' else 'gửi thẳng'} | [{s['tx'][:10]}…](https://sepolia.etherscan.io/tx/{s['tx']}) |" for s in r["steps"]]
    out += ["", "Mọi giao dịch: status 1, block nằm trên chuỗi chính, người ký khôi phục từ chữ ký thô, đúng hợp đồng, đúng hàm, đúng tham số, đúng event. Giao dịch bị gói chỉ chứa đúng một lệnh bên trong, không kèm ETH.", "",
            f"- Bước 13: evidenceHash {code(EVIDENCE)}, URI {code(EVIDENCE_URI)}: khớp cả calldata lẫn event.", f"- Bước 16: approved = true, rationaleHash {code('0x' + RATIONALE.replace('0x', ''))}: khớp cả calldata lẫn event.", "",
            "## Trạng thái cuối", "", "Số tiền ghi theo đơn vị nhỏ nhất, 1 mUSDC = 1.000.000.", "", "| Mục | Giá trị trên chain |", "|---|---|"]
    out += [f"| {k} | {code(v)} |" for k, v in r["finalState"].items()]
    out += ["", "## Đối soát tiền (mUSDC)", "", f"Cộng từ event `Transfer` của MockUSDC, từ block {CORE_BLOCK} (lúc deploy v2) tới block {r['finalizedBlock']}.", "", "| Hợp đồng | Vào | Ra | Còn lại |", "|---|---|---|---|"]
    out += [f"| {k} | {v['in'] / M:g} | {v['out'] / M:g} | {v['balance'] / M:g} |" for k, v in r["ledger"].items()]
    out += ["| **Tổng** | " + " | ".join(f"**{sum(v[k] for v in r['ledger'].values()) / M:g}**" for k in ("in", "out", "balance")) + " |", "", "Chạy lại: `python3 docs/evidence/v2-deploy-20261223/verify_owner_steps.py` (thêm `--block N` để đọc đúng một block cũ). Cần `cast` của Foundry để khôi phục người ký.", ""]
    return "\n".join(out)


def main():
    chain = both("eth_chainId", []); check("RPC", "chain id 11155111", int(chain, 16) == 11155111, chain)
    heads = [int(b["number"], 16) for b in both("eth_getBlockByNumber", ["finalized", False], same=False)]
    block = int(sys.argv[sys.argv.index("--block") + 1]) if "--block" in sys.argv else min(heads)
    assert block <= min(heads), "block chưa finalized"
    tag = hex(block); hashes = [b["hash"] for b in both("eth_getBlockByNumber", [tag, False], same=False)]
    check("RPC", f"hai nhà cung cấp cùng hash tại block finalized {block}", hashes[0] == hashes[1], hashes)
    rows, times, proposal, review = [], {}, None, None

    list(POOL.map(lambda step: warm(step[2]), STEPS))
    for n, wallet, tx_hash, target, fn, args in STEPS:
        area = f"Bước {n}"
        pair = both("eth_getTransactionReceipt", [tx_hash], same=False)
        if not all(pair): check(area, "có biên nhận trên cả hai RPC", False, [bool(p) for p in pair]); continue
        core = [(r["status"], r["blockHash"], r["gasUsed"], r["from"], r["to"], r["transactionIndex"], [(l["address"].lower(), l["topics"], l["data"]) for l in r["logs"]]) for r in pair]
        check(area, "biên nhận và log giống nhau trên hai RPC", core[0] == core[1])
        r = pair[0]; tx = both("eth_getTransactionByHash", [tx_hash], same=False)[0]; b = int(r["blockNumber"], 16)
        check(area, "status 1", r["status"] == "0x1", r["status"])
        check(area, f"block {b} đã finalized", b <= block, b)
        canonical = both("eth_getBlockByNumber", [hex(b), False], same=False)
        check(area, "block nằm trên chuỗi chính", all(c["hash"] == r["blockHash"] for c in canonical)); times[n] = int(canonical[0]["timestamp"], 16)
        raw, signed = signed_tx(tx_hash)
        signer = str(signed.get("signer", "")).lower()
        check(area, "keccak của giao dịch thô đúng bằng mã giao dịch", raw and keccak(bytes.fromhex(raw[2:])) == tx_hash)
        check(area, f"người ký khôi phục từ chữ ký là {WHO[wallet]}", signer == wallet == r["from"].lower(), [signer, r["from"]])
        check(area, "không kèm ETH", int(tx["value"], 16) == 0, tx["value"])
        to, data, wrapped = tx["to"].lower(), tx["input"], tx["to"].lower() == MANAGER
        if wrapped:
            check(area, "lệnh ngoài là redeemDelegations", data[:10] == sel("redeemDelegations(bytes[],bytes32[],bytes[])"), data[:10])
            inner = dyn_list(Raw(bytes.fromhex(data[10:])), 2)
            check(area, "gói đúng một lệnh", len(inner) == 1, len(inner))
            to, value, data = "0x" + inner[0][:20].hex(), int.from_bytes(inner[0][20:52], "big"), "0x" + inner[0][52:].hex()
            check(area, "lệnh bên trong không kèm ETH", value == 0, value)
        check(area, f"gọi đúng hợp đồng và hàm {fn.split('(')[0]}", to == target and data[:10] == sel(fn), [to, data[:10]])
        if args is not None: check(area, "đúng tham số", data[10:] == args, data[10:])

        logs = [(l["address"].lower(), l["topics"], l["data"]) for l in r["logs"]]
        def event(addr, sig, topics, text, data=None):
            hit = [l for l in logs if l[0] == addr and l[1][0] == top(sig)]
            ok = len(hit) == 1 and [t.lower() for t in hit[0][1][1:]] == [pad(t) for t in topics] and (data is None or hit[0][2] == "0x" + data)
            check(area, text, ok, [[h[1][1:], h[2][:400]] for h in hit]); return hit[0] if hit else None
        transfer = lambda a, z, v, text: event(TOKEN, "Transfer(address,address,uint256)", [a, z], text, word(v))
        transfers = [l for l in logs if l[0] == TOKEN and l[1][0] == top("Transfer(address,address,uint256)")]
        check(area, "số lần chuyển mUSDC đúng như dự kiến", len(transfers) == (1 if n in (10, 12, 19, 20) else 0), len(transfers))
        if n == 9: event(ESCROW, "ProjectActivated(uint256,uint256)", [], "ProjectActivated 10 mUSDC, đúng giờ block", word(10 * M) + word(times[n]))
        if n == 10: event(TOKEN, "FaucetClaimed(address,uint256)", [REVIEWER], "FaucetClaimed 1.000 mUSDC cho reviewer", word(1000 * M)); transfer(ZERO, REVIEWER, 1000 * M, "Transfer 1.000 mUSDC cho reviewer")
        if n == 11: event(TOKEN, "Approval(address,address,uint256)", [REVIEWER, STAKING], "Approval 100 mUSDC cho Staking", word(100 * M))
        if n == 12: event(STAKING, "ReviewerStaked(address,uint256)", [REVIEWER], "ReviewerStaked 100 mUSDC", word(100 * M)); transfer(REVIEWER, STAKING, 100 * M, "Transfer 100 mUSDC vào Staking")
        if n == 13:
            d = Raw(bytes.fromhex(data[10:])); check(area, "calldata: cột mốc 0, đúng evidenceHash và URI", d.n(0) == 0 and "0x" + d[32:64].hex() == EVIDENCE and dyn(d, 0, 2).decode() == EVIDENCE_URI)
            hit = event(ESCROW, "EvidenceSubmitted(uint256,uint8,bytes32,string,uint256)", [0, 1], "EvidenceSubmitted cột mốc 0, lần 1")
            d = Raw(bytes.fromhex(hit[2][2:])); deadline = d.n(64)
            check(area, "event: evidenceHash đúng", "0x" + d[:32].hex() == EVIDENCE, d[:32].hex()); check(area, "event: URI đúng", dyn(d, 0, 1).decode() == EVIDENCE_URI, dyn(d, 0, 1).decode())
            check(area, "hạn đánh giá = giờ block + 48 giờ", deadline == times[n] + 172800, deadline)
        if n == 14:
            hit = [l for l in logs if l[0] == COORD and l[1][0] == top("ReviewProposed(bytes32,bytes32,address,bytes32,uint256,uint8,uint256,uint256,uint256,bytes32,bytes32)")]
            check(area, "ReviewProposed đúng một lần, mời đúng reviewer", len(hit) == 1 and hit[0][1][3] == pad(REVIEWER))
            proposal, review = hit[0][1][1], hit[0][1][2]; w = words(hit[0][2])
            check(area, "event: đúng dự án, cột mốc 0, lần 1, lời mời số 1", w[:4] == [word(PROJECT), word(0), word(1), word(1)], w[:4])
            check(area, "event: evidenceHash đúng, hạn nhận lời = giờ block + 24 giờ (hoặc sớm hơn theo hạn đánh giá)", "0x" + w[6] == EVIDENCE and int(w[4], 16) == min(times[n] + 86400, int(w[5], 16) - 86400), w[4:7])
            expect = keccak(bytes.fromhex(word(11155111) + word(COORD) + word(REGISTRY) + word(PROJECT) + word(ESCROW) + word(0) + word(1))); check(area, "reviewId tính lại đúng", review == expect, review)
        if n == 15:
            check(area, "nhận đúng lời mời của bước 14", data[10:] == word(proposal), data[10:])
            event(COORD, "ReviewAccepted(bytes32,bytes32,address,bytes32,uint256,uint8,uint256)", [review, proposal, REVIEWER], "ReviewAccepted đúng review, lời mời, reviewer, dự án", word(PROJECT) + word(0) + word(1) + word(deadline))
            event(STAKING, "StakeLocked(bytes32,address,address,uint256)", [review, REVIEWER, CREATOR], "StakeLocked 100 mUSDC", word(100 * M))
        if n == 16:
            check(area, "calldata: approved = true, rationaleHash đúng", data[10:] == word(review) + word(1) + word(RATIONALE), data[10:])
            event(COORD, "DecisionForwarded(bytes32,address,address,bool,bytes32)", [review, REVIEWER, ESCROW], "DecisionForwarded approved = true, rationaleHash đúng", word(1) + word(RATIONALE))
            event(ESCROW, "MilestoneDecisionRecorded(uint256,bool,uint8)", [0], "Escrow ghi nhận duyệt, 0 lần từ chối", word(1) + word(0))
            event(STAKING, "StakeReleased(bytes32,address,uint256)", [review, REVIEWER], "StakeReleased trả đủ 100 mUSDC", word(100 * M))
            event(COORD, "ReviewSettled(bytes32,address,bytes32,uint8,uint256,uint256,uint256)", [review, REVIEWER, PROJECT], "ReviewSettled: công 10, phạt 0, mở khoá 100", word(2) + word(10 * M) + word(0) + word(100 * M))
        if n == 17: event(ESCROW, "MilestoneFinalized(uint256,uint256)", [0], "MilestoneFinalized 10 mUSDC", word(10 * M))
        if n == 18:
            token_id = keccak(bytes.fromhex(word(11155111) + word(REGISTRY) + word(PROJECT)))
            event(NFT, "Transfer(address,address,uint256)", [ZERO, CREATOR, token_id], "Mint từ địa chỉ 0 tới creator, đúng tokenId tính lại", "")
            event(NFT, "Locked(uint256)", [], "Locked đúng tokenId", word(token_id))
            event(NFT, "CredentialIssued(uint256,bytes32,address,address,uint256,uint256,uint256)", [token_id, PROJECT, CREATOR], "CredentialIssued đúng dự án, creator, Escrow, 10 mUSDC, 1 cột mốc", word(ESCROW) + word(10 * M) + word(1) + word(b))
        if n == 19: event(ESCROW, "CreatorWithdrawal(address,uint256)", [CREATOR], "CreatorWithdrawal 10 mUSDC", word(10 * M)); transfer(ESCROW, CREATOR, 10 * M, "Transfer 10 mUSDC về creator")
        if n == 20: event(COORD, "RewardPaid(address,uint256)", [REVIEWER], "RewardPaid 10 mUSDC", word(10 * M)); transfer(COORD, REVIEWER, 10 * M, "Transfer 10 mUSDC về reviewer")
        rows.append({"step": n, "wallet": WHO[wallet], "call": fn.split("(")[0], "tx": tx_hash, "block": b, "timestamp": times[n], "gasUsed": int(r["gasUsed"], 16), "type": int(tx["type"], 16), "authorizations": len(tx.get("authorizationList") or []),
                     "path": "DelegationManager" if wrapped else "direct", "events": len(logs)})
    blocks = [r["block"] for r in rows]; check("Thứ tự", "12 giao dịch theo đúng thứ tự block", len(rows) == 12 and blocks == sorted(blocks), blocks)

    def call(to, sig, *a): return both("eth_call", [{"to": to, "data": sel(sig) + "".join(word(x) for x in a)}, tag])
    num = lambda *a: int(call(*a), 16)
    def eq(text, seen, want): check("Trạng thái cuối", f"{text} = {want}", seen == want, seen); state[text] = seen
    state = {}
    bal = {k: num(TOKEN, "balanceOf(address)", a) for k, a in (("Escrow", ESCROW), ("Staking", STAKING), ("Coordinator", COORD), ("creator", CREATOR), ("reviewer", REVIEWER), ("deployer", DEPLOYER))}
    eq("Escrow.projectState (3 = Completed)", num(ESCROW, "projectState()"), 3)
    eq("số dư mUSDC của Escrow", bal["Escrow"], 0)
    for f, v in (("totalContributed", 10 * M), ("totalReleaseCredited", 10 * M), ("creatorWithdrawable", 0), ("totalCreatorWithdrawn", 10 * M), ("totalRefunded", 0), ("remainingRefundPool", 0)): eq(f"Escrow.{f}", num(ESCROW, f + "()"), v)
    ms = Raw(bytes.fromhex(call(ESCROW, "getMilestone(uint256)", 0)[2:])); eq("Escrow.getMilestone(0).state (5 = Released)", ms.n(32 + 8 * 32), 5); eq("Escrow.getMilestone(0).evidenceHash", "0x" + ms[32 + 6 * 32:32 + 7 * 32].hex(), EVIDENCE)
    for f, v in (("principal", 100 * M), ("lockedStake", 0), ("pendingWithdrawal", 0), ("activeReviewCount", 0), ("availableStake", 100 * M), ("slashCredit", 0)): eq(f"Staking.{f}(reviewer)", num(STAKING, f + "(address)", REVIEWER), v)
    eq("số dư mUSDC của Staking", bal["Staking"], 100 * M); eq("Staking.totalPrincipal", num(STAKING, "totalPrincipal()"), 100 * M); eq("Staking.totalSlashCredit", num(STAKING, "totalSlashCredit()"), 0)
    eq("số dư mUSDC của Coordinator", bal["Coordinator"], 10 * M)
    for f, v in (("totalAvailable", 10 * M), ("totalReserved", 0), ("totalRefundable", 0), ("totalRewardCredit", 0)): eq(f"Coordinator.{f}", num(COORD, f + "()"), v)
    p = [int(w, 16) for w in words(call(COORD, "getProject(bytes32)", PROJECT))]; eq("Coordinator.getProject available", p[4], 10 * M); eq("Coordinator.getProject closed, reserved, refundable, lời mời mở, lượt mở", [p[1], p[5], p[6], p[7], p[8]], [0] * 5)
    rv = words(call(COORD, "getReview(bytes32)", review)); eq("Coordinator.getReview state (2 = DecidedApprove)", int(rv[0], 16), 2); eq("Coordinator.getReview reviewer", "0x" + rv[1][24:], REVIEWER)
    eq("CredentialNFT.ownerOf", "0x" + call(NFT, "ownerOf(uint256)", token_id)[-40:], CREATOR); eq("CredentialNFT.locked", num(NFT, "locked(uint256)", token_id), 1); eq("CredentialNFT.balanceOf(creator)", num(NFT, "balanceOf(address)", CREATOR), 1)
    eq("Registry.projectCount", num(REGISTRY, "projectCount()"), 1)

    ledger = {}
    for name, a in (("Escrow", ESCROW), ("Staking", STAKING), ("Coordinator", COORD)):
        t, flows = top("Transfer(address,address,uint256)"), {}
        for side, topics in (("in", [t, None, pad(a)]), ("out", [t, pad(a)])):
            span = 1000  # Tenderly allows 1,400 blocks per request
            read = lambda start: both("eth_getLogs", [{"address": TOKEN, "fromBlock": hex(start), "toBlock": hex(min(start + span - 1, block)), "topics": topics}], same=False)
            parts = list(POOL.map(read, range(CORE_BLOCK, block + 1, span))); key = lambda l: (l["transactionHash"], l["logIndex"], l["data"])
            found, other = ([l for part in parts for l in part[i]] for i in (0, 1))
            check("Đối soát", f"{name} {side}: log giống nhau trên hai RPC, block {CORE_BLOCK} tới {block}", [key(l) for l in found] == [key(l) for l in other])
            flows[side] = [{"tx": l["transactionHash"], "from": "0x" + l["topics"][1][-40:], "to": "0x" + l["topics"][2][-40:], "amount": int(l["data"], 16)} for l in found]
        i, o = (sum(x["amount"] for x in flows[k]) for k in ("in", "out")); ledger[name] = {"in": i, "out": o, "balance": bal[name], "transfers": flows}
        check("Đối soát", f"{name}: vào {i / M:g} = ra {o / M:g} + còn lại {bal[name] / M:g} mUSDC", i == o + bal[name], [i, o, bal[name]])
    inn, out, left = (sum(v[k] for v in ledger.values()) for k in ("in", "out", "balance")); check("Đối soát", f"ba hợp đồng: vào {inn / M:g} = ra {out / M:g} + còn lại {left / M:g} mUSDC", inn == out + left and (inn, out, left) == (130 * M, 20 * M, 110 * M), [inn, out, left])

    bad = [c for c in checks if not c["ok"]]
    report = {"checkedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "network": "sepolia", "chainId": 11155111, "finalizedBlock": block, "blockHash": hashes[0], "rpcs": RPCS, "projectId": PROJECT, "proposalId": proposal, "reviewId": review, "tokenId": token_id,
              "passed": len(checks) - len(bad), "failed": len(bad), "steps": rows, "finalState": state, "balances": bal, "ledger": ledger, "checks": checks}
    (HERE / "owner-steps-onchain.json").write_text(json.dumps(report, indent=1, ensure_ascii=False) + "\n")
    (HERE / "DOI_CHIEU_BUOC_9_20.vi.md").write_text(markdown(report))
    print(f"\n{len(checks) - len(bad)} đạt, {len(bad)} sai, block {block}"); sys.exit(bool(bad))


if __name__ == "__main__": main()
