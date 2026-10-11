from pathlib import Path
import subprocess,json,re
root=Path(__file__).resolve().parents[3]
base='c4141aac192b66775e0234a71ee0307b476385e3'
def git(*args):return subprocess.check_output(['git',*args],cwd=root,text=True).strip()
def old(path):return git('show',f'{base}:{path}')
def new(path):return (root/path).read_text().strip()
def section(s,start,end):return s[s.index(start):s.index(end)]
page='frontend/src/pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage.tsx'
a,b=old(page),new(page)
asub,bsub=section(a,'  const submit = async () => {','  if (!config) return'),section(b,'  const submit = async () => {','  if (!config) return')
def confirmation_removed(s,start):
 begin=s.index(start);end=s.index('      verifySession();',begin)
 return s[:begin]+s[end:]
changed=git('diff','--name-only',base).splitlines()
protected=('contracts/','frontend/src/blockchain/','frontend/src/indexer/','frontend/src/features/wallet/','frontend/src/features/theme/','frontend/src/app/router','frontend/public/','frontend/package','frontend/bun.lock')
violations=[p for p in changed if p.startswith(protected) or p.endswith(('theme.css','visual-fidelity.css','interactive-states.css'))]
result={
 'baseline':base,'branch':git('branch','--show-current'),'mergeBase':git('merge-base','HEAD',base),
 'protectedViolations':violations,
 'submitLogicIdenticalExceptConfirmationCopy':confirmation_removed(asub,'      const details =')==confirmation_removed(bsub,'      const technicalDetails ='),
 'walletLogicIdentical':section(a,'  const [diagnostic,','  const matched =')==section(b,'  const [diagnostic,','  const matched ='),
 'metadataPreparationIdentical':section(a,'  const metadata =','  const submit =')==section(b,'  const metadata =','  const submit ='),
 'draftRestorationAndPersistenceIdentical':section(a,'  const applyDraft =','  const metadata =')==section(b,'  const applyDraft =','  const metadata ='),
 'identityTrackingIdentical':section(a,'  const [identity,','  const [step,')==section(b,'  const [identity,','  const [step,'),
 'dependenciesChanged':any(p.endswith(('package.json','bun.lock')) for p in changed),
 'target':'existing configured ProjectRegistry','function':'createProject','argumentSchema':'unchanged ProjectRegistry CreateInput',
 'transactions':0,'signatures':0}
# Compare demo action separately, allowing only the corrected success-toast presentation.
demo='frontend/src/pages/CreateProjectPage/CreateProjectPage.tsx'
start='  const handleLaunchCampaign =';end='  const stepNames ='
x,y=section(old(demo),start,end),section(new(demo),start,end)
x=x.replace("title: 'Triển khai chiến dịch thành công!',","title: 'Đã tạo dự án minh họa!',").replace('Hợp đồng ký quỹ Escrow của ${formData.title} đã được tạo trên Sepolia.','Dự án ${formData.title} đã được lưu trong trình duyệt để thử nghiệm.')
result['demoActionIdenticalExceptSuccessCopy']=x==y
result['demoValidationIdenticalExceptMessageCopy']=section(old(demo),'  const validateStep =','  const handleNext').replace('Vui lòng chuyển sang mạng Sepolia Testnet.','Hãy chuyển sang mạng Sepolia Testnet.')==section(new(demo),'  const validateStep =','  const handleNext')
Path(__file__).with_suffix('.json').write_text(json.dumps(result,indent=2)+'\n')
assert not violations and not result['dependenciesChanged']
assert all(v for k,v in result.items() if k.endswith('Identical') or 'IdenticalExcept' in k)
print(json.dumps(result,indent=2))
