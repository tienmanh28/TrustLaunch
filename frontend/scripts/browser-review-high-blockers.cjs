// Real, disposable local Anvil contracts + injected unlocked test wallet only.
const {readFileSync} = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {createPublicClient, http, parseAbi, decodeFunctionData, zeroHash} = require('viem');
const f = JSON.parse(readFileSync(process.env.HIGH_FIXTURE_PATH || '/tmp/trustlaunch-step2-anvil.json', 'utf8'));
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4305';
const assert = (value, message) => {if (!value) throw new Error(message);};
const stakingAbi = parseAbi(['function availableStake(address) view returns(uint256)', 'function activeReviewCount(address) view returns(uint256)', 'function lockedStake(address) view returns(uint256)']);
const coordinatorAbi = parseAbi(['function getProject(bytes32) view returns((bool exists,bool closed,address creator,address escrow,uint256 available,uint256 reserved,uint256 refundable,bytes32 openProposal,bytes32 openReview))']);
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
  const client = createPublicClient({transport: http(f.rpc)}), writes = [], errors = [], viewportStates = [];
  const context = await browser.newContext({locale: 'vi-VN', viewport: {width: 375, height: 950}}), page = await context.newPage();
  page.on('pageerror', error => errors.push(String(error)));
  await page.route('https://example.test/**', route => route.fulfill({status: 503, body: 'Fixture metadata unavailable'}));
  await page.addInitScript(({rpc, creator}) => {
    const stored = localStorage.getItem('step2-fixture-wallet'); let account = stored === 'none' ? undefined : stored || creator, connected = !!account, chain = '0x7a69'; const listeners = {}; window.__walletRequests = [];
    const provider = {request: async ({method, params}) => {
      window.__walletRequests.push(method);
      if (method === 'eth_accounts') return connected ? [account] : [];
      if (method === 'eth_requestAccounts') {connected = true; return [account];}
      if (method === 'eth_chainId') return chain;
      // Model wallet gas estimation with a 25% margin; Anvil's unlocked default
      // can use an exact estimate that runs out of gas at inclusion.
      if (method === 'eth_sendTransaction') {
        const estimated = await (await fetch(rpc, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 2, method: 'eth_estimateGas', params})})).json();
        if (estimated.error) throw new Error(estimated.error.message);
        params = [{...params[0], gas: '0x' + (BigInt(estimated.result) * 125n / 100n).toString(16)}];
      }
      const response = await fetch(rpc, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})});
      const result = await response.json(); if (result.error) {const e = new Error(result.error.message); e.code = result.error.code; e.data = result.error.data; throw e;} if (method === 'eth_sendTransaction') {const hashes = JSON.parse(localStorage.getItem('step2-fixture-hashes') || '[]'); hashes.push(result.result); localStorage.setItem('step2-fixture-hashes', JSON.stringify(hashes));} return result.result;
    }, on: (event, fn) => {(listeners[event] ??= []).push(fn);}, removeListener: (event, fn) => {listeners[event] = (listeners[event] || []).filter(x => x !== fn);}};
    window.ethereum = provider;
    window.__setWallet = (next, nextChain = '0x7a69') => {account = next; chain = nextChain; connected = !!next; localStorage.setItem('step2-fixture-wallet', next || 'none'); for (const fn of listeners.accountsChanged || []) fn(next ? [next] : []); for (const fn of listeners.chainChanged || []) fn(chain);};
  }, {rpc: f.rpc, creator: f.creator});
  async function inspectWidths(state) {
    for (const width of [320,375,768,1280]) {
      await page.setViewportSize({width,height:950});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${state} overflow ${width}`);
      const dialog=page.getByRole('dialog');
      if(await dialog.count()) assert(await dialog.evaluate(node=>[...node.querySelectorAll('button')].every(button=>{const r=button.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})),`${state} dialog buttons clipped ${width}`);
      viewportStates.push({state,width,noHorizontalOverflow:true});
    }
  }
  const {createWalletClient, parseUnits, keccak256, toBytes} = require('viem');
  const wallet = createWalletClient({transport: http(f.rpc)});
  const artifact = name => JSON.parse(readFileSync(`../contracts/out/${name}.sol/${name}.json`, 'utf8')).abi;
  const receipts = [];
  async function direct(address, name, fn, args=[], account=f.creator) {
    const hash = await wallet.writeContract({account,address,abi:artifact(name),functionName:fn,args,chain:null});
    const r = await client.waitForTransactionReceipt({hash}); assert(r.status==='success',fn); receipts.push({kind:fn,hash,sender:account,target:address,block:String(r.blockNumber),blockHash:r.blockHash}); return r;
  }
  async function confirmed() {await page.locator('#review').getByText('Đã xác nhận',{exact:true}).waitFor();}
  async function action(label) {await page.locator('#review').getByRole('button',{name:label,exact:true}).click(); await page.getByRole('dialog').waitFor(); await inspectWidths(label+' modal'); const dialog=page.getByRole('dialog');
    await dialog.locator('button').last().focus(); await page.keyboard.press('Tab'); assert(await dialog.evaluate(d=>d.contains(document.activeElement)),'focus trap');
    await page.keyboard.press('Escape'); assert(await dialog.count()===0,'Escape'); assert(await page.locator('#review').getByRole('button',{name:label,exact:true}).evaluate(b=>b===document.activeElement),'focus return');
    await page.locator('#review').getByRole('button',{name:label,exact:true}).click(); await page.getByRole('dialog').locator('button').last().click(); await confirmed(); writes.push(label);
  }
  page.on('dialog',d=>d.accept());
  await page.goto(`${origin}/sepolia/create`);
  // The Coordinator is the default reviewer; the milestone dates are suggested from the funding date.
  for(const [label,value] of [['Định danh (slug)',`high-review-${Date.now()}`],['Tiêu đề','Phase 3 local creation'],['Mục tiêu (mUSDC)','100']]) await page.getByLabel(label,{exact:true}).fill(value);
  await page.getByRole('button',{name:'+7 ngày',exact:true}).click();
  await page.getByLabel('Mô tả dự án').fill('ANVIL ONLY — NOT SEPOLIA ACCEPTANCE');
  const criteria=page.getByLabel('Tiêu chí hoàn thành',{exact:true});
  if(await criteria.count()<2) await page.getByRole('button',{name:'+ Thêm milestone',exact:true}).click();
  for(let i=0;i<2;i++){await page.getByLabel(`Milestone ${i+1}: allocation (mUSDC)`,{exact:true}).fill('50'); await criteria.nth(i).fill(`Verify milestone ${i+1}`);}
  await inspectWidths('Phase 3 creation');
  await page.getByRole('button',{name:'Lưu metadata local và kiểm tra hash',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('input') && [...document.querySelectorAll('input')].some(i=>i.value.includes('/api/metadata/')));
  await page.getByRole('button',{name:'Kiểm tra và tạo dự án',exact:true}).click();
  const projectLink=page.getByText('Đã xác minh dự án:',{exact:false}).locator('a'); await projectLink.waitFor();
  const id=await projectLink.textContent(); await projectLink.click();
  await page.locator('#review').getByText('Chưa đăng ký hệ thống reviewer',{exact:true}).waitFor();
  await inspectWidths('unenrolled');
  const record=await client.readContract({address:f.registry,abi:artifact('ProjectRegistry'),functionName:'getProject',args:[id]});
  await direct(f.token,'MockUSDC','approve',[record.escrow,100_000_000n]); await direct(record.escrow,'MilestoneEscrow','contribute',[100_000_000n]);
  await page.getByRole('button',{name:'Đọc lại từ chain',exact:true}).first().click();
  // Parent escrow guard must reject full-funded but unenrolled activation.
  await page.getByRole('button',{name:'Cập nhật dự án',exact:true}).click();
  await page.getByRole('button',{name:'Kích hoạt dự án',exact:true}).waitFor();
  const before=await page.evaluate(()=>__walletRequests.filter(m=>m==='eth_sendTransaction').length);
  await page.getByRole('button',{name:'Kích hoạt dự án',exact:true}).click();
  await page.getByText('Hệ thống reviewer chưa được đăng ký.',{exact:false}).first().waitFor();
  assert(await page.evaluate(()=>__walletRequests.filter(m=>m==='eth_sendTransaction').length)===before,'activation sent before enrollment');
  await action('1. Cấp quyền ngân sách reviewer');
  await page.locator('#review').getByRole('button',{name:'2. Đăng ký hệ thống reviewer',exact:true}).waitFor();
  assert((await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[id]})).exists===false,'approval marked enrolled');
  await action('2. Đăng ký hệ thống reviewer');
  await page.locator('#review').getByText('Đã đăng ký hệ thống reviewer',{exact:true}).waitFor();
  const enrolled=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[id]}); assert(enrolled.exists && enrolled.available===40_000_000n,'budget readback');
  await page.getByRole('button',{name:'Thử lại',exact:true}).click();
  await page.getByRole('button',{name:'Kích hoạt dự án',exact:true}).click();
  for(let i=0;i<30;i++){if(await client.readContract({address:record.escrow,abi:artifact('MilestoneEscrow'),functionName:'projectState'})===1)break;await new Promise(r=>setTimeout(r,300));}
  assert(await client.readContract({address:record.escrow,abi:artifact('MilestoneEscrow'),functionName:'projectState'})===1,'activation state');
  await direct(record.escrow,'MilestoneEscrow','submitEvidence',[0n,keccak256(toBytes('high evidence')),'https://example.test/evidence']);
  await page.goto(`${origin}/sepolia/projects/${id}#review`); await page.reload();
  async function invite(candidate) {await page.locator('#proposal-reviewer').fill(candidate); await page.locator('#review').getByRole('button',{name:'Mời reviewer',exact:true}).click(); await page.getByRole('button',{name:'Gửi lời mời đánh giá',exact:true}).click(); await confirmed(); await page.locator('#review').getByText('Đang chờ reviewer',{exact:true}).first().waitFor();}
  await invite(f.reviewer);
  const first=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProposal',args:[id]});
  await action('Hủy lời mời reviewer');
  await page.locator('#review').getByText('Đã hủy lời mời',{exact:true}).first().waitFor();
  let staleAcceptBlocked=false; try {await client.simulateContract({account:f.reviewer,address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'acceptReview',args:[first.id]});}catch {staleAcceptBlocked=true;} assert(staleAcceptBlocked,'cancel-first acceptance');
  const cancelled=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[id]});assert(cancelled.openProposal===zeroHash && cancelled.available===40_000_000n,'cancel readback');
  await invite(f.observer);
  const second=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProposal',args:[id]});assert(second.id!==first.id && second.snapshot.attempt===first.snapshot.attempt,'replacement identity');
  const expiryBoundaries=[];
  for (const offset of [-1n,0n,1n]) {
    await client.request({method:'evm_setNextBlockTimestamp',params:[Number(second.acceptBy+offset)]}); await client.request({method:'evm_mine',params:[]});
    let allowed=true; try {await client.simulateContract({account:f.reviewer,address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'expireProposal',args:[second.id]});}catch {allowed=false;}
    assert(allowed===(offset>0n),'exact expiry boundary');expiryBoundaries.push({offset:String(offset),cleanupAllowed:allowed});
  }
  await page.evaluate(observer=>__setWallet(observer),f.reviewer);
  await page.locator('#review').getByText('Hết thời hạn chấp nhận — chưa dọn trạng thái',{exact:true}).first().waitFor();
  assert(await page.locator('#review').getByRole('button',{name:'Hủy lời mời reviewer',exact:true}).count()===0,'noncreator cancel');
  await inspectWidths('expired unprocessed');
  await action('Dọn lời mời hết hạn');
  await page.locator('#review').getByText('Đã dọn lời mời hết hạn',{exact:true}).first().waitFor();
  const cleaned=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[id]});assert(cleaned.openProposal===zeroHash && cleaned.reserved===0n && cleaned.available===40_000_000n,'expiry readback');
  await page.evaluate(creator=>__setWallet(creator),f.creator);
  // At X+1 there is less than MINIMUM_REVIEW_TIME; replacement is correctly blocked.
  await page.locator('#proposal-reviewer').waitFor(); assert(await page.locator('#review').getByRole('button',{name:'Mời reviewer',exact:true}).isDisabled(),'minimum window gate');
  await inspectWidths('cleaned');
  await client.request({method:'evm_setNextBlockTimestamp',params:[Number(second.snapshot.deadline+1n)]}); await client.request({method:'evm_mine',params:[]});
  await direct(record.escrow,'MilestoneEscrow','processMilestoneTimeout',[0n]);
  await direct(record.escrow,'MilestoneEscrow','submitEvidence',[0n,keccak256(toBytes('retry evidence')),'https://example.test/retry']);
  await page.reload(); await invite(f.reviewer);
  const replacement=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProposal',args:[id]});
  assert(replacement.open && replacement.snapshot.attempt===2 && replacement.id!==second.id,'expiry then retry replacement');
  await inspectWidths('replacement after expiry and retry');
  // Prepare creator cancellation, then accept externally before confirmation.
  await direct(f.token,'MockUSDC','approve',[f.staking,100_000_000n],f.reviewer);
  await direct(f.staking,'ReviewerStaking','stake',[100_000_000n],f.reviewer);
  await page.locator('#review').getByRole('button',{name:'Hủy lời mời reviewer',exact:true}).click();
  await direct(f.coordinator,'ReviewCoordinator','acceptReview',[replacement.id],f.reviewer);
  const raceBefore=await page.evaluate(()=>__walletRequests.filter(m=>m==='eth_sendTransaction').length);
  await page.getByRole('button',{name:'Xác nhận dọn lời mời',exact:true}).click();
  await page.locator('#review').getByText('Đã chấp nhận · đánh giá đang hoạt động',{exact:true}).first().waitFor();
  assert(await page.evaluate(()=>__walletRequests.filter(m=>m==='eth_sendTransaction').length)===raceBefore,'stale cancel sent');
  assert(await page.locator('#review').getByRole('button',{name:'Hủy lời mời reviewer',exact:true}).count()===0,'accepted cancel remains');
  const hashes=await page.evaluate(()=>JSON.parse(localStorage.getItem('step2-fixture-hashes')||'[]'));
  for(const hash of hashes){const tx=await client.getTransaction({hash});const r=await client.getTransactionReceipt({hash});assert(r.status==='success','browser receipt');const abi=tx.to.toLowerCase()===f.registry.toLowerCase()?artifact('ProjectRegistry'):tx.to.toLowerCase()===f.coordinator.toLowerCase()?artifact('ReviewCoordinator'):tx.to.toLowerCase()===f.token.toLowerCase()?artifact('MockUSDC'):artifact('MilestoneEscrow');const decoded=decodeFunctionData({abi,data:tx.input});receipts.push({kind:decoded.functionName,hash,sender:tx.from,target:tx.to,block:String(r.blockNumber),blockHash:r.blockHash});}
  assert(errors.length===0,errors.join('\n'));
  const evidence={label:'ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE',status:'PASS',projectId:id,fixture:f,flows:{creation:true,approvalSeparate:true,enrollmentBudget:'40 mUSDC',activationUnenrolledBlocked:true,activationReady:true,cancelReplacement:true,permissionlessExpiry:true,expiryReplacementBlockedByMinimumWindow:true,replacementAfterRetry:true,externalAcceptBlocksPreparedCancel:true,cancelFirstBlocksStaleAccept:true},expiryBoundaries,receipts,viewportStates,errors};
  require('node:fs').mkdirSync('../docs/evidence/phase3-frontend-final-review', {recursive: true});
  require('node:fs').writeFileSync('../docs/evidence/phase3-frontend-final-review/high-blockers-anvil-browser.json',JSON.stringify(evidence,null,2));
  console.log(JSON.stringify(evidence,null,2)); await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
