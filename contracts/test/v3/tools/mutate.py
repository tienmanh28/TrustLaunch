#!/usr/bin/env python3
"""Mutation test of the v3 contracts: change one thing at a time and see whether a test notices.

    python3 test/v3/tools/mutate.py --jobs 4 --out /path/outside/the/repo     # from contracts/, takes a long time
    python3 test/v3/tools/mutate.py --list                                    # only print the mutants
    python3 test/v3/tools/mutate.py --only ReviewerPool:cmp --out ...         # a part of them

Every mutant is built and tested in a private copy; the sources of the repository are never touched. The result file
lists each mutant as killed (with the first failing test), survived, or invalid (does not compile).
Local only, not part of CI.
"""
import argparse
import hashlib
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[3]
FORGE = os.environ.get("FORGE", "forge")
CONTRACTS = ["ReviewerPool", "MilestoneEscrow", "ReviewCoordinator", "AppealCourt", "ProjectRegistry", "CredentialNFT"]
# Most mutants die here in seconds: no optimizer (it only makes the build slow) and no long fuzz tests.
QUICK = ["--no-match-path", "test/v3/{invariant,differential,halmos,attack}/*", "--no-match-contract", "Fuzz|CourtMoney|Gas"]
# A mutant that lives gets the whole suite, built as for a deployment, and is dropped at the first red test.
STAGES = [
    ["--no-match-path", "test/v3/{invariant,differential,halmos}/*"],
    *(["--match-path", f"test/v3/{slow}/*"] for slow in ("differential", "invariant") if (ROOT / "test/v3" / slow).is_dir()),
]
CMP = {"<=": "<", ">=": ">", "<": "<=", ">": ">=", "==": "!=", "!=": "=="}


def blank(text):
    """Comments and strings become spaces of the same length, so positions stay valid."""
    pattern = re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"', re.S)
    return pattern.sub(lambda m: re.sub(r"[^\n]", " ", m.group()), text)


def bodies(code):
    """(start, end) of every function, constructor and modifier body."""
    for m in re.finditer(r"\b(?:function\s+\w+|constructor|modifier\s+\w+)\b[^{;]*\{", code):
        depth, i = 1, m.end()
        while depth:
            depth += {"{": 1, "}": -1}.get(code[i], 0)
            i += 1
        yield m.start(), m.end(), i - 1


def statements(code, start, end):
    """Simple statements ending in ';' at parenthesis depth 0, with the block depth they live in."""
    begin, depth, block = start, 0, 0
    for i in range(start, end):
        c = code[i]
        if c in "([":
            depth += 1
        elif c in ")]":
            depth -= 1
        elif depth == 0 and c in "{}":
            # `call{value: x}(...)` is not a block
            if c == "{" and re.search(r"[\w)]\s*$", code[begin:i]) and re.match(r"\s*(value|gas|salt)\s*:", code[i + 1:]):
                depth += 1
                continue
            block += 1 if c == "{" else -1
            begin = i + 1
        elif c == "}" and depth:
            depth -= 1
        elif c == ";" and depth == 0:
            lead = len(code[begin:i]) - len(code[begin:i].lstrip())
            yield begin + lead, i + 1, block
            begin = i + 1


def mutants(name):
    text = (ROOT / f"src/v3/{name}.sol").read_text()
    code = blank(text)
    found = []

    def add(kind, a, b, new):
        found.append((kind, a, b, new))

    for m in re.finditer(r"\bconstant\s+\w+\s*=\s*([^;]+);", code):
        if not re.search(r"address|bytes|keccak|\"", text[m.start():m.end()]):
            add("const", m.start(1), m.end(1), f"({text[m.start(1):m.end(1)]}) + 1")
    for head, start, end in bodies(code):
        for m in re.finditer(r"\b(nonReentrant|only\w+)\b", code[head:start]):
            add("modifier", head + m.start(), head + m.end(), "")
        for m in re.finditer(r"(?<![<>=!\-])(<=|>=|==|!=|<|>)(?![<>=])", code[start:end]):
            add("cmp", start + m.start(), start + m.end(), CMP[m.group()])
        for m in re.finditer(r"&&|\|\|", code[start:end]):
            add("logic", start + m.start(), start + m.end(), "||" if m.group() == "&&" else "&&")
        for m in re.finditer(r"(?<=\s)[+\-*/%](?=\s)|\+=|-=|\+\+|--", code[start:end]):
            new = {"+": "-", "-": "+", "*": "/", "/": "*", "%": "/", "+=": "-=", "-=": "+=", "++": "--", "--": "++"}
            add("math", start + m.start(), start + m.end(), new[m.group()])
        for m in re.finditer(r"\b(true|false)\b", code[start:end]):
            add("bool", start + m.start(), start + m.end(), "false" if m.group() == "true" else "true")
        listed = list(statements(code, start, end))
        for i, (a, b, block) in enumerate(listed):
            body = code[a:b]
            declares = re.match(r"(?:\w+(?:\.\w+)?(?:\[\d*\])?\s+(?:memory\s+|storage\s+|calldata\s+)?\w+\s*(?:=|;)|\()", body)
            if not declares and not body.startswith(("return", "else")):
                add("drop", a, b, "{}" if not body.startswith("if") else "")
            if i + 1 < len(listed) and listed[i + 1][2] == block and not re.search(r"[{}]", code[b:listed[i + 1][0]]):
                c, d, _ = listed[i + 1]
                # Order only matters around a call; two plain writes or two checks give the same result.
                calls = any(re.search(r"\w(?:\{[^}]*\})?\(", re.sub(r"\b(?:revert|emit|if)\b[^;]*;|\bSafeCast\.\w+\(|\b_now\(", "", x))
                            for x in (body, code[c:d]))
                if calls and not body.startswith("return") and not code[c:d].startswith(("return", "else")):
                    add("swap", a, d, text[c:d] + text[b:c] + text[a:b])
        for m in re.finditer(r"\bif\s*\(", code[start:end]):
            a, depth, i = start + m.end(), 1, start + m.end()
            while depth:
                depth += {"(": 1, ")": -1}.get(code[i], 0)
                i += 1
            add("if-true", a, i - 1, "true")
            # For `if (x) revert` this is the same change as dropping the statement.
            if not re.match(r"\s*revert\b", code[i:]):
                add("if-false", a, i - 1, "false")
    out = []
    for kind, a, b, new in found:
        line = text.count("\n", 0, a) + 1
        key = hashlib.sha256(f"{name}{kind}{a}{b}{new}".encode()).hexdigest()[:8]
        out.append({"id": key, "contract": name, "kind": kind, "line": line, "from": a, "to": b, "new": new,
                    "old": " ".join(text[a:b].split())[:140], "becomes": " ".join(new.split())[:140]})
    return out


