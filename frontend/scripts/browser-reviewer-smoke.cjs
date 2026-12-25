// Local browser fixture only: no deployment or chain transaction. Start Vite dev
// with the dummy addresses below via explicit VITE configuration (see Step 1 report).
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {parseAbi, decodeFunctionData, encodeFunctionResult} = require('viem');
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4301';
const addresses = {staking:`0x${'d'.repeat(40)}`,coordinator:`0x${'e'.repeat(40)}`,token:`0x${'c'.repeat(40)}`,registry:`0x${'b'.repeat(40)}`};
const first=`0x${'a'.repeat(40)}`, second=`0x${'9'.repeat(40)}`;
const scalarAbi = parseAbi([
  'function token() view returns (address)','function coordinator() view returns (address)','function registry() view returns (address)',
  'function staking() view returns (address)','function fundingToken() view returns (address)','function decimals() view returns (uint8)',
  ...['principal','lockedStake','pendingWithdrawal','withdrawalReadyAt','activeReviewCount','availableStake','remainingCapacity','balanceOf','rewardCredit','slashCredit'].map(name=>`function ${name}(address account) view returns (uint256)`),
  'function allowance(address owner, address spender) view returns (uint256)','function isEligible(address reviewer) view returns (bool)',
  ...['MINIMUM_STAKE','BOND_PER_REVIEW','MAX_CONCURRENT_REVIEWS','WITHDRAWAL_DELAY'].map(name=>`function ${name}() view returns (uint256)`),
]);
const multiAbi = parseAbi(['function aggregate3((address target, bool allowFailure, bytes callData)[] calls) payable returns ((bool success, bytes returnData)[] returnData)']);
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
function call(to,data) {
  if(to.toLowerCase()==='0xca11bde05977b3631167028862be2a173976ca11') {
    const decoded=decodeFunctionData({abi:multiAbi,data});
    return encodeFunctionResult({abi:multiAbi,functionName:'aggregate3',result:decoded.args[0].map(item=>({success:true,returnData:call(item.target,item.callData)}))});
  }
  const {functionName:name,args}=decodeFunctionData({abi:scalarAbi,data});
  const other=args?.[0]?.toLowerCase()===second;
  const values={token:addresses.token,fundingToken:addresses.token,coordinator:addresses.coordinator,registry:addresses.registry,staking:addresses.staking,
    decimals:6,principal:other?100_000_000n:300_000_000n,lockedStake:other?0n:100_000_000n,pendingWithdrawal:0n,withdrawalReadyAt:0n,
    activeReviewCount:other?0n:1n,availableStake:other?100_000_000n:200_000_000n,remainingCapacity:other?1n:2n,isEligible:true,
    rewardCredit:0n,slashCredit:0n,balanceOf:500_000_000n,allowance:0n,MINIMUM_STAKE:100_000_000n,BOND_PER_REVIEW:100_000_000n,MAX_CONCURRENT_REVIEWS:4n,WITHDRAWAL_DELAY:172800n};
  if(!(name in values))throw new Error(`unexpected function ${name}`);
  return encodeFunctionResult({abi:scalarAbi,functionName:name,result:values[name]});
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
  const results=[];
  try {
    for(const width of [320,375,768,1280]) {
      const context=await browser.newContext({locale: 'vi-VN', viewport:{width,height:950}});const page=await context.newPage();const errors=[],rpc=[];
      page.on('pageerror',e=>errors.push(String(e)));
      await page.addInitScript(({first})=>{
        let accounts=[],chain='0xaa36a7';const listeners={};window.__walletPrompts=0;
        const provider={request:async({method})=>{
          if(method==='eth_chainId')return chain;
          if(method==='eth_accounts')return accounts;
          if(method==='eth_requestAccounts'){window.__walletPrompts++;accounts=[first];return accounts;}
          throw new Error(`Unexpected wallet request ${method}`);
        },on:(name,cb)=>{(listeners[name]??=[]).push(cb);},removeListener:(name,cb)=>{listeners[name]=(listeners[name]||[]).filter(x=>x!==cb);}};
        window.ethereum=provider;
        window.__setWallet=(account,nextChain='0xaa36a7')=>{accounts=account?[account]:[];chain=nextChain;for(const cb of listeners.accountsChanged||[])cb(accounts);for(const cb of listeners.chainChanged||[])cb(chain);};
        window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{provider,info:{name:'Fixture Wallet',rdns:'io.metamask',uuid:'fixture'}}})));
      },{first});
      await page.route(/https:\/\/(ethereum-sepolia-rpc\.publicnode\.com|sepolia\.gateway\.tenderly\.co)/,async route=>{
        const request=route.request().postDataJSON();rpc.push(request.method);let result;
        switch(request.method) {
          case 'eth_chainId':result='0xaa36a7';break;
          case 'eth_getLogs':result=[];break;
          case 'eth_blockNumber':result='0x989680';break;
          case 'eth_getCode':result='0x1234';break;
          case 'eth_getBlockByNumber':result={number:'0x989680',hash:`0x${'1'.repeat(64)}`,timestamp:'0x3e8',transactions:[],gasLimit:'0x1c9c380',gasUsed:'0x0',baseFeePerGas:'0x1',difficulty:'0x0',totalDifficulty:'0x0',size:'0x1',nonce:'0x0000000000000000',miner:addresses.token,parentHash:`0x${'2'.repeat(64)}`,extraData:'0x',logsBloom:`0x${'0'.repeat(512)}`,receiptsRoot:`0x${'0'.repeat(64)}`,stateRoot:`0x${'0'.repeat(64)}`,transactionsRoot:`0x${'0'.repeat(64)}`,sha3Uncles:`0x${'0'.repeat(64)}`,uncles:[]};break;
          case 'eth_call':result=call(request.params[0].to,request.params[0].data);break;
          default:throw new Error(`unexpected RPC ${request.method}`);
        }
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:request.id,result})});
      });
      await page.goto(`${origin}/sepolia/reviewer?registry=v1`);await page.getByRole('heading',{name:'Reviewer dashboard · Sepolia testnet'}).waitFor();
      await page.getByText('Chế độ công khai, chỉ đọc. Kết nối ví để xem stake của bạn.').waitFor();
      assert(await page.evaluate(()=>window.__walletPrompts)===0,'automatic wallet prompt');
      await page.getByRole('button',{name:'Kết nối ví / Connect wallet'}).click();await page.getByText('300 mUSDC',{exact:true}).waitFor();
      // Account critical readiness ends at its second (canonical) block read.
      // Bounded invitation discovery now starts independently after that read.
      const canonicalRead=rpc.map((method,index)=>({method,index})).filter(r=>r.method==='eth_getBlockByNumber')[1];
      assert(!!canonicalRead,'account canonical block verification missing');
      const criticalRpc=rpc.slice(0,canonicalRead.index+1);
      const coldRequests=criticalRpc.length;const coldGroupedCalls=criticalRpc.filter(method=>method==='eth_call').length;
      assert(coldRequests<=12 && coldGroupedCalls===1,'cold snapshot not batched within budget');
      await page.locator('#stake-amount').fill('12.345678');assert(await page.getByRole('button',{name:'1. Cấp quyền mUSDC'}).isEnabled(),'approval missing');
      await page.locator('#withdraw-amount').fill('201');assert(await page.getByRole('button',{name:'Yêu cầu rút'}).isDisabled(),'invalid withdrawal enabled');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'horizontal overflow: '+JSON.stringify(await page.evaluate(()=>Array.from(document.querySelectorAll('body *')).filter(node=>node.getBoundingClientRect().right>innerWidth+1).slice(-12).map(node=>({tag:node.tagName,class:node.className,text:node.textContent.slice(0,60),width:node.getBoundingClientRect().width})))));
      await page.getByText('Danh sách có thể chưa đầy đủ.',{exact:true}).waitFor();
      const discoveryCalls=rpc.filter(method=>method==='eth_getLogs').length;
      assert(discoveryCalls===20,'discovery did not stop at its bounded tranche');
      const idleRequests=rpc.length;
      await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(100);
      assert(rpc.length===idleRequests,'focus triggered RPC');
      await page.evaluate(second=>window.__setWallet(second),second);await page.getByText('100 mUSDC',{exact:true}).first().waitFor();
      await page.waitForFunction(()=>!document.body.textContent.includes('300 mUSDC'));
      assert(await page.locator('#stake-amount').inputValue()==='','old prepared amount carried to new wallet');
      await page.evaluate(second=>window.__setWallet(second,'0x1'),second);await page.getByText(/Ví đang ở mạng khác; chuyển sang Sepolia/).waitFor();
      assert(await page.locator('#stake-amount').count()===0,'wrong-chain form remains');assert(errors.length===0,errors.join('\n'));
      results.push({width,coldRequests,coldGroupedCalls,discoveryCalls,allGroupedCalls:rpc.filter(method=>method==='eth_call').length,noOverflow:true,accountChainInvalidation:true});await context.close();
    }
    console.log(JSON.stringify({status:'PASS',fixture:'mock RPC and EIP-6963 wallet; no live writes',results},null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
