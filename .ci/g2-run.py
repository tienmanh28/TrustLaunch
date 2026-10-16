"""Affected G2 successor validation; no contract/full audit or deployment tasks."""
from pathlib import Path
import argparse,datetime,hashlib,importlib.util,json,os,platform,re,subprocess,sys,tarfile,time,urllib.request
sys.dont_write_bytecode=True
W=Path(__file__).resolve().parents[1];F=W/'frontend'
spec=importlib.util.spec_from_file_location('g2_verify',W/'.ci/g2-verify.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
H=lambda b:hashlib.sha256(b).hexdigest()
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--git',action='store_true');p.add_argument('--install',action='store_true');p.add_argument('--install-browser',action='store_true');p.add_argument('--provision-actionlint',action='store_true');p.add_argument('--actionlint',type=Path);p.add_argument('--browser-cache',type=Path);p.add_argument('--browser-library-path',type=Path);p.add_argument('--output-name',default='g2-validation');a=p.parse_args()
if not re.fullmatch(r'[a-zA-Z0-9-]+',a.output_name):raise SystemExit('Invalid output name')
identity=v.verify_source(git=a.git);out=W/'.ci-results'/a.output_name;out.mkdir(parents=True,exist_ok=False)
for name in ['logs','browser','tmp','bun-cache']:(out/name).mkdir()
env={k:val for k,val in os.environ.items() if k in ['PATH','LANG','LC_ALL','TZ']}
env.update(TMPDIR=str(out/'tmp'),BUN_TMPDIR=str(out/'tmp'),BUN_INSTALL_CACHE_DIR=str(out/'bun-cache'),CI='1',NO_COLOR='1',PYTHONDONTWRITEBYTECODE='1',PLAYWRIGHT_BROWSERS_PATH=str(a.browser_cache.resolve() if a.browser_cache else W/'.ci-results/browsers'))
if a.browser_library_path:env['LD_LIBRARY_PATH']=str(a.browser_library_path.resolve())
tools=json.loads((W/'.ci/toolchain.json').read_text())
versions={'python':platform.python_version(),'node':subprocess.check_output(['node','--version'],env=env,text=True).strip().removeprefix('v'),'bun':subprocess.check_output(['bun','--version'],env=env,text=True).strip()}
for key in versions:
 if versions[key]!=tools[key]:raise SystemExit('BLOCKED tool version mismatch: '+key)
records=[]
def run(name,command,cwd=F):
 before=v.verify_source();log=out/'logs'/(name+'.log');started=time.monotonic()
 with log.open('w') as f:
  proc=subprocess.run(command,cwd=cwd,env=env,stdout=f,stderr=subprocess.STDOUT,timeout=300)
 after=v.verify_source()
 if before['sourceFingerprint']!=identity['sourceFingerprint'] or after!=before:raise ValueError('Source mutated by validation')
 record={'name':name,'exitCode':proc.returncode,'command':command,'cwd':str(cwd.relative_to(W)),'seconds':round(time.monotonic()-started,3),'sourceFingerprint':identity['sourceFingerprint'],'logSha256':H(log.read_bytes())};records.append(record)
 (out/'commands.json').write_text(json.dumps(records,indent=2)+'\n');print(json.dumps({'gate':name,'exitCode':proc.returncode,'seconds':record['seconds']}),flush=True)
 if proc.returncode:raise SystemExit('BLOCKED '+name+'; see retained log')
if a.provision_actionlint:
 item=tools['artifacts']['actionlint'];archive=out/'actionlint.tar.gz'
 with urllib.request.urlopen(item['url'],timeout=30) as response:archive.write_bytes(response.read())
 if H(archive.read_bytes())!=item['sha256']:raise SystemExit('Actionlint archive mismatch')
 with tarfile.open(archive) as tar:blob=tar.extractfile(item['member']).read()
 a.actionlint=out/'actionlint';a.actionlint.write_bytes(blob);a.actionlint.chmod(0o755)
if not a.actionlint:raise SystemExit('Explicit pinned actionlint required')
run('workflow-lint',[str(a.actionlint.resolve()),'-shellcheck=','.github/workflows/ci.yml'],W)
if a.install:run('install',['bun','install','--frozen-lockfile'])
if a.install_browser:run('browser-provision',['node','node_modules/playwright/cli.js','install','--with-deps','chromium'])
runtime=F/'test-results'/('g2-runtime-'+a.output_name);runtime.mkdir(parents=True,exist_ok=False)
tests=['src/blockchain/wrongNetwork.acceptance.test.ts','src/features/wallet/WrongNetwork.acceptance.test.tsx','src/features/reviewer/Invitations.finalUx.test.tsx','src/blockchain/reviewDiscovery.test.ts','src/features/wallet/OnchainWalletControl.session.test.tsx','src/components/layout/HeaderPopovers.test.tsx','src/blockchain/walletProvider.test.ts']
config=runtime/'targeted.config.mts';config.write_text("import {defineConfig} from 'vitest/config';\nexport default defineConfig("+json.dumps({'root':str(F),'test':{'include':tests,'setupFiles':[str(F/'g2-no-network.setup.ts')],'testTimeout':10000,'fileParallelism':False,'cache':False}})+");\n")
run('targeted',['node','node_modules/vitest/vitest.mjs','run','--config',str(config),'--reporter=json','--outputFile',str(out/'targeted.json')])
targeted=json.loads((out/'targeted.json').read_text())
if not targeted['success'] or targeted['numFailedTests'] or targeted['numPendingTests']:raise SystemExit('Targeted test count/skip mismatch')
run('typecheck',['node','node_modules/typescript/bin/tsc','--noEmit','--incremental','false'])
run('build-successor',['node','node_modules/vite/bin/vite.js','build','--configLoader','runner','--emptyOutDir=false'])
assetresult=v.verify_assets();(out/'assets.json').write_text(json.dumps(assetresult,indent=2)+'\n')
run('public-runtime',['bun','scripts/check-public-runtime.ts'])
run('public-assets',['bun','scripts/public-assets-scan.ts'])
config=runtime/'browser.config.mts'
config.write_text("import {defineConfig} from '@playwright/test';\nexport default defineConfig("+json.dumps({'testDir':str(F/'browser'),'testMatch':'final-ux.e2e.ts','timeout':45000,'retries':0,'workers':1,'outputDir':str(out/'browser'),'reporter':[['list'],['json',{'outputFile':str(out/'browser.json')}]],'use':{'baseURL':'http://127.0.0.1:4319','browserName':'chromium','trace':'retain-on-failure'},'webServer':{'cwd':str(F),'command':'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4319 --strictPort --outDir '+str(F/'dist'),'url':'http://127.0.0.1:4319','reuseExistingServer':False,'timeout':30000}})+");\n")
run('affected-browser',['node','node_modules/playwright/cli.js','test','--config',str(config)])
browser=json.loads((out/'browser.json').read_text())['stats']
if browser['expected']!=5 or any(browser.get(k) for k in ['unexpected','flaky','skipped']):raise SystemExit('Browser cases not exactly 5 PASS')
dependency=json.loads((F/'node_modules/playwright-core/package.json').read_text());browsers=json.loads((F/'node_modules/playwright-core/browsers.json').read_text())['browsers'];chromium=next(x for x in browsers if x['name']=='chromium')
if dependency['version']!=tools['playwright'] or chromium['revision']!=tools['chromiumRevision']:raise SystemExit('Browser dependency binding mismatch')
final=v.verify_source(git=a.git)
summary={'status':'PASS','at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceIdentity':final,'gates':records,'targeted':{'passed':targeted['numPassedTests'],'total':targeted['numTotalTests'],'failed':targeted['numFailedTests'],'pending':targeted['numPendingTests']},'browser':browser,'assets':assetresult['assets'],'tools':versions,'lockSha256':H((F/'bun.lock').read_bytes()),'playwright':dependency['version'],'chromiumRevision':chromium['revision'],'environmentKeys':sorted(env),'remoteCI':'EXECUTING_NEW_SUCCESSOR' if os.environ.get('GITHUB_ACTIONS')=='true' else 'NOT_RUN','fullAudit':'NOT_RUN_NOT_NEEDED_FOR_DISPLAY_ONLY_DELTA','secretsForwarded':False,'signatures':0,'broadcasts':0,'deployments':0}
(out/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({'status':'PASS','targeted':summary['targeted'],'browser':browser['expected'],'assets':assetresult['assets'],'sourceFingerprint':final['sourceFingerprint']}))
