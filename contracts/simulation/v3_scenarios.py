#!/usr/bin/env python3
"""Scripted v3 projects with the exact end balances that the spec predicts (docs/V3_SPEC.vi.md).

    python3 contracts/simulation/v3_scenarios.py            # rewrite contracts/test/v3/differential/ScenarioData.sol
    python3 contracts/simulation/v3_scenarios.py --check    # fail if it would change

test/v3/differential/Differential.t.sol runs every scenario on the real contracts and compares each balance.
Standard library only, fixed seed. ScenarioData.sol holds the scenarios as packed numbers,
because foundry.toml gives tests no permission to read files.

Imported from v3_economics.py, which stays the reference for money:
  C       every amount, strike and attempt limit, and the two reviewer draw periods.
  Ledger  every token move goes through it, so nothing can appear or vanish.
  play    prices each review and each appeal. It is not patched: a scripted random source and a scripted strategy
          make it take exactly the events of the scenario. Milestones that play can express from start to end
          are replayed whole, which also checks strikes, attempts and release.
  draw    picks reviewers and jurors, fed with the keccak picks of the spec instead of random numbers.
  panel_value  second check of what an upheld reviewer gets out of the bond.
play() gives the bond and the bounty to one wallet, "attacker". Here the bounty goes to whoever paid for the last panel
draw, so the two are compared as a sum and then paid apart.
New here, written from the spec, because v3_economics.py has no such notion: keccak-256, time and deadlines, who may do
what when, seats (maturity, exit, cuts, busy), the draw queue, failed draws, appeals without a panel, juror reserves
that are already partly used, budgets, refunds in token units, and which contract holds which amount.
"""
import argparse
import collections
import random
import sys
from pathlib import Path

import v3_economics as econ

SEED = 20261227
SCENARIOS = 1040
BATCH = 26
OUT = Path(__file__).resolve().parent.parent / "test" / "v3" / "differential"
UNIT = 10 ** 6
DAY = 86400
T0 = 1_800_000_000          # V3Base._deploy() warps here

COUNTS = ("MAX_STRIKES", "MAX_ATTEMPTS", "DRAW_WINDOW", "REDRAW_DELAY")
K = {name: value if name in COUNTS else value * UNIT for name, value in econ.C.items()}

# Times of the spec that v3_economics.py does not have (section 4).
MATURITY, VRF_TIMEOUT, DRAW_EXPIRY = 7 * DAY, DAY, 3 * DAY
REVIEW_PERIOD, CHALLENGE_WINDOW, RETRY_PERIOD = 2 * DAY, 3 * DAY, 7 * DAY
COMMIT_PERIOD, REVEAL_PERIOD, PANEL_WINDOW = 2 * DAY, DAY, 3 * DAY
REVIEW_LIMIT, APPEAL_LIMIT = 20 * DAY, 10 * DAY
DRAW_WINDOW, REDRAW_DELAY = K["DRAW_WINDOW"] * DAY, K["REDRAW_DELAY"] * DAY
MAX_TRIES = 256

STATES = ("Funding", "Active", "Refundable", "Completed")
STAGES = ("Working", "InReview", "Held", "Challenged")
RESULTS = ("None", "Released", "Rejected", "ApprovalOverturned", "RejectionOverturned", "Undecided")
FUNDING, ACTIVE, REFUNDABLE, COMPLETED = range(4)
WORKING, IN_REVIEW, HELD, CHALLENGED = range(4)
NONE, RELEASED, REJECTED, APPROVAL_OVERTURNED, REJECTION_OVERTURNED, UNDECIDED = range(6)
APPROVE, REJECT, UNAVAILABLE = 1, 2, 3
UPHOLD, OVERTURN = 1, 2
WAITING, FOUND, FAILED = range(3)

CREATOR, OUTSIDER, FUNDERS, FIRST_SEAT_WALLET = 0, 1, (2, 3, 4), 5

# The Solidity runner knows an operation by its place in this list.
OPS = ("skip", "stake", "create", "contribute", "submit", "request_reviewer", "word", "process", "drawn", "decide",
       "challenge", "request_panel", "commit", "reveal", "court_settle", "settle", "finalize", "expire", "top_up", "exit",
       "withdraw", "refund", "close_budget", "claim", "withdraw_seat", "broken", "check",
       "early_withdrawal")


# ---------------------------------------------------------------- keccak-256 (hashlib.sha3_256 pads differently)

MASK = (1 << 64) - 1


def _round_constants():
    out, r = [], 1
    for _ in range(24):
        value = 0
        for j in range(7):
            if r & 1:
                value |= 1 << ((1 << j) - 1)
            r = (r << 1) ^ (0x171 if r & 0x80 else 0)
        out.append(value)
    return out


def _rotations():
    """[(target lane, source lane, turn)] of the rho and pi steps, lanes numbered x + 5y."""
    out, x, y = [(0, 0, 0)], 1, 0
    for t in range(24):
        turn = (t + 1) * (t + 2) // 2 % 64
        out.append((y + 5 * ((2 * x + 3 * y) % 5), x + 5 * y, turn))
        x, y = y, (2 * x + 3 * y) % 5
    return out


ROUND, TURNS = _round_constants(), _rotations()


def keccak256(data):
    rate = 136
    padded = bytearray(data) + b"\x01" + bytes(rate - 1 - len(data) % rate)
    padded[-1] |= 0x80
    a = [0] * 25
    for start in range(0, len(padded), rate):
        for i in range(rate // 8):
            a[i] ^= int.from_bytes(padded[start + 8 * i:start + 8 * i + 8], "little")
        for constant in ROUND:
            c = [a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20] for x in range(5)]
            d = [c[x - 1] ^ ((c[(x + 1) % 5] << 1 | c[(x + 1) % 5] >> 63) & MASK) for x in range(5)]
            b = [0] * 25
            for target, source, turn in TURNS:
                lane = a[source] ^ d[source % 5]
                b[target] = (lane << turn | lane >> (64 - turn)) & MASK
            a = [b[i] ^ (~b[i - i % 5 + (i + 1) % 5] & b[i - i % 5 + (i + 2) % 5]) for i in range(25)]
            a[0] ^= constant
    return b"".join(lane.to_bytes(8, "little") for lane in a[:4])


def keccak_self_test():
    known = {b"": "c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470",
             b"abc": "4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45",
             # selector of ERC-20 transfer, and an input longer than one block
             b"transfer(address,uint256)": "a9059cbb2ab09eb219583f4a59a5d0623ade346d962bcd4e46b11da047c9049b"}
    for data, digest in known.items():
        assert keccak256(data).hex() == digest, data
    assert len({keccak256(bytes(n)) for n in (135, 136, 137, 272)}) == 4


PICKS = {}


def pick(word, i):
    """uint256(keccak256(abi.encode(word, i)))"""
    if (word, i) not in PICKS:
        PICKS[word, i] = int.from_bytes(keccak256(word.to_bytes(32, "big") + i.to_bytes(32, "big")), "big")
    return PICKS[word, i]


# ---------------------------------------------------------------- driving the imported ledger

class OutOfTries(Exception):
    pass


class PickSource:
    """Random source for econ.draw: the i-th number selects live[keccak(word, i) % snapshot]."""

    def __init__(self, word, snapshot):
        self.word, self.snapshot, self.tries = word, snapshot, 0

    def random(self):
        if self.tries == MAX_TRIES:
            raise OutOfTries
        index = pick(self.word, self.tries) % self.snapshot
        self.tries += 1
        return (index + 0.5) / self.snapshot


class Script:
    """Random source that gives exactly the listed numbers."""

    def __init__(self, numbers):
        self.numbers = list(numbers)

    def random(self):
        return self.numbers.pop(0)


