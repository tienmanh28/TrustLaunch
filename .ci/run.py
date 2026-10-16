"""Exact-revision validation, local/mock only. No deploy, signer, Git mutation or remote trigger."""
from pathlib import Path
import argparse, datetime, hashlib, json, os, platform, shutil, signal, subprocess, sys, time

sys.dont_write_bytecode=True
from verify import verify_source, verify_assets

W=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--output',type=Path,default=Path('.ci-results/validation'))
p.add_argument('--offline-install',action='store_true')
p.add_argument('--bun-cache',type=Path)
p.add_argument('--browser-cache',type=Path)
p.add_argument('--browser-library-path',type=Path)
p.add_argument('--install-browser',action='store_true',help='Provision Chromium and native deps on disposable CI runner only')
p.add_argument('--plan',action='store_true')
a=p.parse_args()
if sys.flags.optimize:raise SystemExit('Optimized Python is not qualified')
if a.install_browser and a.browser_library_path:raise SystemExit('CI image provisioning and local extracted-library mode are distinct profiles')
tools=json.loads((W/'.ci/toolchain.json').read_text())
git_required=os.environ.get('GITHUB_ACTIONS')=='true'
identity=verify_source(git=git_required)
out=(W/a.output).resolve()
if not out.is_relative_to(W/'.ci-results'):raise SystemExit('Outputs must be under .ci-results')
binpath=W/'.ci-results/tools'
solc=str(binpath/'solc')
plan=[('workflow-lint','.',[str(binpath/'actionlint'),'-shellcheck=','.github/workflows/ci.yml']),
      ('install','frontend',['bun','install','--frozen-lockfile']+(['--offline'] if a.offline_install else [])),
      ('forge-fmt','contracts',['forge','fmt','--check']),
      ('forge-build','contracts',['forge','build','--offline','--use',solc,'-j','2']),
      ('forge-test','contracts',['forge','test','--offline','--use',solc,'-j','2'])]
plan += [(name,'frontend',['bun','run',script]) for name,script in [
    ('lint','lint'),('script-deployment','check:deployment-scripts'),('script-phase2','check:phase2-scripts'),
    ('script-pinning','check:pinning-scripts'),('script-reviewer','check:reviewer-history-scripts')]]
plan += [('frontend-full','frontend',['bun','run','test','--config',str(W/'.ci/full-offline.config.mjs')]),
         ('indexer','frontend',['bun','run','test:indexer']),('api','frontend',['bun','run','test:indexer-api']),
         ('packaging','frontend',['bun','run','test:reviewer-backend']),
         ('native-preservation',str(out/'harness'),['bun','test','./snapshot-adversarial.test.ts','./concurrency.test.ts','./ownership-oracle.test.ts','./trust-boundary.test.ts'])]
plan += [(name,str(out/'harness'),['bun','./'+script]) for name,script in [
    ('receipt-probe','receipt-probe.ts'),('cursor-oracle','differential.ts'),('api-compatibility','compatibility.ts'),
    ('api-compatibility-pre02','compatibility-pre02.ts'),('operations','operations-final.cjs'),
    ('http-adversarial','adversarial-http.cjs'),('http-extra','extra-http.cjs')]]
plan += [('build-production','frontend',['bun','run','build']),('scan-runtime','frontend',['bun','run','check:public-runtime']),
         ('scan-assets','frontend',['bun','run','check:public-assets'])]
if a.install_browser:
    plan += [('browser-provision','frontend',['node','node_modules/playwright/cli.js','install','--with-deps','chromium'])]
plan += [('browser','frontend',['bun','run','test:browser'])]
if a.plan:
    print(json.dumps({'identity':identity,'steps':plan,'mode':'PLAN_ONLY'},indent=2));sys.exit(0)
