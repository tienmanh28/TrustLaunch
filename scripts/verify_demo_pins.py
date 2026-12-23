#!/usr/bin/env python3
"""Compute the CID and keccak256 of each demo file from its bytes, without any project code.

    python3 scripts/verify_demo_pins.py                 print a table
    python3 scripts/verify_demo_pins.py --dir <folder>  same, for a copy of the files (for example the folder used for the upload)
    python3 scripts/verify_demo_pins.py --queue <json>  also compare with the output of `bun run v2:demo-files`

CID: version 1, codec raw (0x55), multihash sha2-256, base32. SHA-256 comes from hashlib. hashlib has no Keccak-256 (its sha3_256
pads differently), so it is written out here and checked against two published test vectors on every run.
"""
import argparse, base64, hashlib, json, pathlib, sys

NAMES = ["metadata.json", "evidence.md", "rationale.md"]
MASK = (1 << 64) - 1


def cid(data: bytes) -> str:
    raw = bytes([0x01, 0x55, 0x12, 0x20]) + hashlib.sha256(data).digest()
    return "b" + base64.b32encode(raw).decode().lower().rstrip("=")


def rol(x: int, n: int) -> int:
    n %= 64
    return ((x << n) | (x >> (64 - n))) & MASK if n else x


def permute(a):
    lfsr = 1
    for _ in range(24):
        c = [a[x][0] ^ a[x][1] ^ a[x][2] ^ a[x][3] ^ a[x][4] for x in range(5)]
        d = [c[(x + 4) % 5] ^ rol(c[(x + 1) % 5], 1) for x in range(5)]
        a = [[a[x][y] ^ d[x] for y in range(5)] for x in range(5)]
        x, y, current = 1, 0, a[1][0]
        for t in range(24):
            x, y = y, (2 * x + 3 * y) % 5
            current, a[x][y] = a[x][y], rol(current, (t + 1) * (t + 2) // 2)
        for y in range(5):
            row = [a[x][y] for x in range(5)]
            for x in range(5):
                a[x][y] = row[x] ^ (~row[(x + 1) % 5] & MASK & row[(x + 2) % 5])
        for j in range(7):
            lfsr = ((lfsr << 1) ^ ((lfsr >> 7) * 0x71)) % 256
            if lfsr & 2:
                a[0][0] ^= 1 << ((1 << j) - 1)
    return a


def keccak256(data: bytes) -> str:
    rate = 136
    padded = bytearray(data) + b"\x01" + bytes(rate - 1 - len(data) % rate)
    padded[-1] |= 0x80
    a = [[0] * 5 for _ in range(5)]
    for start in range(0, len(padded), rate):
        for i in range(rate // 8):
            a[i % 5][i // 5] ^= int.from_bytes(padded[start + 8 * i:start + 8 * i + 8], "little")
        a = permute(a)
    return "0x" + b"".join(a[i % 5][i // 5].to_bytes(8, "little") for i in range(4)).hex()


def main() -> int:
    assert keccak256(b"") == "0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470"
    assert keccak256(b"abc") == "0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45"
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", default=pathlib.Path(__file__).resolve().parent.parent / "contracts/deployments/demo-v2/pin", type=pathlib.Path)
    parser.add_argument("--queue", type=pathlib.Path)
    args = parser.parse_args()
    extra = sorted(p.name for p in args.dir.iterdir() if p.name not in NAMES)
    errors = [f"unexpected file: {name}" for name in extra]
    queue = {row["name"]: row for row in json.loads(args.queue.read_text())} if args.queue else None
    for name in NAMES:
        data = (args.dir / name).read_bytes()
        mine = {"cid": cid(data), "keccak256": keccak256(data)}
        print(f"{name}\n  bytes     {len(data)}\n  CID       {mine['cid']}\n  keccak256 {mine['keccak256']}")
        if queue is not None:
            row = queue.get(name)
            if not row:
                errors.append(f"{name}: missing in the queue output")
                continue
            if row["cid"] != mine["cid"] or row["bytes"] != len(data):
                errors.append(f"{name}: CID or size differs from the queue")
            if row["onChain"]["hash"] != mine["keccak256"]:
                errors.append(f"{name}: hash differs from the calldata")
            if "uri" in row["onChain"] and row["onChain"]["uri"] != "ipfs://" + mine["cid"]:
                errors.append(f"{name}: URI differs from the calldata")
            if name != "rationale.md" and "uri" not in row["onChain"]:
                errors.append(f"{name}: no URI in the calldata")
    for error in errors:
        print("ERROR", error, file=sys.stderr)
    if queue is not None and not errors:
        print("Queue calldata matches.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
