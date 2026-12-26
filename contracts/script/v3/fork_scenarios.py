#!/usr/bin/env python3
"""Run the v3 contracts on a LOCAL fork of Sepolia, against the real Chainlink VRF wrapper, and measure gas.

    python3 contracts/script/v3/fork_scenarios.py /somewhere/outside/the/repo/result.json

Nothing is ever sent to Sepolia: public RPCs are only read, to feed an anvil process that this script starts on a
free port and stops at the end. There are no private keys. Wallets are random addresses that anvil impersonates,
because Anvil's default accounts carry EIP-7702 code on Sepolia, which moves refunded ETH away.

Four projects run from start to end: one overturned on appeal, one that ends in a refund, one that succeeds, and one
overturned by a panel that somebody else than the challenger paid for. Then everybody leaves, and one more reviewer
tries to leave too early.
After every step the token, credit, deposit and ETH balance of every wallet is compared with a ledger kept here
from docs/V3_SPEC.vi.md. The exit code is 0 only if everything matched.
"""

import argparse
import base64
import copy
import functools
import json
import os
import secrets
import signal
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

CONTRACTS = Path(__file__).resolve().parents[2]
REPO = CONTRACTS.parent
TOOLS = Path.home() / ".foundry/versions/foundry-rs/foundry/v1.8.4"
PUBLIC_RPCS = [
    "https://ethereum-sepolia-rpc.publicnode.com",
    "https://sepolia.gateway.tenderly.co",
    "https://sepolia.drpc.org",
]

WRAPPER = "0x195f15f2d49d693ce265b4fb0fddbe15b1850cc1"
VRF_COORDINATOR = "0x9ddfaca8183c41ad55329bdeed9f6a8d53168b1b"
KEY_HASH = "0x787d74caea10b2b357790d5b5247c2f63d1d91572a9846f780606e4d953677ae"
DEAD = "0x000000000000000000000000000000000000dead"
ZERO32 = "0x" + "00" * 32

# Values of the spec, written out on purpose instead of being read from the contracts.
UNIT = 10**6
DAY = 86_400
CALLBACK_GAS = 300_000
CONFIRMATIONS = 10
TX_GAS_CAP = 16_777_216  # EIP-7825. Under EIP-8037 it covers execution gas only.
SUPPLY = 1_000_000 * UNIT
GRANT = 2_000 * UNIT

FUNDING, ACTIVE, REFUNDABLE, COMPLETED = range(4)
WORKING, IN_REVIEW, HELD, CHALLENGED = range(4)
RELEASED, REJECTED, APPROVAL_OVERTURNED, REJECTION_OVERTURNED, UNDECIDED = range(1, 6)
APPROVE, REJECT, UNAVAILABLE = 1, 2, 3
UPHOLD, OVERTURN = 1, 2
WAITING, FOUND, FAILED = range(3)

# Gas of the prototype on a Sepolia fork (spec section 2.7).
PROTOTYPE = {
    "deploy ReviewerPool": 21_466_886,
    "deploy ReviewCoordinator": 20_134_729,
    "deploy AppealCourt": 15_762_354,
    "deploy ProjectRegistry": 16_345_449,
    "stake": 450_405,
    "createProject, 1 milestone": 12_323_113,
    "contribute, activates": 499_818,
    "submit, with draw": 1_360_298,
    "processDraws, 1 seat": 426_906,
    "processDraws, 3 seats": 412_730,
    "decide, approve": 81_281,
    "decide, Unavailable (first burn)": 473_537,
    "challenge, with draw": 1_342_964,
    "commit": 164_270,
    "reveal": 80_444,
    "Court.settle, overturned": 987_556,
    "Coordinator.settle, after overturn": 88_298,
    "VRF fulfilment through the wrapper": 152_567,
}
# The prototype script kept the last value of a step that it repeated for several wallets.
PROTOTYPE_KEPT_LAST = {"stake": 8, "commit": 3, "reveal": 3}


class Mismatch(Exception):
    pass


def need(condition, message):
    if not condition:
        raise Mismatch(message)


def same(got, expected, what):
    need(got == expected, f"{what}: expected {expected}, got {got}")


# ------------------------------------------------------------------------------------------------ tools and RPC


def tool(name, *args, **kwargs):
    done = subprocess.run([str(TOOLS / name), *map(str, args)], capture_output=True, text=True, **kwargs)
    if done.returncode:
        raise RuntimeError(f"{name} {args[0]} failed: {done.stderr[-1500:]}")
    return done.stdout.strip()


@functools.lru_cache(maxsize=None)
def keccak(data):
    return tool("cast", "keccak", data)


@functools.lru_cache(maxsize=None)
def calldata(signature, *args):
    return tool("cast", "calldata", signature, *args)


@functools.lru_cache(maxsize=None)
def error_data(signature, *args):
    """ABI bytes of a custom error, which are encoded like a call."""
    return calldata(signature, *args)


def post(url, body, timeout=120):
    request = urllib.request.Request(
        url, json.dumps(body).encode(), {"content-type": "application/json", "user-agent": "fork-scenarios"}
    )
    with urllib.request.urlopen(request, timeout=timeout) as answer:
        return json.load(answer)


class RpcError(Exception):
    def __init__(self, method, error):
        super().__init__(f"{method}: {str(error)[:400]}")
        data = error.get("data")
        self.data = data if isinstance(data, str) else None


def ask(url, method, *params):
    answer = post(url, {"jsonrpc": "2.0", "id": 1, "method": method, "params": list(params)})
    if "error" in answer:
        raise RpcError(method, answer["error"])
    return answer["result"]


class Node:
    """An anvil process owned by this script."""

    def __init__(self, log):
        self.log = log
        self.process = None
        self.url = None

    def start(self, upstream, block):
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]
        self.url = f"http://127.0.0.1:{port}"
        # The newest hardfork is the default. It is named here so that a change in the tool cannot change the result.
        # --enable-tx-gas-limit stays off: in 1.8.4 it caps the whole gas limit, which Sepolia does not do.
        command = [str(TOOLS / "anvil"), "--fork-url", upstream, "--fork-block-number", str(block)]
        command += ["--host", "127.0.0.1", "--port", str(port), "--accounts", "0", "--hardfork", "amsterdam"]
        command += ["--no-storage-caching", "--retries", "10"]
        self.process = subprocess.Popen(command, stdout=self.log, stderr=subprocess.STDOUT)
        for _ in range(300):
            if self.process.poll() is not None:
                raise RuntimeError("anvil stopped while starting")
            try:
                return ask(self.url, "eth_chainId")
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("anvil did not answer within 30 seconds")

    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(10)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait()

    def rpc(self, method, *params):
        return ask(self.url, method, *params)

    def batch(self, calls):
        """eth_call many times; returns the raw results in order."""
        body = [
            {"jsonrpc": "2.0", "id": i, "method": method, "params": params} for i, (method, params) in enumerate(calls)
        ]
        answers = sorted(post(self.url, body), key=lambda a: a["id"])
        for (method, _), answer in zip(calls, answers):
            if "error" in answer:
                raise RpcError(method, answer["error"])
        return [a["result"] for a in answers]


def words(data):
    raw = data[2:]
    return [int(raw[i : i + 64], 16) for i in range(0, len(raw), 64)]


def address(word):
    return "0x" + f"{word:064x}"[-40:]


# ------------------------------------------------------------------------------------------------ the run


