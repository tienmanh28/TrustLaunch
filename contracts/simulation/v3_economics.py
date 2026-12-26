#!/usr/bin/env python3
"""Economic simulation of the v3 review and appeal rules (docs/V3_SPEC.vi.md).

    python3 contracts/simulation/v3_economics.py            # rewrite v3_economics.json
    python3 contracts/simulation/v3_economics.py --check    # fail if the JSON would change

Standard library only. The seed is fixed and only Random.random() is used, so a run always gives the same file.
Amounts are mUSDC. Two methods check each other: exact expectations by enumeration (an endless pool) and a
Monte Carlo run with a real ledger (a finite pool, no wallet drawn twice). The ledger must balance in every run.

The cartel is one attacker that owns the creator, a share p of the seats (one seat per wallet) and any
number of other wallets. The numbers for effort, error rates and watchers are assumptions, not measurements.
"""
import argparse
import itertools
import json
import random
import sys
from pathlib import Path

SEED = 20261226
OUT = Path(__file__).with_name("v3_economics.json")

# Proposed constants, chosen by select_constants() below.
C = {
    "SEAT": 200,            # stake behind one seat; a wrong approval loses all of it
    "MAX_MILESTONE": 500,   # largest milestone allocation
    "MAX_REJECTIONS": 2,     # a milestone fails at the second rejection (or overturned approval)
    "MAX_ATTEMPTS": 3,      # ... or when three submissions end without a release
    "FEE": 10,              # reviewer fee per attempt, from the creator's review budget
    "BOND": 75,             # challenge bond
    "BOUNTY": 40,           # paid to a winning challenger out of the lost seat
    "JUROR_FEE": 15,        # per juror who voted with the result, from the losing side
    "MINORITY_SLASH": 20,   # juror who voted against the result
    "SILENT_SLASH": 40,     # reviewer or juror who did not answer in time
    "FALSE_REJECT_SLASH": 25,  # first rejection, when the same evidence is later approved
}
# Assumptions about people.
A = {"error": 0.05, "review_effort": 3, "juror_effort": 2, "challenge_effort": 2, "vrf_fee": 1}


def majority(w):
    """Chance that at least 2 of 3 independent jurors vote the wrong way, each with chance w."""
    return 3 * w * w - 2 * w * w * w


def corrupt(p, error):
    """A cartel juror always helps the cartel; an honest one does so only by mistake."""
    return p + (1 - p) * error


def approval_ev(p, value, c, k=C, error=A["error"], strategy="best"):
    """Cartel profit once ITS reviewer sits on a bad milestone and approves it. Exact, endless pool.

    c is the chance that an outsider challenges. With "self", the cartel challenges first with its own wallet,
    which takes the only challenge slot and wins the bounty back when the panel overturns. The reviewer fee is
    left out because the creator pays it to its own reviewer.
    """
    def appeal(own_challenge):
        total = 0.0
        for jurors in itertools.product(("cartel", "wrong", "right"), repeat=3):
            chance = 1.0
            for j in jurors:
                chance *= {"cartel": p, "wrong": (1 - p) * error, "right": (1 - p) * (1 - error)}[j]
            own = jurors.count("cartel")
            if jurors.count("right") <= 1:          # approval upheld: milestone paid
                gain = value + own * k["JUROR_FEE"]
                gain += k["BOND"] - (3 - jurors.count("right")) * k["JUROR_FEE"]  # rest of the bond to the reviewer
                gain -= k["BOND"] if own_challenge else 0
            else:                                   # overturned
                gain = -k["SEAT"] - own * k["MINORITY_SLASH"] + (k["BOUNTY"] if own_challenge else 0)
            total += chance * gain
        return total

    wait = c * appeal(False) + (1 - c) * value
    own = appeal(True)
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


def draw(rng, seats, cartel_seats, excluded, count):
    """Rejection sampling of distinct one-seat wallets. Wallets below cartel_seats belong to the cartel."""
    found = []
    while len(found) < count:
        wallet = int(rng.random() * seats)
        if wallet not in excluded and wallet not in found:
            found.append(wallet)
    return found


