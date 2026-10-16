import hashlib,json,pathlib,subprocess,tarfile
W=pathlib.Path(__file__).resolve().parents[3]
R=W.parents[1]
E=R/'docs/evidence/phase3-autonomous-completion-2026-10-14'
M=json.loads((E/'release-manifest.json').read_text())
C=pathlib.Path(M['candidate'])
sha=lambda b:hashlib.sha256(b).hexdigest()
checks=[]
for label,root,rows in [('candidate-source',C,M['sourceFiles']),('editing-source',W,M['sourceFiles']),('contracts',W,M['protectedContractFiles']),('candidate-contracts',C,M['protectedContractFiles']),('assets',C/'frontend/dist',M['assets'])]:
 for r in rows:
  p=root/r['path']; assert not p.is_symlink() and sha(p.read_bytes())==r['sha256'],str(p)
 checks.append({'scope':label,'files':len(rows),'status':'PASS'})
for name,rows,expected in [('preview-source.tar.gz',M['sourceFiles']+M['protectedContractFiles'],M['sourceArchiveSHA256']),('preview-dist.tar.gz',M['assets'],M['packageSHA256'])]:
 assert sha((E/name).read_bytes())==expected
 with tarfile.open(E/name) as t:
  members=t.getmembers(); assert len(members)==len(rows)
  for m,r in zip(members,rows):
   assert m.isfile() and m.name==r['path']
   b=t.extractfile(m).read();assert len(b)==r['bytes'] and sha(b)==r['sha256']
 checks.append({'scope':name,'entries':len(rows),'status':'PASS_EVERY_BYTE'})
assert sha(json.dumps(M['sourceFiles'],sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())==M['sourceManifestDigest']
p=json.loads((E/'preview-proposal.json').read_text()); b=json.loads((E/'proposal-binding.json').read_text())
assert sha((E/'preview-proposal.json').read_bytes())==b['proposalSHA256']
assert sha((E/'release-manifest.json').read_bytes())==p['releaseManifestSHA256']==b['releaseManifestSHA256']
for k,mk in [('sourceHash','sourceManifestDigest'),('sourceArchiveHash','sourceArchiveSHA256'),('packageHash','packageSHA256')]: assert p[k]==b[k]==M[mk]
status=subprocess.check_output(['git','status','--porcelain=v1','-uall'],cwd=W,text=True)
(W/'docs/evidence/phase3-resume-2026-10-15/git-status.txt').write_text(status)
result={'status':'PASS_CHECKPOINT_BYTES_AND_PROPOSAL_BINDING','worktree':str(W),'branch':subprocess.check_output(['git','branch','--show-current'],cwd=W,text=True).strip(),'HEAD':subprocess.check_output(['git','rev-parse','HEAD'],cwd=W,text=True).strip(),'checks':checks,'sourceManifestDigest':M['sourceManifestDigest'],'sourceArchiveSHA256':M['sourceArchiveSHA256'],'packageSHA256':M['packageSHA256'],'candidate':str(C),'changedTracked':sum(not s.startswith('??') for s in status.splitlines()),'untracked':sum(s.startswith('??') for s in status.splitlines()),'networkRequests':0}
(W/'docs/evidence/phase3-resume-2026-10-15/checkpoint.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
