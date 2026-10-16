from pathlib import Path
import hashlib,json,re,subprocess
E=Path(__file__).resolve().parent;W=E.parents[2];R=W.parents[1]
P=R/'docs/evidence/phase3-autonomous-completion-2026-10-14'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((P/'release-manifest.json').read_text())
for base,rows in [(W,m['sourceFiles']+m['protectedContractFiles']),(Path(m['candidate']),m['sourceFiles']+m['protectedContractFiles']),(W/'frontend/dist',m['assets']),(Path(m['candidate'])/'frontend/dist',m['assets'])]:
 for row in rows:assert sha(base/row['path'])==row['sha256'],str(base/row['path'])
for name,key in [('preview-source.tar.gz','sourceArchiveSHA256'),('preview-dist.tar.gz','packageSHA256')]:assert sha(P/name)==m[key]
p=json.loads((P/'preview-proposal.json').read_text());b=json.loads((P/'proposal-binding.json').read_text())
assert p['releaseManifestSHA256']==sha(P/'release-manifest.json')==b['releaseManifestSHA256']
assert sha(P/'preview-proposal.json')==b['proposalSHA256']
log=(E/'withdrawal-final.log').read_text();cases=re.findall(r'^\(pass\) (.*?) \[',log,re.M)
assert len(cases)==25 and '25 pass\n 0 fail' in log
assert (E/'lint-final-corrected.log').read_text().strip()=='$ tsc --noEmit'
assert (E/'tooling-typecheck.log').read_bytes()==b''
assert 'withdrawal-readonly.test.ts' not in (E/'vitest-discovery.log').read_text()
(E/'test-summary.json').write_text(json.dumps({'status':'PASS_SYNTHETIC_AND_OFFLINE_ONLY','executed':25,'passed':25,'failed':0,'newCases':cases,'networkRequests':0,'walletRequests':0,'existingSuitesRerun':False,'actualMaturity':'NOT_VERIFIED','actualWithdrawReceipt':'NOT_RUN'},indent=2,ensure_ascii=False)+'\n')
(E/'artifact-readback.json').write_text(json.dumps({'status':'PASS_FINAL_RELEASE_IDENTITY_UNCHANGED','sourceFiles':423,'protectedContracts':42,'assets':78,'sourceManifestDigest':m['sourceManifestDigest'],'sourceArchiveSHA256':m['sourceArchiveSHA256'],'packageSHA256':m['packageSHA256'],'sourceCandidateAndEditingParity':True,'worktreeDistByteParity':True,'proposalBinding':'PASS','newRuntimeCandidateCreated':False,'rebuildDirectory':'Separate verification-only extraction, not a new approved artifact'},indent=2)+'\n')
status=subprocess.check_output(['git','status','--porcelain=v1','-uall'],cwd=W,text=True)
(E/'git-status-final.txt').write_text(status)
subprocess.run(['git','diff','--check'],cwd=W,check=True)
refs=[P/'release-manifest.json',P/'preview-proposal.json',R/'docs/evidence/phase3-preview-release-review-2026-10-14/sep05-ready.mjs',R/'docs/evidence/phase3-sep05-mature-withdraw-preparation-2026-10-14/withdraw-receipt.mjs',R/'docs/evidence/phase3-timeout2-success-sep05-2026-10-14/sep05-preflight.mjs',R/'docs/evidence/phase3-timeout2-success-sep05-2026-10-14/sep05-policy.mjs',R/'frontend/scripts/d2m-timeout2-readonly.mjs',R/'docs/evidence/phase3-closure-retained-2026-10-14/closure-pass.json',W/'docs/evidence/phase3-resume-2026-10-15/external-readiness.json']
files=sorted([p for p in E.iterdir() if p.is_file() and p.name!='completion-manifest.json']+[W/'frontend/stage-withdrawal-history.ts'])
manifest={'status':'PASS_ALL_COMPLETED_OFFLINE_SCOPES_PHASE3_PARTIAL','worktree':str(W),'branch':'phase3/completion-durable-20261014','HEAD':m['baseGitHEAD'],'candidate':m['candidate'],'sourceManifestDigest':m['sourceManifestDigest'],'sourceArchiveSHA256':m['sourceArchiveSHA256'],'packageSHA256':m['packageSHA256'],'runtimeChanged':False,'canonicalHistoryChanged':False,'defaultLint':'PASS','toolingTypecheck':'PASS','vitestDiscoveryIsolation':'PASS','exactSourceRebuild':'PASS_78_OF_78_BYTE_IDENTICAL','newTestsPassed':25,'newTestsEvidence':'SYNTHETIC_AND_OFFLINE_ONLY','remainingDependencies':['Permitted RPC endpoint qualification','Owner real MetaMask/browser evidence','Fresh mature chain/preflight and financial approval/signing','Actual finalized withdrawal receipt/history gap/UI acceptance','Exact preview publication approval, integration and final acceptance'],'networkRequests':0,'walletRequests':0,'deployments':0,'commits':0,'evidence':[{'path':str(p.relative_to(W)),'bytes':p.stat().st_size,'sha256':sha(p)} for p in files],'reusedDependencies':[{'path':str(p),'sha256':sha(p)} for p in refs]}
(E/'completion-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
for row in manifest['evidence']:assert sha(W/row['path'])==row['sha256']
print(json.dumps({'status':manifest['status'],'evidenceFiles':len(files),'newTests':25,'manifestSHA256':sha(E/'completion-manifest.json'),'trackedModificationsPreserved':sum(not s.startswith('??') for s in status.splitlines()),'newRuntimeSourceDelta':0}))