def play(rng, seats, cartel_seats, value, good, c, k=C, error=A["error"], silent=0.0, frivolous=0.0,
         self_challenge=False, cartel_is_creator=True):
    """One milestone, resubmitted with the same evidence until it is paid or fails. Returns (released, balance changes, facts)."""
    led, facts = Ledger(), {"appeals": 0, "no_decision": 0, "overturned": 0, "attempts": 0, "rejections": 0}
    reviewers, held_reject, released = [], None, False    # held_reject: rejection that the next attempt can prove wrong

    def verdict(wallet):  # True = approve, None = silent
        if wallet < cartel_seats:
            return cartel_is_creator or not good
        if rng.random() < silent:
            return None
        return good if rng.random() >= error else not good

    while facts["attempts"] < k["MAX_ATTEMPTS"] and facts["rejections"] < k["MAX_REJECTIONS"]:
        facts["attempts"] += 1
        prior, held_reject = held_reject, None
        reviewer = draw(rng, seats, cartel_seats, set(reviewers), 1)[0]
        reviewers.append(reviewer)
        vote = verdict(reviewer)
        if vote is None:
            led.move(reviewer, "burn", k["SILENT_SLASH"])
            continue
        if not vote:
            led.move("creator", reviewer, k["FEE"])
            held_reject = reviewer
            facts["rejections"] += 1
            continue
        own = reviewer < cartel_seats and cartel_is_creator and self_challenge
        challenged = own or rng.random() < (frivolous if good else c)
        if not challenged:
            led.move("creator", reviewer, k["FEE"])
            released = True
            break
        facts["appeals"] += 1
        challenger = "cartel_challenger" if own else "challenger"
        led.move(challenger, "court", k["BOND"])
        panel = draw(rng, seats, cartel_seats, set(reviewers), 3)
        votes = {j: verdict(j) for j in panel}
        yes, no = list(votes.values()).count(True), list(votes.values()).count(False)
        result = True if yes >= 2 else False if no >= 2 else None
        for j, v in votes.items():
            if v is None:
                led.move(j, "court" if result is None else "burn", k["SILENT_SLASH"])
            elif result is not None and v != result:
                led.move(j, "burn", k["MINORITY_SLASH"])
        if result is None:                       # not released; the silent jurors pay those who did vote
            facts["no_decision"] += 1
            led.move("creator", reviewer, k["FEE"])
            led.move("court", challenger, k["BOND"])
            for j, v in votes.items():
                if v is not None:
                    led.move("court", j, k["JUROR_FEE"])
            led.move("court", "burn", (3 - yes - no) * k["SILENT_SLASH"] - (yes + no) * k["JUROR_FEE"])
            continue
        winners = [j for j, v in votes.items() if v == result]
        if result:
            led.move("creator", reviewer, k["FEE"])
            for j in winners:
                led.move("court", j, k["JUROR_FEE"])
            led.move("court", reviewer, k["BOND"] - len(winners) * k["JUROR_FEE"])
            released = True
            break
        facts["overturned"] += 1
        facts["rejections"] += 1
        led.move(reviewer, "court", k["SEAT"])
        led.move("court", challenger, k["BOND"] + k["BOUNTY"])
        for j in winners:
            led.move("court", j, k["JUROR_FEE"])
        led.move("court", "burn", k["SEAT"] - k["BOUNTY"] - len(winners) * k["JUROR_FEE"])
    if released:
        led.move("contributors", "creator", value)
        if prior is not None:                    # same evidence, now approved: the previous rejection was wrong
            led.move(prior, "creator", k["FEE"])
            led.move(prior, "burn", k["FALSE_REJECT_SLASH"])
    net = led.close()
    assert net.get("court", 0) == 0
    return released, net, facts


def cartel_net(net, cartel_seats):
    keys = ("creator", "cartel_challenger")
    return sum(v for who, v in net.items() if who in keys or (isinstance(who, int) and who < cartel_seats))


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