out.mkdir(parents=True,exist_ok=False)
for d in ['logs','artifacts','home','tmp','fixtures']: (out/d).mkdir()
env={'PATH':str(binpath)+os.pathsep+os.environ['PATH'],'HOME':str(out/'home'),'TMPDIR':str(out/'tmp'),
     'BUN_TMPDIR':str(out/'tmp'),'CI':'1','NODE_ENV':'test','PYTHONDONTWRITEBYTECODE':'1',
     'ENG004_EVIDENCE_OUTPUT':str(out/'packaging-results.json'),'ENG004_FIXTURE_ROOT':str(out/'fixtures'),
     'PLAYWRIGHT_BROWSERS_PATH':str(a.browser_cache.resolve() if a.browser_cache else out/'browsers')}
if a.bun_cache:env['BUN_INSTALL_CACHE_DIR']=str(a.bun_cache.resolve())
if a.browser_library_path:env['LD_LIBRARY_PATH']=str(a.browser_library_path.resolve())
def capture(argv):return subprocess.check_output(argv,cwd=W,env=env,text=True,stderr=subprocess.STDOUT).strip()
versions={'bun':capture(['bun','--version']),'node':capture(['node','--version']).removeprefix('v'),
          'python':platform.python_version(),'forge':capture(['forge','--version']),
          'solc':capture([solc,'--version']),'actionlint':capture([str(binpath/'actionlint'),'-version']),
          'platform':platform.platform()}
versions['sqlite']=capture(['bun','-e',"const {Database}=require('bun:sqlite');const d=new Database(':memory:');console.log(d.query('select sqlite_version() as v').get().v);d.close();"])
for name in ['bun','node','python']:
    if versions[name]!=tools[name]:raise SystemExit('BLOCKED: '+name+' version mismatch')
if versions['forge'].splitlines()[0]!='forge Version: '+tools['forge']:raise SystemExit('BLOCKED: Forge version mismatch')
if ('Version: '+tools['solc']+'+commit.73712a01') not in versions['solc']:raise SystemExit('BLOCKED: solc version mismatch')
for name,key in [('forge','binarySha256'),('solc','sha256')]:
    if hashlib.sha256((binpath/name).read_bytes()).hexdigest()!=tools['artifacts'][name][key]:raise SystemExit('BLOCKED: '+name+' binary checksum mismatch')
versions.update({'runnerImageOS':os.environ.get('ImageOS'),'runnerImageVersion':os.environ.get('ImageVersion'),
                 'sourceFingerprint':identity['sourceFingerprint'],'dependencyLockSha256':hashlib.sha256((W/'frontend/bun.lock').read_bytes()).hexdigest()})
(out/'artifacts/tool-versions.json').write_text(json.dumps(versions,indent=2)+'\n')
(out/'artifacts/source-identity.json').write_text(json.dumps(identity,indent=2)+'\n')
(out/'artifacts/source-manifest.json').write_bytes((W/'.ci/source-manifest.json').read_bytes())
shutil.copytree(W/'.ci/harness',out/'harness')
(out/'harness/fixtures').mkdir()
(out/'harness/verification-workspace').symlink_to(W,target_is_directory=True)
for label,dest in [('fix02c','baseline-workspace'),('fix01','pre02-workspace')]:
    shutil.copytree(W/'.ci/baselines'/label,out/'harness'/dest)
    (out/'harness'/dest/'frontend/node_modules').symlink_to(W/'frontend/node_modules',target_is_directory=True)
