#!/usr/bin/env python3
"""Economic simulation of the v3 review and appeal rules (docs/V3_SPEC.vi.md).

    python3 contracts/simulation/v3_economics.py            # rewrite v3_economics.json
    python3 contracts/simulation/v3_economics.py --check    # fail if the JSON would change

Standard library only. The seed is fixed and only Random.random() is used, so a run always gives the same file.
Amounts are mUSDC. Two methods check each other: exact expectations (enumeration and dynamic programming over
strikes and attempts, an endless pool) and a Monte Carlo run of the same strategies with a real ledger (a finite
pool, no wallet drawn twice). The ledger must balance in every run.

Two attackers are studied. "fraud": the creator sends worthless evidence and owns a share p of the seats.
"sabotage": the contributor who paid for the milestone wants the money back although the work is good, and owns a
share p of the seats. Both may own any number of other wallets. The numbers for effort, error rates and watchers
are assumptions, not measurements.
"""
import argparse
import itertools
import json
import math
import random
import sys
from functools import lru_cache
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

SEED = 20261226
OUT = Path(__file__).with_name("v3_economics.json")

# Proposed constants, chosen by selection() below.
C = {
    "SEAT": 200,            # taken whole from a reviewer whose decision (either way) is overturned
    "RESERVE": 40,          # second part of a seat deposit, the only part jury duty can take
    "MAX_GOAL": 500,        # largest sum of all milestones: a failed milestone refunds everything that is left
    "MIN_MILESTONE": 100,   # smallest milestone: every milestone gives a saboteur three new strikes to win
    "MAX_STRIKES": 3,       # upheld or unchallenged rejections plus overturned approvals; the third ends the project
    "MAX_ATTEMPTS": 4,      # ... or the fourth submission without a release
    "FEE": 20,              # reviewer fee per attempt, from the creator's review budget
    "BOND": 75,             # challenge bond, the same against an approval and against a rejection
    "BOUNTY": 40,           # paid to a winning challenger out of the lost seat
    "JUROR_FEE": 15,        # per juror who voted with the result, from the losing side
    "MINORITY_SLASH": 20,   # juror who voted against the result
    "REVIEWER_SILENT": 40,  # reviewer who did not answer in time
    "JUROR_SILENT": 40,     # juror who did not open a vote in time
    "NO_PANEL_FEE": 20,     # kept from the bond and burned when a case ends and no panel was ever asked for
    "DRAW_WINDOW": 14,      # days after a submission in which a new reviewer draw may be asked for
    "REDRAW_DELAY": 6,      # days between two reviewer draws of one attempt
}
# Ways to keep one wallet busy with a dummy project, (days, cost): 2 days to decide and 3 of waiting for one fee; or 3 days
# more with a challenge at the last second that never asks for a panel, which burns NO_PANEL_FEE.
LOCKS = ((5, C["FEE"]), (8, C["FEE"] + C["NO_PANEL_FEE"]))
# Bad evidence in a dummy project makes a lock cheaper: 5% of the reviewers stay silent (no fee), and 5% of the others approve
# by mistake, which the attacker challenges for no fee and about 45 of bounty. .95 * (.95 * 20 - .05 * 45) + 1 for the VRF = 17.
CHEAP_LOCKS = ((5, 17), (8, 17 + C["NO_PANEL_FEE"]))
MARGIN = 3                  # largest gain over honest review of a 500 milestone that still counts as no reason to attack
MARGIN_PROJECT = 4          # the same for a whole project of one or two milestones (Owner decision of 2026-12-26)
MILESTONE_SPLITS = (("2x250", [250] * 2), ("400_100", [400, 100]), ("100_400", [100, 400]), ("200_150_150", [200, 150, 150]),
                    ("100_100_300", [100, 100, 300]), ("5x100", [100] * 5))
# Assumptions about people.
A = {"error": 0.05, "review_effort": 3, "juror_effort": 2, "challenge_effort": 2, "vrf_fee": 1}


def majority(w):
    """Chance that at least 2 of 3 independent jurors vote the wrong way, each with chance w."""
    return 3 * w * w - 2 * w * w * w


def corrupt(p, error):
    """A cartel juror always helps the cartel; an honest one does so only by mistake."""
    return p + (1 - p) * error


def honest_votes(n, error, silent=0.0):
    """[(chance, wrong votes, right votes)] of n honest jurors."""
    rows = {}
    for votes in itertools.product((0, 1, 2), repeat=n):
        chance = 1.0
        for v in votes:
            chance *= ((1 - silent) * error, (1 - silent) * (1 - error), silent)[v]
        key = votes.count(0), votes.count(1)
        rows[key] = rows.get(key, 0.0) + chance
    return [(chance, wrong, right) for (wrong, right), chance in rows.items() if chance]


def endless_panel(p, error, silent=0.0):
    """[(chance of n attacker jurors, n, votes of the others)] for a panel of 3 from an endless pool."""
    return [(math.comb(3, n) * p ** n * (1 - p) ** (3 - n), n, honest_votes(3 - n, error, silent)) for n in range(4)]


def panel_value(rows, win, lose, tie, rest=None, k=C):
    """Best expected result of an appeal for the attacker, and how many of its n jurors vote for its goal.

    win, lose, tie: what follows when the panel gives the attacker's goal, the opposite, or has no two equal votes.
    rest: "win" or "lose" when the attacker's own reviewer is upheld in that case and gets the rest of the bond.
    An attacker juror who cannot turn the vote may as well vote honestly and be paid, so every split is tried.
    """
    total, plan = 0.0, {}
    for chance, own, others in rows:
        best = None
        for x in range(own, -1, -1):
            value = 0.0
            for part, wrong, right in others:
                for_goal, against, y = x + wrong, own - x + right, own - x
                if for_goal >= 2:
                    value += part * (win + x * k["JUROR_FEE"] - y * k["MINORITY_SLASH"]
                                     + (k["BOND"] - for_goal * k["JUROR_FEE"]) * (rest == "win"))
                elif against >= 2:
                    value += part * (lose + y * k["JUROR_FEE"] - x * k["MINORITY_SLASH"]
                                     + (k["BOND"] - against * k["JUROR_FEE"]) * (rest == "lose"))
                else:
                    value += part * (tie + own * k["JUROR_FEE"])
            if best is None or value > best + 1e-9:
                best, plan[own] = value, x
        total += chance * best
    return total, plan


def approval_ev(p, value, c, k=C, error=A["error"], strategy="best"):
    """Cartel profit once ITS reviewer sits on a bad milestone and approves it. Exact, endless pool.

    c is the chance that an outsider challenges. With "self", the cartel challenges first with its own wallet,
    which takes the only challenge slot and wins the bounty back when the panel overturns. The reviewer fee is
    left out because the creator pays it to its own reviewer.
    """
    rows = endless_panel(p, error)
    wait = c * panel_value(rows, value, -k["SEAT"], 0, "win", k)[0] + (1 - c) * value
    own = panel_value(rows, value - k["BOND"], k["BOUNTY"] - k["SEAT"], 0, "win", k)[0]
    return {"wait": wait, "self": own, "best": max(wait, own)}[strategy]


def break_even_value(p, c, k=C, **kw):
    """Largest milestone at which the best cartel strategy still loses (bisection, 0..100000)."""
    low, high = 0.0, 100000.0
    if approval_ev(p, low, c, k, **kw) >= 0:
        return 0.0
    if approval_ev(p, high, c, k, **kw) < 0:
        return high
    for _ in range(60):
        mid = (low + high) / 2
        low, high = (mid, high) if approval_ev(p, mid, c, k, **kw) < 0 else (low, mid)
    return low


def break_even_share(value, c, k=C, **kw):
    """Largest cartel share at which the best strategy still loses."""
    low, high = 0.0, 1.0
    if approval_ev(low, value, c, k, **kw) >= 0:
        return 0.0
    for _ in range(60):
        mid = (low + high) / 2
        low, high = (mid, high) if approval_ev(mid, value, c, k, **kw) < 0 else (low, mid)
    return low


class Ledger:
    """Balance changes by owner. close() proves that nothing was created or lost."""

    def __init__(self):
        self.net = {}

    def move(self, source, target, amount):
        assert amount >= 0
        self.net[source] = self.net.get(source, 0) - amount
        self.net[target] = self.net.get(target, 0) + amount

    def close(self):
        assert sum(self.net.values()) == 0
        return self.net