def reviewer_ev(kind, p, good_rate, c, k=C):
    """One honest-pool reviewer, first attempt. The creator resubmits the same evidence after a rejection."""
    err, w = A["error"], corrupt(p, A["error"])
    flip_good = majority(w)            # panel wrongly overturns good work (cartel hostile to it)
    flip_bad = majority(w)             # panel wrongly keeps a bad approval
    frivolous = 0.1
    second_ok = (1 - p) * (1 - err) + p     # a good resubmission is approved by the second reviewer
    second_bad = corrupt(p, err) * (1 - c * (1 - flip_bad))
    ev_approve_good = k["FEE"] - frivolous * flip_good * (k["SEAT"] + k["FEE"]) \
        + frivolous * (1 - flip_good) * (k["BOND"] - 3 * k["JUROR_FEE"])
    ev_approve_bad = (1 - c * (1 - flip_bad)) * k["FEE"] - c * (1 - flip_bad) * k["SEAT"] \
        + c * flip_bad * (k["BOND"] - 3 * k["JUROR_FEE"])
    ev_reject_good = k["FEE"] - second_ok * (k["FEE"] + k["FALSE_REJECT_SLASH"])
    ev_reject_bad = k["FEE"] - second_bad * (k["FEE"] + k["FALSE_REJECT_SLASH"])
    g = good_rate
    if kind == "honest":
        return g * ((1 - err) * ev_approve_good + err * ev_reject_good) \
            + (1 - g) * ((1 - err) * ev_reject_bad + err * ev_approve_bad) - A["review_effort"]
    if kind == "always_approve":
        return g * ev_approve_good + (1 - g) * ev_approve_bad
    if kind == "always_reject":
        return g * ev_reject_good + (1 - g) * ev_reject_bad
    if kind == "silent":
        return -k["SILENT_SLASH"]
    raise ValueError(kind)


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
            "support_fraud": pay(coherent(False)), "silent": -k["SILENT_SLASH"]}[kind]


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


