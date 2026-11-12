#!/usr/bin/env python3
"""CI-equivalent Phase 6 checks plus Full lab, credential and independent vector checks.

Run from any directory: python3 docs/evidence/phase6-final-2026-11-13/run_regression.py OUTPUT_DIR
OUTPUT_DIR must not exist. Browser/Anvil checks need loopback ports and installed Chromium.
All chain writes belong to disposable, owned loopback Anvil fixtures. No public-chain writes.
"""
import hashlib
import json
import os
from pathlib import Path
import shlex
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[3]
FRONTEND = ROOT / 'frontend'
OUT = Path(sys.argv[1]).resolve()
OUT.mkdir(parents=True, exist_ok=False)
ENV = dict(os.environ)
foundry = Path.home() / '.foundry/versions/v1.8.4'
if foundry.is_dir():
    ENV['PATH'] = str(foundry) + os.pathsep + ENV['PATH']


def git(*args):
    return subprocess.check_output(['git', '-C', str(ROOT), *args], text=True).strip()


def source_hashes():
    paths = git('ls-files', '.github', 'contracts', 'frontend', 'scripts').splitlines()
    return {p: hashlib.sha256((ROOT / p).read_bytes()).hexdigest() for p in paths if (ROOT / p).is_file()}


def now():
    return datetime.now(timezone.utc).isoformat()


full_config = OUT / 'full-lab-browser.config.mts'
full_config.write_text("import base from " + json.dumps(str(FRONTEND / 'playwright.portfolio.config.ts')) + ";\n"
    + 'export default {...base, testDir: ' + json.dumps(str(FRONTEND / 'browser'))
    + ", testMatch: ['merkle-lab.browser.ts','signature-lab.browser.ts','evm-lab.browser.ts','pow-lab.browser.ts','pos-lab.browser.ts'],"
    + ' outputDir: ' + json.dumps(str(OUT / 'full-lab-results'))
    + ", reporter: [['list'],['json',{outputFile:" + json.dumps(str(OUT / 'browser-full-labs.json')) + '}]],'
    + " webServer: {...base.webServer, command:'bun run preview:full -- --host 127.0.0.1 --port 4322 --strictPort', cwd:"
    + json.dumps(str(FRONTEND)) + '}};\n')

steps = []


def add(name, directory, *command):
    steps.append((name, directory, list(command)))


for name, pattern in [('evidence-phase3', 'test_phase3_evidence.py'), ('evidence-vendor-tests', 'test_vendor_pins.py')]:
    add(name, ROOT, 'python3', '-m', 'unittest', 'discover', '-s', 'scripts/tests', '-p', pattern, '-v')
add('vendor-pins', ROOT, 'python3', 'scripts/verify_vendor_pins.py')
for name, args in [('forge-fmt', ['fmt', '--check']), ('forge-build', ['build']), ('forge-test', ['test'])]:
    add(name, ROOT / 'contracts', 'forge', *args)
add('bun-install-frozen', FRONTEND, 'bun', 'install', '--frozen-lockfile')
for name in ['lint', 'check:deployment-scripts']:
    add(name.replace(':', '-'), FRONTEND, 'bun', 'run', name)
add('check-phase5-scripts', FRONTEND, 'bunx', '--no-install', 'tsc', '--ignoreConfig', '--noEmit', '--target', 'ES2022',
    '--module', 'ESNext', '--moduleResolution', 'bundler', '--types', 'node',
    'scripts/preflight-phase5-sepolia.ts', 'scripts/serve-phase5-sepolia.ts', 'scripts/verify-phase5-package.ts',
    'scripts/generate-phase5-window.ts', 'scripts/serve-phase5-sepolia-fixture.ts')
for name in ['check:phase2-scripts', 'check:pinning-scripts', 'check:reviewer-history-scripts', 'check:credential-scripts',
             'check:vesting-bindings', 'check:governance-bindings', 'check:governance-wallet-bindings', 'test:governance-indexer']:
    add(name.replace(':', '-'), FRONTEND, 'bun', 'run', name)