class Game:
    """Best play of one attacker over all attempts of one milestone. Exact, endless pool.

    p: attacker's share of the panel draw. q: its share of the reviewer draw (q = 1: every honest seat is locked by
    other reviews). c: chance that the honest side challenges a wrong decision. options() lists what the attacker can
    do once the reviewer is known: "own" (its seat), "right" or "wrong" (an honest reviewer who is right or wrong).
    pays_on_reversal: the rejected rule that an overturned rejection releases the money at once.
    silent: chance that an honest juror never opens a vote. reviewer_silent: the same for an honest reviewer.
    """

    def __init__(self, kind, p, q=None, c=1.0, value=None, k=C, error=A["error"], pays_on_reversal=False, silent=0.0,
                 reviewer_silent=0.0):
        self.kind, self.p, self.q, self.c, self.k = kind, p, p if q is None else q, c, k
        self.v = k["MAX_GOAL"] if value is None else value
        self.error, self.direct, self.reviewer_silent = error, pays_on_reversal, reviewer_silent
        self.rows = endless_panel(p, error, silent)
        self.start = lru_cache(None)(self._start)
        self.options = lru_cache(None)(self._options)

    def _start(self, strikes, attempts):
        """Expected profit from here on, before the next reviewer is drawn."""
        if strikes == self.k["MAX_STRIKES"] or attempts == self.k["MAX_ATTEMPTS"]:
            return self.v if self.kind == "sabotage" else 0.0
        best = {who: max(self.options(strikes, attempts, who).values()) for who in ("own", "right", "wrong")}
        honest = (1 - self.error) * best["right"] + self.error * best["wrong"]
        if self.reviewer_silent:                        # no answer in time: the attempt is void
            honest += self.reviewer_silent * (self.start(strikes, attempts + 1) - honest)
        ahead = self.q * best["own"] + (1 - self.q) * honest
        # after the first attempt a fraudulent creator may also walk away
        return max(0.0, ahead) if self.kind == "fraud" and attempts else ahead

    def appeal(self, strikes, attempts, who, act):
        """Arguments of panel_value for a challenged decision."""
        k, own = self.k, who == "own"
        void, strike = self.start(strikes, attempts + 1), self.start(strikes + 1, attempts + 1)
        seat, fee = k["SEAT"] * own, k["FEE"]
        if self.kind == "sabotage":
            if act == "approve_and_challenge":          # goal: the approval falls
                return k["BOUNTY"] + strike - seat, fee * own - k["BOND"], void + fee * own, "lose" if own else None
            # goal: the rejection stands
            return strike + fee * own, (0.0 if self.direct else void) - seat, void + fee * own, "win" if own else None
        cost = 0 if own else fee                        # fraud: the creator pays the fee, to itself when own
        if act == "challenge_rejection":                # goal: the rejection falls
            return k["BOUNTY"] + (self.v if self.direct else void), strike - k["BOND"] - fee, void - fee, None
        paid = act == "approve_and_challenge"           # goal: the approval stands
        return (self.v - cost - k["BOND"] * paid, strike - seat + k["BOUNTY"] * paid, void - cost, "win" if own else None)

    def after_appeal(self, strikes, attempts, who, act):
        return panel_value(self.rows, *self.appeal(strikes, attempts, who, act), k=self.k)[0]

    def jurors(self, strikes, attempts, who, act):
        """How many of n attacker jurors vote for its goal, by n."""
        return panel_value(self.rows, *self.appeal(strikes, attempts, who, act), k=self.k)[1]

    def _options(self, strikes, attempts, who):
        k, own, c = self.k, who == "own", self.c
        void, strike = self.start(strikes, attempts + 1), self.start(strikes + 1, attempts + 1)
        out = {}
        if self.kind == "sabotage":                     # released = 0, refunded = value
            if own or who == "right":                   # the reviewer approved
                out["approve"] = k["FEE"] * own
                out["approve_and_challenge"] = self.after_appeal(strikes, attempts, who, "approve_and_challenge")
            if own or who == "wrong":                   # the reviewer rejected; the creator challenges with chance c
                out["reject"] = (c * self.after_appeal(strikes, attempts, who, "reject")
                                 + (1 - c) * (strike + k["FEE"] * own))
            if own:
                out["silent"] = void - k["REVIEWER_SILENT"]
                out["unavailable"] = void               # "I cannot download it": no fee, no loss, no strike
            return out
        if own or who == "wrong":                       # approved
            out["approve"] = (c * self.after_appeal(strikes, attempts, who, "approve")
                              + (1 - c) * (self.v - (0 if own else k["FEE"])))
            out["approve_and_challenge"] = self.after_appeal(strikes, attempts, who, "approve_and_challenge")
        if own:                                         # rejecting its own bad work costs nothing but the attempt
            out["reject"] = strike
            out["silent"] = void - k["REVIEWER_SILENT"]
            out["unavailable"] = void - k["FEE"]
        if who == "right":
            out["accept_rejection"] = strike - k["FEE"]
            out["unavailable"] = void - k["FEE"]        # the creator keeps the file offline; the fee is burned
            out["challenge_rejection"] = self.after_appeal(strikes, attempts, who, "challenge_rejection")
        return out

    def quits(self, strikes, attempts):
        return self.kind == "fraud" and attempts > 0 and self.start(strikes, attempts) == 0

    def best(self, strikes, attempts, who):
        choice = self.options(strikes, attempts, who)
        return max(choice, key=choice.get)

    def profit(self):
        return self.start(0, 0)

    def excess(self):
        """Profit above what the same seats earn by honest review of this milestone."""
        return self.profit() - (self.q * self.k["FEE"] if self.kind == "sabotage" else 0)


def draw(rng, seats, excluded, count):
    """Rejection sampling of distinct one-seat wallets."""
    found = []
    while len(found) < count:
        if len(excluded) + len(found) == seats:
            return None
        wallet = int(rng.random() * seats)
        if wallet not in excluded and wallet not in found:
            found.append(wallet)
    return found


def play(rng, game, seats, cartel, silent=0.0, vandal=False):
    """One milestone with the strategy of `game`, a finite pool and a ledger. Wallets below `cartel` are the attacker's.

    silent: chance that an honest reviewer or juror never answers. vandal: the attacker (of good work) rejects and
    challenges whenever it can, whatever it costs. Returns (released, balance changes, facts).
    """
    k, led, reviewers = game.k, Ledger(), []
    facts = {"appeals": 0, "undecided": 0, "attempts": 0}
    strikes, released, good = 0, False, game.kind == "sabotage"
    while strikes < k["MAX_STRIKES"] and facts["attempts"] < k["MAX_ATTEMPTS"] and not released:
        tried = facts["attempts"]
        if game.quits(strikes, tried):
            break
        facts["attempts"] += 1
        reviewer = draw(rng, seats, reviewers, 1)[0]
        reviewers.append(reviewer)
        own = reviewer < cartel
        if not own and rng.random() < silent:
            led.move(reviewer, "burn", k["REVIEWER_SILENT"])
            continue
        who = "own" if own else "wrong" if rng.random() < game.error else "right"
        act = game.best(strikes, tried, who)
        if vandal:
            act = "approve_and_challenge" if who == "right" else "reject"
        if act == "silent":
            led.move(reviewer, "burn", k["REVIEWER_SILENT"])
            continue
        if act == "unavailable":                        # ends the attempt at once; nobody is paid
            led.move("creator", "burn", k["FEE"])
            continue
        approved = act.startswith("approve")
        # an attacker acts by its strategy; otherwise the honest side answers a wrong decision with chance c
        by_attacker = act in ("approve_and_challenge", "challenge_rejection")
        challenged = by_attacker or (approved != good and rng.random() < game.c)
        upheld = True
        if challenged:
            facts["appeals"] += 1
            challenger = "attacker" if by_attacker else "honest_challenger"
            # what the attacker's jurors want: fraud: the approval stands; sabotage: no approval stands
            goal = approved != good
            led.move(challenger, "court", k["BOND"])
            votes, panel = {}, draw(rng, seats, reviewers, 3)
            mine = sum(j < cartel for j in panel)
            for_goal = mine if vandal else game.jurors(strikes, tried, who, act)[mine]
            for j in panel:
                if j < cartel:
                    votes[j] = goal if for_goal > 0 else not goal
                    for_goal -= 1
                elif rng.random() < silent:
                    votes[j] = None
                else:
                    votes[j] = (approved == good) != (rng.random() < game.error)
            tally = list(votes.values())
            result = True if tally.count(True) >= 2 else False if tally.count(False) >= 2 else None
            for j, v in votes.items():
                if v is None:
                    led.move(j, "court", k["JUROR_SILENT"])
                elif result is not None and v != result:
                    led.move(j, "court", k["MINORITY_SLASH"])
            if result is None:
                facts["undecided"] += 1
                led.move("court", challenger, k["BOND"])
                led.move("creator", reviewer, k["FEE"])
                voters = [j for j, v in votes.items() if v is not None]
                share = min(k["JUROR_FEE"], led.net["court"] / len(voters)) if voters else 0
                for j in voters:
                    led.move("court", j, share)
                led.move("court", "burn", led.net["court"])
                continue
            winners = [j for j, v in votes.items() if v == result]
            if not result:
                led.move(reviewer, "court", k["SEAT"])
                led.move("court", challenger, k["BOND"] + k["BOUNTY"])
            for j in winners:
                led.move("court", j, k["JUROR_FEE"])
            if result:
                led.move("court", reviewer, k["BOND"] - len(winners) * k["JUROR_FEE"])
            led.move("court", "burn", led.net["court"])
            upheld = result
        if upheld:
            led.move("creator", reviewer, k["FEE"])
        released = approved and upheld
        strikes += approved != upheld if approved else upheld
    led.move("contributor", "creator" if released else "contributor", game.v)
    net = led.close()
    assert abs(net.get("court", 0)) < 1e-9
    return released, net, facts