def select_constants():
    """Smallest numbers that satisfy every rule. MAX_MILESTONE and the design share 25% are policy inputs."""
    p, rows = 0.25, []
    for seat in range(50, 401, 50):
        for bounty in range(10, seat // 2 + 1, 10):
            k = dict(C, SEAT=seat, BOUNTY=bounty)
            margin = -approval_ev(p, C["MAX_MILESTONE"], 1.0, k)
            ok = (margin >= 0.1 * seat                                     # fraud loses at least a tenth of the stake
                  and challenger_ev("honest", p, k) >= 5                   # an honest challenge pays
                  and seat - bounty - 3 * k["JUROR_FEE"] >= 0)
            rows.append((ok, seat, bounty, round(margin, 2), round(challenger_ev("honest", p, k), 2)))
    good = [r for r in rows if r[0]]
    first = good[0]
    # A bigger bounty for the same seat only helps self-challenges; keep it at a fifth of the seat at most.
    choice = [r for r in good if r[1] == first[1] and r[2] <= first[1] // 5][-1]
    juror = []
    for minority in (0, 10, 20, 30):
        k = dict(C, MINORITY_SLASH=minority)
        juror.append({"minority_slash": minority, "honest": round(juror_ev("honest", p, 0.8, k), 2),
                      "random_vote": round(juror_ev("random_vote", p, 0.8, k), 2)})
    false_reject = [{"slash": x, "always_reject": round(reviewer_ev("always_reject", p, 0.8, 0.9, dict(C, FALSE_REJECT_SLASH=x)), 2),
                     "honest": round(reviewer_ev("honest", p, 0.8, 0.9, dict(C, FALSE_REJECT_SLASH=x)), 2)}
                    for x in (0, 10, 25, 50, 100)]
    bonds = [{"bond": b, "honest_challenger": round(challenger_ev("honest", p, dict(C, BOND=b)), 2),
              "frivolous_challenger": round(challenger_ev("frivolous", p, dict(C, BOND=b)), 2)} for b in (45, 60, 75, 100, 150)]
    return {"rules_at_p": p, "rejected_smaller_seats": [r[1:] for r in rows if r[1] < first[1] and r[2] == r[1] // 5 // 10 * 10],
            "chosen_seat": choice[1], "chosen_bounty": choice[2], "cartel_loss_at_cap": choice[3],
            "minority_slash": juror, "false_reject_slash": false_reject, "bond": bonds}


def project_ev(q, value, k=C, error=A["error"]):
    """Exact cartel profit on one bad milestone: every challenge happens, its own reviewer challenges itself."""
    def panel(own_reviewer):
        """(chance upheld, total gain when upheld, total gain when overturned), gains weighted by chance."""
        up = gain_up = gain_over = 0.0
        for jurors in itertools.product((0, 1, 2), repeat=3):    # 0 cartel, 1 honest but wrong, 2 honest and right
            chance = 1.0
            for j in jurors:
                chance *= (q, (1 - q) * error, (1 - q) * (1 - error))[j]
            own, right = jurors.count(0), jurors.count(2)
            if right <= 1:
                up += chance
                gain_up += chance * (value + own * k["JUROR_FEE"] - (3 - right) * k["JUROR_FEE"] * own_reviewer
                                     - k["FEE"] * (not own_reviewer))
            else:
                gain_over += chance * (-own * k["MINORITY_SLASH"] - (k["SEAT"] - k["BOUNTY"]) * own_reviewer)
        return up, gain_up, gain_over

    def value_of(rejections_left, held):
        if rejections_left == 0:
            return 0.0
        total = (1 - q) * (1 - error) * (-k["FEE"] + value_of(rejections_left - 1, True))
        for chance, own_reviewer in ((q, True), ((1 - q) * error, False)):
            up, gain_up, gain_over = panel(own_reviewer)
            total += chance * (gain_up + up * held * k["FEE"] + gain_over
                               + (1 - up) * value_of(rejections_left - 1, False))
        return total
    return value_of(k["MAX_REJECTIONS"], False)


def cross_check(rng, runs):
    """The ledger simulation must agree with the exact expectation (big pool, so drawing is nearly independent)."""
    rows = []
    for share in (0.1, 0.2, 0.3):
        cartel, total, squares = int(4000 * share), 0, 0
        for _ in range(runs):
            x = cartel_net(play(rng, 4000, cartel, C["MAX_MILESTONE"], False, 1.0, self_challenge=True)[1], cartel)
            total, squares = total + x, squares + x * x
        mean = total / runs
        error = ((squares / runs - mean * mean) / runs) ** 0.5
        exact = project_ev(share, C["MAX_MILESTONE"])
        assert abs(mean - exact) < 4 * error, (share, mean, exact, error)
        rows.append({"p": share, "exact": round(exact, 2), "simulated": round(mean, 2), "standard_error": round(error, 2)})
    return rows


def splitting(rng, runs):
    """Same 20% of seats for the cartel, always split into single-seat wallets. Honest seats: split or in big wallets.

    One draw is neutral. A panel needs three different wallets, so big honest wallets lose a little weight.
    """
    rows = []
    for per_wallet in (1, 2, 5, 10):
        honest = [w for w in range(40 // per_wallet) for _ in range(per_wallet)]
        seats = [("c", i) for i in range(10)] + [("h", w) for w in honest]
        hits = 0
        for _ in range(runs):
            panel = []
            while len(panel) < 3:
                x = seats[int(rng.random() * 50)]
                if x not in panel:
                    panel.append(x)
            hits += sum(kind == "c" for kind, _ in panel) >= 2
        rows.append({"honest_seats_per_wallet": per_wallet, "honest_wallets": 40 // per_wallet,
                     "cartel_majority": round(hits / runs, 4)})
    return rows


def creator_ev(kind, p, value, c, k=C, work_cost=0.7):
    """A creator without any seat. honest: does the work (70% of the budget); junk: submits nothing useful."""
    good = kind == "honest"
    err = corrupt(p, A["error"]) if good else A["error"]   # cartel seats are hostile to honest work, idle for junk
    approve = 1 - err if good else err
    challenged = 0.1 if good else c
    paid = approve * (1 - challenged * (1 - majority(err) if not good else majority(err)))
    both = 1 - (1 - paid) * (1 - paid)
    fees = k["FEE"] + (1 - paid) * k["FEE"] + 2 * A["vrf_fee"]
    return both * value - fees - (work_cost * value if good else 0)


def bribery(value, k=C):
    """Two bribed jurors are the majority, so they are paid as winners. The bribe only has to cover their doubt."""
    per_juror = k["JUROR_FEE"] + k["MINORITY_SLASH"]
    return {"needed_if_bribe_is_not_trusted": 2 * per_juror, "milestone": value,
            "profitable": value > 2 * per_juror,
            "note": "Two reachable jurors who take bribes break any milestone above this sum."}


def monte_carlo(rng, runs):
    out = []
    for seats, cartel in ((10, 2), (20, 4), (50, 10), (200, 40), (200, 60)):
        for value in (100, C["MAX_MILESTONE"]):
            for self_challenge in (False, True):
                total, released, n = 0, 0, 0
                for _ in range(runs):
                    ok, net, _ = play(rng, seats, cartel, value, False, 1.0, self_challenge=self_challenge)
                    total += cartel_net(net, cartel)
                    released += ok
                    n += 1
                out.append({"seats": seats, "cartel_seats": cartel, "value": value, "self_challenge": self_challenge,
                            "fraud_paid": round(released / n, 4), "cartel_net_per_milestone": round(total / n, 2)})
    return out


def honest_projects(rng, runs):
    """Good work: how often does it still fail? Hostile cartel seats reject and overturn it."""
    out = []
    for cartel in (0, 5, 10, 15):
        for silent in (0.0, 0.1, 0.3):
            ok = none = 0
            for _ in range(runs):
                released, _, facts = play(rng, 50, cartel, 100, True, 0.0, silent=silent, frivolous=0.1,
                                          cartel_is_creator=False)
                ok += released
                none += facts["no_decision"]
            out.append({"hostile_share": cartel / 50, "silent": silent, "good_milestone_paid": round(ok / runs, 4),
                        "appeals_without_decision": round(none / runs, 4)})
    return out


def build():
    rng = random.Random(SEED)
    cap = C["MAX_MILESTONE"]
    result = {
        "seed": SEED, "constants": C, "assumptions": A,
        "check_majority_formula": panel_check(rng),
        "protection": compare_protection(),
        "selection": select_constants(),
        "break_even_value": [{"p": p, "challenge_chance": c, "value": round(break_even_value(p, c))}
                             for p in (0.0, 0.1, 0.2, 0.25, 0.3, 0.4) for c in (1.0, 0.95, 0.9, 0.8, 0.5)],
        "break_even_share_at_cap": [{"panel_error": e, "challenge_chance": c, "p": round(break_even_share(cap, c, error=e), 3)}
                                    for e in (0.0, 0.05, 0.1, 0.2) for c in (1.0, 0.95, 0.9)],
        "minimum_challenge_chance": [
            {"value": v, "p": p, "chance": next((round(i / 1000, 3) for i in range(1001)
                                                if approval_ev(p, v, i / 1000) < 0), None)}
            for v in (50, 100, 250, 500) for p in (0.1, 0.2, 0.25)],
        "small_pool_majority": [{"seats": n, "cartel": a, "share": round(a / n, 3), "endless_pool": round(majority(a / n), 4),
                                 "exact": round(finite_panel(n, a, 1), 4)}
                                for n, a in ((8, 2), (8, 3), (10, 2), (20, 4), (50, 10), (200, 40))],
        "roles": [{"p": p,
                   "reviewer": {x: round(reviewer_ev(x, p, 0.8, 0.9), 2) for x in ("honest", "always_approve", "always_reject", "silent")},
                   "juror": {x: round(juror_ev(x, p, 0.8), 2) for x in ("honest", "random_vote", "always_overturn", "support_fraud", "silent")},
                   "challenger": {x: round(challenger_ev(x, p), 2) for x in ("honest", "frivolous")},
                   "creator": {"honest": round(creator_ev("honest", p, cap, 0.9), 2),
                               "junk_without_seats": round(creator_ev("junk", p, cap, 0.9), 2),
                               "fraud_with_own_reviewer": round(approval_ev(p, cap, 1.0), 2)}}
                  for p in (0.0, 0.1, 0.2, 0.25, 0.3, 0.4)],
        "monte_carlo_fraud": monte_carlo(rng, 20000),
        "honest_projects": honest_projects(rng, 20000),
        "exact_against_simulated": cross_check(rng, 60000),
        "splitting_wallets": splitting(rng, 50000),
        "bribery": bribery(cap),
    }
    return result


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
