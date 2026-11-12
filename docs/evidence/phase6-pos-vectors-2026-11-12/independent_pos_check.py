"""Independent re-derivation of the PoS lab vectors, written by Claude from the
serialization spec in posModel.ts's header comment. Does not import or call the
TypeScript model or Codex's generate_pos_vectors.py; reads fixture literals only."""
import sys, json, hashlib, bisect, itertools, collections

N = 1 << 256
V_DOMAIN = "TrustLaunch:PoS:validators:v1".encode("utf-8") + b"\x00"
T_DOMAIN = "TrustLaunch:PoS:ticket:v1".encode("utf-8") + b"\x00"

def be(n, size): return n.to_bytes(size, "big")

def snap(validators):
    out = bytearray(V_DOMAIN) + be(len(validators), 2)
    uppers, running = [], 0
    for v in validators:
        ident = v["id"].encode("ascii")
        stake = int(v["stake"])
        out += be(len(ident), 1) + ident + (b"\x01" if v["eligible"] else b"\x00") + be(stake, 32)
        running += stake if v["eligible"] else 0
        uppers.append(running)
    return bytes(out), hashlib.sha256(bytes(out)).digest(), uppers, running

def draw_bytes(seed_hex, snapshot_hash, rnd, counter):
    return T_DOMAIN + bytes.fromhex(seed_hex[2:]) + snapshot_hash + be(rnd, 8) + be(counter, 4)