def attacker_net(game, net, cartel, released):
    """Fraud: everything the creator side gained. Sabotage: refund counted as profit, release as zero."""
    total = net.get("attacker", 0) + sum(v for who, v in net.items() if isinstance(who, int) and who < cartel)
    if game.kind == "fraud":
        return total + net.get("creator", 0)
    return total + (0 if released else game.v)


def panel_check(rng, runs=200000):
    rows = []
    for p in (0.1, 0.2, 0.3, 0.5):
        hits = sum(sum(rng.random() < p for _ in range(3)) >= 2 for _ in range(runs))
        rows.append({"p": p, "formula": round(majority(p), 6), "simulated": round(hits / runs, 6), "runs": runs})
        assert abs(hits / runs - majority(p)) < 0.005
    return rows


def finite_panel(seats, cartel, excluded_honest):
    """Exact chance of a cartel majority when 3 distinct wallets are drawn from a small pool."""
    n = seats - excluded_honest
    total = n * (n - 1) * (n - 2) / 6
    two = cartel * (cartel - 1) / 2 * (n - cartel)
    three = cartel * (cartel - 1) * (cartel - 2) / 6
    return (two + three) / total


def cross_check(rng, runs):
    """The ledger must agree with the exact expectation (big pool, so draws are nearly independent)."""
    rows = []
    for kind in ("fraud", "sabotage"):
        for p in (0.1, 0.25, 0.4):
            game, seats = Game(kind, p, c=0.95), 4000
            cartel, total, squares = int(seats * p), 0.0, 0.0
            for _ in range(runs):
                released, net, _ = play(rng, game, seats, cartel)
                x = attacker_net(game, net, cartel, released)
                total, squares = total + x, squares + x * x
            mean = total / runs
            error = ((squares / runs - mean * mean) / runs) ** 0.5
            assert abs(mean - game.profit()) < 4 * error, (kind, p, mean, game.profit(), error)
            rows.append({"attacker": kind, "p": p, "exact": round(game.profit(), 2), "simulated": round(mean, 2),
                         "standard_error": round(error, 2)})
    return rows


class Pool:
    """Fraud with an exact finite pool: `honest` wallets with `per_wallet` seats each against single-seat attackers.

    Everybody who reviewed the milestone is excluded by wallet, so a big honest wallet takes all its seats with it.
    """

    def __init__(self, honest, per_wallet, cartel, c=0.95):
        self.k, self.c, self.h, self.a, self.each = C, c, honest, cartel, per_wallet
        self.start = lru_cache(None)(self._start)
        self.panel = lru_cache(None)(self._panel)

    def _panel(self, h, a):
        """Rows for panel_value, or [] when three different wallets cannot be found."""
        rows = {0: 1.0}
        if h + a < 3:
            return []
        for n in range(3):
            step = {}
            for own, chance in rows.items():
                left_h, left_a = (h - (n - own)) * self.each, a - own
                for who, x in ((own + 1, left_a), (own, left_h)):
                    if x > 0:
                        step[who] = step.get(who, 0.0) + chance * x / (left_h + left_a)
            rows = step
        return [(chance, own, honest_votes(3 - own, A["error"])) for own, chance in rows.items()]

    def _start(self, strikes, attempts, h, a):
        if strikes == C["MAX_STRIKES"] or attempts == C["MAX_ATTEMPTS"] or h + a == 0:
            return 0.0
        total = h * self.each + a
        ahead = a / total * self.best(strikes, attempts, h, a - 1, "own") if a else 0.0
        if h:
            ahead += h * self.each / total * ((1 - A["error"]) * self.best(strikes, attempts, h - 1, a, "right")
                                              + A["error"] * self.best(strikes, attempts, h - 1, a, "wrong"))
        return max(0.0, ahead) if attempts else ahead

    def best(self, strikes, attempts, h, a, who):
        k, v, own = C, C["MAX_GOAL"], who == "own"
        void, strike = self.start(strikes, attempts + 1, h, a), self.start(strikes + 1, attempts + 1, h, a)
        fee, seat, rest = 0 if own else k["FEE"], k["SEAT"] * own, "win" if own else None
        rows = self.panel(h, a)

        def appeal(win, lose, tie, rest=None):          # no panel: the attempt is void, the bond comes back
            return panel_value(rows, win, lose, tie, rest)[0] if rows else tie
        if who == "right":
            return max(strike - fee, void - fee, appeal(k["BOUNTY"] + void, strike - k["BOND"] - fee, void - fee))
        approved = max(self.c * appeal(v - fee, strike - seat, void - fee, rest) + (1 - self.c) * (v - fee),
                       appeal(v - fee - k["BOND"], strike - seat + k["BOUNTY"], void - fee, rest))
        return max(approved, strike, void - k["FEE"]) if own else approved

    def profit(self):
        return self.start(0, 0, self.h, self.a)


