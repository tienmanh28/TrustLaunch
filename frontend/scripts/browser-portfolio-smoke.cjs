// Read-only browser portfolio check with a synthetic authorized provider; no real wallet interaction.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const account = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
const assert = (condition, message) => {if (!condition) throw new Error(message);};
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_EXECUTABLE});
  try {
    const page = await browser.newPage({locale: 'vi-VN'}); const errors=[]; const rpc=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.addInitScript(account => {
      const handlers={}; window.__walletCalls=[];
      window.ethereum={isMetaMask:true, request:async ({method})=>{
        window.__walletCalls.push(method);
        if (method==='eth_chainId') return window.__chain || '0xaa36a7';
        if (method==='eth_accounts') return [account];
        throw new Error(`Blocked wallet operation ${method}`);
      }, on:(event,handler)=>{(handlers[event] ||= new Set()).add(handler);},
      removeListener:(event,handler)=>handlers[event]?.delete(handler)};
      window.__changeChain=()=>{window.__chain='0x1';for(const handler of handlers.chainChanged || [])handler('0x1');};
    },account);
    await page.route('**/*',async route=>{
      const request=route.request();
      if(request.method()==='POST') {
        let payload;try{payload=request.postDataJSON();}catch{}
        for(const call of Array.isArray(payload)?payload:[payload]) {
          if(!call?.method || !/^eth_(chainId|blockNumber|call|getBalance|getCode|getBlockByNumber)$/.test(call.method))throw new Error(`Blocked request: ${call?.method}`);
          rpc.push(call.method);
        }
      }
      return route.continue();
    });
    const origin=process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4300';
    await page.goto(`${origin}/sepolia/dashboard?registry=v1`);
    await page.getByRole('heading',{name:'Dự án của bạn (2)',exact:true}).waitFor({timeout:30000});
    assert((await page.locator('main').last().innerText()).includes(account),'selected account missing');
    const calls=rpc.length;await page.waitForTimeout(1100);assert(rpc.length===calls,'automatic polling');
    await page.reload();await page.getByRole('heading',{name:'Dự án của bạn (2)',exact:true}).waitFor({timeout:30000});
    await page.evaluate(()=>window.__changeChain());
    await page.getByRole('alert').filter({hasText:'Ví cần ở mạng Sepolia'}).waitFor();
    assert(await page.getByRole('heading',{name:'Dự án của bạn (2)',exact:true}).count()===0,'wrong-chain stale portfolio');
    const walletCalls=await page.evaluate(()=>window.__walletCalls);
    assert(walletCalls.every(method=>['eth_chainId','eth_accounts'].includes(method)),'unexpected wallet operation');
    assert(errors.length===0,`page errors ${errors}`);
    const evidence={checkedAt:new Date().toISOString(),status:'PASS',origin,syntheticProvider:true,realWalletAcceptance:false,
      selectedAccount:account,checks:['live creator portfolio','no automatic polling','direct-link F5','wrong-chain stale aggregate cleared'],rpcRequests:rpc.length,walletCalls,pageErrors:errors,transactionRequests:0};
    const localDate = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Saigon', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(evidence.checkedAt));
    const output=process.env.SMOKE_EVIDENCE_PATH || path.resolve(__dirname,`../../docs/evidence/phase2-portfolio/browser-read-only-${localDate}.json`);
    fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