def run_round(validators, seed_hex, rnd):
    _, sh, uppers, total = snap(validators)
    cutoff = (N // total) * total
    last = None
    for c in range(128):
        d = hashlib.sha256(draw_bytes(seed_hex, sh, rnd, c)).digest()
        x = int.from_bytes(d, "big")
        last = (c, d, x)
        if x < cutoff:
            t = x % total
            idx = bisect.bisect_right(uppers, t)   # first interval with upper > ticket
            return dict(draws=c + 1, counter=c, hash="0x" + d.hex(), value=str(x), ticket=str(t),
                        proposerId=validators[idx]["id"], proposerIndex=idx)
    c, d, x = last
    return dict(draws=128, counter=c, hash="0x" + d.hex(), value=str(x), ticket=None, proposerId=None, proposerIndex=None)

text = open(sys.argv[1], encoding="utf-8").read()
start = text.index("{", text.index("export const POS_VECTORS"))
end = text.rindex("} as const;") + 1
F = json.loads(text[start:end])

checks = collections.Counter(); fails = []
def eq(label, got, want):
    checks[label.split(":")[0]] += 1
    if got != want: fails.append((label, got, want))

eq("domains:validators", "0x" + V_DOMAIN.hex(), F["domains"]["validators"])
eq("domains:ticket", "0x" + T_DOMAIN.hex(), F["domains"]["ticket"])
eq("domains:drawBytes", len(draw_bytes("0x" + "00" * 32, b"\x00" * 32, 0, 0)), F["domains"]["drawBytes"])

unhandled = {}
for name, ds in F.items():
    if not isinstance(ds, dict) or not isinstance(ds.get("validators"), list): continue
    vs, seed = ds["validators"], ds.get("seed")
    raw, sh, uppers, total = snap(vs)
    s = ds["snapshot"]
    eq(f"snapshot:{name}.bytes", "0x" + raw.hex(), s["bytes"]) if "bytes" in s else None
    eq(f"snapshot:{name}.hash", "0x" + sh.hex(), s["hash"])
    eq(f"snapshot:{name}.total", str(total), s["total"])
    eq(f"snapshot:{name}.limit", str((N // total) * total), s["limit"])
    lower = 0
    for i, row in enumerate(s.get("weights", [])):
        if "upper" in row:
            eq(f"interval:{name}[{i}].upper", str(uppers[i]), row["upper"]); eq(f"interval:{name}[{i}].lower", str(lower), row["lower"])
            eq(f"interval:{name}[{i}].weight", str(uppers[i] - lower), row["weight"]); lower = uppers[i]
    def check_rounds(tag, rounds, seed_for):
        for r in rounds:
            sd = r.get("seed", seed_for)
            got = run_round(vs, sd, int(r["round"]))
            for k in ("draws", "counter", "hash", "value", "ticket", "proposerId", "proposerIndex"):
                if k in r: eq(f"round:{name}.{tag}[{r['round']}].{k}", got[k], r[k])
    for key, val in ds.items():
        if key in ("validators", "seed", "snapshot"): continue
        if key == "rounds": check_rounds("rounds", val, seed)
        elif key == "lastRound" or key == "traceResult": check_rounds(key, [val], seed)
        elif key == "alternativeSeedRounds":
            alt = ds.get("alternativeSeed") or (val[0].get("seed") if val else None)
            if alt: check_rounds(key, val, alt)
            else: unhandled[f"{name}.{key}"] = list(val[0].keys()) if val else []
        elif key == "simulation1024":
            seq, tallies, draws = [], collections.Counter({v["id"]: 0 for v in vs}), 0
            for rnd in range(int(val.get("startRound", 0)), int(val.get("startRound", 0)) + 1024):
                g = run_round(vs, seed, rnd); draws += g["draws"]; seq.append(g["proposerId"]); tallies[g["proposerId"]] += 1
            eq(f"sim1024:{name}.proposers", "".join(seq), val["proposers"])
            eq(f"sim1024:{name}.tallies", dict(tallies), val["tallies"]); eq(f"sim1024:{name}.totalDraws", draws, val["totalDraws"])
        elif key == "trace":
            for t in val:
                b = draw_bytes(seed, sh, int(t["round"]), t["counter"]); d = hashlib.sha256(b).digest(); x = int.from_bytes(d, "big")
                cutoff = (N // total) * total
                eq(f"trace:{name}[{t['counter']}].bytes", "0x" + b.hex(), t["bytes"]); eq(f"trace:{name}[{t['counter']}].hash", "0x" + d.hex(), t["hash"])
                eq(f"trace:{name}[{t['counter']}].value", str(x), t["value"]); eq(f"trace:{name}[{t['counter']}].accepted", x < cutoff, t["accepted"])
                eq(f"trace:{name}[{t['counter']}].ticket", str(x % total) if x < cutoff else None, t["ticket"])
        elif key == "draws":
            for t in val:
                if {"round", "counter", "bytes", "hash"} <= set(t):
                    b = draw_bytes(t.get("seed", seed), bytes.fromhex(t["snapshotHash"][2:]) if "snapshotHash" in t else sh, int(t["round"]), int(t["counter"]))
                    eq(f"draw:{name}[{t['round']},{t['counter']}].bytes", "0x" + b.hex(), t["bytes"])
                    eq(f"draw:{name}[{t['round']},{t['counter']}].hash", "0x" + hashlib.sha256(b).hexdigest(), t["hash"])
                else: unhandled[f"{name}.draws"] = list(t.keys())
        else: unhandled[f"{name}.{key}"] = type(val).__name__

mc = F["maxCount"]
mvs = [{"id": f"v{i:03}", "stake": str(i + 1), "eligible": True} for i in range(mc["count"])]
raw, sh, uppers, total = snap(mvs)
eq("maxCount:total", str(total), mc["total"]); eq("maxCount:snapshotHash", "0x" + sh.hex(), mc["snapshotHash"]); eq("maxCount:byteLength", len(raw), mc["byteLength"])
eq("maxCount:lastInterval", [mvs[-1]["id"], str(uppers[-1] - uppers[-2]), str(uppers[-2]), str(uppers[-1])],
   [mc["lastInterval"][k] for k in ("id", "weight", "lower", "upper")])
g = run_round(mvs, mc["seed"], int(mc["round"]["round"]))
for k in ("draws", "counter", "hash", "value", "ticket", "proposerId", "proposerIndex"): eq(f"maxCount:round.{k}", g[k], mc["round"][k])

for i, m in enumerate(F["mapping"]):
    T, x = int(m["total"]), int(m["value"]); cutoff = (N // T) * T
    eq(f"mapping:[{i}].limit", str(cutoff), m["limit"]); eq(f"mapping:[{i}].accepted", x < cutoff, m["accepted"])
    eq(f"mapping:[{i}].ticket", str(x % T) if x < cutoff else None, m["ticket"])

print("python", sys.version.split()[0], "| openssl", __import__("ssl").OPENSSL_VERSION)
print("checks by group:", dict(checks), "| total:", sum(checks.values()))
print("unhandled fixture keys (not verified here):", unhandled)
print("FAILURES:", len(fails))
for f in fails[:20]: print("  ", f[0], "\n     got ", str(f[1])[:120], "\n     want", str(f[2])[:120])
sys.exit(1 if fails else 0)
