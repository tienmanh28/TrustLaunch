"""Provision checksum-pinned validation tools into .ci-results, never the host toolchain."""
from pathlib import Path
import argparse, hashlib, json, os, platform, shutil, tarfile, urllib.request

W=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--forge-binary',type=Path)
p.add_argument('--solc-binary',type=Path)
p.add_argument('--actionlint-archive',type=Path)
p.add_argument('--github-path',action='store_true')
a=p.parse_args()
if platform.system()!='Linux' or platform.machine()!='x86_64':
    raise SystemExit('BLOCKED: this qualified tool profile is Linux x86_64 only.')
config=json.loads((W/'.ci/toolchain.json').read_text())
root=W/'.ci-results/tools';root.mkdir(parents=True,exist_ok=True)
downloads=root/'downloads';downloads.mkdir(exist_ok=True)
H=lambda b:hashlib.sha256(b).hexdigest()
records=[]
for name,spec in config['artifacts'].items():
    target=root/name
    supplied=a.forge_binary if name=='forge' else a.solc_binary if name=='solc' else None
    if supplied:
        data=supplied.read_bytes()
        if H(data)!=spec.get('binarySha256',spec['sha256']):raise SystemExit('Supplied '+name+' checksum mismatch')
        source='explicit local binary, published checksum verified'
    else:
        archive=a.actionlint_archive if name=='actionlint' else None
        if archive:
            data=archive.read_bytes();source='explicit local archive, published checksum verified'
        else:
            req=urllib.request.Request(spec['url'],headers={'User-Agent':'TrustLaunch-exact-revision-CI'})
            with urllib.request.urlopen(req,timeout=120) as response:data=response.read()
            source=spec['url']
        if H(data)!=spec['sha256']:raise SystemExit(name+' download checksum mismatch')
        downloaded=downloads/(name+'.tar.gz' if 'member' in spec else name)
        downloaded.write_bytes(data)
        if 'member' in spec:
            with tarfile.open(downloaded) as t:
                member=t.getmember(spec['member'])
                if not member.isfile():raise SystemExit('Unexpected archive member')
                data=t.extractfile(member).read()
        if spec.get('binarySha256') and H(data)!=spec['binarySha256']:raise SystemExit(name+' extracted binary checksum mismatch')
    target.write_bytes(data);target.chmod(0o755)
    records.append({'tool':name,'sha256':H(data),'source':source})
(root/'provisioning.json').write_text(json.dumps(records,indent=2)+'\n')
if a.github_path:
    with open(os.environ['GITHUB_PATH'],'a') as f:f.write(str(root)+'\n')
print(json.dumps({'status':'PASS','toolDirectory':str(root),'tools':records}))
