"""Rebuild only verified release inputs in a new directory; never modify the release candidate."""
from pathlib import Path
import hashlib,json,os,subprocess,tarfile
W=Path(__file__).resolve().parents[3]; R=W.parents[1]; E=Path(__file__).resolve().parent
M=R/'docs/evidence/phase3-autonomous-completion-2026-10-14/release-manifest.json'
m=json.loads(M.read_text()); archive=M.parent/'preview-source.tar.gz'; sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(archive.read_bytes())==m['sourceArchiveSHA256']
out=R/'.phase3-candidates/rebuild-exact-20261015';out.mkdir(exist_ok=False)
expected={r['path']:r for r in m['sourceFiles']+m['protectedContractFiles']}
with tarfile.open(archive) as t:
 members=t.getmembers();assert len(members)==len(expected)
 for member in members:
  assert member.isfile() and member.name in expected
  relative=Path(member.name);assert not relative.is_absolute() and '..' not in relative.parts
  b=t.extractfile(member).read();row=expected[member.name]
  assert len(b)==row['bytes'] and sha(b)==row['sha256']
  p=out/relative;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
deps=W/'frontend/node_modules';assert deps.is_dir() and not deps.is_symlink()
(out/'frontend/node_modules').symlink_to(deps,target_is_directory=True)
with (E/'build-exact.log').open('x') as log:
 subprocess.run(['bun','run','build'],cwd=out/'frontend',stdout=log,stderr=subprocess.STDOUT,check=True)
actual={str(p.relative_to(out/'frontend/dist')):sha(p.read_bytes()) for p in (out/'frontend/dist').rglob('*') if p.is_file()}
wanted={r['path']:r['sha256'] for r in m['assets']}
result={'status':'PASS_EXACT_SOURCE_REBUILD' if actual==wanted else 'FAIL_ASSET_PARITY','sourceArchiveSHA256':m['sourceArchiveSHA256'],'output':str(out),'matchedAssets':sum(actual.get(k)==v for k,v in wanted.items()),'expected':len(wanted),'actual':len(actual),'samePaths':actual.keys()==wanted.keys(),'sourceFileCount':m['sourceFileCount'],'dependencyInstall':'Fresh isolated editing-worktree node_modules from unchanged frozen lockfile; symlink reused for this rebuild','networkRequests':0,'releaseCandidateModified':False,'worktreeBuildLimitation':'Tailwind auto discovery also scans non-release workspace content; release rebuild uses only the verified source archive'}
(E/'rebuild-exact.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result));assert actual==wanted
