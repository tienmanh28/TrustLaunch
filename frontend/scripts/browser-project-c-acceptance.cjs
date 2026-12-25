// Actual production HTTPS origin; fresh independent Chromium, no wallet/provider.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const prep = JSON.parse(fs.readFileSync(path.join(root,'docs/evidence/phase2-project-c/preparation-2026-10-05.json')));
const chain = JSON.parse(fs.readFileSync(path.join(root,'docs/evidence/phase2-project-c/post-transaction-2026-10-05.json')));
const origin = 'https://trustlaunch.pages.dev';
const id = chain.projectId;
if (!id || !chain.actualEscrow) throw new Error('Authoritative on-chain evidence required');
const dir = path.join(root,'docs/evidence/phase2-project-c');
const evidence = {checkedAt:new Date().toISOString(),origin,artifact:'Actual deployed production assets; independent headless Chromium; no injected provider or wallet',projectId:id,actualEscrow:chain.actualEscrow,status:'IN_PROGRESS',checks:[],rpcRequests:[],violations:[],pageErrors:[],failedRequests:[],wallet:{status:'NOT_OBSERVED',reason:'Independent browser cannot inspect user MetaMask; no mocked wallet evidence'},transactionRequests:0};
const assert = (ok,msg) => {if(!ok) throw new Error(msg);};
const save = () => fs.writeFileSync(path.join(dir,'browser-production-2026-10-05.json'),JSON.stringify(evidence,null,2)+'\n');
(async()=>{
  const browser=await chromium.launch({headless:true});
  try {
    const context=await browser.newContext({locale: 'vi-VN'});
    await context.route('**/*',async route=>{
      const req=route.request();
      if(req.method()==='POST') {
        let payload; try {payload=req.postDataJSON();} catch {}
        const calls=Array.isArray(payload)?payload:[payload];
        const unsafe=calls.some(c=>!c?.method || !/^(eth_(chainId|blockNumber|call|estimateGas|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice)|net_version|web3_clientVersion)$/.test(c.method));
        if(unsafe) {evidence.violations.push({url:req.url(),method:req.method()}); return route.abort();}
        for(const c of calls)evidence.rpcRequests.push({url:req.url(),method:c.method,params:c.params});
      }
      return route.continue();
    });
    context.on('page',page=>{
      page.on('pageerror',e=>evidence.pageErrors.push(String(e)));
      page.on('requestfailed',r=>evidence.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
    });
    const page=await context.newPage();
    page.setDefaultTimeout(45000);
    await page.goto(origin+'/sepolia/projects?registry=v1',{waitUntil:'domcontentloaded'});
    const refresh=page.getByRole('button',{name:'Cập nhật dự án',exact:true});
    await refresh.waitFor();
    await page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Cập nhật dự án');return b&&!b.disabled;},{},{timeout:45000});
    const before=evidence.rpcRequests.length;
    await refresh.click();
    await page.waitForFunction(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Cập nhật dự án');return b&&!b.disabled;},{},{timeout:45000});
    const list=await page.locator('body').innerText();
    assert(list.includes('Đọc trực tiếp từ Sepolia'),'Production list not live');
    assert(await page.getByRole('link',{name:id,exact:true}).count()===1,'Project C missing from list');
    assert(evidence.rpcRequests.length>before,'Manual refresh did not start fresh RPC reads');
    await page.screenshot({path:path.join(dir,'production-list-2026-10-05.png'),fullPage:true});
    evidence.checks.push({name:'production list + manual live Registry refresh',status:'PASS',url:page.url(),text:list,freshRpcRequests:evidence.rpcRequests.length-before});save();
    const detailUrl=origin+'/sepolia/projects/'+id+'?registry=v1';
    const verifyDetail=async(p,name)=>{
      await p.getByText('Đọc trực tiếp từ Sepolia · đã xác minh trong Registry',{exact:true}).waitFor({timeout:45000});
      await p.waitForFunction(()=>[...document.querySelectorAll('p')].some(p=>/Đọc trực tiếp từ Sepolia · block/.test(p.textContent)),{},{timeout:45000});
      // Metadata loading is separate from critical Registry/escrow rendering.
      await p.getByText('Metadata và tiêu chí milestone khớp hash on-chain.',{exact:true}).waitFor({timeout:60000});
      const text=await p.locator('body').innerText();
      for(const [label,value] of Object.entries({projectId:id,creator:prep.creator,escrow:chain.actualEscrow,metadataURI:prep.metadataURI,metadataHash:prep.metadataHash}))assert(text.toLowerCase().includes(value.toLowerCase()),name+': wrong '+label);
      // AddressRow intentionally abbreviates visible addresses; verify its exact
      // explorer link rather than expecting the full reviewer in innerText.
      assert(await p.locator(`a[href="https://sepolia.etherscan.io/address/${prep.reviewer}"]`).count()>0,name+': wrong reviewer explorer target');
      assert(text.includes('Funding') && text.includes('0 / 1 mUSDC'),name+': wrong live state/goal');
      assert(text.includes('172800s / 259200s'),name+': wrong review/retry');
      assert(text.includes(prep.metadata.title),name+': wrong title');
      for(const m of prep.metadata.milestones)assert(text.includes(m.criteria),name+': missing canonical criteria');
      assert(!/Live Sepolia unavailable|Chưa đọc trực tiếp được Sepolia|Không đọc được dữ liệu từ máy chủ RPC/.test(text),name+': unavailable warning');
      evidence.checks.push({name,status:'PASS',url:p.url(),text});save();
    };
    await page.getByRole('link',{name:id,exact:true}).click();
    await page.waitForURL(detailUrl);
    await verifyDetail(page,'production detail opened from live list');
    await page.screenshot({path:path.join(dir,'production-detail-2026-10-05.png'),fullPage:true});
    const direct=await context.newPage();
    direct.setDefaultTimeout(45000);
    const response=await direct.goto(detailUrl,{waitUntil:'domcontentloaded'});
    assert(response?.status()===200,'Direct deep-link HTTP not 200');
    await verifyDetail(direct,'direct deep-link in new tab');
    const callsBefore=evidence.rpcRequests.length;
    const reloadResponse=await direct.reload({waitUntil:'domcontentloaded'});
    assert(reloadResponse?.status()===200,'Reload HTTP not 200');
    await verifyDetail(direct,'F5-equivalent direct-route reload');
    assert(evidence.rpcRequests.length>callsBefore,'Reload missing fresh RPC');
    await direct.screenshot({path:path.join(dir,'production-reload-2026-10-05.png'),fullPage:true});
    assert(evidence.pageErrors.length===0,'Browser page errors');
    assert(evidence.violations.length===0,'Disallowed write request');
    evidence.status='PUBLIC_PRODUCTION_READ_ONLY_PASS';save();
    console.log(JSON.stringify({status:evidence.status,checks:evidence.checks.map(({text,...c})=>c),rpcRequests:evidence.rpcRequests.length,pageErrors:evidence.pageErrors,violations:evidence.violations,wallet:evidence.wallet},null,2));
  } catch(e) {evidence.status='INCOMPLETE';evidence.error=String(e);save();throw e;}
  finally {await browser.close();}
})().catch(e=>{console.error(String(e));process.exitCode=1;});