def prepare(place):
    if place.exists():
        shutil.rmtree(place)
    place.mkdir(parents=True)
    for item in ("src", "test", "script", "vendor", "simulation", "deployments"):
        shutil.copytree(ROOT / item, place / item, ignore=shutil.ignore_patterns("*.pyc", "__pycache__"))
    for item in ("foundry.toml", "remappings.txt"):
        shutil.copy(ROOT / item, place / item)
    (place / "lib").symlink_to(ROOT / "lib")


def forge(place, *arguments, runs, quick=False):
    env = {**os.environ, "FOUNDRY_PROFILE": "v3", "FOUNDRY_FUZZ_RUNS": str(runs), "FOUNDRY_INVARIANT_RUNS": "24"}
    # Two outputs side by side, so that switching between them does not rebuild everything.
    side = "quick" if quick else "full"
    env |= {"FOUNDRY_OPTIMIZER": str(not quick).lower(), "FOUNDRY_OUT": f"out-{side}", "FOUNDRY_CACHE_PATH": f"cache-{side}",
            "FOUNDRY_DYNAMIC_TEST_LINKING": "true"}
    try:
        return subprocess.run([FORGE, *arguments], cwd=place, env=env, capture_output=True, text=True, timeout=600)
    except subprocess.TimeoutExpired:
        return None


def judge(place, m, runs):
    path = place / f"src/v3/{m['contract']}.sol"
    original = (ROOT / f"src/v3/{m['contract']}.sol").read_text()
    path.write_text(original[:m["from"]] + m["new"] + original[m["to"]:])
    try:
        built = forge(place, "build", runs=runs, quick=True)
        if built is None or built.returncode:
            return {**m, "result": "invalid"}
        for stage in [QUICK, *STAGES]:
            ran = forge(place, "test", "--fail-fast", "--threads", "3", *stage, runs=runs, quick=stage is QUICK)
            if ran is None:
                # Either an endless loop or a machine out of memory. A person has to look which.
                return {**m, "result": "timeout"}
            if ran.returncode:
                failing = re.search(r"\[FAIL[^\n]*", ran.stdout)
                if not failing:
                    return {**m, "result": "error", "by": (ran.stdout + ran.stderr)[-600:]}
                return {**m, "result": "killed", "by": failing.group()[:220]}
        return {**m, "result": "survived"}
    finally:
        path.write_text(original)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--runs", type=int, default=64, help="fuzz runs per test while mutating")
    parser.add_argument("--out", type=pathlib.Path)
    parser.add_argument("--only", action="append", default=[], help="Contract, Contract:kind or mutant id")
    parser.add_argument("--list", action="store_true")
    options = parser.parse_args()
    chosen = [m for name in CONTRACTS for m in mutants(name)]
    if options.only:
        chosen = [m for m in chosen if {m["id"], m["contract"], f"{m['contract']}:{m['kind']}"} & set(options.only)]
    if options.list:
        for m in chosen:
            print(m["id"], f"{m['contract']}:{m['line']}", m["kind"], "|", m["old"], "=>", m["becomes"] or "(removed)")
        print(len(chosen), "mutants")
        return 0
    if not options.out:
        sys.exit("--out is required")
    options.out.mkdir(parents=True, exist_ok=True)
    log = options.out / "results.jsonl"
    done = {json.loads(line)["id"] for line in log.read_text().splitlines()} if log.exists() else set()
    todo = [m for m in chosen if m["id"] not in done]
    places, guard = [options.out / f"work{i}" for i in range(options.jobs)], threading.Lock()
    for place in places:
        prepare(place)
    for stage in [QUICK, *STAGES]:
        clean = forge(places[0], "test", "--threads", "8", *stage, runs=options.runs, quick=stage is QUICK)
        if clean is None or clean.returncode:
            sys.exit("the unchanged contracts must pass first:\n" + (clean.stdout[-3000:] if clean else "timeout"))

    def work(m):
        with guard:
            place = places.pop()
        try:
            result = judge(place, m, options.runs)
        finally:
            with guard:
                places.append(place)
        with guard, log.open("a") as f:
            f.write(json.dumps(result) + "\n")

    with ThreadPoolExecutor(options.jobs) as workers:
        list(workers.map(work, todo))
    results = [json.loads(line) for line in log.read_text().splitlines()]
    for kind in ("killed", "survived", "invalid", "timeout", "error"):
        print(kind, sum(r["result"] == kind for r in results))
    for r in results:
        if r["result"] in ("survived", "timeout", "error"):
            print(r["result"], r["id"], f"{r['contract']}:{r['line']}", r["kind"], "|", r["old"], "=>", r["becomes"] or "(removed)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
