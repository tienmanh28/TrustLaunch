"""Strict source and artifact verification. No Git mutation or application writes."""
from pathlib import Path
import argparse, hashlib, json, os, stat, subprocess, sys

W=Path(__file__).resolve().parent.parent
MANIFEST='.ci/source-manifest.json'
def digest(data):return hashlib.sha256(data).hexdigest()
def records_digest(files):return digest(json.dumps(files,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())
BASELINE_RECORDS_SHA256='98dfec21754205531c07cb883b29a1cb11b48afc5d3717945b4c85c06ce5788e'
BASELINE_ARCHIVE_SHA256='b9cf90add31c143c38fea3e62d2d83d59249e81a1fb994810de455731b7b6ea0'
PUBLICATION_OVERLAY_SHA256='3d0ea7070d6569e3565176205ff9301933b7ad8c2801846b581127d329cd4468'
def publication_policy(base):
    # Immutable reviewed policy digests prevent unreviewed omissions/retentions.
    if records_digest(base['files']) != BASELINE_RECORDS_SHA256:
        raise ValueError('Original baseline inventory changed')
    if base['sourceArchiveSha256'] != BASELINE_ARCHIVE_SHA256 or base['permittedModifiedPaths'] != ['.github/workflows/ci.yml', '.gitignore']:
        raise ValueError('Original baseline authority changed')
    overlay = base.get('publicationOverlay')
    if not isinstance(overlay, dict) or records_digest(overlay) != PUBLICATION_OVERLAY_SHA256:
        raise ValueError('Publication overlay differs from owner-reviewed policy')
    original = {f['path']: f for f in base['files']}
    retained = {f['path']: f for f in overlay['retainedBaseFiles']}
    omitted = {f['path']: f for f in overlay['omittedNewEvidenceFiles']}
    if len(retained) != 68 or len(omitted) != 5 or set(retained) & set(original):
        raise ValueError('Invalid publication overlay path sets')
    for name, f in {**retained, **omitted}.items():
        if not name.startswith('docs/') or Path(name).is_absolute() or '..' in Path(name).parts or Path(name).as_posix() != name or f['mode'] != '0o644' or f['gitMode'] != '100644':
            raise ValueError('Invalid publication evidence member: '+name)
    for name, f in omitted.items():
        if name not in original or any(f[k] != original[name][k] for k in ['sha256', 'bytes', 'mode']):
            raise ValueError('Omission differs from original baseline: '+name)
    return retained, omitted

def verify_source(root=W,git=False):
    root=Path(root).resolve()
    raw=(root/MANIFEST).read_bytes();m=json.loads(raw)
    if records_digest(m['files'])!=m['recordsSha256']:raise ValueError('Source manifest records digest mismatch')
    expected={f['path']:f for f in m['files']}
    if len(expected)!=len(m['files']) or MANIFEST in expected:raise ValueError('Duplicate/self manifest record')
    for name,f in expected.items():
        p=root/name
        if f['mode'] != '0o644':raise ValueError('Unexpected source mode: '+name)
        if Path(name).is_absolute() or '..' in Path(name).parts or p.is_symlink() or not p.is_file():raise ValueError('Non-regular/missing source: '+name)
        if digest(p.read_bytes())!=f['sha256'] or p.stat().st_size!=f['bytes'] or oct(stat.S_IMODE(p.stat().st_mode))!=f['mode']:raise ValueError('Source member mismatch: '+name)
    allowed=set(expected)|{MANIFEST}
    exclusions={'.git','.verification','.ci-results','frontend/node_modules','frontend/dist','frontend/test-results','frontend/playwright-report','contracts/out','contracts/cache'}
    actual=set()
    for folder,dirs,files in os.walk(root):
        dirs[:]=[d for d in dirs if str((Path(folder)/d).relative_to(root)) not in exclusions]
        if any((Path(folder)/d).is_symlink() for d in dirs):raise ValueError('Unexpected source directory symlink')
        for name in files:
            p=Path(folder)/name;rel=str(p.relative_to(root))
            if rel not in exclusions:actual.add(rel)
    if actual!=allowed:raise ValueError('Source path set mismatch: '+json.dumps({'extra':sorted(actual-allowed),'missing':sorted(allowed-actual)}))
    base=json.loads((root/'.ci/baseline-files.json').read_text())
    retained, omitted = publication_policy(base)
    for name in omitted:
        if name in allowed or os.path.lexists(root/name):
            raise ValueError('Omitted evidence reintroduced: '+name)
    for f in base['files']:
        if f['path'] not in omitted and f['path'] not in base['permittedModifiedPaths'] and digest((root/f['path']).read_bytes())!=f['sha256']:raise ValueError('Unapproved application delta: '+f['path'])
    for name, f in retained.items():
        p = root/name
        if name not in expected or p.is_symlink() or not p.is_file() or digest(p.read_bytes()) != f['sha256'] or p.stat().st_size != f['bytes'] or oct(stat.S_IMODE(p.stat().st_mode)) != f['mode']:
            raise ValueError('Retained base evidence mismatch: '+name)
    for name in allowed-set(f['path'] for f in base['files']):
        if not name.startswith('.ci/') and name not in retained:raise ValueError('New source outside CI scope: '+name)
    identity={'sourceRecordsSha256':m['recordsSha256'],'manifestSha256':digest(raw)}
    result={'status':'PASS','sourceFingerprint':digest(json.dumps(identity,sort_keys=True,separators=(',',':')).encode()),**identity,'sourceFiles':len(allowed),'baselineSourceArchiveSha256':base['sourceArchiveSha256'],'commitSha':None,'treeId':None}
    if git:
        def run(*args,data=None):return subprocess.check_output(['git','-C',str(root),*args],input=data,env={**os.environ,'GIT_OPTIONAL_LOCKS':'0'})
        top=Path(run('rev-parse','--show-toplevel').decode().strip()).resolve()
        if top!=root:raise ValueError('Git root differs from subject workspace')
        commit=run('rev-parse','HEAD').decode().strip()
        entries=run('ls-tree','-r','-z','--full-tree',commit).split(b'\0');tree={}
        for entry in entries:
            if not entry:continue
            header,name=entry.split(b'\t',1);mode,kind,oid=header.decode().split();name=name.decode()
            if kind!='blob' or mode!='100644':raise ValueError('Unexpected Git mode/type: '+name)
            tree[name]=oid
        if set(tree)!=allowed:raise ValueError('Commit tree paths differ from source allowlist')
        ids=sorted(set(tree.values()));batch=run('cat-file','--batch',data=''.join(v+'\n' for v in ids).encode());offset=0;hashes={}
        for oid in ids:
            end=batch.index(b'\n',offset);got,kind,size=batch[offset:end].decode().split();size=int(size);offset=end+1
            if got!=oid or kind!='blob':raise ValueError('Git blob read mismatch')
            hashes[oid]=digest(batch[offset:offset+size]);offset+=size+1
        for name,oid in tree.items():
            wanted=digest(raw) if name==MANIFEST else expected[name]['sha256']
            if hashes[oid]!=wanted:raise ValueError('Git blob mismatch: '+name)
        result.update({'commitSha':commit,'treeId':run('rev-parse',commit+'^{tree}').decode().strip()})
        if os.environ.get('GITHUB_ACTIONS')=='true' and os.environ.get('GITHUB_SHA')!=commit:raise ValueError('Checked out commit differs from GITHUB_SHA')
    return result

def verify_assets(root=W):
    root=Path(root);expected=json.loads((root/'.ci/expected-assets.json').read_text())['assets']
    files={str(p.relative_to(root/'frontend/dist')):digest(p.read_bytes()) for p in (root/'frontend/dist').rglob('*') if p.is_file()}
    if files!={f['path']:f['sha256'] for f in expected}:raise ValueError('Production artifact hashes differ from all78 reviewed assets')
    return {'status':'PASS','assets':len(files),'hashes':files}

if __name__=='__main__':
    if sys.flags.optimize:raise SystemExit('Optimized Python is not qualified')
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--git',action='store_true');p.add_argument('--assets',action='store_true');a=p.parse_args()
    result=verify_assets() if a.assets else verify_source(git=a.git)
    print(json.dumps(result,ensure_ascii=False,indent=2))
