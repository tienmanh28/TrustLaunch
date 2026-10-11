from pathlib import Path
import urllib.request,hashlib,json,concurrent.futures,sys
root=Path(__file__).resolve().parents[3];dist=root/'frontend/dist';url=sys.argv[1]
def verify(file):
 rel=file.relative_to(dist).as_posix()
 try:
  request=urllib.request.Request(url+'/'+rel,headers={'User-Agent':'Mozilla/5.0','Accept':'*/*'})
  with urllib.request.urlopen(request,timeout=30) as r:body=r.read();status=r.status
 except Exception as error:
  print('Fetch failed:',rel,str(error),flush=True);raise
 local=hashlib.sha256(file.read_bytes()).hexdigest();remote=hashlib.sha256(body).hexdigest()
 return {'path':rel,'http':status,'localSha256':local,'remoteSha256':remote,'matches':local==remote}
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
 results=list(pool.map(verify,sorted(f for f in dist.rglob('*') if f.is_file())))
report={'previewUrl':url,'http':next(r['http'] for r in results if r['path']=='index.html'),'files':results,'allMatch':all(r['matches'] and r['http']==200 for r in results)}
Path(__file__).with_name('preview-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'http':report['http'],'files':len(results),'allMatch':report['allMatch']}));assert report['allMatch']