def wallets_and_seats():
    """Why one wallet may hold one seat only."""
    big = [{"honest_wallets": h, "seats_each": s, "attacker_seats": a, "attacker_share": round(a / (h * s + a), 3),
            "fraud": round(Pool(h, s, a).profit(), 1)}
           for h, s, a in ((4, 5, 5), (4, 10, 10), (5, 10, 12), (5, 6, 10), (6, 5, 10), (20, 1, 5), (40, 1, 10), (50, 1, 12))]
    worst = [{"honest_wallets": h, "fraud": round(max(Pool(h, 1, a).profit() for a in range(1, h // 3 + 1)), 1)}
             for h in (6, 8, 9, 12, 15, 20, 30, 45, 60)]
    assert all(r["fraud"] < 0 for r in worst)
    assert abs(Pool(30000, 1, 10000).profit() - Game("fraud", 0.25, c=0.95).profit()) < 0.1
    return {"big_honest_wallets": big, "one_seat_per_wallet_worst_case_up_to_25_percent": worst}


def small_pools(rng, runs):
    """The same strategies in small pools, where one wallet more or less matters."""
    rows = []
    for seats, cartel in ((8, 2), (12, 3), (20, 4), (20, 5), (50, 10), (50, 15)):
        for kind in ("fraud", "sabotage"):
            game, total, paid = Game(kind, cartel / seats), 0.0, 0
            for _ in range(runs):
                released, net, _ = play(rng, game, seats, cartel)
                total += attacker_net(game, net, cartel, released)
                paid += released
            rows.append({"seats": seats, "attacker_seats": cartel, "attacker": kind, "milestone_paid": round(paid / runs, 4),
                         "attacker_net": round(total / runs, 2)})
    return rows


def honest_projects(rng, runs):
    """Good work: how often is it paid when hostile seats attack at any cost and people are silent?"""
    rows = []
    for cartel in (0, 5, 10, 12):
        for silent in (0.0, 0.1, 0.3):
            game, ok, undecided, cost = Game("sabotage", cartel / 50, value=0), 0, 0, 0.0
            for _ in range(runs):
                released, net, facts = play(rng, game, 50, cartel, silent=silent, vandal=cartel > 0)
                ok += released
                undecided += facts["undecided"]
                cost -= attacker_net(game, net, cartel, released)
            rows.append({"hostile_share": cartel / 50, "silent": silent, "good_milestone_paid": round(ok / runs, 4),
                         "undecided_appeals": round(undecided / runs, 4), "cost_to_the_vandal": round(cost / runs, 1)})
    return rows


def reviewer_ev(kind, p, k=C, good_rate=0.8, answered=0.95, groundless=0.1):
    """One honest-pool reviewer, one job. Wrong decisions are challenged with chance `answered`, right ones with
    `groundless`; attacker jurors (share p) always vote against this reviewer."""
    if kind == "silent":
        return -k["REVIEWER_SILENT"]
    good = corrupt(p, A["error"])                         # chance that a juror votes against a right decision
    bad = corrupt(p, 1 - A["error"])                      # ... against a wrong one

    def outcome(against, challenged):
        lost = majority(against)
        votes = sum(n * (3 if n == 2 else 1) * (1 - against) ** n * against ** (3 - n) for n in (2, 3))
        upheld = (1 - lost) * k["BOND"] - votes * k["JUROR_FEE"]   # rest of the bond when the decision stands
        return k["FEE"] * (1 - challenged * lost) + challenged * (upheld - lost * k["SEAT"])
    right, wrong = outcome(good, groundless), outcome(bad, answered)
    chance = {"honest": 1 - A["error"], "always_approve": good_rate, "always_reject": 1 - good_rate, "coin": 0.5}[kind]
    return chance * right + (1 - chance) * wrong - (A["review_effort"] if kind == "honest" else 0)


def creator_ev(p, work_cost=0.7):
    """A creator without seats at the cap. Honest work costs 70% of the milestone; junk costs nothing."""
    value, w = C["MAX_GOAL"], majority(corrupt(p, A["error"]))
    attacked, reject = 0.1, corrupt(p, A["error"])

    @lru_cache(None)
    def honest(strikes, attempts):
        if strikes == C["MAX_STRIKES"] or attempts == C["MAX_ATTEMPTS"]:
            return 0.0
        void, strike = honest(strikes, attempts + 1), honest(strikes + 1, attempts + 1)
        approved = (1 - attacked * w) * (value - C["FEE"]) + attacked * w * strike
        fight = (1 - w) * (C["BOUNTY"] + void) + w * (strike - C["BOND"] - C["FEE"])
        return (1 - reject) * approved + reject * max(fight, strike - C["FEE"]) - A["vrf_fee"]
    return {"honest": round(honest(0, 0) - work_cost * value, 2),
            "junk_without_seats": round(Game("fraud", 0.0, c=0.95).profit() - A["vrf_fee"], 2)}


def juror_ev(kind, p, valid_rate, k=C):
    """Two other jurors are drawn from a pool with cartel share p. valid_rate: share of challenges that are right."""
    w = corrupt(p, A["error"])

    def coherent(right):  # chance to end on the winning side when voting the right / wrong way
        return 1 - w * w if right else 1 - (1 - w) ** 2

    def pay(chance):
        return chance * k["JUROR_FEE"] - (1 - chance) * k["MINORITY_SLASH"]
    honest = (1 - A["error"]) * pay(coherent(True)) + A["error"] * pay(coherent(False)) - A["juror_effort"]
    coin = 0.5 * pay(coherent(True)) + 0.5 * pay(coherent(False))
    overturn = valid_rate * pay(coherent(True)) + (1 - valid_rate) * pay(coherent(False))
    return {"honest": honest, "random_vote": coin, "always_overturn": overturn,
            "support_fraud": pay(coherent(False)), "silent": -k["JUROR_SILENT"]}[kind]


def challenger_ev(kind, p, k=C):
    wrong = majority(corrupt(p, A["error"]))
    win = 1 - wrong if kind == "honest" else wrong
    return win * k["BOUNTY"] - (1 - win) * k["BOND"] - A["challenge_effort"] - A["vrf_fee"]


def compare_protection():
    """Fixed stake, stake that follows the milestone, a cap, or both."""
    old = dict(C, SEAT=100, BOUNTY=0, BOND=0, JUROR_FEE=0, MINORITY_SLASH=0, FEE=0)
    fixed100 = [{"p": p, "break_even_value": round(break_even_value(p, 1.0, old, error=0.0), 1)}
                for p in (0.1, 0.2, 0.3)]
    # Stake wealth of 60 honest wallets (assumption); the cartel puts 20% of all stake where it can serve.
    honest = [200] * 30 + [400] * 15 + [1000] * 9 + [2000] * 6
    cartel_total = sum(honest) / 4
    scaling = []
    for value in (500, 1000, 2000, 5000, 10000):
        need = next(s for s in range(200, 100001, 50)
                    if approval_ev(0.25, value, 1.0, dict(C, SEAT=s, BOUNTY=s // 5)) < 0)
        able = [w for w in honest if w >= need]
        share = cartel_total / (cartel_total + sum(able))
        scaling.append({"value": value, "stake_needed_at_p25": need, "honest_wallets_able": len(able),
                        "cartel_share_of_eligible": round(share, 3),
                        "cartel_ev": round(approval_ev(share, value, 1.0, dict(C, SEAT=need, BOUNTY=need // 5)), 1)})
    caps = [{"seat": s, "p": p, "largest_safe_milestone": round(break_even_value(p, 1.0, dict(C, SEAT=s, BOUNTY=s // 5)))}
            for s in (100, 150, 200, 300) for p in (0.1, 0.2, 0.25, 0.3)]
    return {"fixed_100_no_error_no_bounty": fixed100, "stake_follows_value": scaling, "cap_by_seat": caps}


def lock_attack(wallets, own, delay, targets=1, load=0.0, skip_busy=False, silent=0.0, reviewer_silent=0.0, locks=LOCKS,
                value=C["MAX_GOAL"], cont=0.0):
    """Sabotage by keeping honest reviewers busy with dummy projects. Returns the best profit per target.

    value: what a contributor who paid for the whole project gets back when it fails.
    cont: what the attack on the later milestones is worth once this one is released (0 in a project of one milestone).
    locks: (days, cost for each honest wallet that is not busy anyway) of every kind of lock the attacker can choose from.
    load: share of the honest wallets that other people's projects keep busy. silent, reviewer_silent: chance that an
    honest juror or an honest reviewer never answers.
    The cost is split between `targets` milestones attacked at the same time, which favours the attacker. Rule of the
    pool: a reviewer draw that hits a busy wallet fails, and the next draw waits `delay` days; an attempt without a
    reviewer when the DRAW_WINDOW is over is void. skip_busy: the rejected rule that the draw goes on to a free wallet.
    A wallet reviews a milestone once. An own reviewer may answer "unavailable", after which the creator (worst case)
    submits again at once, still under the same lock; every other result takes at least the 3 day challenge window.
    """
    game = Game("sabotage", own / wallets, c=0.95, silent=silent)
    fee, last = C["FEE"], C["DRAW_WINDOW"] // delay * delay

    def appeal(*args):
        return panel_value(game.rows, *args)[0]

    @lru_cache(None)
    def start(strikes, attempts, h, a, day, locked):
        if strikes == C["MAX_STRIKES"] or attempts == C["MAX_ATTEMPTS"]:
            return value
        go = draw_now(strikes, attempts, h, a, day, locked)
        if locked:
            return go
        idle = (wallets - own) * (1 - load) / targets
        return max([go] + [draw_now(strikes, attempts, h, a, day, days) - cost * idle for days, cost in locks])

    @lru_cache(None)
    def draw_now(strikes, attempts, h, a, day, locked):
        later = max(0, locked - 3)
        busy = h * (1 if locked else load)
        free = h - busy
        found = a + free if skip_busy else a + h
        if day + delay <= last:
            failed = start(strikes, attempts, h, a, day + delay, max(0, locked - delay))
        else:                                           # window over: void
            failed = start(strikes, attempts + 1, h, a, 0, max(0, locked - (C["DRAW_WINDOW"] - day)))
        if not found:
            return failed
        total = 0.0 if skip_busy else busy * failed
        if a:
            void, strike = start(strikes, attempts + 1, h, a - 1, 0, later), start(strikes + 1, attempts + 1, h, a - 1, 0, later)
            at_once = start(strikes, attempts + 1, h, a - 1, 0, locked)
            reject = game.c * appeal(strike + fee, void - C["SEAT"], void + fee, "win") + (1 - game.c) * (strike + fee)
            total += a * max(fee + cont, at_once, reject)
        if free:
            void, strike = start(strikes, attempts + 1, h - 1, a, 0, later), start(strikes + 1, attempts + 1, h - 1, a, 0, later)
            right = max(cont, appeal(C["BOUNTY"] + strike, cont - C["BOND"], void))
            wrong = game.c * appeal(strike, void, void) + (1 - game.c) * strike
            answer = (1 - A["error"]) * right + A["error"] * wrong
            total += free * ((1 - reviewer_silent) * answer + reviewer_silent * void)
        return total / found
    return start(0, 0, wallets - own, own, 0, 0)


def review_income(wallets, own, load):
    """Fee income from honest review of the same milestone by the same seats, when a busy hit fails the draw."""
    miss = load * (wallets - own) / wallets
    return C["FEE"] * own / wallets * sum(miss ** i for i in range(C["DRAW_WINDOW"] // C["REDRAW_DELAY"] + 1))


def limit_row(cell):
    """One row of joint_limits()."""
    d, (low, high), u = C["REDRAW_DELAY"], *cell

    def excess(m):
        """Largest gain over honest review in the row, with the pool where it happens."""
        return max((lock_attack(n, own, d, m, u, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS)
                    - review_income(n, own, u), n, own) for n in range(low, high + 1) for own in range(1, n // 5 + 1))
    m, now, after = 0, None, excess(1)  # 0 targets: the cell is outside the published region
    while after[0] <= MARGIN:
        m, now, after = m + 1, after, excess(m + 2)
    return {"wallets": [low, high], "busy_share": u, "largest_safe_targets": m, "excess_at_limit": round(now[0], 1) if now else None,
            "excess_one_more": round(after[0], 1), "worst_pool_one_more": f"{after[2]}/{after[1]}"}


def joint_limits(each):
    """How many projects may be attacked at the same time, at the worst corner of the published region.

    Corner: 10% of honest jurors and 5% of honest reviewers never answer, locks at the cheap price. A number of targets is
    inside the region when the attack earns at most MARGIN more per target than honest review, for every pool size of the
    row and every number of attacker wallets up to 20%. `busy` is the share of honest wallets that other people's projects
    hold; what the attacker holds itself is counted by the locks. each: map, or the map of a process pool.
    """
    rows = ((8, 11), (12, 19), (20, 24), (25, 39), (40, 60))
    return list(each(limit_row, [(row, u) for row in rows for u in (0.0, 0.1, 0.2, 0.3)]))


def project_cap():
    """One target, same corner: gain over honest review when the project is larger than one milestone, and with no seats."""
    d = C["REDRAW_DELAY"]
    return [{"wallets": n, "attacker_wallets": own, "busy_share": u,
             "excess_by_refund": {v: round(lock_attack(n, own, d, 1, u, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS, value=v)
                                           - review_income(n, own, u), 1) for v in (500, 1000, 1500, 2500)}}
            for n, own in ((8, 1), (12, 2), (20, 4), (40, 8)) for u in (0.0, 0.3)]


def split_row(r):
    """One row of multi_milestone(): r is a row of joint_limits()."""
    d, (low, high), u, m = C["REDRAW_DELAY"], r["wallets"], r["busy_share"], r["largest_safe_targets"]

    def excess(sizes, n, own):
        cont = 0.0
        for i in reversed(range(len(sizes))):
            cont = lock_attack(n, own, d, m, u, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS, value=sum(sizes[i:]), cont=cont)
        return cont - len(sizes) * review_income(n, own, u)
    pools = [(n, own) for n in range(low, high + 1) for own in {max(1, n // 5 - 1), n // 5}]
    return {"wallets": [low, high], "busy_share": u, "targets": m, "excess_one_milestone": r["excess_at_limit"],
            **{f"excess_{k}": round(max(excess(s, n, own) for n, own in pools), 1) for k, s in MILESTONE_SPLITS}}


def multi_milestone(limits, each):
    """The table of joint_limits() is for projects of one milestone. Gain over honest review per project, same corner and
    same number of targets, when the goal of 500 is split and the attacker tries again at every milestone.

    The later a large milestone comes, the more the attacker can still win back after the small ones, so an uneven split
    is worse than an even one only when a later part is the larger one."""
    assert min(500 // C["MIN_MILESTONE"], 5) == 5
    rows = list(each(split_row, [r for r in limits if r["largest_safe_targets"]]))
    # the published region covers one milestone, and two when the second is not larger than the first
    assert max(r[f"excess_{k}"] for r in rows for k in ("2x250", "400_100")) <= MARGIN_PROJECT
    return rows


def table_reading(limits):
    """How to read the table of joint_limits(): add the seats that the other m - 1 targets hold, (m - 1) / honest wallets,
    to the busy share, then round UP to a column. Above the last column is outside the published region.

    Largest gain over honest review per project with that rule, for every pool where the sum lands exactly on a column (the
    worst case of rounding up), and pools where skipping the sum breaks the published limit. Honest review is counted at
    the share before the sum, the stricter of the two ways. Two milestones pass MARGIN_PROJECT there with two targets in the
    last column, so that column allows them one target only."""
    d = C["REDRAW_DELAY"]

    def excess(sizes, n, own, m, load, u):
        cont = 0.0
        for i in reversed(range(len(sizes))):
            cont = lock_attack(n, own, d, m, load, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS, value=sum(sizes[i:]), cont=cont)
        return cont - len(sizes) * review_income(n, own, u)
    last = limits[-1]["busy_share"]
    worst = {"1x500": (0, None), "2x250": (0, None), "2x250_last_column_two_targets": (0, None)}
    for r in limits:
        (low, high), column, limit = r["wallets"], r["busy_share"], r["largest_safe_targets"]
        for n in range(low, high + 1):
            for own in {max(1, n // 5 - 1), n // 5}:
                for m in range(2, limit + 1):
                    u = column - (m - 1) / (n - own)
                    if u >= 0:
                        two = "2x250_last_column_two_targets" if column == last else "2x250"
                        for name, sizes in (("1x500", [500]), (two, [250] * 2)):
                            worst[name] = max(worst[name], (excess(sizes, n, own, m, column, u), f"{own}/{n} x{m} at {column}"))
    skipped = []
    for n, own, u, m in ((20, 4, 0.2, 2), (25, 5, 0.1, 3), (25, 5, 0.3, 2), (40, 8, 0.0, 5), (40, 8, 0.3, 2)):
        real = u + (m - 1) / (n - own)
        skipped.append({"wallets": n, "attacker_wallets": own, "busy_share": u, "targets": m, "share_with_other_targets": round(real, 3),
                        "excess_2x250_sum_skipped": round(excess([250] * 2, n, own, m, u, u), 1),
                        "excess_2x250": round(excess([250] * 2, n, own, m, real, u), 1)})
    result = {"worst_when_rounded_up": {k: {"excess": round(x, 2), "where": w} for k, (x, w) in worst.items()}, "sum_skipped": skipped}
    assert worst["1x500"][0] <= MARGIN and worst["2x250"][0] <= MARGIN_PROJECT, result
    assert all(r["largest_safe_targets"] <= 2 for r in limits if r["busy_share"] == last)
    return result


class Reaction(Game):
    """Game in which the attacker also answers a real challenge that it sees coming (finding C-1 of the review).

    front: chance that its copy of the challenge, sent without ETH, lands first. A decision takes one challenge, so the
    real one then fails and the case has no panel yet. caller: chance that somebody else then pays for the panel within the
    DRAW_WINDOW. open_case: chance that a real challenger did not pay for the panel together with the challenge.
    An attacker who sees the call for a panel coming can also land its own first, again with chance `front`.
    bounty_to: "caller" (whoever paid for the panel, the rule since the review) or "challenger" (the rule before it).
    The bounty always comes out of the lost seat, so an attacker who collects it only takes back a part of its own loss.
    """

    def __init__(self, *args, front=1.0, caller=0.0, open_case=0.0, bounty_to="caller", **kw):
        self.front, self.caller, self.open_case, self.to_caller = front, caller, open_case, bounty_to == "caller"
        super().__init__(*args, **kw)

    def moves(self, strikes, attempts, who, act="approve"):
        """Value of every answer to a real challenge. act: the decision under challenge ("reject" only for sabotage)."""
        k, own, f, r = self.k, who == "own", self.front, self.caller
        win, lose, tie, rest = self.appeal(strikes, attempts, who, act)

        def panel(bond, bounty):                        # bond, bounty: 1 when it is the attacker's money
            return panel_value(self.rows, win - k["BOND"] * bond, lose + k["BOUNTY"] * bounty, tie, rest, k)[0]
        hold = panel(0, 0)
        none = tie                                      # no panel: void, and the reviewer keeps the seat and the fee
        steal = panel(0, 1) if self.to_caller else hold  # calls the panel of a real challenge first
        quiet = r * hold + (1 - r) * none
        opened = max(quiet, f * steal + (1 - f) * quiet)
        out = {"hold": (1 - self.open_case) * hold + self.open_case * opened}
        if act == "approve":                            # anybody may challenge an approval, only the creator a rejection
            call = panel(1, 1)                          # its copy, and its own call for the panel
            other = f * call + (1 - f) * panel(1, 0) if self.to_caller else call
            wait = r * max(other, panel(1, 0 if self.to_caller else 1)) + (1 - r) * (none - k["NO_PANEL_FEE"])
            for name, value in (("front_run_and_wait", wait), ("front_run_and_call", call)):
                out[name] = f * value + (1 - f) * out["hold"]
        return out

    def _options(self, strikes, attempts, who):
        out, k, own = super()._options(strikes, attempts, who), self.k, who == "own"
        if self.kind == "fraud" and "approve" in out:
            free = self.v - (0 if own else k["FEE"])
            out["approve"] = self.c * max(self.moves(strikes, attempts, who).values()) + (1 - self.c) * free
        if self.kind == "sabotage" and "reject" in out:
            free = self.start(strikes + 1, attempts + 1) + k["FEE"] * own
            out["reject"] = self.c * self.moves(strikes, attempts, who, "reject")["hold"] + (1 - self.c) * free
        return out


ONE_ATTEMPT = dict(C, MAX_ATTEMPTS=1)


def one_reaction(p, move=None, value=None, c=0.95, **kw):
    """One bad approval by an own reviewer, as in approval_ev, when the attacker answers with one move or with the best."""
    game = Reaction("fraud", p, c=c, value=value, k=ONE_ATTEMPT, **kw)
    if move is None:
        return game.options(0, 0, "own")["approve"]
    return c * game.moves(0, 0, "own")[move] + (1 - c) * game.v


def rubber_stamp(p, caller, bounty_to="caller", react=True, front=1.0, good_rate=0.8, answered=0.95, groundless=0.1):
    """Income per job of a reviewer who approves everything and lets a second wallet answer a real challenge."""
    k, good, bad = C, corrupt(p, A["error"]), corrupt(p, 1 - A["error"])

    def panel(against, bond, bounty):
        lost = majority(against)
        votes = sum(n * (3 if n == 2 else 1) * (1 - against) ** n * against ** (3 - n) for n in (2, 3))
        return ((1 - lost) * (k["FEE"] + k["BOND"] * (1 - bond)) - votes * k["JUROR_FEE"]
                - lost * (k["SEAT"] - k["BOUNTY"] * bounty))
    right = (1 - groundless) * k["FEE"] + groundless * panel(good, 0, 0)
    hold = panel(bad, 0, 0)
    call = panel(bad, 1, 1)
    other = call if bounty_to == "challenger" else front * call + (1 - front) * panel(bad, 1, 0)
    trick = max(call, caller * other + (1 - caller) * (k["FEE"] - k["NO_PANEL_FEE"]))
    wrong = max(hold, front * trick + (1 - front) * hold) if react else hold
    return good_rate * right + (1 - good_rate) * (answered * wrong + (1 - answered) * k["FEE"])


def juror_ring_caller(p):
    """A ring with jurors but no stake in the project calls the panel of somebody else's open case on a right decision."""
    rows = endless_panel(p, A["error"])                 # goal "win": the right decision falls; honest jurors miss with `error`
    paid, plan = panel_value(rows, C["BOUNTY"], 0, 0)
    unpaid, _ = panel_value(rows, 0, 0, 0)
    return {"p": p, "gain_from_the_bounty": round(paid - unpaid, 2), "votes_to_overturn_by_seats": plan,
            "right_decision_falls": round(majority(corrupt(p, A["error"])), 4)}


def reaction():
    """Answers to a real challenge, before and after the bounty moved to whoever paid for the panel."""
    # An attacker that never lands first is the attacker of Game, and the review measured -65.4, +6.0 and -43.3.
    for kind in ("fraud", "sabotage"):
        assert abs(Reaction(kind, 0.2, c=0.95, front=0.0).profit() - Game(kind, 0.2, c=0.95).profit()) < 1e-9
    measured = [one_reaction(0.2, x) for x in ("hold", "front_run_and_wait", "front_run_and_call")]
    assert [round(x, 1) for x in measured] == [-65.4, 6.0, -43.3], measured
    corner = {"c": 0.95, "silent": 0.1, "reviewer_silent": 0.05}
    rules, names = ("challenger", "caller"), ("hold", "front_run_and_wait", "front_run_and_call")
    chances = (0.0, 0.25, 0.5, 0.75, 0.9, 1.0)
    one = [{"p": p, "front_run_lands": f, "somebody_calls": r,
            **{rule: {x: round(one_reaction(p, x, front=f, caller=r, bounty_to=rule), 1) for x in names} for rule in rules}}
           for p in (0.0, 0.1, 0.2, 0.25) for f in (0.5, 1.0) for r in chances]
    whole = [{"p": p, "challenge_chance": c, "somebody_calls": r,
              **{rule: round(Reaction("fraud", p, c=c, caller=r, bounty_to=rule).profit(), 1) for rule in rules}}
             for p in (0.1, 0.2, 0.25) for c in (0.95, 0.9, 0.8) for r in chances]
    share = [{"challenge_chance": c, "somebody_calls": r,
              **{rule: round(largest(lambda p: Reaction("fraud", p, c=c, caller=r, bounty_to=rule).excess() <= 1, 0.5), 3)
                 for rule in rules}}
             for c in (0.95, 0.9, 0.8) for r in (0.0, 0.5, 0.9, 1.0)]
    worst = [{"somebody_calls": r, "one_approval": round(one_reaction(0.2, caller=r, silent=0.1), 1),
              "largest_value_one_approval": round(largest(lambda v: one_reaction(0.2, value=v, caller=r, silent=0.1) <= 0, 500)),
              "fraud": round(Reaction("fraud", 0.2, caller=r, **corner).profit(), 1)} for r in chances]
    left_open = [{"p": p, "case_left_open": s, "somebody_calls": r,
                  **{f"{kind}_{rule}": round(Reaction(kind, p, c=0.95, caller=r, open_case=s, bounty_to=rule).excess(), 1)
                     for kind in ("fraud", "sabotage") for rule in rules}}
                 for p in (0.1, 0.2) for s in (0.0, 0.5, 1.0) for r in (0.0, 1.0)]
    caller = [{"p": p, "caller_of_a_wrong_approval": round((1 - majority(corrupt(p, A["error"]))) * C["BOUNTY"] - A["vrf_fee"], 1),
               "caller_of_a_right_approval": round(majority(corrupt(p, A["error"])) * C["BOUNTY"] - A["vrf_fee"], 1),
               "honest_challenger_who_pays_for_the_panel": round(challenger_ev("honest", p), 1),
               "honest_challenger_who_loses_the_call": round(-majority(corrupt(p, A["error"])) * C["BOND"] - A["challenge_effort"], 1)}
              for p in (0.0, 0.1, 0.2, 0.25)]
    stamp = [{"p": p, "somebody_calls": r, "honest_reviewer": round(reviewer_ev("honest", p), 1),
              "no_trick": round(rubber_stamp(p, r, react=False), 1),
              **{rule: round(rubber_stamp(p, r, rule), 1) for rule in rules}} for p in (0.1, 0.2) for r in chances]
    # Smallest chance of a call with which one bad approval of 500 loses, and with which honest review beats approving all.
    enough = [{"p": p, "one_approval_loses": round(1 - largest(lambda x: one_reaction(p, caller=1 - x, silent=0.1) <= 0, 1.0), 2),
               "honest_review_pays_more": round(1 - largest(lambda x: rubber_stamp(p, 1 - x) <= reviewer_ev("honest", p), 1.0), 2)}
              for p in (0.0, 0.1, 0.2)]
    # What the panel looks like when the caller, or caller and challenger, are honest seat holders and therefore barred.
    barred = [{"wallets": n, "attacker_wallets": a,
               "panel_majority": [round(sum(x for x, own, _ in Pool(n - a, 1, a).panel(n - a - out, a) if own >= 2), 3)
                                  for out in (0, 1, 2)]} for n, a in ((8, 1), (12, 2), (20, 4), (40, 8), (60, 12))]
    return {"one_approval": one, "whole_milestone": whole, "largest_safe_share": share, "worst_corner_p20": worst,
            "call_chance_needed": enough, "case_left_open": left_open, "outsider": caller, "rubber_stamp": stamp,
            "juror_ring": [juror_ring_caller(p) for p in (0.1, 0.2, 0.25)], "seat_holders_barred": barred}


def lock_price(error):
    """Price of a 5 day lock when the evidence of the dummy project makes honest reviewers approve by mistake with chance `error`."""
    return 0.95 * ((1 - error) * C["FEE"] - error * 45) + A["vrf_fee"]


def trap_evidence():
    """What is left of the table when the attacker plants a defect that more reviewers miss."""
    d, rows = C["REDRAW_DELAY"], []
    for e in (0.05, 0.15, 0.25):
        price = max(lock_price(e), 0)
        locks = ((5, price), (8, price + C["NO_PANEL_FEE"]))
        for low, high in ((8, 11), (12, 19), (20, 24), (25, 39), (40, 60)):
            for u in (0.0, 0.3):
                def excess(m):
                    return max(lock_attack(n, own, d, m, u, silent=0.1, reviewer_silent=0.05, locks=locks) - review_income(n, own, u)
                               for n in range(low, high + 1) for own in {max(1, n // 5 - 1), n // 5})
                m = 0
                while m < 8 and excess(m + 1) <= MARGIN:
                    m += 1
                rows.append({"reviewer_error": e, "wallets": [low, high], "busy_share": u, "largest_safe_targets": m})
    return {"lock_price": [{"reviewer_error": e, "price": round(lock_price(e), 1)} for e in (0.05, 0.15, 0.25, 0.32)], "limits": rows}


def other_targets():
    """Targets hold honest seats too. The same attack when the other m - 1 targets are added to the busy share."""
    d, rows = C["REDRAW_DELAY"], []
    for n, own, u, m in ((20, 4, 0.2, 2), (25, 5, 0.1, 3), (40, 8, 0.0, 5), (40, 8, 0.2, 3), (60, 12, 0.3, 2)):
        def attack(load):
            return round(lock_attack(n, own, d, m, load, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS) - review_income(n, own, u), 1)
        rows.append({"wallets": n, "attacker_wallets": own, "busy_share": u, "targets": m, "excess": attack(u),
                     "excess_other_targets_busy": attack(u + (m - 1) / (n - own))})
    return rows


def hidden_evidence():
    """The creator hides the file, an own reviewer approves, and valid bytes appear only after a challenge."""
    p, rows = 0.2, endless_panel(0.2, 1 - A["error"], 0.1)  # valid work: an honest juror wants what the attacker wants
    junk = challenger_ev("honest", p)
    upheld = 1 - majority((1 - p) * A["error"])
    valid = -upheld * C["BOND"] + (1 - upheld) * C["BOUNTY"] - A["challenge_effort"] - A["vrf_fee"]

    def fraud(c):
        return Game("fraud", p, c=c, silent=0.1, reviewer_silent=0.05).profit()
    return {"p": p, "challenger_if_junk": round(junk, 1), "challenger_if_valid": round(valid, 1),
            "belief_needed_to_challenge": round(-valid / (junk - valid), 2),
            "belief_needed_with_500_at_stake": round(-valid / (junk - valid + C["MAX_GOAL"]), 2),
            "attacker_gain_per_baited_challenge": round(panel_value(rows, 0, -C["SEAT"], 0, "win")[0], 1),
            "fraud_by_challenge_chance": {c: round(fraud(c), 1) for c in (0.95, 0.9, 0.8, 0.7, 0.5)},
            "fraud_pays_below": round(largest(lambda x: fraud(1 - x) <= 0, 1.0) * -1 + 1, 2)}


def large_pools():
    """The margin in pools above 60 wallets, 20% attacker, 30% busy. It is crossed without any lock."""
    d = C["REDRAW_DELAY"]
    return [{"wallets": n, "excess": round(lock_attack(n, n // 5, d, 3, 0.3, silent=0.1, reviewer_silent=0.05, locks=CHEAP_LOCKS)
                                           - review_income(n, n // 5, 0.3), 1)} for n in (60, 80, 100, 200)]


def full_block(gap, locks=LOCKS):
    """Cheapest way to hold one honest seat at every reviewer draw of all attempts. gap: days before each new submission."""
    draws = [a * (C["DRAW_WINDOW"] + gap) + x for a in range(C["MAX_ATTEMPTS"])
             for x in range(0, C["DRAW_WINDOW"], C["REDRAW_DELAY"])]
    best = [0] * (len(draws) + 1)
    for i in reversed(range(len(draws))):
        best[i] = min(cost + best[next((j for j in range(i, len(draws)) if draws[j] >= draws[i] + days), len(draws))]
                      for days, cost in locks)
    return best[0]


def reviewer_silence():
    """Honest reviewers who never answer give the attacker free void attempts."""
    return [{"reviewer_silent": s, "fraud_p20": round(Game("fraud", 0.2, c=0.95, silent=0.1, reviewer_silent=s).profit(), 1),
             **{f"sabotage_4_of_20_busy_{int(u * 100)}": round(lock_attack(20, 4, C["REDRAW_DELAY"], 1, u, silent=0.1, reviewer_silent=s), 1)
                for u in (0.0, 0.3)}} for s in (0.0, 0.05, 0.1, 0.2, 0.3)]


def locking(each):
    """Which wait before a new draw makes locks useless, and what is left of the attack."""
    pools = ((8, 1), (8, 2), (12, 2), (12, 3), (16, 3), (16, 4), (20, 4), (20, 5), (40, 8), (40, 10))
    delays = [{"delay": d, "draws_per_attempt": C["DRAW_WINDOW"] // d + 1,
               "no_reviewer_when_half_are_busy": round(0.5 ** (C["DRAW_WINDOW"] // d + 1), 4),
               "sabotage": {f"{own}/{n} x{m}": round(lock_attack(n, own, d, m), 1)
                            for n, own in ((8, 2), (16, 3), (16, 4), (20, 4)) for m in (1, 2, 3, 5)}} for d in (1, 2, 3, 5, 6, 7)]
    d = C["REDRAW_DELAY"]
    rows = []
    for n, own in pools:
        plain = lock_attack(n, own, d, 1e-9)
        rows.append({"wallets": n, "attacker_wallets": own, "without_locks": round(plain, 1),
                     "sabotage_by_targets": {m: round(lock_attack(n, own, d, m), 1) for m in (1, 2, 3, 5, 10)},
                     "old_rule_by_targets": {m: round(lock_attack(n, own, d, m, skip_busy=True), 1) for m in (1, 2, 3)},
                     "targets_until_locks_pay": next((m for m in range(1, 101) if lock_attack(n, own, d, m) > plain + 1), None)})
    assert all(r["sabotage_by_targets"][1] <= r["without_locks"] + 0.5 for r in rows)
    busy = []
    for n, own in ((20, 4), (40, 8), (20, 5)):
        for u in (0.0, 0.3, 0.5, 0.7):
            miss, draws = u * (n - own) / n, C["DRAW_WINDOW"] // d + 1
            busy.append({"wallets": n, "attacker_wallets": own, "busy_share": u,
                         "sabotage": round(lock_attack(n, own, d, 1e-9, u), 1), "with_locks": round(lock_attack(n, own, d, 1, u), 1),
                         "income_of_honest_review": round(review_income(n, own, u), 1),
                         "no_reviewer_in_one_attempt": round(miss ** draws, 4)})
    # the same 8 day lock when a case without a panel gives the whole bond back
    free = [{"wallets": n, "attacker_wallets": own, "targets": m, "whole_bond_back": round(lock_attack(n, own, d, m, locks=((5, 20), (8, 20))), 1),
             "fee_kept": round(lock_attack(n, own, d, m), 1)} for n, own, m in ((12, 2, 2), (20, 4, 3))]
    limits = joint_limits(each)
    return {"delays": delays, "chosen_delay": rows, "busy_pool": busy, "joint_limits": limits,
            "multi_milestone": multi_milestone(limits, each), "table_reading": table_reading(limits),
            "trap_evidence": trap_evidence(), "other_targets": other_targets(),
            "no_panel_fee": free, "reviewer_silence": reviewer_silence(),
            "full_block_cost_per_honest_seat": {"creator_submits_again_at_once": full_block(0), "creator_waits_7_days": full_block(7),
                                                 "cheap_locks": [full_block(0, CHEAP_LOCKS), full_block(7, CHEAP_LOCKS)]},
            "project_cap": project_cap(), "large_pools": large_pools()}


def largest(test, high):
    """Largest x in 0..high for which test holds (bisection; 0 when it never does)."""
    low = 0.0
    if not test(low):
        return 0.0
    if test(high):
        return high
    for _ in range(40):
        mid = (low + high) / 2
        low, high = (mid, high) if test(mid) else (low, mid)
    return low


def pays(kind, p, **kw):
    """True when attacking beats honest work with the same seats by more than 1 mUSDC."""
    return Game(kind, p, **kw).excess() > 1


def region():
    """Where the whole game, not only one approval, is unprofitable for both attackers."""
    table = [{"panel_error": e, "challenge_chance": c,
              "largest_safe_share": {kind: round(largest(lambda p: not pays(kind, p, c=c, error=e), 0.5), 3)
                                     for kind in ("fraud", "sabotage")}}
             for e in (0.0, 0.05, 0.1, 0.2) for c in (1.0, 0.95, 0.9, 0.8)]
    profits = [{"p": p, "challenge_chance": c, "fraud": round(Game("fraud", p, c=c).profit(), 1),
                "sabotage": round(Game("sabotage", p, c=c).profit(), 1)}
               for p in (0.0, 0.1, 0.2, 0.25, 0.3, 0.33, 0.4, 0.5) for c in (1.0, 0.95, 0.9, 0.8)]
    monopoly = [{"p": p, "q": q, "fraud": round(Game("fraud", p, q, c=0.95).profit(), 1),
                 "sabotage": round(Game("sabotage", p, q, c=0.95).profit(), 1),
                 "income_of_honest_review": round(q * C["FEE"], 1)} for p in (0.1, 0.25) for q in (0.5, 0.75, 1.0)]
    free = dict(C, MINORITY_SLASH=0)
    drained = [{"p": p, "fraud": round(Game("fraud", p, c=0.95, k=free).profit(), 1),
                "sabotage": round(Game("sabotage", p, c=0.95, k=free).profit(), 1)} for p in (0.1, 0.2, 0.25, 0.3)]
    rented = [{"honest_seats": h, "new_seats": n, "p": round(n / (h + n), 3), "fraud": round(Game("fraud", n / (h + n), c=0.95).profit(), 1),
               "deposit": n * (C["SEAT"] + C["RESERVE"])} for h, n in ((20, 5), (20, 10), (20, 20), (60, 20), (60, 60))]
    silence = [{"silent_honest_jurors": s, "p": p,
                "fraud": round(Game("fraud", p, c=0.95, silent=s).profit(), 1),
                "one_approval": round(max(Game("fraud", p, c=0.95, silent=s, k=dict(C, MAX_ATTEMPTS=1)).options(0, 0, "own")[x]
                                          for x in ("approve", "approve_and_challenge")), 1),
                "sabotage": round(Game("sabotage", p, c=0.95, silent=s).profit(), 1)}
               for p in (0.2, 0.25) for s in (0.0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4)]
    return {"silent_jurors": silence, "largest_safe_share": table, "profit": profits, "reviewer_monopoly": monopoly,
            "jurors_with_empty_reserve": drained, "seats_joining_together": rented}


def selection():
    """Smallest numbers that satisfy every rule. MAX_GOAL and the design share 25% are policy inputs."""
    p, seats = 0.25, []
    for seat in (100, 150, 200, 250, 300):
        k = dict(C, SEAT=seat, BOUNTY=seat // 5)
        seats.append({"seat": seat, "bounty": seat // 5, "one_approval": round(approval_ev(p, 500, 1.0, k), 2),
                      "one_approval_at_95": round(approval_ev(p, 500, 0.95, k), 2),
                      "fraud": round(Game("fraud", p, c=0.95, k=k).profit(), 2),
                      "honest_challenger": round(challenger_ev("honest", p, k), 2)})
    chosen = next(r for r in seats if r["one_approval"] <= -0.1 * r["seat"] and r["fraud"] < 0 and r["honest_challenger"] >= 5)
    assert chosen["seat"] == C["SEAT"] and chosen["bounty"] == C["BOUNTY"]
    # "unavailable" already gives a hostile reviewer a void attempt, so this slash only has to make people answer;
    # an honest reviewer who misses one job in ten must still not lose money
    silent = [{"slash": x, "sabotage_q1": round(Game("sabotage", p, 1.0, k=dict(C, REVIEWER_SILENT=x)).profit(), 1),
               "honest_but_silent_10_percent": round(0.9 * reviewer_ev("honest", p) - 0.1 * x, 2)}
              for x in (20, 30, 40, 50, 75, 125)]
    assert C["REVIEWER_SILENT"] == max(r["slash"] for r in silent if r["honest_but_silent_10_percent"] >= 0)
    tries = [{"strikes": s, "attempts": t, **{f"{kind}_{x}": round(Game(kind, x, c=0.95, k=dict(C, MAX_STRIKES=s, MAX_ATTEMPTS=t)).profit(), 1)
                                              for kind in ("fraud", "sabotage") for x in (0.2, 0.25)}}
             for s, t in ((2, 3), (2, 4), (3, 3), (3, 4), (3, 5), (4, 5))]
    fees = [{"fee": f, **{f"honest_p{int(x * 100)}": round(reviewer_ev("honest", x, dict(C, FEE=f)), 2) for x in (0.0, 0.1, 0.2, 0.25)}}
            for f in (10, 15, 20, 25, 30)]
    # an honest reviewer must still earn as much again as the assumed effort at the design share
    assert C["FEE"] == next(r["fee"] for r in fees if r["honest_p25"] >= A["review_effort"])
    minority = [{"slash": x, "honest": round(juror_ev("honest", p, 0.8, dict(C, MINORITY_SLASH=x)), 2),
                 "random_vote": round(juror_ev("random_vote", p, 0.8, dict(C, MINORITY_SLASH=x)), 2)} for x in (0, 10, 20, 30)]
    bonds = [{"bond": b, "honest_challenger": round(challenger_ev("honest", p, dict(C, BOND=b)), 2),
              "groundless_challenger": round(challenger_ev("frivolous", p, dict(C, BOND=b)), 2),
              "fraud": round(Game("fraud", p, c=0.95, k=dict(C, BOND=b)).profit(), 2),
              "sabotage": round(Game("sabotage", p, c=0.95, k=dict(C, BOND=b)).profit(), 2)} for b in (45, 60, 75, 100, 150)]
    reversal = [{"p": x, "attempt_is_void": round(Game("fraud", x).profit(), 1),
                 "money_released_at_once": round(Game("fraud", x, pays_on_reversal=True).profit(), 1)} for x in (0.1, 0.2, 0.25, 0.3)]
    no_appeal = [{"p": x, "sabotage_if_rejections_cannot_be_challenged": round(Game("sabotage", x, c=0.0).profit(), 1),
                  "sabotage": round(Game("sabotage", x, c=0.95).profit(), 1)} for x in (0.1, 0.2, 0.25, 0.3)]
    return {"p": p, "seat": seats, "reviewer_silent_slash": silent, "strikes_and_attempts": tries, "fee": fees,
            "minority_slash": minority, "bond": bonds, "overturned_rejection": reversal, "challenge_of_rejections": no_appeal}


def bribery(k=C):
    """Price of a panel vote. A bribed majority is paid as winners, so a bribe only covers the briber's doubt."""
    one = k["JUROR_FEE"] + k["MINORITY_SLASH"]
    return {"two_jurors_who_do_not_trust_the_briber": 2 * one, "one_juror_when_the_briber_owns_another": one,
            "contract_that_pays_only_the_loser": 0, "milestone": k["MAX_GOAL"],
            "note": "Drawn jurors who can be reached and take bribes break any milestone. No constant here prevents it."}


def build():
    # Rows without random numbers run side by side. What shares rng stays in one process, in the order of random_parts.
    with ProcessPoolExecutor() as pool:
        numbers = pool.submit(random_parts, random.Random(SEED))
        limits = locking(pool.map)
        return assemble(numbers.result(), limits)


def random_parts(rng):
    return {"majority": panel_check(rng), "crossed": cross_check(rng, 40000), "small": small_pools(rng, 15000),
            "honest": honest_projects(rng, 8000)}


def assemble(numbers, limits):
    cap = C["MAX_GOAL"]
    return {
        "seed": SEED, "constants": C, "assumptions": A,
        "check_majority_formula": numbers["majority"],
        "exact_against_simulated": numbers["crossed"],
        "protection": compare_protection(),
        "selection": selection(),
        "one_approval": {
            "break_even_value": [{"p": p, "challenge_chance": c, "value": round(break_even_value(p, c))}
                                 for p in (0.0, 0.1, 0.2, 0.25, 0.3, 0.4) for c in (1.0, 0.95, 0.9, 0.8, 0.5)],
            "break_even_share_at_cap": [{"panel_error": e, "challenge_chance": c, "p": round(break_even_share(cap, c, error=e), 3)}
                                        for e in (0.0, 0.05, 0.1, 0.2) for c in (1.0, 0.95, 0.9)],
            "minimum_challenge_chance": [
                {"value": v, "p": p, "chance": next((round(i / 1000, 3) for i in range(1001)
                                                    if approval_ev(p, v, i / 1000) < 0), None)}
                for v in (50, 100, 250, 500) for p in (0.1, 0.2, 0.25)]},
        "whole_game": region(),
        "roles": [{"p": p,
                   "reviewer": {x: round(reviewer_ev(x, p), 2) for x in ("honest", "always_approve", "always_reject", "coin", "silent")},
                   "juror": {x: round(juror_ev(x, p, 0.8), 2) for x in ("honest", "random_vote", "always_overturn", "support_fraud", "silent")},
                   "challenger": {x: round(challenger_ev(x, p), 2) for x in ("honest", "frivolous")},
                   "creator": dict(creator_ev(p), fraud_with_seats=round(Game("fraud", p, c=0.95).profit(), 2))}
                  for p in (0.0, 0.1, 0.2, 0.25, 0.3, 0.4)],
        "small_pool_majority": [{"seats": n, "cartel": a, "share": round(a / n, 3), "endless_pool": round(majority(a / n), 4),
                                 "exact": round(finite_panel(n, a, 1), 4)}
                                for n, a in ((8, 2), (8, 3), (10, 2), (20, 4), (50, 10), (200, 40))],
        "small_pools": numbers["small"],
        "honest_projects": numbers["honest"],
        "locking_honest_seats": limits,
        "wallets_and_seats": wallets_and_seats(),
        "hidden_evidence": hidden_evidence(),
        "bribery": bribery(),
        "reaction": reaction(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    text = json.dumps(build(), indent=1) + "\n"
    if args.check:
        if OUT.read_text() != text:
            sys.exit("v3_economics.json is out of date")
        print("v3_economics.json is reproduced exactly")
    else:
        OUT.write_text(text)
        print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
