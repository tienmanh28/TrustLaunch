#!/usr/bin/env python3
"""Check every link in the repository's Markdown files. No network access.

- Relative links must point to a tracked file or folder, and `#anchors` to a real heading.
- Permanent links to this repository on GitHub (`/blob/<commit>/path`) must name a file that exists in
  that commit. A shallow clone without the commit is an error unless --allow-shallow is given.
- Other web links are not opened.

Usage: python3 scripts/check_markdown_links.py [--allow-shallow] [--root DIR]
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path, PurePosixPath
from urllib.parse import unquote

LINK = re.compile(r"!?\[(?:[^\[\]]|\[[^\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
REFERENCE = re.compile(r"^\s{0,3}\[[^\]]+\]:\s+<?(\S+?)>?(?:\s|$)", re.M)
HTML = re.compile(r"<(?:a|img)\b[^>]*?\b(?:href|src)=[\"']([^\"']+)[\"']", re.I)
PERMALINK = re.compile(r"^https://github\.com/tienmanh28/TrustLaunch/(blob|tree|raw)/([0-9a-f]{7,40})(?:/([^#?]*))?")
FENCE = re.compile(r"^(\s*)(`{3,}|~{3,}).*?^\s*\2`*\s*$", re.M | re.S)


def git(root: Path, *args: str, stdin: str | None = None) -> str:
    return subprocess.run(["git", "-C", str(root), "-c", "core.quotePath=false", *args], input=stdin, capture_output=True, text=True, check=True).stdout


def strip_code(text: str) -> str:
    text = FENCE.sub(lambda m: "\n" * m.group(0).count("\n"), text)
    return re.sub(r"(`+)(?!`)(.+?)(?<!`)\1(?!`)", lambda m: re.sub(r"[\[\]()<>]", " ", m.group(0)), text)


def slugs(text: str) -> set[str]:
    """Heading anchors the way GitHub builds them."""
    found: set[str] = set(re.findall(r"<a\s+(?:id|name)=[\"']([^\"']+)[\"']", text))
    seen: Counter[str] = Counter()
    for heading in re.findall(r"^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$", FENCE.sub("", text), re.M):
        plain = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", heading).replace("`", "")
        slug = re.sub(r"[^\w\- ]", "", plain.strip().lower()).replace(" ", "-")
        found.add(slug if not seen[slug] else f"{slug}-{seen[slug]}")
        seen[slug] += 1
    return found


def check(root: Path, allow_shallow: bool) -> tuple[list[str], Counter[str]]:
    tracked = {f for f in git(root, "ls-files", "-co", "--exclude-standard").splitlines() if (root / f).exists()}
    folders = {str(parent) for f in tracked for parent in PurePosixPath(f).parents}
    documents = sorted(f for f in tracked if f.endswith(".md"))
    errors: list[str] = []
    total: Counter[str] = Counter(documents=len(documents))
    anchors: dict[str, set[str]] = {}
    permanent: dict[str, list[str]] = {}

    for name in documents:
        text = strip_code((root / name).read_text(encoding="utf-8"))
        for pattern in (LINK, REFERENCE, HTML):
            for match in pattern.finditer(text):
                target = match.group(1)
                where = f"{name}:{text.count(chr(10), 0, match.start(1)) + 1}"
                if link := PERMALINK.match(target):
                    total["permanent"] += 1
                    permanent.setdefault(f"{link[2]}:{unquote(link[3] or '').rstrip('/')}", []).append(where)
                    continue
                if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:|^//", target):
                    total["external"] += 1
                    continue
                total["internal"] += 1
                path, _, anchor = target.partition("#")
                path = unquote(path.partition("?")[0])
                if path.startswith("/"):
                    errors.append(f"{where}: {target}: starts with '/', which GitHub does not resolve inside the repository")
                    continue
                parts: list[str] = []
                outside = False
                for part in (PurePosixPath(name).parent / path).parts if path else PurePosixPath(name).parts:
                    if part == "..":
                        outside = outside or not parts
                        parts = parts[:-1]
                    elif part != ".":
                        parts.append(part)
                resolved = "/".join(parts) or "."
                if outside or (resolved not in tracked and resolved not in folders):
                    errors.append(f"{where}: {target}: no such file")
                elif anchor and resolved.endswith(".md"):
                    known = anchors.setdefault(resolved, slugs((root / resolved).read_text(encoding="utf-8")))
                    if unquote(anchor).lower() not in known:
                        errors.append(f"{where}: {target}: no such heading")

    missing_commits = {commit for commit in {key.split(":", 1)[0] for key in permanent}
                       if subprocess.run(["git", "-C", str(root), "cat-file", "-e", f"{commit}^{{commit}}"], capture_output=True).returncode}
    for commit in sorted(missing_commits):
        message = f"commit {commit} is not in this clone; its links were not checked"
        if allow_shallow:
            print(f"warning: {message}", file=sys.stderr)
        else:
            errors.append(message)
    keys = [key for key in permanent if key.split(":", 1)[0] not in missing_commits]
    if keys:
        for key, line in zip(keys, git(root, "cat-file", "--batch-check", stdin="\n".join(keys) + "\n").splitlines(), strict=True):
            if line.endswith(" missing"):
                errors += [f"{where}: {key}: not in that commit" for where in permanent[key]]
    return errors, total


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--allow-shallow", action="store_true")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args()
    errors, total = check(args.root, args.allow_shallow)
    print("\n".join(errors), file=sys.stderr) if errors else None
    print(f"{total['documents']} documents, {total['internal']} internal links, {total['permanent']} permanent links, "
          f"{total['external']} external links not opened: {len(errors)} broken")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