class ScriptedGame:
    """Stands where play() expects a Game. "sabotage" only means that the evidence is good."""
    kind, c, error, v = "sabotage", 0.0, 0.5, 0

    def __init__(self, k, acts):
        self.k, self.acts = k, list(acts)

    def quits(self, strikes, attempts):
        return False

    def best(self, strikes, attempts, who):
        return self.acts.pop(0)

    def jurors(self, strikes, attempts, who, act):
        return [0]


SEATS_IN_PLAY = 64


def imported(events, limits=None):
    """Run econ.play on [(act, reviewer seat, juror seats, votes)] and return (released, balance changes, facts)."""
    yes, no, numbers = 0.0, 1.0, []             # play compares with 0.5: below is "it happens"
    for act, reviewer, jurors, votes in events:
        numbers += [(reviewer + 0.5) / SEATS_IN_PLAY, no, no]       # the seat, not silent, not wrong
        if act == "reject":
            numbers.append(no)                                      # nobody challenges
        numbers += [(j + 0.5) / SEATS_IN_PLAY for j in jurors]
        for vote in votes:
            by_default = UPHOLD if act == "approve_and_challenge" else OVERTURN
            numbers += [yes] if not vote else [no, no if vote == by_default else yes]
    rng, game = Script(numbers), ScriptedGame(dict(K, **(limits or {})), [e[0] for e in events])
    out = econ.play(rng, game, SEATS_IN_PLAY, 0, silent=0.5)
    assert not rng.numbers and not game.acts, "play() did not take the scripted path"
    return out


def one_attempt(act, reviewer, jurors=(), votes=()):
    return imported([(act, reviewer, jurors, votes)], {"MAX_ATTEMPTS": 1})[1]


# ---------------------------------------------------------------- the contracts as the spec describes them

class Bag:
    def __init__(self, **values):
        self.__dict__.update(values)