add('vitest', FRONTEND, 'bun', 'run', 'test', '--maxWorkers=2', '--reporter=default', '--reporter=json', '--outputFile=' + str(OUT / 'vitest.json'))
for name in ['test:indexer', 'test:indexer-api', 'test:reviewer-backend', 'build', 'check:public-runtime', 'check:public-assets', 'check:portfolio-build']:
    add(name.replace(':', '-'), FRONTEND, 'bun', 'run', name)
add('browser-portfolio', FRONTEND, 'bun', 'run', 'test:portfolio-browser')
add('browser-phase5-readiness', FRONTEND, 'bunx', '--no-install', 'playwright', 'test', '--config', 'playwright.phase5-readiness.config.ts')
add('build-full', FRONTEND, 'bun', 'run', 'build:full')
add('check-full-runtime', FRONTEND, 'bun', 'run', 'check:full-runtime')
add('browser-full-dapp', FRONTEND, 'bun', 'run', 'test:browser')
add('browser-final-ux', FRONTEND, 'bunx', '--no-install', 'playwright', 'test', '--config', 'final-ux.browser.config.ts')
add('browser-vesting', FRONTEND, 'bun', 'run', 'test:vesting-browser')
add('browser-governance', FRONTEND, 'bun', 'run', 'test:governance-browser')
add('browser-credential', FRONTEND, 'bunx', '--no-install', 'playwright', 'test', '--config', 'playwright.credential.config.ts')
add('browser-full-labs', FRONTEND, str(FRONTEND / 'node_modules/.bin/playwright'), 'test', '--config', str(full_config))
add('golden-vectors-pos', ROOT, 'python3', '-I', 'docs/evidence/phase6-pos-vectors-2026-11-12/independent_pos_check.py',
    'frontend/src/features/lab/posModel.fixtures.ts')

summary = {'head': git('rev-parse', 'HEAD'), 'tree': git('rev-parse', 'HEAD^{tree}'), 'started_at': now(),
           'source_sha256': source_hashes(), 'status_before': git('status', '--porcelain=v1', '-uall').splitlines(),
           'complete': False, 'steps': []}
summary['versions'] = {tool: subprocess.check_output([tool, '--version'], env=ENV, text=True).strip()
                       for tool in ['node', 'bun', 'forge', 'anvil', 'python3']}


def save():
    (OUT / 'REGRESSION-SUMMARY.json').write_text(json.dumps(summary, indent=2) + '\n')


save()
for number, (name, directory, command) in enumerate(steps, 1):
    print(f'[{number}/{len(steps)}] {name}', flush=True)
    started = time.monotonic()
    with (OUT / (name + '.log')).open('w') as log:
        result = subprocess.run(command, cwd=directory, env=ENV, stdout=log, stderr=subprocess.STDOUT)
    summary['steps'].append({'name': name, 'command': shlex.join(command), 'cwd': str(directory.relative_to(ROOT)) or '.',
                             'exit': result.returncode, 'seconds': round(time.monotonic() - started, 2), 'log': name + '.log'})
    # Preserve browser machine results before another suite can replace test-results.
    if name.startswith('browser-'):
        for path in (FRONTEND / 'test-results').glob('*.json'):
            (OUT / (name + '-' + path.name)).write_bytes(path.read_bytes())
    save()
    print(f'  exit={result.returncode}', flush=True)
summary.update(complete=True, ended_at=now(), source_unchanged=source_hashes() == summary['source_sha256'],
               all_exit_zero=all(step['exit'] == 0 for step in summary['steps']),
               status_after=git('status', '--porcelain=v1', '-uall').splitlines())
save()
print(json.dumps({k: summary[k] for k in ['head', 'complete', 'source_unchanged', 'all_exit_zero']}, indent=2), flush=True)
sys.exit(0 if summary['all_exit_zero'] and summary['source_unchanged'] else 1)
