#!/usr/bin/env bash
# Phase 6 final regression (CI-equivalent order). Local only: no push, no RPC writes.
W=/home/tienm/blockchain/TrustLaunch/.worktrees/phase6-labs-20261112
E=$HOME/trustlaunch-evidence/phase6-readiness-20261113
export PATH="$HOME/.foundry/versions/v1.8.4:$PATH" LD_LIBRARY_PATH=/tmp/trustlaunch-p6-sig02/browser-libs
SUM=$E/regression-summary.tsv; : > $SUM
{ echo "head=$(git -C $W rev-parse HEAD)"; echo "tree=$(git -C $W rev-parse 'HEAD^{tree}')"; echo "start=$(date -Iseconds)"; node --version; bun --version; forge --version | head -1; anvil --version | head -1; python3 --version; } > $E/regression-environment.txt
step() { local name=$1 dir=$2; shift 2; local t0=$(date +%s); ( cd "$dir" && "$@" ) > "$E/regression-$name.log" 2>&1; local rc=$?; printf '%s\t%s\t%ss\n' "$name" "$rc" "$(( $(date +%s) - t0 ))" >> $SUM; }
step evidence-phase3 $W python3 -m unittest discover -s scripts/tests -p test_phase3_evidence.py -v
step evidence-vendor-tests $W python3 -m unittest discover -s scripts/tests -p test_vendor_pins.py -v
step vendor-pins $W python3 scripts/verify_vendor_pins.py
step forge-fmt $W/contracts forge fmt --check
step forge-build $W/contracts forge build
step forge-test $W/contracts forge test
F=$W/frontend
step bun-install-frozen $F bun install --frozen-lockfile
step lint $F bun run lint
step check-deployment-scripts $F bun run check:deployment-scripts
step check-phase5-scripts $F bunx --no-install tsc --ignoreConfig --noEmit --target ES2022 --module ESNext --moduleResolution bundler --types node scripts/preflight-phase5-sepolia.ts scripts/serve-phase5-sepolia.ts scripts/verify-phase5-package.ts scripts/generate-phase5-window.ts scripts/serve-phase5-sepolia-fixture.ts
step check-phase2-scripts $F bun run check:phase2-scripts
step check-pinning-scripts $F bun run check:pinning-scripts
step check-reviewer-history-scripts $F bun run check:reviewer-history-scripts
step check-credential-scripts $F bun run check:credential-scripts
step check-vesting-bindings $F bun run check:vesting-bindings
step check-governance-bindings $F bun run check:governance-bindings
step check-governance-wallet-bindings $F bun run check:governance-wallet-bindings
step test-governance-indexer $F bun run test:governance-indexer
step vitest $F bun run test --maxWorkers=2 --reporter=default --reporter=json --outputFile=$E/regression-vitest.json
step test-indexer $F bun run test:indexer
step test-indexer-api $F bun run test:indexer-api
step test-reviewer-backend $F bun run test:reviewer-backend
step build-public $F bun run build
step check-public-runtime $F bun run check:public-runtime
step check-public-assets $F bun run check:public-assets
step check-portfolio-build $F bun run check:portfolio-build
step browser-portfolio $F bun run test:portfolio-browser
cp $F/test-results/portfolio.json $E/regression-browser-portfolio.json 2>/dev/null
step browser-phase5-readiness $F bunx --no-install playwright test --config playwright.phase5-readiness.config.ts
step build-full $F bun run build:full
step check-full-runtime $F bun run check:full-runtime
step browser-full-dapp $F bun run test:browser
cp $F/test-results/browser-results.json $E/regression-browser-full-dapp.json 2>/dev/null
step browser-final-ux $F bunx --no-install playwright test --config final-ux.browser.config.ts
step browser-vesting $F bun run test:vesting-browser
step browser-governance $F bun run test:governance-browser
step browser-full-labs $F node_modules/.bin/playwright test --config $E/full-lab-browser.config.mts
step golden-vectors-pos $W python3 -I $E/../phase6-20261112/trustlaunch-p6-pos-checkpoint-readiness-20261112/claude_independent_pos_check.py $F/src/features/lab/posModel.fixtures.ts
( cd $W && find frontend/dist frontend/dist-full -type f -exec sha256sum {} + | sort -k2 ) > $E/regression-artifact-sha256.txt
git -C $W status --porcelain=v1 -uall > $E/regression-git-status-after.txt
echo "end=$(date -Iseconds)" >> $E/regression-environment.txt
echo DONE >> $SUM