class Run:
    def __init__(self, node, result):
        self.node = node
        self.rpc = node.rpc
        self.result = result
        self.gas = result["gas"]
        self.names = {}
        # The ledger: what the spec says everybody has. Amounts are in the smallest token unit, ETH in wei.
        self.tokens = {}
        self.eth = {}
        self.credit = {}
        self.funds = {}
        self.seats = []  # dicts: owner, balance, reserve, matures, cut, live
        self.gone = []  # seats already withdrawn
        self.draws = {}  # draw -> requestId, at, count
        self.checks = 0

    # -------------------------------------------------------------------- chain access

    def view(self, to, signature, *args):
        return words(self.rpc("eth_call", {"to": to, "data": calldata(signature, *args)}, "latest"))

    def now(self):
        return int(self.rpc("eth_getBlockByNumber", "latest", False)["timestamp"], 16)

    def travel(self, target):
        """Move the chain to at least `target`."""
        gap = target - self.now()
        if gap > 0:
            self.rpc("evm_increaseTime", gap)
        self.rpc("evm_mine")
        need(self.now() >= target, "time travel fell short")

    def wallet(self, name):
        who = "0x" + secrets.token_hex(20)
        same(self.rpc("eth_getCode", who, "latest"), "0x", f"code of the fresh wallet {name}")
        self.rpc("anvil_impersonateAccount", who)
        self.rpc("anvil_setBalance", who, hex(10**20))
        self.names[who] = name
        self.eth[who], self.tokens[who], self.credit[who] = 10**20, 0, 0
        return who

    def mine(self, tx):
        tx_hash = self.rpc("eth_sendTransaction", tx)
        for _ in range(3000):
            receipt = self.rpc("eth_getTransactionReceipt", tx_hash)
            if receipt:
                return receipt
            time.sleep(0.01)
        raise RuntimeError("no receipt")

    def send(self, sender, to, signature, *args, label, value=0, vrf=False):
        """Send, record gas and book the ETH. With `vrf` the sender must end up paying exactly the quoted price."""
        data = signature if signature.startswith("0x") else calldata(signature, *args)
        tx = {"from": sender, "data": data, "value": hex(value), "gasPrice": hex(self.gas_price)}
        if to:
            tx["to"] = to
        # The project rule for real transactions: estimate x 1.3.
        tx["gas"] = hex(int(self.rpc("eth_estimateGas", tx), 16) * 13 // 10)
        receipt = self.mine(tx)
        same(int(receipt["status"], 16), 1, f"status of {label}")
        used = int(receipt["gasUsed"], 16)
        same(int(receipt["effectiveGasPrice"], 16), self.gas_price, "gas price")
        self.gas.setdefault(label, []).append(used)
        self.eth[sender] -= used * self.gas_price + (self.price if vrf else value)
        receipt["time"] = int(self.rpc("eth_getBlockByNumber", receipt["blockNumber"], False)["timestamp"], 16)
        return receipt

    def refuses(self, sender, to, expected, signature, *args, value=0):
        """The call must revert with exactly these error bytes."""
        tx = {"from": sender, "to": to, "data": calldata(signature, *args), "value": hex(value)}
        tx["gasPrice"] = hex(self.gas_price)
        try:
            self.rpc("eth_call", tx, "latest")
        except RpcError as error:
            same(error.data, expected, f"error of {signature}")
            return
        raise Mismatch(f"{signature} should have been refused")

    def logs(self, receipt, emitter, event):
        topic = keccak(event)
        return [entry for entry in receipt["logs"] if entry["address"] == emitter and entry["topics"][0] == topic]

    def snapshot(self):
        return self.rpc("evm_snapshot"), copy.deepcopy((self.eth, self.tokens, self.credit, self.funds, self.seats))

    def restore(self, saved):
        need(self.rpc("evm_revert", saved[0]) is True, "evm_revert failed")
        self.eth, self.tokens, self.credit, self.funds, self.seats = saved[1]

    # -------------------------------------------------------------------- ledger

    def move(self, source, target, amount):
        self.tokens[source] -= amount
        self.tokens[target] += amount

    def burn(self, amount):
        self.move(self.pool, DEAD, amount)

    def check(self, step):
        """Compare every balance with the ledger, and the ledger with invariant I2 of the spec."""
        holders, creditors, modules = list(self.tokens), list(self.credit), list(self.funds)
        seats = range(len(self.seats))
        payers = list(self.eth)
        plan = [(self.token, "balanceOf(address)", h) for h in holders]
        plan += [(self.pool, "credit(address)", c) for c in creditors]
        plan += [(self.pool, "funds(address)", m) for m in modules]
        plan += [(self.pool, "seat(uint256)", s) for s in seats]
        calls = [("eth_call", [{"to": to, "data": calldata(sig, arg)}, "latest"]) for to, sig, arg in plan]
        calls += [("eth_getBalance", [p, "latest"]) for p in payers]
        got = iter(self.node.batch(calls))
        name = lambda who: self.names.get(who, who)
        for who in holders:
            same(int(next(got), 16), self.tokens[who], f"{step}: tokens of {name(who)}")
        for who in creditors:
            same(int(next(got), 16), self.credit[who], f"{step}: credit of {name(who)}")
        for who in modules:
            same(int(next(got), 16), self.funds[who], f"{step}: funds of {name(who)}")
        for i in seats:
            raw, seat = words(next(got)), self.seats[i]
            same(address(raw[0]), seat["owner"], f"{step}: owner of seat {i}")
            same((raw[3], raw[4]), (seat["balance"], seat["reserve"]), f"{step}: deposit of seat {i}")
        for who in payers:
            same(int(next(got), 16), self.eth[who], f"{step}: ETH of {name(who)}")
        owed = sum(s["balance"] + s["reserve"] for s in self.seats) + sum(self.funds.values())
        same(self.tokens[self.pool], owed + sum(self.credit.values()), f"{step}: ledger of the Pool")
        same(sum(self.tokens.values()), SUPPLY, f"{step}: total supply")
        self.checks += len(calls)

    def escrow_is(self, project, step, **expected):
        for getter, value in expected.items():
            same(self.view(project["escrow"], f"{getter}()")[0], value, f"{step}: {getter}")

    def outcome(self, project, milestone, attempt, expected):
        got = self.view(project["escrow"], "result(uint256,uint256)", milestone, attempt)[0]
        same(got, expected, f"result of milestone {milestone}, attempt {attempt}")

    # -------------------------------------------------------------------- draws

    def pick(self, word, draw, excluded):
        """The rule of spec 5.1, written again from the text. Returns the picked seats and the number of tries."""
        at, count, picked = draw["at"], draw["count"], []
        for i in range(256):
            entropy = keccak("0x" + f"{word:064x}{i:064x}")
            index = int(entropy, 16) % draw["snapshot"]
            seat = self.seats[index]
            eligible = seat["matures"] <= at and (seat["cut"] is None or seat["cut"] >= at)
            if not eligible or index in picked or seat["owner"] in excluded:
                continue
            picked.append(index)
            if len(picked) == count:
                return picked, i + 1
        return None, 256

    def drawn(self, receipt, count):
        """Read a draw request back from the Pool and from the real VRF Coordinator."""
        entry = self.logs(receipt, self.pool, "DrawRequested(uint256,uint256,address,uint256,uint32)")
        same(len(entry), 1, "DrawRequested events")
        draw, request = int(entry[0]["topics"][1], 16), int(entry[0]["topics"][2], 16)
        snapshot = words(entry[0]["data"])[2]
        same(snapshot, len(self.seats), "snapshot of the draw list")
        real = self.logs(
            receipt,
            VRF_COORDINATOR,
            "RandomWordsRequested(bytes32,uint256,uint256,uint256,uint16,uint32,uint32,bytes,address)",
        )
        same(len(real), 1, "RandomWordsRequested events of the real VRF Coordinator")
        fields = words(real[0]["data"])
        same(real[0]["topics"][1], KEY_HASH, "VRF key hash")
        same(address(int(real[0]["topics"][3], 16)), WRAPPER, "VRF requester")
        same((fields[0], fields[2], fields[4]), (request, CONFIRMATIONS, 1), "VRF request, confirmations, words")
        callback = self.view(WRAPPER, "s_callbacks(uint256)", request)
        same((address(callback[0]), callback[1]), (self.pool, CALLBACK_GAS), "callback stored by the wrapper")
        self.draws[draw] = {
            "request": request,
            "at": receipt["time"],
            "count": count,
            "snapshot": snapshot,
            "outer_gas": fields[3],
        }
        for holder in (self.pool, self.coordinator, self.court):
            same(int(self.rpc("eth_getBalance", holder, "latest"), 16), 0, f"ETH left in {self.names[holder]}")
        return draw

    def fulfil_tx(self, draw, word):
        """What the real VRF Coordinator does: call the wrapper with exactly the gas it stored for the request."""
        info = self.draws[draw]
        data = calldata("rawFulfillRandomWords(uint256,uint256[])", info["request"], f"[{word}]")
        raw = bytes.fromhex(data[2:])
        intrinsic = 21_000 + sum(16 if byte else 4 for byte in raw)
        return {
            "from": VRF_COORDINATOR,
            "to": WRAPPER,
            "data": data,
            "gas": hex(info["outer_gas"] + intrinsic),
            "gasPrice": hex(self.gas_price),
        }

    def fulfil(self, draw, word, label="VRF fulfilment through the wrapper", stored=True):
        info = self.draws[draw]
        receipt = self.mine(self.fulfil_tx(draw, word))
        same(int(receipt["status"], 16), 1, "status of the fulfilment")
        failed = self.logs(receipt, WRAPPER, "WrapperFulfillmentFailed(uint256,address)")
        same(len(failed), 0, "failure reports of the wrapper")
        same(self.view(WRAPPER, "s_callbacks(uint256)", info["request"])[0], 0, "callback record after delivery")
        got = self.logs(receipt, self.pool, "WordStored(uint256)")
        same([int(e["topics"][1], 16) for e in got], [draw] if stored else [], "WordStored events")
        trace = self.rpc("debug_traceTransaction", receipt["transactionHash"], {"tracer": "callTracer"})
        inner = [call for call in trace.get("calls", []) if call["to"] == self.pool]
        same(len(inner), 1, "calls from the wrapper to the Pool")
        need("error" not in inner[0], "the callback itself failed")
        same(int(inner[0]["gas"], 16), CALLBACK_GAS, "gas that the wrapper gave to the callback")
        used = int(inner[0]["gasUsed"], 16)
        need(used < CALLBACK_GAS, "callback above its limit")
        self.gas.setdefault(label, []).append(int(receipt["gasUsed"], 16))
        self.gas.setdefault(label + ", callback only", []).append(used)
        return receipt

    def choose_word(self, draw, excluded, tries=None, tempting=None):
        """A number for this draw that picks somebody; with `tries`, one that needs exactly that many tries.

        With `tempting`, a number that would pick this excluded wallet if the contract forgot to exclude it.
        """
        word = int(keccak("0x" + f"{draw + 1:064x}"), 16)
        while True:
            picked, used = self.pick(word, self.draws[draw], excluded)
            if picked and tries in (None, used):
                if tempting is None:
                    return word, picked, used
                wrong, _ = self.pick(word, self.draws[draw], [who for who in excluded if who != tempting])
                if tempting in [self.seats[seat]["owner"] for seat in wrong]:
                    return word, picked, used
            word = (word + 1) % 2**256

    def resolve(self, draw, excluded, tries=None, tempting=None):
        """Deliver a number, let a stranger process the queue and compare the picks with the rule of the spec."""
        word, picked, used = self.choose_word(draw, excluded, tries, tempting)
        self.fulfil(draw, word)
        count = self.draws[draw]["count"]
        label = "processDraws, 1 seat" if count == 1 else "processDraws, 3 seats"
        receipt = self.send(self.keeper, self.pool, "processDraws(uint256)", 1000, label=label)
        status, resolved, seats = self.draw_result(draw)
        same((status, seats), (FOUND, picked), f"picks of draw {draw}")
        same(resolved, receipt["time"], "resolvedAt")
        self.result["draws"].append({"draw": draw, "seats": count, "tries": used})
        self.check(f"draw {draw}")
        return picked, resolved

    def draw_result(self, draw):
        raw = self.view(self.pool, "drawResult(uint256)", draw)
        return raw[0], raw[1], raw[4:]

    # -------------------------------------------------------------------- setup

    def deploy(self, name, artifact, *args):
        code = json.loads((self.out / f"{name}.sol/{name}.json").read_text())
        data = code["bytecode"]["object"]
        if args:
            data += tool("cast", "abi-encode", *args)[2:]
        label = f"deploy {artifact}"
        receipt = self.send(self.deployer, None, data, label=label)
        where = receipt["contractAddress"]
        self.names[where] = artifact
        size = len(self.rpc("eth_getCode", where, "latest")) // 2 - 1
        need(size <= 24_576 and len(data) // 2 - 1 <= 49_152, f"{artifact} is above the size limits")
        # The node reports only the total, so the state part is counted from what the transaction created.
        diff = self.rpc(
            "debug_traceTransaction",
            receipt["transactionHash"],
            {"tracer": "prestateTracer", "tracerConfig": {"diffMode": True}},
        )
        created = diff["post"][where]
        others = [a for a, change in diff["post"].items() if a != where and "code" in change]
        same(others, [], f"other contracts created by {label}")
        slots = len(created.get("storage", {}))
        state = self.state_byte * (self.account_bytes + size + 64 * slots)
        total = self.gas[label][0]
        need(0 < total - state < TX_GAS_CAP, f"{label}: execution gas is not below the cap")
        self.result["deployments"][artifact] = {
            "gasUsed": total,
            "stateGasDerived": state,
            "executionGasDerived": total - state,
            "runtimeBytes": size,
            "initcodeBytes": len(data) // 2 - 1,
            "newSlots": slots,
        }
        return where

    def calibrate(self):
        """Measure the price of one byte of state and the bytes charged for a new account (EIP-8037)."""

        def used(data, to=None):
            tx = {"from": self.deployer, "data": data, "gas": hex(8_000_000), "gasPrice": hex(self.gas_price)}
            if to:
                tx.update(to=to, value="0x1")
            receipt = self.mine(tx)
            same(int(receipt["status"], 16), 1, "calibration transaction")
            return int(receipt["gasUsed"], 16)

        # Init code that returns 1024 or 2048 zero bytes.
        self.state_byte = (used("0x6108005ff3") - used("0x6104005ff3")) // 1024
        fresh = "0x" + secrets.token_hex(20)
        self.account_bytes, rest = divmod(used("0x", fresh) - used("0x", fresh), self.state_byte)
        same(rest, 0, "remainder of the new-account price")
        self.result["statePricing"] = {
            "gasPerStateByte": self.state_byte,
            "bytesPerNewAccount": self.account_bytes,
            "bytesPerNewSlot": "64, taken from EIP-8037, not measured",
        }

    def setup(self, out):
        self.out = out
        self.deployer = self.wallet("deployer")
        self.calibrate()
        self.eth[self.deployer] = int(self.rpc("eth_getBalance", self.deployer, "latest"), 16)

        self.token = self.deploy("MockUSDC", "MockUSDC", "constructor(uint256)", SUPPLY)
        nonce = int(self.rpc("eth_getTransactionCount", self.deployer, "latest"), 16)
        plan = [
            tool("cast", "compute-address", self.deployer, "--nonce", nonce + i).split()[-1].lower() for i in range(5)
        ]
        self.pool, self.coordinator, self.court, self.registry, self.nft = plan
        four, five = "constructor(address,address,address,address)", "constructor(address,address,address,address,address)"
        deployed = [
            self.deploy("ReviewerPool", "ReviewerPool", four, self.token, WRAPPER, self.coordinator, self.court),
            self.deploy(
                "ReviewCoordinator",
                "ReviewCoordinator",
                "constructor(address,address,address)",
                self.pool,
                self.registry,
                self.court,
            ),
            self.deploy("AppealCourt", "AppealCourt", "constructor(address,address)", self.pool, self.coordinator),
            self.deploy(
                "ProjectRegistry",
                "ProjectRegistry",
                five,
                self.token,
                WRAPPER,
                self.pool,
                self.coordinator,
                self.court,
            ),
            self.deploy("CredentialNFT", "CredentialNFT", "constructor(address)", self.coordinator),
        ]
        same(deployed, plan, "addresses in nonce order")
        self.tokens = {who: 0 for who in [*self.tokens, *plan, DEAD]}
        self.names[DEAD] = "burn address"
        self.tokens[self.deployer] = SUPPLY
        self.funds = {self.coordinator: 0, self.court: 0}
        self.rpc("anvil_impersonateAccount", VRF_COORDINATOR)
        self.rpc("anvil_setBalance", VRF_COORDINATOR, hex(10**20))

        self.creator = self.wallet("creator")
        self.funders = [self.wallet(f"funder {i}") for i in range(3)]
        self.challenger = self.wallet("challenger")
        self.keeper = self.wallet("stranger who presses the public buttons")
        reviewers = [self.wallet(f"reviewer {i}") for i in range(8)]
        for who in [self.creator, *self.funders, self.challenger, *reviewers]:
            self.send(self.deployer, self.token, "transfer(address,uint256)", who, GRANT, label="token transfer")
            self.move(self.deployer, who, GRANT)
            if who not in self.funders:
                self.send(who, self.token, "approve(address,uint256)", self.pool, 2**256 - 1, label="token approve")
        for who in reviewers:
            receipt = self.send(who, self.pool, "stake()", label="stake")
            self.move(who, self.pool, 240 * UNIT)
            seat = {"owner": who, "balance": 200 * UNIT, "reserve": 40 * UNIT}
            self.seats.append({**seat, "matures": receipt["time"] + 7 * DAY, "cut": None})
        self.check("stake")
        same(self.view(self.pool, "walletCount()")[0], 8, "walletCount")
        self.travel(self.seats[-1]["matures"] + 1)

    def quote(self):
        """The wrapper's real price, and the same number through the Pool."""
        rows = {}
        for label, gas_price in (("current", self.gas_price), ("1 gwei", 10**9)):
            args = (CALLBACK_GAS, 1, gas_price)
            real = self.view(WRAPPER, "estimateRequestPriceNative(uint32,uint32,uint256)", *args)[0]
            same(self.view(self.pool, "requestPrice(uint256)", gas_price)[0], real, "price quoted by the Pool")
            need(real > 0, "the wrapper quotes a price of zero")
            rows[label] = {"gasPriceWei": gas_price, "priceWei": real, "priceEth": real / 1e18}
        self.price = rows["current"]["priceWei"]
        self.sent = self.price * 12 // 10  # the 20% extra that the spec tells the interface to send
        self.result["vrfPrice"] = rows

    # -------------------------------------------------------------------- project steps

    def create(self, slug, amounts):
        budget = 80 * UNIT * len(amounts)
        terms = "[" + ",".join(f"({a},{14 * DAY})" for a in amounts) + "]"
        plural = "s" if len(amounts) > 1 else ""
        self.send(
            self.creator,
            self.registry,
            "createProject(string,string,bytes32,uint64,(uint128,uint64)[])",
            slug,
            "ipfs://meta",
            "0x" + "11" * 32,
            self.now() + 30 * DAY,
            terms,
            label=f"createProject, {len(amounts)} milestone{plural}",
        )
        self.move(self.creator, self.pool, budget)
        self.funds[self.coordinator] += budget
        project_id = keccak("0x" + "00" * 12 + self.creator[2:] + keccak(slug)[2:])
        escrow = address(self.view(self.registry, "escrowOf(bytes32)", project_id)[0])
        need(int(escrow, 16) != 0, "the registry does not know the project")
        self.names[escrow] = f"escrow of {slug}"
        self.tokens[escrow] = 0
        self.check(f"create {slug}")
        return {"id": project_id, "escrow": escrow, "amounts": amounts, "slug": slug, "past": {}}

    def fund(self, project, shares):
        """`shares` maps a funder to (amount asked, amount that the spec takes)."""
        goal, raised = sum(project["amounts"]), 0
        for who, (asked, taken) in shares.items():
            escrow = project["escrow"]
            self.send(who, self.token, "approve(address,uint256)", escrow, 2**256 - 1, label="token approve")
            raised += taken
            label = "contribute, activates" if raised == goal else "contribute, more to come"
            if raised == goal and len(shares) > 1:
                label = "contribute, activates, not the first contributor"
            self.send(who, escrow, "contribute(uint256)", asked, label=label)
            self.move(who, escrow, taken)
            self.check(f"fund {project['slug']}")
        self.escrow_is(project, "funded", state=ACTIVE, stage=WORKING, raised=goal)

    def submit(self, project, milestone, label="submit, with draw"):
        self.travel(self.now() + 2)  # a seat freed in the second of the request would still count as busy
        args = (project["id"], milestone, "0x" + "22" * 32, "ipfs://evidence")
        signature = "submit(bytes32,uint256,bytes32,string)"
        receipt = self.send(
            self.creator, self.coordinator, signature, *args, label=label, value=self.sent, vrf=True
        )
        self.check("submit")
        return self.drawn(receipt, 1)

    def review(self, project, milestone, attempt, draw, tries=None):
        """Resolve the reviewer draw. Returns the seat and the time when it was picked."""
        past = project["past"].setdefault(milestone, [])
        [seat], resolved = self.resolve(draw, past, tries)
        reviewer = self.seats[seat]["owner"]
        got = self.view(self.coordinator, "reviewerOf(bytes32,uint256,uint256)", project["id"], milestone, attempt)
        same(address(got[0]), reviewer, "reviewerOf")
        past.append(reviewer)
        return seat, resolved

    def decide(self, project, milestone, attempt, seat, decision, label):
        args = (project["id"], milestone, attempt, decision, "0x" + "33" * 32, "ipfs://report")
        signature = "decide(bytes32,uint256,uint256,uint8,bytes32,string)"
        receipt = self.send(self.seats[seat]["owner"], self.coordinator, signature, *args, label=label)
        if decision == UNAVAILABLE:
            self.funds[self.coordinator] -= 20 * UNIT
            self.burn(20 * UNIT)
        self.check(label)
        return receipt["time"]

    def settle_review(self, project, milestone, attempt, label, fee_to=None):
        args = (project["id"], milestone, attempt)
        receipt = self.send(self.keeper, self.coordinator, "settle(bytes32,uint256,uint256)", *args, label=label)
        if fee_to is not None:
            self.pay(self.coordinator, self.seats[fee_to]["owner"], 20 * UNIT)
        return receipt

    def pay(self, module, who, amount):
        self.funds[module] -= amount
        self.credit[who] += amount

    def ballot(self, case, panel, votes, deadline):
        """Three sealed votes, then three opened ones."""
        signature = "voteHash(uint256,address,uint8,bytes32)"
        for i, (seat, vote) in enumerate(zip(panel, votes)):
            juror, salt = self.seats[seat]["owner"], "0x" + f"{0x55 + i:064x}"
            types = "f(uint256,address,uint256,address,uint8,bytes32)"
            encoded = tool("cast", "abi-encode", types, 11155111, self.court, case, juror, vote, salt)
            sealed = keccak(encoded)
            same(self.view(self.court, signature, case, juror, vote, salt)[0], int(sealed, 16), "voteHash")
            self.send(juror, self.court, "commit(uint256,bytes32)", case, sealed, label="commit")
        self.travel(deadline + 1)
        for i, (seat, vote) in enumerate(zip(panel, votes)):
            juror, salt = self.seats[seat]["owner"], "0x" + f"{0x55 + i:064x}"
            self.send(juror, self.court, "reveal(uint256,uint8,bytes32)", case, vote, salt, label="reveal")
        self.check("votes")

    def close(self, project, left):
        self.send(self.keeper, self.coordinator, "closeBudget(bytes32)", project["id"], label="closeBudget")
        self.pay(self.coordinator, self.creator, left)
        self.check("closeBudget")
        same(self.view(self.coordinator, "budget(bytes32)", project["id"])[0], 0, "budget after closing")

    def approved_release(self, project, milestone):
        """Submit, approve and wait out the 3 public days without a challenge."""
        draw = self.submit(project, milestone)
        seat, _ = self.review(project, milestone, 1, draw)
        decided = self.decide(project, milestone, 1, seat, APPROVE, "decide, approve")
        self.travel(decided + 3 * DAY + 1)
        return seat

    # -------------------------------------------------------------------- the four projects

    def underpaid(self, project):
        """Price too low: the exact error, a real failed transaction, and nothing else changed."""
        signature = "submit(bytes32,uint256,bytes32,string)"
        args = (project["id"], 0, "0x" + "22" * 32, "ipfs://evidence")
        expected = error_data("Underpaid()")
        for value in (1, self.price - 1):
            self.refuses(self.creator, self.coordinator, expected, signature, *args, value=value)
        call = {"from": self.creator, "to": self.coordinator, "data": calldata(signature, *args)}
        call.update(value=hex(self.price), gasPrice=hex(self.gas_price))
        self.rpc("eth_call", call, "latest")  # exactly the price is enough
        receipt = self.mine({**call, "value": hex(self.price - 1), "gas": hex(3_000_000)})
        same(int(receipt["status"], 16), 0, "status of the underpaid submission")
        self.eth[self.creator] -= int(receipt["gasUsed"], 16) * self.gas_price
        self.escrow_is(project, "after the underpaid submission", stage=WORKING, attempt=0)
        self.check("underpaid submission")

    def callback_probes(self, draw, word):
        """How little gas the callback needs, and proof that a failed callback would be noticed."""
        info = self.draws[draw]
        self.rpc("anvil_impersonateAccount", WRAPPER)
        saved = self.snapshot()
        self.rpc("anvil_setBalance", WRAPPER, hex(10**20))
        data = calldata("rawFulfillRandomWords(uint256,uint256[])", info["request"], f"[{word}]")
        low, high = 21_000, 400_000
        while high - low > 100:
            middle = (low + high) // 2
            inner = self.rpc("evm_snapshot")
            tx = {"from": WRAPPER, "to": self.pool, "data": data, "gas": hex(middle), "gasPrice": hex(self.gas_price)}
            try:
                stored = len(self.logs(self.mine(tx), self.pool, "WordStored(uint256)")) == 1
            except RpcError:  # below the intrinsic gas
                stored = False
            self.rpc("evm_revert", inner)
            low, high = (low, middle) if stored else (middle, high)
        need(high < 400_000, "the callback does not work even with 400,000 gas")
        self.restore(saved)

        saved = self.snapshot()
        self.rpc("anvil_setCode", self.pool, "0x5f5ffd")  # a consumer that always reverts
        receipt = self.mine(self.fulfil_tx(draw, word))
        failed = self.logs(receipt, WRAPPER, "WrapperFulfillmentFailed(uint256,address)")
        same([int(e["topics"][1], 16) for e in failed], [info["request"]], "failure report for a broken consumer")
        self.restore(saved)
        self.rpc("anvil_stopImpersonatingAccount", WRAPPER)
        self.result["callback"] = {
            "limit": CALLBACK_GAS,
            "gasGivenToWrapper": info["outer_gas"],
            "smallestWholeTransactionThatStoresTheWord": high,
        }

    def overturned(self):
        """An approval that the panel overturns 3 to 0. Same order of steps as the prototype measurement."""
        project = self.create("overturned", [500 * UNIT])
        funder = self.funders[0]
        self.fund(project, {funder: (600 * UNIT, 500 * UNIT)})  # only what is missing is taken
        self.underpaid(project)

        draw = self.submit(project, 0)
        word, _, _ = self.choose_word(draw, [], 1)
        self.callback_probes(draw, word)
        seat, _ = self.review(project, 0, 1, draw, tries=1)
        reviewer = self.seats[seat]["owner"]

        saved = self.snapshot()  # the prototype measured this branch here, as the first burn ever
        self.decide(project, 0, 1, seat, UNAVAILABLE, "decide, Unavailable (first burn)")
        self.outcome(project, 0, 1, UNDECIDED)
        self.restore(saved)

        decided = self.decide(project, 0, 1, seat, APPROVE, "decide, approve")
        self.escrow_is(project, "approved", stage=HELD, approved=1)
        args = (project["id"], 0, "0x" + "44" * 32, "ipfs://claim")
        signature = "challenge(bytes32,uint256,bytes32,string)"
        self.refuses(self.creator, self.court, error_data("Unauthorized()"), signature, *args)
        receipt = self.send(
            self.challenger, self.court, signature, *args, label="challenge, with draw", value=self.sent, vrf=True
        )
        self.move(self.challenger, self.pool, 75 * UNIT)
        self.funds[self.court] += 75 * UNIT
        self.check("challenge")
        self.escrow_is(project, "challenged", stage=CHALLENGED)
        case = self.view(self.court, "caseCount()")[0] - 1
        draw = self.drawn(receipt, 3)
        panel, resolved = self.resolve(draw, [reviewer, self.challenger], tries=3)
        self.ballot(case, panel, [OVERTURN] * 3, max(resolved + 2 * DAY, decided + 3 * DAY))

        cut = self.send(self.keeper, self.court, "settle(uint256)", case, label="Court.settle, overturned")
        self.seats[seat]["balance"] -= 200 * UNIT
        self.seats[seat]["cut"] = cut["time"]
        self.funds[self.court] += 200 * UNIT
        self.pay(self.court, self.challenger, 115 * UNIT)
        for juror in panel:
            self.pay(self.court, self.seats[juror]["owner"], 15 * UNIT)
        self.funds[self.court] -= 115 * UNIT
        self.burn(115 * UNIT)
        self.check("overturned")
        same(self.funds[self.court], 0, "Court funds after its only case")
        self.outcome(project, 0, 1, APPROVAL_OVERTURNED)
        self.settle_review(project, 0, 1, "Coordinator.settle, after overturn")
        self.check("no fee for the overturned reviewer")
        self.escrow_is(project, "overturned", state=ACTIVE, stage=WORKING, strikes=1, creatorCredit=0)

        receipt = self.send(reviewer, self.pool, "topUp(uint256)", seat, label="topUp")
        self.move(reviewer, self.pool, 200 * UNIT)
        self.seats[seat].update(balance=200 * UNIT, cut=None, matures=receipt["time"] + 7 * DAY)
        self.check("topUp")
        saved = self.snapshot()  # a refilled seat may ask to leave at once, but not take the money
        self.send(reviewer, self.pool, "requestExit(uint256)", seat, label="requestExit")
        self.refuses(reviewer, self.pool, error_data("TooEarly()"), "withdrawSeat(uint256)", seat)
        self.restore(saved)

        # The creator gives up, so the money goes back.
        self.refuses(self.keeper, project["escrow"], error_data("TooEarly()"), "expire()")
        self.refuses(
            self.keeper, self.coordinator, error_data("TooEarly()"), "closeBudget(bytes32)", project["id"]
        )
        self.travel(max(self.view(project["escrow"], "workDeadline()")[0], self.seats[seat]["matures"]) + 1)
        self.send(self.keeper, project["escrow"], "expire()", label="expire, past the work deadline")
        self.escrow_is(project, "expired", state=REFUNDABLE, refundPool=500 * UNIT)
        self.send(funder, project["escrow"], "refund()", label="refund")
        self.move(project["escrow"], funder, 500 * UNIT)
        self.close(project, 80 * UNIT)

    def refunded(self):
        """One released milestone, then four failed attempts on the next one, each for another reason."""
        project = self.create("refunded", [100 * UNIT, 150 * UNIT + 1])
        first, second, third = self.funders
        shares = {
            first: (100 * UNIT + 3, 100 * UNIT + 3),
            second: (70 * UNIT + 1, 70 * UNIT + 1),
            third: (500 * UNIT, 80 * UNIT - 3),
        }
        self.fund(project, shares)
        seat = self.approved_release(project, 0)
        self.settle_review(project, 0, 1, "Coordinator.settle, releases a milestone", fee_to=seat)
        self.check("first milestone released")
        self.outcome(project, 0, 1, RELEASED)
        self.escrow_is(project, "second milestone", state=ACTIVE, stage=WORKING, current=1, attempt=0, strikes=0)
        self.escrow_is(project, "second milestone", creatorCredit=100 * UNIT)
        self.send(self.creator, project["escrow"], "withdraw()", label="withdraw")
        self.move(project["escrow"], self.creator, 100 * UNIT)
        self.check("withdraw")

        # Attempt 1. The number arrives one second too late, so the draw fails and is bought again after 6 days.
        draw = self.submit(project, 1)
        requested = self.draws[draw]["at"]
        self.travel(requested + DAY + 1)
        late, _, _ = self.choose_word(draw, [])
        self.fulfil(draw, late, label="VRF fulfilment, too late and ignored", stored=False)
        self.send(self.keeper, self.pool, "processDraws(uint256)", 1000, label="processDraws, closes a dead draw")
        status, _, seats = self.draw_result(draw)
        same((status, seats), (FAILED, []), "draw with a late number")
        need(
            self.view(self.coordinator, "reviewerOf(bytes32,uint256,uint256)", project["id"], 1, 1)[0] == 0,
            "a late number still picked a reviewer",
        )
        self.check("late number")
        signature = "requestReviewer(bytes32,uint256,uint256)"
        args = (project["id"], 1, 1)
        self.refuses(self.keeper, self.coordinator, error_data("TooEarly()"), signature, *args, value=self.sent)
        self.travel(requested + 6 * DAY + 1)
        receipt = self.send(
            self.keeper, self.coordinator, signature, *args, label="requestReviewer", value=self.sent, vrf=True
        )
        self.check("requestReviewer")
        seat, _ = self.review(project, 1, 1, self.drawn(receipt, 1))
        reviewer = self.seats[seat]["owner"]

        # Rejected, challenged by the creator without ETH, and upheld 2 to 1.
        decided = self.decide(project, 1, 1, seat, REJECT, "decide, reject")
        args = (project["id"], 1, "0x" + "44" * 32, "ipfs://claim")
        signature = "challenge(bytes32,uint256,bytes32,string)"
        self.refuses(self.challenger, self.court, error_data("Unauthorized()"), signature, *args)
        self.send(self.creator, self.court, signature, *args, label="challenge, without draw")
        self.move(self.creator, self.pool, 75 * UNIT)
        self.funds[self.court] += 75 * UNIT
        case = self.view(self.court, "caseCount()")[0] - 1
        receipt = self.send(
            self.keeper,
            self.court,
            "requestPanel(uint256)",
            case,
            label="requestPanel",
            value=self.sent,
            vrf=True,
        )
        self.check("requestPanel")
        evidence = (case, "0x" + "66" * 32, "ipfs://copy")
        self.send(self.keeper, self.court, "addEvidence(uint256,bytes32,string)", *evidence, label="addEvidence")
        panel, resolved = self.resolve(self.drawn(receipt, 3), [reviewer])
        self.ballot(case, panel, [UPHOLD, OVERTURN, UPHOLD], max(resolved + 2 * DAY, decided + 3 * DAY))
        cut = self.send(self.keeper, self.court, "settle(uint256)", case, label="Court.settle, upheld")
        self.seats[panel[1]]["reserve"] -= 20 * UNIT
        self.seats[panel[1]]["cut"] = cut["time"]
        self.funds[self.court] += 20 * UNIT
        for winner in (panel[0], panel[2]):
            self.pay(self.court, self.seats[winner]["owner"], 15 * UNIT)
        self.pay(self.court, reviewer, 45 * UNIT)
        self.funds[self.court] -= 20 * UNIT
        self.burn(20 * UNIT)
        self.check("upheld")
        self.settle_review(project, 1, 1, "Coordinator.settle, after uphold", fee_to=seat)
        self.check("fee after uphold")
        self.outcome(project, 1, 1, REJECTED)
        self.escrow_is(project, "attempt 1", stage=WORKING, strikes=1, attempt=1)

        # Attempt 2. The evidence cannot be downloaded.
        seat, _ = self.review(project, 1, 2, self.submit(project, 1))
        self.decide(project, 1, 2, seat, UNAVAILABLE, "decide, Unavailable")
        self.outcome(project, 1, 2, UNDECIDED)
        self.escrow_is(project, "attempt 2", stage=WORKING, strikes=1, attempt=2)

        # Attempt 3. Rejected, and the creator accepts that by submitting again.
        seat, _ = self.review(project, 1, 3, self.submit(project, 1))
        self.decide(project, 1, 3, seat, REJECT, "decide, reject")
        draw = self.submit(project, 1, label="submit over a rejection, with draw")
        self.outcome(project, 1, 3, REJECTED)
        self.settle_review(project, 1, 3, "Coordinator.settle, attempt already closed", fee_to=seat)
        self.check("fee of attempt 3")

        # Attempt 4. The reviewer stays silent, and there is no fifth attempt.
        seat, resolved = self.review(project, 1, 4, draw)
        args = (project["id"], 1, 4)
        self.refuses(
            self.keeper, self.coordinator, error_data("TooEarly()"), "settle(bytes32,uint256,uint256)", *args
        )
        self.travel(resolved + 2 * DAY + 1)
        cut = self.settle_review(project, 1, 4, "Coordinator.settle, silent reviewer")
        self.seats[seat]["balance"] -= 40 * UNIT
        self.seats[seat]["cut"] = cut["time"]
        self.burn(40 * UNIT)
        self.check("silent reviewer")
        self.outcome(project, 1, 4, UNDECIDED)
        pool = 150 * UNIT + 1
        self.escrow_is(project, "four attempts", state=REFUNDABLE, strikes=2, attempt=4, refundPool=pool)

        left = sum(taken for _, taken in shares.values())
        for who, (_, share) in shares.items():
            amount = pool * share // left
            self.send(who, project["escrow"], "refund()", label="refund")
            self.move(project["escrow"], who, amount)
            pool, left = pool - amount, left - share
            self.check("refund")
        same((pool, self.tokens[project["escrow"]]), (0, 0), "refund pool after the last refund")
        self.refuses(first, project["escrow"], error_data("NothingToDo()"), "refund()")
        # 160 paid in, 20 each for the released milestone and for attempts 1, 2 and 3.
        self.close(project, 80 * UNIT)

    def successful(self):
        """Two milestones approved, everything paid out, credential issued."""
        project = self.create("successful", [100 * UNIT, 100 * UNIT])
        shares = {self.funders[0]: (120 * UNIT, 120 * UNIT), self.funders[1]: (100 * UNIT, 80 * UNIT)}
        self.fund(project, shares)
        seat = self.approved_release(project, 0)
        self.settle_review(project, 0, 1, "Coordinator.settle, releases a milestone", fee_to=seat)
        self.check("milestone 1")
        refused = error_data("ProjectNotCompleted(bytes32,uint8)", project["id"], ACTIVE)
        self.refuses(self.keeper, self.nft, refused, "issue(bytes32)", project["id"])

        seat = self.approved_release(project, 1)
        self.send(self.keeper, project["escrow"], "finalize()", label="finalize, last milestone")
        self.check("finalize moves no token")
        self.settle_review(project, 1, 1, "Coordinator.settle, already finalized", fee_to=seat)
        self.check("milestone 2")
        for milestone in (0, 1):
            self.outcome(project, milestone, 1, RELEASED)
        self.escrow_is(project, "completed", state=COMPLETED, current=1, creatorCredit=200 * UNIT)
        self.send(self.creator, project["escrow"], "withdraw()", label="withdraw")
        self.move(project["escrow"], self.creator, 200 * UNIT)
        self.close(project, 120 * UNIT)

        self.send(self.keeper, self.nft, "issue(bytes32)", project["id"], label="CredentialNFT.issue")
        encoded = tool("cast", "abi-encode", "f(uint256,address,bytes32)", 11155111, self.registry, project["id"])
        token_id = int(keccak(encoded), 16)
        same(address(self.view(self.nft, "ownerOf(uint256)", token_id)[0]), self.creator, "owner of the credential")
        same(self.view(self.nft, "locked(uint256)", token_id)[0], 1, "locked")
        refused = error_data("CredentialNonTransferable()")
        move = "transferFrom(address,address,uint256)"
        self.refuses(self.creator, self.nft, refused, move, self.creator, self.keeper, token_id)
        raw = self.rpc("eth_call", {"to": self.nft, "data": calldata("tokenURI(uint256)", token_id)}, "latest")
        body = bytes.fromhex(raw[2:])
        uri = body[64 : 64 + int.from_bytes(body[32:64], "big")].decode()
        self.result["tokenURI"] = uri
        head, _, payload = uri.partition(",")
        need(head.startswith("data:application/json"), "tokenURI is not an on-chain JSON document")
        document = json.loads(base64.b64decode(payload) if head.endswith("base64") else payload)
        need(document.get("name"), "tokenURI has no name")
        self.result["credential"] = document

    def called_by_another(self):
        """The challenger sends no ETH, a reviewer pays for the panel, and the approval is overturned 3 to 0."""
        project = self.create("called by another", [100 * UNIT])
        self.fund(project, {self.funders[0]: (100 * UNIT, 100 * UNIT)})
        seat, _ = self.review(project, 0, 1, self.submit(project, 0))
        reviewer = self.seats[seat]["owner"]
        decided = self.decide(project, 0, 1, seat, APPROVE, "decide, approve")
        args = (project["id"], 0, "0x" + "44" * 32, "ipfs://claim")
        signature = "challenge(bytes32,uint256,bytes32,string)"
        self.send(self.challenger, self.court, signature, *args, label="challenge, without draw")
        self.move(self.challenger, self.pool, 75 * UNIT)
        self.funds[self.court] += 75 * UNIT
        case = self.view(self.court, "caseCount()")[0] - 1

        self.travel(self.now() + 2)
        now = self.now()
        free = [s for s in self.seats if s["owner"] != reviewer and s["cut"] is None and s["matures"] <= now]
        caller = free[0]["owner"]
        receipt = self.send(
            caller, self.court, "requestPanel(uint256)", case, label="requestPanel", value=self.sent, vrf=True
        )
        self.check("requestPanel by another")
        excluded = [reviewer, self.challenger, caller]
        panel, resolved = self.resolve(self.drawn(receipt, 3), excluded, tempting=caller)
        need(caller not in [self.seats[s]["owner"] for s in panel], "the caller of the panel sits on it")
        self.ballot(case, panel, [OVERTURN] * 3, max(resolved + 2 * DAY, decided + 3 * DAY))
        cut = self.send(self.keeper, self.court, "settle(uint256)", case, label="Court.settle, overturned")
        self.seats[seat]["balance"] -= 200 * UNIT
        self.seats[seat]["cut"] = cut["time"]
        self.funds[self.court] += 200 * UNIT
        self.pay(self.court, self.challenger, 75 * UNIT)
        self.pay(self.court, caller, 40 * UNIT)
        for juror in panel:
            self.pay(self.court, self.seats[juror]["owner"], 15 * UNIT)
        self.funds[self.court] -= 115 * UNIT
        self.burn(115 * UNIT)
        self.check("overturned, called by another")
        same(self.funds[self.court], 0, "Court funds after the case")
        self.outcome(project, 0, 1, APPROVAL_OVERTURNED)
        self.settle_review(project, 0, 1, "Coordinator.settle, after overturn")
        self.travel(self.view(project["escrow"], "workDeadline()")[0] + 1)
        self.send(self.keeper, project["escrow"], "expire()", label="expire, past the work deadline")
        self.send(self.funders[0], project["escrow"], "refund()", label="refund")
        self.move(project["escrow"], self.funders[0], 100 * UNIT)
        self.close(project, 80 * UNIT)
        self.result["calledByAnother"] = {"challenger": 75, "caller": 40, "callerKeptOffThePanel": True}

    def leave(self):
        """Everybody takes everything out. The spec leaves nothing in the Pool then."""
        expected = {"tokens in the Pool before leaving": self.tokens[self.pool]}
        expected["deposits"] = sum(s["balance"] + s["reserve"] for s in self.seats)
        expected["credits"] = sum(self.credit.values())
        same(sum(self.funds.values()), 0, "funds of the modules after all projects")
        for i, seat in enumerate(self.seats):
            self.send(seat["owner"], self.pool, "requestExit(uint256)", i, label="requestExit")
        for i, seat in enumerate(self.seats):
            self.send(seat["owner"], self.pool, "withdrawSeat(uint256)", i, label="withdrawSeat")
            self.move(self.pool, seat["owner"], seat["balance"] + seat["reserve"])
            seat.update(balance=0, reserve=0)
        for who, amount in self.credit.items():
            if amount:
                self.send(who, self.pool, "claim()", label="claim")
                self.move(self.pool, who, amount)
                self.credit[who] = 0
        self.check("everybody left")
        for getter in ("walletCount()", "liveSeats()"):
            same(self.view(self.pool, getter)[0], 0, getter)
        same(self.tokens[self.pool], 0, "tokens left in the Pool")
        # 2 x 115 overturned, 20 minority juror, 20 Unavailable, 40 silent reviewer.
        same(self.tokens[DEAD], 310 * UNIT, "tokens burned in total")
        expected["tokens in the Pool at the end"] = 0
        expected["burned"] = self.tokens[DEAD]
        self.result["finalPool"] = expected
        self.result["finalTokens"] = {self.names[who]: amount for who, amount in self.tokens.items()}

    def too_early(self):
        """A new reviewer changes their mind at once: asking is allowed, the money has to wait for 7 days."""
        who, seat = self.keeper, len(self.seats)
        self.send(self.deployer, self.token, "transfer(address,uint256)", who, 240 * UNIT, label="token transfer")
        self.move(self.deployer, who, 240 * UNIT)
        self.send(who, self.token, "approve(address,uint256)", self.pool, 2**256 - 1, label="token approve")
        receipt = self.send(who, self.pool, "stake()", label="stake")
        self.move(who, self.pool, 240 * UNIT)
        matures = receipt["time"] + 7 * DAY
        self.seats.append(
            {"owner": who, "balance": 200 * UNIT, "reserve": 40 * UNIT, "matures": matures, "cut": None}
        )
        self.send(who, self.pool, "requestExit(uint256)", seat, label="requestExit")
        refused = error_data("TooEarly()")
        self.refuses(who, self.pool, refused, "withdrawSeat(uint256)", seat)
        self.travel(matures - 60)
        self.refuses(who, self.pool, refused, "withdrawSeat(uint256)", seat)
        self.check("too early to leave")
        self.travel(matures)
        self.send(who, self.pool, "withdrawSeat(uint256)", seat, label="withdrawSeat")
        self.move(self.pool, who, 240 * UNIT)
        self.seats[seat].update(balance=0, reserve=0)
        self.check("left after 7 days")
        same(self.tokens[self.pool], 0, "tokens left in the Pool")
        self.result["tooEarly"] = {"refusedAtOnce": True, "refusedAMinuteBefore": True, "paidAfter7Days": 240}


# ------------------------------------------------------------------------------------------------ report


def compare(result):
    rows = []
    for label, before in PROTOTYPE.items():
        values = result["gas"][label]
        now = values[PROTOTYPE_KEPT_LAST[label] - 1] if label in PROTOTYPE_KEPT_LAST else values[0]
        change = (now - before) / before
        rows.append({"step": label, "prototype": before, "now": now, "change": round(change, 4)})
    result["comparison"] = rows
    result["above20Percent"] = [row for row in rows if abs(row["change"]) > 0.20]


def show(result):
    print(f"\n{'compared with the prototype':44}{'prototype':>12}{'now':>12}{'change':>9}")
    for row in result["comparison"]:
        mark = "  <-- above 20%" if abs(row["change"]) > 0.20 else ""
        print(f"{row['step']:44}{row['prototype']:>12,}{row['now']:>12,}{row['change']:>+9.1%}{mark}")
    print(f"\n{'deployment':20}{'total':>12}{'state':>12}{'execution':>12}{'of the cap':>11}{'runtime':>9}{'initcode':>9}")
    for name, row in result["deployments"].items():
        share = row["executionGasDerived"] / TX_GAS_CAP
        numbers = f"{row['gasUsed']:>12,}{row['stateGasDerived']:>12,}{row['executionGasDerived']:>12,}{share:>11.1%}"
        print(f"{name:20}{numbers}{row['runtimeBytes']:>9,}{row['initcodeBytes']:>9,}")
    print(f"\n{'every kind of transaction':60}{'count':>6}{'min':>12}{'max':>12}")
    for label, values in result["gas"].items():
        print(f"{label:60}{len(values):>6}{min(values):>12,}{max(values):>12,}")
    for name in ("statePricing", "callback", "vrfPrice", "finalPool"):
        print(f"\n{name}: {json.dumps(result[name])}")


def build(folder):
    """Compile into a temporary folder, so that the working tree is not touched."""
    environment = {**os.environ, "FOUNDRY_PROFILE": "v3"}
    paths = ["src/v3", "src/mocks/MockUSDC.sol"]
    options = ["--out", folder / "out", "--cache-path", folder / "cache"]
    tool("forge", "build", *paths, *options, cwd=CONTRACTS, env=environment)
    return folder / "out"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("output", type=Path, help="where to write the JSON result, outside the repository")
    parser.add_argument("--rpc", choices=PUBLIC_RPCS, help="use only this public RPC")
    options = parser.parse_args()
    output = options.output.resolve()
    if output.is_relative_to(REPO):
        parser.error("the result must be written outside the repository")
    if "1.8.4" not in tool("anvil", "--version"):
        parser.error("anvil 1.8.4 is required")

    signal.signal(signal.SIGTERM, lambda *_: sys.exit(1))  # so that a killed run still stops its anvil
    started = time.time()
    result = {"ok": False, "gas": {}, "deployments": {}, "draws": []}
    with tempfile.TemporaryDirectory(prefix="v3-fork-") as name:
        folder = Path(name)
        with open(folder / "anvil.log", "w") as log:
            node = Node(log)
            try:
                out = build(folder)
                gas_price = None
                for url in [options.rpc] if options.rpc else PUBLIC_RPCS:
                    try:
                        same(int(ask(url, "eth_chainId"), 16), 11155111, "chain id")
                        # A few blocks back, because the servers behind one public address are not all equally new.
                        block = int(ask(url, "eth_blockNumber"), 16) - 5
                        header = ask(url, "eth_getBlockByNumber", hex(block), False)
                        gas_price = int(ask(url, "eth_gasPrice"), 16)
                        node.start(url, block)
                        break
                    except (OSError, RpcError, RuntimeError, TypeError, ValueError) as error:
                        print(f"{url} is not usable: {error}", file=sys.stderr)
                        node.stop()
                        gas_price = None
                if gas_price is None:
                    raise RuntimeError("no public RPC is usable")
                # Only an Amsterdam block has this field (EIP-7928), so Sepolia and the fork follow the same rules.
                need("blockAccessListHash" in header, "Sepolia does not look like Amsterdam any more")
                same(node.rpc("anvil_nodeInfo")["hardFork"].lower(), "amsterdam", "hardfork of the fork")
                same(node.rpc("eth_accounts"), [], "built-in accounts of anvil")
                base_fee = int(header["baseFeePerGas"], 16)
                result["fork"] = {"rpc": url, "block": block, "baseFee": base_fee, "hardfork": "amsterdam"}
                print(f"fork of Sepolia at block {block}, gas price {gas_price} wei, {url}")

                run = Run(node, result)
                run.gas_price = max(gas_price, 2 * base_fee)
                run.setup(out)
                run.quote()
                for step in (run.overturned, run.refunded, run.successful, run.called_by_another, run.leave, run.too_early):
                    step()
                    print(f"{step.__name__}: every balance matches ({time.time() - started:.0f} s)")
                result["balanceComparisons"] = run.checks
                compare(result)
                show(result)
                result["ok"] = True
            except Exception as error:  # the result file must say why, whatever went wrong
                result["error"] = f"{type(error).__name__}: {error}"
                print(f"FAILED: {result['error']}", file=sys.stderr)
            finally:
                node.stop()
    result["seconds"] = round(time.time() - started)
    output.write_text(json.dumps(result, indent=2) + "\n")
    print(f"\n{'OK' if result['ok'] else 'FAILED'}: {output} ({result['seconds']} s)")
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
