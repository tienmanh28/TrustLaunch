"""G2 successor source/asset gate. The original .ci/verify.py is preserved."""
from pathlib import Path
import argparse,hashlib,json,os,stat,subprocess,sys
W=Path(__file__).resolve().parents[1]
MANIFEST='.ci/g2-source-manifest.json'
POLICY_SHA256='41c5b2016b62a2d1098b8ef8264a81d21928133cae01603aa1432c23ff6b97db'
H=lambda b:hashlib.sha256(b).hexdigest()
J=lambda x:json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()
EXCLUDED={'.git','.ci-results','frontend/node_modules','frontend/dist','frontend/test-results','frontend/playwright-report'}
def verify_source(git=False):
 raw=(W/MANIFEST).read_bytes();m=json.loads(raw)
 if H(J(m['files']))!=m['recordsSha256']:raise ValueError('Successor manifest records mismatch')
 expected={r['path']:r for r in m['files']}
 if len(expected)!=len(m['files']) or MANIFEST in expected:raise ValueError('Duplicate/self manifest')
 policyraw=(W/'.ci/g2-base-files.json').read_bytes()
 if H(policyraw)!=POLICY_SHA256:raise ValueError('Reviewed baseline/delta policy changed')
 policy=json.loads(policyraw);base={r['path']:r for r in policy['baseFiles']};delta={r['path']:r for r in policy['acceptedDelta']};meta=set(policy['allowedMetadataPaths'])
 if len(base)!=1506 or len(delta)!=11 or len(meta)!=6:raise ValueError('Policy cardinality mismatch')
 allowed=set(expected)|{MANIFEST}
 if allowed!=set(base)|set(delta)|meta:raise ValueError('Unreviewed source path set')
 for name,row in expected.items():
  path=Path(name);p=W/path
  if path.is_absolute() or '..' in path.parts or path.as_posix()!=name or p.is_symlink() or not p.is_file():raise ValueError('Nonregular source member: '+name)
  if row['mode']!='0o644' or oct(stat.S_IMODE(p.stat().st_mode))!=row['mode'] or p.stat().st_size!=row['bytes'] or H(p.read_bytes())!=row['sha256']:raise ValueError('Source bytes/mode mismatch: '+name)
  if name not in meta:
   authority=delta.get(name,base.get(name))
   if authority is None or row['sha256']!=authority['sha256']:raise ValueError('Unapproved application delta: '+name)
 actual=set()
 for folder,dirs,files in os.walk(W):
  dirs[:]=[d for d in dirs if (Path(folder)/d).relative_to(W).as_posix() not in EXCLUDED]
  if any((Path(folder)/d).is_symlink() for d in dirs):raise ValueError('Unexpected directory symlink')
  for name in files:actual.add((Path(folder)/name).relative_to(W).as_posix())
 if actual!=allowed:raise ValueError('Unexpected source files: '+json.dumps({'extra':sorted(actual-allowed),'missing':sorted(allowed-actual)}))
 identity={'sourceRecordsSha256':m['recordsSha256'],'manifestSha256':H(raw)}
 result={'status':'PASS','sourceFingerprint':H(J(identity)),**identity,'sourceFiles':len(allowed),'baseCommit':policy['baseCommit'],'baseTree':policy['baseTree'],'commitSha':None,'treeId':None,'scope':'G2 successor affected validation; original CI is historical baseline evidence only'}
 if git:
  env={**os.environ,'GIT_OPTIONAL_LOCKS':'0'}
  run=lambda *args:subprocess.check_output(['git','-C',str(W),*args],env=env)
  if Path(run('rev-parse','--show-toplevel').decode().strip()).resolve()!=W:raise ValueError('Wrong Git root')
  commit=run('rev-parse','HEAD').decode().strip()
  tree={}
  for entry in run('ls-tree','-r','-z',commit).split(b'\0'):
   if not entry:continue
   header,name=entry.split(b'\t',1);mode,kind,oid=header.decode().split()
   if mode!='100644' or kind!='blob':raise ValueError('Wrong Git type/mode')
   tree[name.decode()]=oid
  if set(tree)!=allowed:raise ValueError('Commit tree path mismatch')
  for name,oid in tree.items():
   if H(run('cat-file','blob',oid))!=H((W/name).read_bytes()):raise ValueError('Commit blob mismatch: '+name)
  if os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('GITHUB_SHA')!=commit:raise ValueError('GITHUB_SHA mismatch')
  result.update(commitSha=commit,treeId=run('rev-parse',commit+'^{tree}').decode().strip())
 return result
def verify_assets():
 wanted=json.loads((W/'.ci/g2-expected-assets.json').read_text())['assets']
 actual=[]
 for p in sorted((W/'frontend/dist').rglob('*')):
  if p.is_symlink():raise ValueError('Symlink in asset directory')
  if p.is_file():actual.append({'path':p.relative_to(W/'frontend/dist').as_posix(),'bytes':p.stat().st_size,'sha256':H(p.read_bytes())})
 if actual!=wanted or len(actual)!=78:raise ValueError('New successor asset hashes/bytes/path set mismatch')
 return {'status':'PASS','assets':len(actual),'manifestSha256':H((W/'.ci/g2-expected-assets.json').read_bytes()),'assetsVerified':actual}
if __name__=='__main__':
 if sys.flags.optimize:raise SystemExit('Optimized Python is not qualified')
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--git',action='store_true');p.add_argument('--assets',action='store_true');a=p.parse_args()
 print(json.dumps(verify_assets() if a.assets else verify_source(git=a.git),ensure_ascii=False,indent=2))