records=[]
fatal=False
run_started=datetime.datetime.now(datetime.timezone.utc)
for name,cwd,argv in plan:
    before=verify_source()
    childenv={**env,'NODE_ENV':'production' if name in ['build-production','scan-runtime','scan-assets','browser'] else 'test'}
    if name=='http-extra':childenv['REVIEW_EXTRA_PRELOAD']='1'
    log=out/'logs'/(name+'.log');started=time.monotonic();started_utc=datetime.datetime.now(datetime.timezone.utc).isoformat()
    with log.open('w') as output:
        process=subprocess.Popen(argv,cwd=W/cwd,env=childenv,stdout=output,stderr=subprocess.STDOUT,start_new_session=True)
        try:code=process.wait(timeout=900)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid,signal.SIGTERM)
            try:process.wait(timeout=5)
            except subprocess.TimeoutExpired:os.killpg(process.pid,signal.SIGKILL);process.wait()
            code=124
    preserved=True
    try:
        after=verify_source()
        if after['sourceFingerprint']!=identity['sourceFingerprint']:raise ValueError('Source fingerprint changed')
    except Exception as error:
        preserved=False;code=code or 125
        print('Source preservation failed: '+str(error),flush=True)
    record={'name':name,'startedUtc':started_utc,'utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'argv':argv,'cwd':str(W/cwd),
            'exitCode':code,'seconds':time.monotonic()-started,'sourceFingerprint':identity['sourceFingerprint'],
            'sourcePreserved':preserved,'lockSha256':versions['dependencyLockSha256'],'nodeEnv':childenv['NODE_ENV'],
            'reviewExtraPreload':childenv.get('REVIEW_EXTRA_PRELOAD'),'logSha256':hashlib.sha256(log.read_bytes()).hexdigest(),
            'environmentKeys':sorted(childenv),'localLibraryOverride':str(a.browser_library_path) if a.browser_library_path else None,
            'explicitBrowserCache':str(a.browser_cache) if a.browser_cache else None,'offlineInstall':a.offline_install}
    (out/'artifacts'/(name+'.command.json')).write_text(json.dumps(record,indent=2)+'\n');records.append(record)
    print(json.dumps({'gate':name,'exitCode':code,'seconds':round(record['seconds'],2),'sourceFingerprint':identity['sourceFingerprint']}),flush=True)
    if code:
        print('\n'.join(log.read_text(errors='replace').splitlines()[-30:]),flush=True)
        if name in ['install','forge-build','browser-provision'] or not preserved:fatal=True;break
assets=None;asset_error=None
try:assets=verify_assets()
except Exception as error:asset_error=str(error)
if assets:(out/'artifacts/asset-hashes.json').write_text(json.dumps(assets,indent=2)+'\n')
browser=None
report=W/'frontend/test-results/browser-results.json'
if report.exists():
    result=json.loads(report.read_text());browser=result['stats']
    (out/'artifacts/browser-summary.json').write_text(json.dumps(browser,indent=2)+'\n')
browser_ok=browser and browser.get('expected')==30 and all(browser.get(k)==0 for k in ['unexpected','flaky','skipped'])
if browser_ok:
    browser_ok=datetime.datetime.fromisoformat(browser['startTime'].replace('Z','+00:00'))>=run_started
dependency_versions=None
if (W/'frontend/node_modules/playwright-core/package.json').exists():
    dep=json.loads((W/'frontend/node_modules/playwright-core/package.json').read_text())
    browsers=json.loads((W/'frontend/node_modules/playwright-core/browsers.json').read_text())['browsers']
    chromium=next(b for b in browsers if b['name']=='chromium')
    dependency_versions={'playwright':dep['version'],'chromiumRevision':chromium['revision'],'chromiumVersion':chromium['browserVersion']}
dependency_ok=dependency_versions and dependency_versions['playwright']==tools['playwright'] and dependency_versions['chromiumRevision']==tools['chromiumRevision']
final_identity=verify_source(git=git_required)
ok=not fatal and len(records)==len(plan) and all(r['exitCode']==0 for r in records) and assets and browser_ok and dependency_ok
summary={'status':'PASS' if ok else 'FAIL','sourceIdentity':final_identity,'tools':versions,
         'executedGates':len(records),'plannedGates':len(plan),'gates':[{k:r[k] for k in ['name','exitCode','logSha256']} for r in records],
         'assetStatus':'PASS' if assets else 'FAIL','assetError':asset_error,'browser':browser,'browserDependencies':dependency_versions,
         'remoteCI':'EXECUTING' if git_required else 'NOT RUN','profile':'hosted CI image' if a.install_browser else 'local explicit browser prerequisites',
         'uploads':'JSON metadata/results/manifests only; no raw logs, database, env, trace, archive or dependency contents'}
(out/'artifacts/summary.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps({'status':summary['status'],'gates':len(records),'assets':assets['assets'] if assets else None,'sourceFingerprint':identity['sourceFingerprint']}),flush=True)
sys.exit(0 if ok else 1)
