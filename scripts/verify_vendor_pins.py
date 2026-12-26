#!/usr/bin/env python3
"""Verify every vendored library (OpenZeppelin, Chainlink) against the SOURCE.json in its folder.

Checks the whole vendor set, not only recently added files:
- every listed file exists as a regular file inside the vendor root and matches its SHA-256;
- no file exists in the vendor root that SOURCE.json does not list;
- listed paths are safe relative POSIX paths and the listing is sorted;
- every Solidity import in a listed file is relative and resolves to another listed file.
Exit code 0 means every check passed; any problem is reported and exits non-zero.
"""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import sys

CONTRACTS = Path(__file__).resolve().parents[1] / 'contracts'
DEFAULT_ROOTS = (CONTRACTS / 'lib' / 'openzeppelin-contracts', CONTRACTS / 'vendor' / 'chainlink-evm')
MANIFEST = 'SOURCE.json'
REQUIRED_KEYS = ('library', 'release', 'commit', 'repository', 'sourceArchiveSHA256', 'scope', 'filesSHA256')
HEX40 = re.compile(r'^[0-9a-f]{40}$')
HEX64 = re.compile(r'^[0-9a-f]{64}$')
IMPORT = re.compile(
    r'^[ \t]*import\s+(?:\{[^}]*\}\s*from\s+|\*\s+as\s+\w+\s+from\s+|\w+\s+from\s+)?["\']([^"\']+)["\']',
    re.MULTILINE,
)


class VendorPinError(ValueError):
    pass


def digest(data):
    return hashlib.sha256(data).hexdigest()


def safe_relative(name):
    """Return True only for a normalized relative POSIX path without traversal."""
    if not isinstance(name, str) or not name or '\\' in name or '\0' in name:
        return False
    path = PurePosixPath(name)
    return not path.is_absolute() and '..' not in path.parts and str(path) == name and name != MANIFEST


def solidity_imports(source):
    return IMPORT.findall(source)


def verify(root):
    root = Path(root)
    errors = []
    try:
        manifest = json.loads((root / MANIFEST).read_text(encoding='utf-8'))
    except (OSError, ValueError) as exc:
        raise VendorPinError(f'cannot read {MANIFEST}: {exc}') from exc

    missing_keys = [key for key in REQUIRED_KEYS if key not in manifest]
    if missing_keys:
        raise VendorPinError(f'{MANIFEST} missing keys: {", ".join(missing_keys)}')
    if not HEX40.match(str(manifest['commit'])):
        errors.append('commit is not a 40-character lowercase hex SHA')
    if not HEX64.match(str(manifest['sourceArchiveSHA256'])):
        errors.append('sourceArchiveSHA256 is not a 64-character lowercase hex digest')
    files = manifest['filesSHA256']
    if not isinstance(files, dict) or not files:
        raise VendorPinError('filesSHA256 must be a non-empty object')
    if list(files) != sorted(files):
        errors.append('filesSHA256 keys are not sorted')

    resolved_root = root.resolve()
    listed = set()
    for name, expected in files.items():
        if not safe_relative(name):
            errors.append(f'unsafe path in manifest: {name!r}')
            continue
        listed.add(name)
        if not isinstance(expected, str) or not HEX64.match(expected):
            errors.append(f'malformed hash for {name}')
            continue
        path = root / name
        if path.is_symlink():
            errors.append(f'symlink not allowed: {name}')
            continue
        if not path.is_file():
            errors.append(f'missing file: {name}')
            continue
        if resolved_root not in path.resolve().parents:
            errors.append(f'path escapes vendor root: {name}')
            continue
        actual = digest(path.read_bytes())
        if actual != expected:
            errors.append(f'hash mismatch: {name} expected {expected} actual {actual}')

    for path in sorted(root.rglob('*')):
        if path.is_dir() and not path.is_symlink():
            continue
        name = path.relative_to(root).as_posix()
        if name != MANIFEST and name not in listed:
            errors.append(f'unlisted file in vendor root: {name}')

    for name in sorted(listed):
        if not name.endswith('.sol') or not (root / name).is_file() or (root / name).is_symlink():
            continue
        for target in solidity_imports((root / name).read_text(encoding='utf-8')):
            if not target.startswith('./') and not target.startswith('../'):
                errors.append(f'non-relative import in {name}: {target}')
                continue
            resolved = posixpath.normpath(posixpath.join(posixpath.dirname(name), target))
            if resolved not in listed:
                errors.append(f'unresolved import in {name}: {target} -> {resolved}')

    if errors:
        raise VendorPinError('\n'.join(errors))
    return {
        'status': 'PASS',
        'library': manifest['library'],
        'release': manifest['release'],
        'commit': manifest['commit'],
        'filesVerified': len(listed),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--root', type=Path, action='append', help='vendor root containing SOURCE.json (repeatable; default: all)')
    roots = parser.parse_args().root or DEFAULT_ROOTS
    results, failed = [], False
    for root in roots:
        try:
            results.append(verify(root))
        except VendorPinError as exc:
            failed = True
            print(f'VENDOR PIN VERIFICATION FAILED: {root}', file=sys.stderr)
            for line in str(exc).splitlines():
                print(f'  - {line}', file=sys.stderr)
    if failed:
        return 1
    print(json.dumps(results, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