class World:
    """One project on a fresh deployment. Each method is one transaction: it checks that the spec allows it now."""

    def __init__(self, amounts, work, funding, seat_wallets):
        self.amounts, self.work, self.funding = amounts, work, funding
        self.t, self.ops, self.led = T0, [], econ.Ledger()
        self.seats, self.draws, self.head = [], [], 0
        self.attempts, self.cases = {}, []
        self.state, self.stage, self.current, self.attempt, self.strikes = FUNDING, WORKING, 0, 0, 0
        self.work_deadline = self.stage_since = 0
        self.approved = False
        self.paid_out, self.contributed, self.remaining = 0, {}, 0
        self.deadline, self.created, self.broken = 0, False, False
        self.wallets = max(max(seat_wallets) + 1, FIRST_SEAT_WALLET)
        self.first_seats = list(seat_wallets)
        self.facts, self.replayable = collections.Counter(), {}
        for wallet in seat_wallets:
            self._stake(wallet)

    # -------- money

    def has(self, account):
        return self.led.net.get(account, 0)

    def give(self, wallet, amount):
        self.led.move("faucet", ("token", wallet), amount)

    def emit(self, name, *args):
        self.ops.append((name, *args))

    def need(self, condition, why):
        if not condition:
            raise AssertionError(f"the script breaks the spec: {why} at op {len(self.ops)}")

    # -------- time, seats

    def skip(self, seconds):
        assert seconds >= 0
        if seconds:
            self.t += seconds
            self.emit("skip", seconds)

    def _stake(self, wallet):
        self.need(all(s.wallet != wallet or s.exit_at for s in self.seats), "one seat per wallet")
        self.give(wallet, K["SEAT"] + K["RESERVE"])
        seat = len(self.seats)
        self.led.move(("token", wallet), ("balance", seat), K["SEAT"])
        self.led.move(("token", wallet), ("reserve", seat), K["RESERVE"])
        self.seats.append(Bag(wallet=wallet, matures=self.t + MATURITY, exit_at=0, freed_at=0, cut_at=0, reviewing=False,
                              duties=0, gone=False))
        self.wallets = max(self.wallets, wallet + 1)

    def stake(self, wallet):
        self._stake(wallet)
        self.emit("stake", wallet)

    def busy(self, s):
        return s.reviewing or s.duties > 0

    def missing(self, seat):
        return K["SEAT"] + K["RESERVE"] - self.has(("balance", seat)) - self.has(("reserve", seat))

    def can_top_up(self, seat):
        s = self.seats[seat]
        queue_ok = self.head == len(self.draws) or self.draws[self.head].at > s.cut_at
        return not self.busy(s) and not s.exit_at and self.missing(seat) > 0 and queue_ok

    def top_up(self, seat):
        self.need(self.can_top_up(seat), "top up")
        s = self.seats[seat]
        for part, full in (("balance", K["SEAT"]), ("reserve", K["RESERVE"])):
            amount = full - self.has((part, seat))
            self.give(s.wallet, amount)
            self.led.move(("token", s.wallet), (part, seat), amount)
        s.cut_at, s.matures = 0, self.t + MATURITY
        self.emit("top_up", seat)
        self.facts["top-up"] += 1

    def exit(self, seat):
        s = self.seats[seat]
        self.need(not s.exit_at, "exit twice")
        s.exit_at = self.t
        self.emit("exit", seat)
        self.facts["exit requested"] += 1

    def can_withdraw_seat(self, seat):
        s = self.seats[seat]
        queue_ok = self.head == len(self.draws) or self.draws[self.head].at > s.exit_at
        left = self.has(("balance", seat)) + self.has(("reserve", seat))
        return s.exit_at and self.t >= s.matures and not s.gone and not self.busy(s) and queue_ok and left > 0

    def withdraw_seat(self, seat):
        """Only used after the last draw: the spec does not say how the draw list is reordered."""
        self.need(self.can_withdraw_seat(seat), "withdraw seat")
        s = self.seats[seat]
        for part in ("balance", "reserve"):
            self.led.move((part, seat), ("token", s.wallet), self.has((part, seat)))
        s.gone = True
        self.emit("withdraw_seat", seat)
        self.facts["seat withdrawn"] += 1

    def early_withdrawal(self, seat):
        """A withdrawal that fails only because the last deposit is younger than 7 days."""
        s = self.seats[seat]
        self.need(s.exit_at and not s.gone and self.t < s.matures, "early withdrawal")
        self.emit("early_withdrawal", seat)
        self.facts["withdrawal refused before 7 days"] += 1

    # -------- funding

    def create(self):
        self.need(len({s.wallet for s in self.seats if not s.exit_at}) >= 8, "8 wallets")
        budget = K["MAX_ATTEMPTS"] * K["FEE"] * len(self.amounts)
        self.give(CREATOR, budget)
        self.led.move(("token", CREATOR), "budget", budget)
        self.deadline, self.created = self.t + self.funding, True
        self.emit("create")

    def goal(self):
        return sum(self.amounts)

    def contribute(self, wallet, amount):
        self.need(self.state == FUNDING and self.t <= self.deadline and wallet != CREATOR, "contribute")
        self.give(wallet, amount)
        taken = min(amount, self.goal() - sum(self.contributed.values()))
        self.led.move(("token", wallet), "escrow", taken)
        self.contributed[wallet] = self.contributed.get(wallet, 0) + taken
        self.remaining = sum(self.contributed.values())
        if self.remaining == self.goal():
            self.state, self.work_deadline = ACTIVE, self.t + self.work[0]
        self.emit("contribute", wallet, amount)

    # -------- draws

    def _request(self, module, count, case=None):
        self.need(not self.broken, "the wrapper is broken")
        self.draws.append(Bag(at=self.t, snapshot=len(self.seats), module=module, count=count, word=None, status=WAITING,
                              resolved_at=0, found=[], done=0, milestone=self.current, attempt=self.attempt, case=case))
        return len(self.draws) - 1

    def outcome(self, d, word):
        """(seats or None, tries, why it failed), the same whenever it is worked out."""
        a = self.attempts[d.milestone, d.attempt]
        party = {CREATOR, *self.contributed}
        party |= {self.seats[r].wallet for r in self.reviewers(d.milestone, d.attempt)}
        if d.case is not None:
            party |= {self.cases[d.case].challenger, self.cases[d.case].caller}
        excluded = {i for i, s in enumerate(self.seats[:d.snapshot])
                    if s.matures > d.at or 0 < s.exit_at < d.at or 0 < s.cut_at < d.at or s.wallet in party}
        assert a is not None
        source = PickSource(word, d.snapshot)
        # econ.draw gives up at once when nobody is left; the contract finds out after 256 tries
        try:
            found = econ.draw(source, d.snapshot, excluded, d.count)
        except OutOfTries:
            found = None
        if found is None:
            return None, MAX_TRIES, "nobody"
        assert all(0 <= x < d.snapshot for x in found)
        if d.count == 1 and (self.seats[found[0]].reviewing or self.seats[found[0]].freed_at >= d.at):
            return None, source.tries, "busy"
        return found, source.tries, None

    def reviewers(self, milestone, attempt):
        return [a.reviewer for (m, n), a in self.attempts.items() if m == milestone and n <= attempt and a.reviewer is not None]

    def word(self, draw, word):
        d = self.draws[draw]
        if d.word is None and d.status == WAITING and self.t <= d.at + VRF_TIMEOUT:
            d.word = word
        else:
            self.facts["word ignored"] += 1
        self.emit("word", draw, word)

    def process(self, tries):
        self.emit("process", tries)
        progress = False
        while tries and self.head < len(self.draws):
            d = self.draws[self.head]
            if self.t > d.at + DRAW_EXPIRY or (d.word is None and self.t > d.at + VRF_TIMEOUT):
                self._resolve(d, None, "no word" if d.word is None else "not processed")
                tries -= 1
            elif d.word is None:
                break
            else:
                found, needed, why = self.outcome(d, d.word)
                step = min(tries, needed - d.done)
                d.done, tries = d.done + step, tries - step
                if d.done == needed:
                    self._resolve(d, found, why)
            progress = True
        self.need(progress, "nothing to process")

    def _resolve(self, d, found, why):
        d.status, d.resolved_at = FOUND if found else FAILED, self.t
        d.found = found or []
        kind = "reviewer draw" if d.count == 1 else "panel draw"
        self.facts[f"{kind}: {'found' if found else why}"] += 1
        if found and d.case is None:
            self.attempts[d.milestone, d.attempt].reviewer = found[0]
            self.seats[found[0]].reviewing = True
        elif found:
            self.cases[d.case].jurors = found
            for seat in found:
                self.seats[seat].duties += 1
        self.emit("drawn", self.head, d.status, *d.found)
        self.head += 1

    # -------- one attempt

    def now(self):
        return self.attempts[self.current, self.attempt]

    def _end(self, result):
        self.now().result = result
        self.strikes += result in (REJECTED, APPROVAL_OVERTURNED)
        if self.strikes == K["MAX_STRIKES"] or self.attempt == K["MAX_ATTEMPTS"]:
            self.state = REFUNDABLE
        else:
            self.stage, self.work_deadline = WORKING, max(self.work_deadline, self.t + RETRY_PERIOD)
        self.facts["result " + RESULTS[result]] += 1

    def submit(self, mode):
        """mode 0: without ETH. 1: with ETH. 2: the wrapper is broken, so first try with ETH and fail, then without."""
        self.need(self.state == ACTIVE, "submit")
        if self.stage == HELD and not self.approved:
            self.need(self.strikes + 1 < K["MAX_STRIKES"] and self.attempt < K["MAX_ATTEMPTS"], "no attempt left")
            self._end(REJECTED)
            self.facts["rejection accepted by a new submission"] += 1
        self.need(self.stage == WORKING and self.t <= self.work_deadline, "submit")
        self.need((mode == 2) == (self.broken and mode > 0), "submit mode")
        self.attempt += 1
        self.stage, self.stage_since = IN_REVIEW, self.t
        self.attempts[self.current, self.attempt] = Bag(
            submitted=self.t, requested=0, draw=None, reviewer=None, decision=0, settled=False, case=None, verdict=False,
            overturned=False, result=NONE)
        self.emit("submit", mode)
        self.facts["submitted while the wrapper is broken"] += mode == 2
        if mode == 1:
            self.now().draw, self.now().requested = self._request("coordinator", 1), self.t

    def unanswered(self, draw):
        return draw is None or self.draws[draw].status == FAILED

    def request_reviewer(self):
        a = self.now()
        self.need(self.state == ACTIVE and self.stage == IN_REVIEW and not a.settled and self.unanswered(a.draw)
                  and self.t <= a.submitted + DRAW_WINDOW and (a.draw is None or self.t > a.requested + REDRAW_DELAY),
                  "request reviewer")
        a.draw, a.requested = self._request("coordinator", 1), self.t
        self.emit("request_reviewer")

    def decide(self, decision):
        a = self.now()
        self.need(self.stage == IN_REVIEW and a.reviewer is not None and not a.decision
                  and self.t <= self.draws[a.draw].resolved_at + REVIEW_PERIOD, "decide")
        a.decision = decision
        self.emit("decide", self.seats[a.reviewer].wallet, decision)
        if decision == UNAVAILABLE:
            net = one_attempt("unavailable", a.reviewer)
            self.led.move("budget", "burn", net["burn"])
            assert -net["creator"] == net["burn"] and a.reviewer not in net
            a.settled = True
            self._free(a.reviewer)
            self.facts["attempts priced by play()"] += 1
            self._end(UNDECIDED)
        else:
            self.approved, self.stage, self.stage_since = decision == APPROVE, HELD, self.t

    def _free(self, seat):
        s = self.seats[seat]
        assert s.reviewing
        s.reviewing, s.freed_at = False, self.t

    def can_finalize(self):
        return self.state == ACTIVE and self.stage == HELD and self.t > self.stage_since + CHALLENGE_WINDOW

    def _finalize(self):
        self.need(self.can_finalize(), "finalize")
        if not self.approved:
            return self._end(REJECTED)
        self.now().result = RELEASED
        self.facts["result Released"] += 1
        amount = self.amounts[self.current]
        self.led.move("escrow", "creatorCredit", amount)
        self.paid_out += amount
        if self.current + 1 == len(self.amounts):
            self.state = COMPLETED
        else:
            self.current += 1
            self.attempt = self.strikes = 0
            self.stage, self.work_deadline = WORKING, self.t + self.work[self.current]

    def finalize(self):
        self._finalize()
        self.emit("finalize")
        self.facts["finalize"] += 1

    def can_expire(self):
        limit = {WORKING: self.work_deadline, IN_REVIEW: self.stage_since + REVIEW_LIMIT}
        if self.state == FUNDING:
            return self.t > self.deadline
        if self.state != ACTIVE or self.stage == HELD:
            return False
        if self.stage == CHALLENGED:
            return self.t > self.cases[self.now().case].at + APPEAL_LIMIT
        return self.t > limit[self.stage]

    def expire(self):
        self.need(self.can_expire(), "expire")
        self.facts["expire in " + (STAGES[self.stage] if self.state == ACTIVE else "Funding")] += 1
        if self.state == FUNDING or self.stage == WORKING:
            self.state = REFUNDABLE
        else:
            self._end(UNDECIDED)
        self.emit("expire")

    def can_settle(self, key):
        a = self.attempts[key]
        if a.settled:
            return False
        if a.reviewer is None:
            return self.unanswered(a.draw) and self.t > a.submitted + DRAW_WINDOW
        if not a.decision:
            return self.t > self.draws[a.draw].resolved_at + REVIEW_PERIOD
        if a.case is not None and not a.verdict:
            return False
        return a.result != NONE or self.can_finalize()

    def settle(self, key):
        self.need(self.can_settle(key), "settle")
        a = self.attempts[key]
        a.settled = True
        if a.reviewer is None:
            if a.result == NONE:
                self._end(UNDECIDED)
        elif not a.decision:
            net = one_attempt("silent", a.reviewer)
            self.led.move(("balance", a.reviewer), "burn", net["burn"])
            assert -net[a.reviewer] == net["burn"] and "creator" not in net
            self._cut(a.reviewer)
            self._free(a.reviewer)
            self.facts["attempts priced by play()"] += 1
            if a.result == NONE:
                self._end(UNDECIDED)
        else:
            if a.result == NONE:
                self._finalize()
            if not a.overturned:
                net = one_attempt("approve" if a.decision == APPROVE else "reject", a.reviewer)
                self.led.move("budget", ("credit", self.seats[a.reviewer].wallet), net[a.reviewer])
                assert -net["creator"] == net[a.reviewer]
            self.facts["attempts priced by play()"] += a.case is None
            self._free(a.reviewer)
        self.emit("settle", *key)

    def _cut(self, seat):
        self.seats[seat].cut_at = self.seats[seat].cut_at or self.t

    # -------- appeals

    def can_challenge(self, wallet):
        if self.state != ACTIVE or self.stage != HELD or self.now().case is not None:
            return False
        if self.t > self.stage_since + CHALLENGE_WINDOW:
            return False
        if self.approved:
            return wallet not in (CREATOR, self.seats[self.now().reviewer].wallet)
        return wallet == CREATOR

    def challenge(self, wallet, mode):
        self.need(self.can_challenge(wallet), "challenge")
        self.need((mode == 2) == (self.broken and mode > 0), "challenge mode")
        self.give(wallet, K["BOND"])
        self.led.move(("token", wallet), "court", K["BOND"])
        case = Bag(key=(self.current, self.attempt), challenger=wallet, caller=None, at=self.t, draw=None, settled=False,
                   public_until=self.stage_since + CHALLENGE_WINDOW, jurors=[], sealed=[0] * 3, votes=[0] * 3)
        self.cases.append(case)
        self.now().case = len(self.cases) - 1
        self.stage = CHALLENGED
        self.emit("challenge", wallet, mode)
        self.facts["challenged while the wrapper is broken"] += mode == 2
        if mode == 1:
            case.draw, case.caller = self._request("court", 3, len(self.cases) - 1), wallet

    def request_panel(self, number, wallet):
        c = self.cases[number]
        self.need(not c.settled and self.unanswered(c.draw) and self.t <= c.at + PANEL_WINDOW, "request panel")
        self.facts["a later caller replaces the one before"] += c.caller not in (None, wallet)
        c.draw, c.caller = self._request("court", 3, number), wallet
        self.emit("request_panel", number, wallet)

    def sealing_ends(self, c):
        return max(self.draws[c.draw].resolved_at + COMMIT_PERIOD, c.public_until)

    def commit(self, number, slot, vote):
        c = self.cases[number]
        self.need(c.jurors and not c.sealed[slot] and self.t <= self.sealing_ends(c), "commit")
        c.sealed[slot] = vote
        self.emit("commit", number, self.seats[c.jurors[slot]].wallet, vote)

    def reveal(self, number, slot):
        c = self.cases[number]
        end = self.sealing_ends(c)
        self.need(c.sealed[slot] and not c.votes[slot] and not c.settled and end < self.t <= end + REVEAL_PERIOD, "reveal")
        c.votes[slot] = c.sealed[slot]
        self.emit("reveal", number, self.seats[c.jurors[slot]].wallet, c.votes[slot])

    def can_court_settle(self, number):
        c = self.cases[number]
        if c.settled:
            return False
        if not c.jurors:
            return self.unanswered(c.draw) and self.t > c.at + PANEL_WINDOW
        return all(c.votes) or self.t > self.sealing_ends(c) + REVEAL_PERIOD

    def court_settle(self, number):
        self.need(self.can_court_settle(number), "court settle")
        c = self.cases[number]
        a = self.attempts[c.key]
        c.settled = a.verdict = True
        upheld, overturned = c.votes.count(UPHOLD), c.votes.count(OVERTURN)
        verdict = UPHOLD if upheld >= 2 else OVERTURN if overturned >= 2 else 0
        a.overturned = verdict == OVERTURN
        kind = "approval" if a.decision == APPROVE else "rejection"
        if not c.jurors:
            self._no_panel(c)
            self.facts[f"{kind} appeal without panel: {'never asked' if c.draw is None else 'draws failed'}"] += 1
        else:
            self._panel_money(c, a, verdict)
            silent = 3 - upheld - overturned
            self.facts[f"{kind} appeal U{upheld} O{overturned} S{silent}"] += 1
            if c.caller != c.challenger:
                self.facts[f"{kind} {('undecided', 'upheld', 'overturned')[verdict]}, panel called by another wallet"] += 1
            self.facts["sealed but never opened votes"] += sum(1 for s, v in zip(c.sealed, c.votes) if s and not v)
        assert self.has("court") % K["BOND"] == 0
        if a.result == NONE:
            if self.t > c.at + APPEAL_LIMIT:
                self.facts["verdict after 10 days"] += 1
                self._end(UNDECIDED)
            elif verdict == 0:
                self._end(UNDECIDED)
            elif a.decision == APPROVE and verdict == UPHOLD:
                self.stage = HELD
            elif a.decision == APPROVE:
                self._end(APPROVAL_OVERTURNED)
            else:
                self._end(REJECTED if verdict == UPHOLD else REJECTION_OVERTURNED)
        elif verdict:
            self.facts["verdict after expire()"] += 1
        self.emit("court_settle", number)

    def _no_panel(self, c):
        """Spec 2.5, last two rows. play() always finds a panel."""
        kept = K["NO_PANEL_FEE"] if c.draw is None else 0
        self.led.move("court", "burn", kept)
        self.led.move("court", ("credit", c.challenger), K["BOND"] - kept)

    def _panel_money(self, c, a, verdict):
        fine = [K["JUROR_SILENT"] if not v else K["MINORITY_SLASH"] if verdict and v != verdict else 0 for v in c.votes]
        taken = [min(f, self.has(("reserve", j))) for f, j in zip(fine, c.jurors)]
        mine = self._split(c, a, verdict, taken)
        if taken == fine:
            act = "approve_and_challenge" if a.decision == APPROVE else "challenge_rejection"
            net = one_attempt(act, a.reviewer, c.jurors, c.votes)
            fee = -net.get("creator", 0)
            assert fee == (0 if verdict == OVERTURN else K["FEE"])
            net[a.reviewer] = net.get(a.reviewer, 0) - fee          # the fee is paid by ReviewCoordinator.settle
            theirs = {j: net.get(j, 0) for j in c.jurors}
            theirs.update(reviewer=net[a.reviewer], both=net["attacker"] + K["BOND"], burn=net.get("burn", 0))
            joined = {k: v for k, v in mine.items() if k not in ("challenger", "caller")}
            joined["both"] = mine["challenger"] + mine["caller"]
            assert theirs == joined, (theirs, joined)                   # equal, but `mine` has no floating point
            if verdict == UPHOLD:
                rest = econ.panel_value([(1, 0, [(1, c.votes.count(UPHOLD), c.votes.count(OVERTURN))])], 0, 0, 0, "win", K)[0]
                assert rest == theirs["reviewer"]
            self.facts["attempts priced by play()"] += 1
        else:
            self.facts["appeals with a used-up reserve (own formula)"] += 1
        for j in c.jurors:
            if mine[j] < 0:
                self.led.move(("reserve", j), "court", -mine[j])
                self._cut(j)
        if mine["reviewer"] < 0:
            self.led.move(("balance", a.reviewer), "court", -mine["reviewer"])
            self._cut(a.reviewer)
        for seat, amount in [(j, mine[j]) for j in c.jurors] + [(a.reviewer, mine["reviewer"])]:
            if amount > 0:
                self.led.move("court", ("credit", self.seats[seat].wallet), amount)
        self.led.move("court", ("credit", c.challenger), mine["challenger"])
        self.led.move("court", ("credit", c.caller), mine["caller"])
        self.led.move("court", "burn", mine["burn"])
        for j in c.jurors:
            self.seats[j].duties -= 1

    def _split(self, c, a, verdict, taken):
        """Spec 2.5 with what the reserves really gave. Must equal play() when every reserve was large enough."""
        out = {j: -t for j, t in zip(c.jurors, taken)}
        if verdict:
            share, paid = K["JUROR_FEE"], [j for j, v in zip(c.jurors, c.votes) if v == verdict]
        else:
            paid = [j for j, v in zip(c.jurors, c.votes) if v]
            share = min(K["JUROR_FEE"], sum(taken) // len(paid)) if paid else 0
        for j in paid:
            out[j] += share
        out["challenger"] = 0 if verdict == UPHOLD else K["BOND"]
        out["caller"] = K["BOUNTY"] if verdict == OVERTURN else 0
        out["reviewer"] = {0: 0, UPHOLD: K["BOND"] - share * len(paid), OVERTURN: -K["SEAT"]}[verdict]
        out["burn"] = K["BOND"] - sum(out.values())
        return out

    # -------- after the end

    def over(self):
        return self.state in (REFUNDABLE, COMPLETED)

    def can_close_budget(self):
        return self.over() and all(a.settled for a in self.attempts.values()) and self.has("budget") > 0

    def close_budget(self):
        self.need(self.can_close_budget(), "close budget")
        self.led.move("budget", ("credit", CREATOR), self.has("budget"))
        self.emit("close_budget")
        self.facts["budget closed"] += 1

    def withdraw(self):
        self.need(self.has("creatorCredit") > 0, "withdraw")
        self.led.move("creatorCredit", ("token", CREATOR), self.has("creatorCredit"))
        self.emit("withdraw")
        self.facts["creator withdrew"] += 1

    def refund(self, wallet):
        share = self.contributed[wallet]
        self.need(self.state == REFUNDABLE and share > 0 and ("refunded", wallet) not in self.led.net, "refund")
        amount = self.has("escrow") * share // self.remaining
        self.facts["refund with a rounded share"] += self.has("escrow") * share % self.remaining != 0
        self.led.move("escrow", ("token", wallet), amount)
        self.led.move("escrow", ("refunded", wallet), 0)
        self.remaining -= share
        self.emit("refund", wallet)
        self.facts["refunds"] += 1

    def claim(self, wallet):
        self.need(self.has(("credit", wallet)) > 0, "claim")
        self.led.move(("credit", wallet), ("token", wallet), self.has(("credit", wallet)))
        self.emit("claim", wallet)
        self.facts["claims"] += 1

    def set_broken(self, value):
        self.broken = value
        self.emit("broken", int(value))

    def check(self):
        """Ask the runner to compare the project now, not only at the end."""
        self.emit("check", *self.project())

    def project(self):
        return [self.state, self.stage if self.state == ACTIVE else 9, self.current, self.attempt, self.strikes,
                self.has("creatorCredit"), self.has("escrow") if self.state == REFUNDABLE else 0, self.has("budget"),
                self.has("court"), self.has("burn")]

    def replay_milestones(self):
        """Milestones without failed draws, timeouts or used-up reserves must come out of play() as a whole."""
        for m in range(len(self.amounts)):
            events, tries = [], [self.attempts[k] for k in sorted(self.attempts) if k[0] == m]
            for a in tries:
                c = None if a.case is None else self.cases[a.case]
                late = a.decision and a.result == UNDECIDED and c and c.jurors and max(c.votes.count(1), c.votes.count(2)) > 1
                if a.result == NONE or a.reviewer is None or late or (c and not (c.jurors and c.settled)):
                    break
                act = {0: "silent", UNAVAILABLE: "unavailable", APPROVE: "approve", REJECT: "reject"}[a.decision]
                if c:
                    act = "approve_and_challenge" if a.decision == APPROVE else "challenge_rejection"
                events.append((act, a.reviewer, c.jurors if c else (), c.votes if c else ()))
            finished = tries and (tries[-1].result == RELEASED or len(tries) == K["MAX_ATTEMPTS"]
                                  or sum(a.result in (REJECTED, APPROVAL_OVERTURNED) for a in tries) == K["MAX_STRIKES"])
            if finished and len(events) == len(tries):
                released, _, facts = imported(events)
                assert released == (tries[-1].result == RELEASED) and facts["attempts"] == len(tries)
                self.facts["whole milestones replayed by play()"] += 1

    def expected(self):
        self.led.close()
        self.replay_milestones()
        escrow_tokens = self.has("escrow") + self.has("creatorCredit")
        parts = ("credit", "balance", "reserve")
        pool_tokens = sum(v for k, v in self.led.net.items() if k in ("budget", "court") or k[0] in parts)
        return {
            "project": self.project(),
            "raised": sum(self.contributed.values()), "escrow_tokens": escrow_tokens, "pool_tokens": pool_tokens,
            "open_attempts": sum(not a.settled for a in self.attempts.values()),
            "draws": len(self.draws), "head": self.head,
            "wallets": [[self.has(("token", w)), self.has(("credit", w))] for w in range(self.wallets)],
            "seats": [[self.has(("balance", i)), self.has(("reserve", i)), int(s.reviewing), s.duties]
                      for i, s in enumerate(self.seats)],
            # milestone, attempt, result, reviewer wallet + 1, decision, settled, challenged, verdict in, overturned
            "attempts": [[*k, a.result, 0 if a.reviewer is None else self.seats[a.reviewer].wallet + 1, a.decision,
                          int(a.settled), int(a.case is not None), int(a.verdict), int(a.overturned)]
                         for k, a in sorted(self.attempts.items())],
            # settled, votes in the order of the draw
            "cases": [[int(c.settled), *c.votes] for c in self.cases],
        }


# ---------------------------------------------------------------- scripts

class Stop(Exception):
    """The people walk away in the middle, so the project is compared in an unfinished state."""


PROFILES = {
    # share of scenarios, then what differs from the base below
    "honest": (20, dict(good=0.9, error=0.08, challenge=0.15, reviewer_silent=0.03, unavailable=0.03, bad_draw=0.08)),
    "fraud": (16, dict(good=0.0, error=0.1, challenge=0.8)),
    "sabotage": (16, dict(good=1.0, error=0.1, challenge=0.8)),
    "random": (22, dict(good=0.5, error=0.5, challenge=0.6, juror_silent=0.25, reviewer_silent=0.1, unavailable=0.1)),
    "appeals": (12, dict(good=0.5, error=0.45, challenge=1.0, juror_silent=0.3, reviewer_silent=0.02, unavailable=0.02,
                         no_panel=0.03, bad_draw=0.03)),
    "late_courts": (8, dict(good=0.5, error=0.5, challenge=1.0, juror_silent=0.6, late_court=0.9, defer=1.0, repeat=0.95,
                            reviewer_silent=0.0, unavailable=0.0, no_panel=0.0, bad_draw=0.0, top_up=0.0, stop=0.0,
                            small=True)),
    "busy": (8, dict(good=0.95, error=0.03, challenge=0.1, defer=0.95, want_busy=0.8, finalize=1.0, many=True,
                     bad_draw=0.02, stop=0.0)),
    "outage": (10, dict(good=0.6, error=0.2, challenge=0.6, bad_draw=0.6, broken=0.6, no_panel=0.4, no_reviewer=0.25)),
    "shrunk": (4, dict(good=0.5, error=0.3, challenge=1.0, leave=True, small=True, bad_draw=0.0, no_panel=0.0)),
    "unfunded": (3, dict(unfunded=True)),
}
BASE = dict(good=0.5, error=0.2, challenge=0.5, reviewer_silent=0.06, unavailable=0.07, juror_silent=0.12, no_panel=0.08,
            no_reviewer=0.05, bad_draw=0.12, late_court=0.08, defer=0.3, repeat=0.0, want_busy=0.0, finalize=0.35, broken=0.05,
            top_up=0.4, exit=0.04, lapse=0.03, stop=0.015, small=False, many=False, leave=False, unfunded=False)
WORD_POOL = 400


class Director:
    """Chooses the events. It only decides what people do; World decides what follows."""

    def __init__(self, rng, name, pool):
        self.rng, self.name, self.pool = rng, name, pool
        self.p = dict(BASE, **PROFILES[name][1])
        p = self.p
        milestones = self.weighted(((2, 5), (3, 3), (4, 1), (5, 2))) if p["many"] else self.weighted(((1, 50), (2, 40), (3, 5), (4, 2), (5, 5)))
        self.fraud = rng.random() >= p["good"]
        if name == "random":
            self.fraud = None
        amounts = [K["MIN_MILESTONE"]] * milestones
        spare = K["MAX_GOAL"] - sum(amounts)
        for i in range(milestones):
            extra = 0 if rng.random() < 0.2 else spare if rng.random() < 0.2 else int(rng.random() * spare)
            if rng.random() < 0.3:
                extra -= extra % UNIT
            amounts[i] += extra
            spare -= extra
        work = [self.within(1, 30) * DAY + (0 if rng.random() < 0.5 else self.within(0, DAY - 1)) for _ in amounts]
        count = self.within(8, 10) if p["small"] else self.within(8, 20)
        wallets = list(range(FIRST_SEAT_WALLET, FIRST_SEAT_WALLET + count))
        self.cartel = set(wallets[:self.within(1, max(2, count * 2 // 5))]) if rng.random() < 0.85 else set()
        self.funders = list(FUNDERS[:self.within(1, 3)])
        if rng.random() < 0.25:                     # a contributor who also owns a seat must never be drawn
            self.funders[-1] = wallets[0]
        if rng.random() < 0.12 and count > 8:       # so must a creator
            wallets[1] = CREATOR
        self.w = World(amounts, work, self.within(1, 90) * DAY, wallets)

    # -------- small choices

    def chance(self, name):
        return self.rng.random() < self.p[name]

    def within(self, low, high):
        return low + int(self.rng.random() * (high - low + 1))

    def weighted(self, rows):
        x = self.rng.random() * sum(w for _, w in rows)
        for value, weight in rows:
            x -= weight
            if x < 0:
                return value
        return rows[-1][0]

    def choose(self, items):
        return items[int(self.rng.random() * len(items))]

    def by(self, deadline, share=1.0):
        """Wait, but not past the deadline. The last allowed second is chosen often on purpose."""
        room = deadline - self.w.t
        assert room >= 0
        r = self.rng.random()
        self.w.skip(room if r < 0.12 else 0 if r < 0.3 else int(self.rng.random() * room * share))

    def past(self, deadline):
        """Go to a moment after the deadline, most often its first second."""
        if self.w.t <= deadline:
            self.w.skip(deadline - self.w.t + 1)
        if self.rng.random() < 0.3:
            self.w.skip(self.within(1, DAY))

    def maybe_stop(self):
        if self.chance("stop"):
            raise Stop

    # -------- draws

    def new_word(self, d):
        want = None
        if d.count == 1 and self.chance("want_busy") and any(s.reviewing for s in self.w.seats):
            want = lambda found, why: why == "busy"
        if d.count == 3 and self.chance("repeat"):
            loaded = [s.duties > 0 or 0 < s.cut_at for s in self.w.seats]
            if any(loaded):
                want = lambda found, why: found and sum(loaded[j] for j in found) >= 2
        if want:
            start = self.within(0, WORD_POOL - 1)
            for i in range(WORD_POOL):
                word = self.pool[(start + i) % WORD_POOL]
                if want(*self.w.outcome(d, word)[::2]):
                    return word
        bits = 256 if self.rng.random() < 0.1 else 32
        return int("".join("%08x" % int(self.rng.random() * 2 ** 32) for _ in range(bits // 32)), 16)

    def resolve(self, draw):
        """Bring one draw to an end. The older ones in the queue are over by then."""
        w, d = self.w, self.w.draws[draw]
        fate = "good" if not self.chance("bad_draw") else self.choose(("silent", "late", "stale"))
        if fate in ("good", "stale"):
            self.by(d.at + VRF_TIMEOUT, 0.3)
            w.word(draw, self.new_word(d))
            if self.rng.random() < 0.05:
                w.word(draw, 7)                                     # a second word changes nothing
        if fate == "good":
            busy = [k for k, a in w.attempts.items() if not a.settled and k != (w.current, w.attempt) and w.can_settle(k)]
            if busy and self.rng.random() < 0.5:
                w.settle(self.choose(busy))                         # freed after the request: still counts as busy
                w.facts["seat freed while a draw waits"] += 1
            if self.rng.random() < 0.1:
                self.leave_one()                                    # leaving after the request: can still be drawn
            self.by(d.at + DRAW_EXPIRY, 0.2)
        else:
            self.past(d.at + (DRAW_EXPIRY if fate == "stale" else VRF_TIMEOUT))
            if fate == "late":
                w.word(draw, self.new_word(d))
        while d.status == WAITING:
            w.process(self.within(1, 4) if self.rng.random() < 0.3 else MAX_TRIES)
        return d.status == FOUND

    def leave_one(self):
        seats = [i for i, s in enumerate(self.w.seats) if not s.exit_at]
        if seats:
            self.w.exit(self.choose(seats))

    def regret(self, seat):
        """Pays a deposit and wants it back at once."""
        self.w.exit(seat)
        self.w.early_withdrawal(seat)

    def mode(self):
        """How the caller pays for a draw: 1 with ETH, 0 without, 2 tried but the wrapper is down."""
        w = self.w
        if not w.broken and self.chance("broken"):
            w.set_broken(True)
        return 2 if w.broken else 1

    def repair(self):
        if self.w.broken:
            self.w.set_broken(False)

    def find_reviewer(self):
        w, a = self.w, self.w.now()
        window = a.submitted + DRAW_WINDOW
        while True:
            if w.unanswered(a.draw):
                if a.draw is None:
                    if self.chance("no_reviewer"):
                        return False
                    self.by(window, 0.3)
                elif a.requested + REDRAW_DELAY >= window or self.rng.random() < 0.1:
                    return False
                else:
                    self.past_but_by(a.requested + REDRAW_DELAY, window)
                self.repair()
                w.request_reviewer()
            if self.resolve(a.draw):
                return True

    def past_but_by(self, after, deadline):
        w = self.w
        if w.t <= after:
            w.skip(after - w.t + 1)
        if w.t < deadline and self.rng.random() < 0.3:
            self.by(deadline)
        assert w.t <= deadline

    def find_panel(self, number):
        w, c = self.w, self.w.cases[number]
        window = c.at + PANEL_WINDOW
        while True:
            if w.unanswered(c.draw):
                if w.t > window or (c.draw is None and self.chance("no_panel")):
                    return False
                if c.draw is not None and self.rng.random() < 0.15:
                    return False
                self.by(window, 0.4)
                self.repair()
                w.request_panel(number, self.panel_caller(c))
            if self.resolve(c.draw):
                return True

    # -------- people

    def panel_caller(self, c):
        """Anybody may pay for a panel: the challenger, a passer-by, the creator, a funder, the reviewer judged, a seat owner."""
        w, r = self.w, self.rng.random()
        if r < 0.35:
            return c.challenger
        if r < 0.55:
            return OUTSIDER
        if r < 0.65:
            return CREATOR
        if r < 0.75:
            return self.choose(self.funders)
        if r < 0.85:
            return w.seats[w.attempts[c.key].reviewer].wallet
        return self.choose(w.seats).wallet

    def right(self):
        """Whether this honest person sees the evidence as it is."""
        return self.rng.random() >= self.p["error"]

    def reviewer_act(self, wallet):
        if self.chance("reviewer_silent"):
            return 0
        if self.chance("unavailable"):
            return UNAVAILABLE
        if self.fraud is None:
            return self.choose((APPROVE, REJECT))
        good = not self.fraud
        if wallet in self.cartel:
            return APPROVE if self.fraud else REJECT
        return APPROVE if good == self.right() else REJECT

    def vote(self, wallet, decision):
        """(vote, opened)"""
        if self.fraud is None:
            vote = self.choose((UPHOLD, OVERTURN))
        else:
            approve = self.fraud if wallet in self.cartel else (not self.fraud) == self.right()
            vote = UPHOLD if approve == (decision == APPROVE) else OVERTURN
        if self.chance("juror_silent"):
            return (0, False) if self.rng.random() < 0.6 else (vote, False)
        return vote, True

    def challenger(self):
        w = self.w
        if not w.approved:
            return CREATOR
        r = self.rng.random()
        options = [OUTSIDER] if r < 0.5 else [s.wallet for s in w.seats] if r < 0.8 else list(self.funders)
        options = [x for x in options if w.can_challenge(x)]
        return self.choose(options) if options else OUTSIDER

    # -------- the story

    def run(self):
        w, rng = self.w, self.rng
        try:
            self.fund()
            while w.state == ACTIVE:
                self.chores()
                self.one_try()
                w.check()
        except Stop:
            w.facts["left unfinished"] += 1
        self.finish()
        if w.state == ACTIVE:
            w.facts["end state Active/" + STAGES[w.stage]] += 1
        else:
            w.facts["end state " + STATES[w.state]] += 1
        w.facts[f"projects with {len(w.amounts)} milestones"] += 1
        w.facts["profile " + self.name] += 1
        return w

    def fund(self):
        w, rng = self.w, self.rng
        extra = w.wallets
        if rng.random() < 0.8:
            w.skip(MATURITY + (0 if rng.random() < 0.5 else self.within(0, 5 * DAY)))
        else:
            w.skip(self.within(0, 6 * DAY))         # the seats mature while the project is being funded
        if rng.random() < 0.15:
            w.stake(extra)
        w.create()
        goal, short = w.goal(), self.p["unfunded"]
        cuts = sorted(self.within(1, goal - 1) for _ in self.funders[1:])
        shares = [b - a for a, b in zip([0] + cuts, cuts + [goal])]
        plan = [(f, s) for f, s in zip(self.funders, shares) if s]
        if short:
            plan = plan[:self.within(0, len(plan))]
            if len(plan) == len(self.funders):
                plan[-1] = (plan[-1][0], plan[-1][1] - 1)           # one unit is missing
            plan = [x for x in plan if x[1]]
        elif rng.random() < 0.3:
            plan[-1] = (plan[-1][0], plan[-1][1] + self.within(1, 50 * UNIT))      # offers more than is missing
        for wallet, amount in plan:
            if rng.random() < 0.4:
                self.by(w.deadline, 0.1)
            w.contribute(wallet, amount)
        if short:
            self.maybe_stop()
            if rng.random() < 0.3:
                raise Stop
            self.past(w.deadline)
            w.expire()
            return
        if self.p["leave"]:
            stay = self.within(2, 5)
            for i, s in list(enumerate(w.seats))[stay:]:
                w.exit(i)
        ready = max(s.matures for s in w.seats[:len(w.first_seats)])
        if w.t < ready and rng.random() < 0.8 and ready <= w.work_deadline:
            w.skip(ready - w.t)

    def chores(self):
        """Things that people do between two attempts, in any order."""
        w = self.w
        self.maybe_stop()
        self.settle_old(0.0 if self.p["defer"] == 1.0 else 0.4)
        for i, s in enumerate(w.seats):
            if s.cut_at and self.chance("top_up") and w.can_top_up(i):
                w.top_up(i)
                if self.rng.random() < 0.1:
                    self.regret(i)
        if self.chance("exit"):
            self.leave_one()
        gone = [s.wallet for s in w.seats if s.exit_at and not any(x.wallet == s.wallet and not x.exit_at for x in w.seats)]
        if gone and self.rng.random() < 0.3:
            w.stake(self.choose(gone))              # comes back with the same wallet
            w.facts["wallet came back with a new seat"] += 1
            if self.rng.random() < 0.3:
                self.regret(len(w.seats) - 1)
        if self.rng.random() < 0.1:
            self.claims(0.5)
        if self.rng.random() < 0.05 and w.has("creatorCredit"):
            w.withdraw()

    def settle_old(self, chance):
        w = self.w
        for i in range(len(w.cases)):
            if self.rng.random() < chance and w.can_court_settle(i):
                w.court_settle(i)
        for key in sorted(w.attempts):
            if self.rng.random() < chance and w.can_settle(key):
                w.settle(key)

    def one_try(self):
        w, rng = self.w, self.rng
        if self.chance("lapse"):
            self.past(w.work_deadline)
            w.expire()
            return
        self.by(w.work_deadline, 0.5)
        self.open_attempt()

    def open_attempt(self):
        w, rng = self.w, self.rng
        w.submit(self.mode() if rng.random() < 0.85 else 0)
        key, a = (w.current, w.attempt), w.now()
        self.maybe_stop()
        if not self.find_reviewer():
            self.give_up(key, a.submitted + DRAW_WINDOW)
            return
        self.maybe_stop()
        act = self.reviewer_act(w.seats[a.reviewer].wallet)
        if act == 0:
            self.give_up(key, w.draws[a.draw].resolved_at + REVIEW_PERIOD)
            return
        self.by(w.draws[a.draw].resolved_at + REVIEW_PERIOD)
        w.decide(act)
        if act == UNAVAILABLE:
            return
        self.maybe_stop()
        wrong = (act == APPROVE) == bool(self.fraud)
        if rng.random() < self.p["challenge"] * (1.0 if wrong or self.fraud is None or self.p["challenge"] == 1.0 else 0.4):
            self.appeal(key)
            return
        if act == REJECT and w.strikes + 1 < K["MAX_STRIKES"] and w.attempt < K["MAX_ATTEMPTS"] and rng.random() < 0.35:
            if rng.random() < 0.5:
                self.by(w.stage_since + CHALLENGE_WINDOW)
            w.skip(0)
            self.open_attempt()
            return
        self.past(w.stage_since + CHALLENGE_WINDOW)
        self.close(key)

    def give_up(self, key, deadline):
        """Nobody was drawn, or the reviewer said nothing."""
        w = self.w
        if self.rng.random() < 0.3:
            self.past(w.stage_since + REVIEW_LIMIT)
            w.expire()
            return
        self.past(deadline)
        w.settle(key)

    def close(self, key):
        """A decision became final. finalize() alone leaves the reviewer busy until somebody calls settle."""
        w = self.w
        if w.attempts[key].result == NONE:
            if self.chance("finalize"):
                w.finalize()
            else:
                w.settle(key)
        if not w.attempts[key].settled and not self.chance("defer") and w.can_settle(key):
            w.settle(key)

    def appeal(self, key):
        w, rng = self.w, self.rng
        self.by(w.stage_since + CHALLENGE_WINDOW)
        w.challenge(self.challenger(), self.mode() if rng.random() < 0.85 else 0)
        number = w.now().case
        c = w.cases[number]
        self.maybe_stop()
        found = self.find_panel(number)
        self.maybe_stop()
        if found:
            self.votes(number)
        if self.chance("late_court"):
            self.past(c.at + APPEAL_LIMIT)
            if rng.random() < 0.6 or self.p["defer"] == 1.0:
                w.expire()
                return
        elif not found:
            self.past(c.at + PANEL_WINDOW)
        elif not all(c.votes):
            self.past(w.sealing_ends(c) + REVEAL_PERIOD)
        w.court_settle(number)
        self.close(key)

    def votes(self, number):
        w = self.w
        c = w.cases[number]
        plan = [self.vote(w.seats[j].wallet, w.attempts[c.key].decision) for j in c.jurors]
        for slot, (vote, _) in enumerate(plan):
            if vote:
                self.by(w.sealing_ends(c), 0.3)
                w.commit(number, slot, vote)
        order = [slot for slot, (vote, opened) in enumerate(plan) if vote and opened]
        if self.rng.random() < 0.5:
            order.reverse()
        if order:
            self.past_but_by(w.sealing_ends(c), w.sealing_ends(c) + REVEAL_PERIOD)
        for slot in order:
            self.by(w.sealing_ends(c) + REVEAL_PERIOD, 0.3)
            w.reveal(number, slot)

    def claims(self, chance):
        for wallet in range(self.w.wallets):
            if self.w.has(("credit", wallet)) and self.rng.random() < chance:
                self.w.claim(wallet)

    def finish(self):
        """Everybody takes what is theirs, or forgets to."""
        w, rng = self.w, self.rng
        if w.over():
            waiting = w.head < len(w.draws)
            if rng.random() < 0.9:
                if waiting:
                    self.past(w.draws[-1].at + DRAW_EXPIRY)
                    w.process(MAX_TRIES)
                self.settle_old(1.0)
            if w.can_close_budget() and rng.random() < 0.9:
                w.close_budget()
            if w.has("creatorCredit") and rng.random() < 0.9:
                w.withdraw()
            if w.state == REFUNDABLE:
                order = [f for f, amount in w.contributed.items() if amount]
                if rng.random() < 0.5:
                    order.reverse()
                for wallet in order:
                    if rng.random() < 0.92:
                        w.refund(wallet)
        self.claims(0.75)
        young = [i for i, s in enumerate(w.seats) if s.exit_at and not s.gone and w.t < s.matures]
        if young and rng.random() < 0.7:
            w.early_withdrawal(self.choose(young))
            if rng.random() < 0.7:
                w.skip(max(w.seats[i].matures for i in young) - w.t)        # the first second that works
        for i in range(len(w.seats)):
            if w.can_withdraw_seat(i) and rng.random() < 0.6:
                w.withdraw_seat(i)


def scenarios():
    rng = random.Random(SEED)
    pool = [int(rng.random() * 2 ** 40) for _ in range(WORD_POOL)]
    names = [name for name, (weight, _) in PROFILES.items() for _ in range(weight)]
    out, facts = [], collections.Counter()
    for number in range(SCENARIOS):
        director = Director(rng, names[number * 37 % len(names)], pool)
        w = director.run()
        expect = w.expected()
        facts.update(w.facts)
        out.append({
            "id": number, "profile": director.name, "amounts": w.amounts, "work": w.work, "funding": w.funding,
            "seats": w.first_seats, "attackers": sorted(director.cartel), "ops": [[OPS.index(op[0]), *op[1:]] for op in w.ops],
            "expect": expect})
    return out, facts


def check_coverage(facts):
    """Every end state and every result must be there, or the comparison says less than it seems."""
    tallies = [(u, o, 3 - u - o) for u in range(4) for o in range(4 - u)]
    wanted = ["end state " + s for s in ("Funding", "Refundable", "Completed")] + ["end state Active/" + s for s in STAGES]
    wanted += ["result " + r for r in RESULTS[1:]]
    wanted += [f"{kind} appeal U{u} O{o} S{s}" for kind in ("approval", "rejection") for u, o, s in tallies]
    wanted += [f"{kind} appeal without panel: {why}" for kind in ("approval", "rejection") for why in ("never asked", "draws failed")]
    wanted += [f"{d} draw: {why}" for d in ("reviewer", "panel") for why in ("found", "no word", "not processed", "nobody")]
    wanted += ["reviewer draw: busy", "expire in Funding", "expire in Working", "expire in InReview", "expire in Challenged",
               "verdict after 10 days", "verdict after expire()", "top-up", "exit requested", "sealed but never opened votes",
               "seat freed while a draw waits", "wallet came back with a new seat", "word ignored", "seat withdrawn",
               "submitted while the wrapper is broken", "challenged while the wrapper is broken",
               "rejection accepted by a new submission", "appeals with a used-up reserve (own formula)",
               "whole milestones replayed by play()", "budget closed", "refund with a rounded share"]
    wanted += [f"projects with {n} milestones" for n in range(1, 6)]
    wanted += [f"{kind} {end}, panel called by another wallet" for kind in ("approval", "rejection")
               for end in ("upheld", "overturned", "undecided")]
    wanted += ["a later caller replaces the one before", "withdrawal refused before 7 days"]
    rare = {name: facts[name] for name in wanted if facts[name] < 3}
    assert not rare, f"seen fewer than 3 times: {rare}"


# ---------------------------------------------------------------- files

def pack(numbers):
    """Below 0xE0 a number is its own byte. Otherwise 0xE0 + length - 1, then the bytes, big endian."""
    out = bytearray()
    for n in numbers:
        if n < 0xE0:
            out.append(n)
        else:
            size = (n.bit_length() + 7) // 8
            out.append(0xE0 + size - 1)
            out += n.to_bytes(size, "big")
    return bytes(out)


def flat(s):
    """The order in which Differential.t.sol reads a scenario. The burned amount comes last."""
    e = s["expect"]
    out = [len(s["amounts"]), *s["amounts"], *s["work"], s["funding"], len(s["seats"]), *s["seats"], len(s["ops"])]
    for code, *args in s["ops"]:
        out += [code, len(args), *args]
    out += [e[name] for name in ("raised", "escrow_tokens", "pool_tokens", "open_attempts", "draws", "head")]
    for name in ("wallets", "seats", "attempts", "cases"):
        out.append(len(e[name]))
        for row in e[name]:
            out += row
    return out + e["project"]


def solidity(rows):
    batches = [rows[i:i + BATCH] for i in range(0, len(rows), BATCH)]
    lines = ["// SPDX-License-Identifier: MIT", "pragma solidity 0.8.30;", "",
             "// Generated by simulation/v3_scenarios.py with a fixed seed. Do not edit.", "",
             "/// @dev One batch: the number of its first scenario, how many there are, and their packed numbers.",
             "interface IScenarioBatch {",
             "    function get() external pure returns (uint256 first, uint256 count, bytes memory data);", "}"]
    for i, batch in enumerate(batches):
        data = pack([n for s in batch for n in flat(s)]).hex()
        lines += ["", f"contract ScenarioBatch{i:02d} is IScenarioBatch {{",
                  "    function get() external pure returns (uint256 first, uint256 count, bytes memory data) {",
                  "        return (", f"            {batch[0]['id']},", f"            {len(batch)},",
                  f"            hex\"{data}\"", "        );", "    }", "}"]
    lines += ["", "library ScenarioBatches {", f"    uint256 internal constant COUNT = {len(batches)};", "",
              "    function open(uint256 batch) internal returns (IScenarioBatch) {"]
    lines += [f"        if (batch == {i}) return new ScenarioBatch{i:02d}();" for i in range(len(batches))]
    lines += ["        revert(\"no such batch\");", "    }", "}"]
    return "\n".join(lines) + "\n"


def report(rows, facts):
    print(f"{len(rows)} scenarios, {sum(len(s['ops']) for s in rows)} steps")
    for name in sorted(facts):
        print(f"  {facts[name]:6d}  {name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    keccak_self_test()
    rows, facts = scenarios()
    check_coverage(facts)
    report(rows, facts)
    path, text = OUT / "ScenarioData.sol", solidity(rows)
    if args.check:
        if not path.exists() or path.read_text() != text:
            sys.exit(f"{path.name} is out of date")
        print(f"{path.name} is reproduced exactly")
    else:
        path.write_text(text)
        print(f"wrote {path} ({len(text)} bytes)")


if __name__ == "__main__":
    main()
