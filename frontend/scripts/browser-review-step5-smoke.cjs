// Real, disposable local Anvil contracts + injected unlocked test wallet only.
const {readFileSync, writeFileSync} = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {createPublicClient, createWalletClient, http, parseAbi, decodeFunctionData, zeroHash} = require('viem');
const f = JSON.parse(readFileSync('/tmp/trustlaunch-step5-anvil.json', 'utf8'));
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4304';
const assert = (value, message) => {if (!value) throw new Error(message);};
const stakingAbi = parseAbi(['function availableStake(address) view returns(uint256)', 'function activeReviewCount(address) view returns(uint256)', 'function lockedStake(address) view returns(uint256)']);
const coordinatorAbi = parseAbi(['function getProject(bytes32) view returns((bool exists,bool closed,address creator,address escrow,uint256 available,uint256 reserved,uint256 refundable,bytes32 openProposal,bytes32 openReview))']);
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
  const client = createPublicClient({cacheTime:0, transport: http(f.rpc)}), writes = [], errors = [];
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
  async function project(index = 0) {await page.goto(`${origin}/sepolia/projects/${f.projects[index].projectId}#review`); await page.locator('#review').getByRole('heading', {name: 'Mời reviewer', exact: true}).waitFor();}
  async function invite() {
    await page.locator('#proposal-reviewer').fill(f.reviewer);
    await page.locator('#review').getByRole('button', {name: 'Mời reviewer', exact: true}).click();
    await page.getByRole('dialog').waitFor(); assert((await page.getByRole('dialog').textContent()).includes('Hạn chấp nhận dự kiến'), 'missing expiry summary');
    await page.getByRole('button', {name: 'Gửi lời mời đánh giá', exact: true}).click();
    await page.locator('#review').getByText('Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.locator('#review').getByText('Đang chờ reviewer', {exact: true}).first().waitFor();
    const txLink = page.locator('#review a[href*="/tx/"]'); const submittedHash = await txLink.textContent();
    await page.getByRole('button', {name: 'Cập nhật dự án', exact: true}).click();
    await page.getByText('Đọc trực tiếp từ Sepolia · đã xác minh trong Registry', {exact: true}).waitFor(); assert(await txLink.textContent() === submittedHash, 'Registry refresh discarded transaction hash');
    writes.push('proposeReview');
  }
  async function dashboard() {await page.goto(`${origin}/sepolia/reviewer`); await page.getByRole('heading', {name: 'Reviewer dashboard · Sepolia testnet'}).waitFor(); await page.getByRole('heading', {name: 'Invitations · Lời mời đánh giáer'}).waitFor();}
  async function stake(amount) {
    await page.locator('#stake-amount').fill(amount);
    const approval = page.getByRole('button', {name: '1. Cấp quyền mUSDC', exact: true});
    if (await approval.count()) {await approval.click(); await page.getByRole('button', {name: '2. Stake mUSDC', exact: true}).waitFor();}
    await page.getByRole('button', {name: '2. Stake mUSDC', exact: true}).click();
    await page.getByText('Đã xác nhận', {exact: true}).waitFor({timeout: 15000}); writes.push(`stake ${amount}`);
  }
  async function accept(index) {
    const card = page.getByRole('article', {name: 'Lời mời đánh giá'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)});
    await card.getByRole('button', {name: 'Nhận đánh giá', exact: true}).click();
    const confirm = page.getByRole('button', {name: 'Nhận đánh giá và khóa bảo đảm', exact: true});
    await confirm.focus(); await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Đóng cửa sổ'), 'confirmation focus escaped'); await page.keyboard.press('Shift+Tab'); assert(await confirm.evaluate(node => node === document.activeElement), 'confirmation reverse focus escaped');
    await confirm.click();
    await page.getByText('Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.getByRole('article', {name: 'Đánh giá milestone'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)}).getByText('Đang khóa 100 mUSDC bảo đảm · chưa chi tiêu.', {exact: true}).waitFor(); writes.push('acceptReview');
  }
  const {foundry} = require('viem/chains');
  const wallet = createWalletClient({chain:foundry,transport:http(f.rpc)});
  const artifact = name => JSON.parse(readFileSync(`../contracts/out/${name}.sol/${name}.json`,'utf8')).abi;
  async function write(account,address,name,functionName,args=[]){const r=await client.waitForTransactionReceipt({hash:await wallet.writeContract({account,address,abi:artifact(name),functionName,args,gas:1000000n})});assert(r.status==='success','fixture transaction failed');return r;}
  const financialEvidence=[], viewports=[];
  async function balances(projectId,account){const blockNumber=await client.getBlockNumber();const [project,reward,compensation,token]=await Promise.all([
    client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[projectId],blockNumber}),
    client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'rewardCredit',args:[account],blockNumber}),
    client.readContract({address:f.staking,abi:artifact('ReviewerStaking'),functionName:'slashCredit',args:[account],blockNumber}),
    client.readContract({address:f.token,abi:artifact('MockUSDC'),functionName:'balanceOf',args:[account],blockNumber})]);return {blockNumber,blockHash:(await client.getBlock({blockNumber})).hash,project,reward,compensation,token};}
  async function claim(kind,label,index,account,amount){
    const before=await balances(f.projects[index].projectId,account);
    const scope=kind==='claimRewards'?page.locator('section[aria-label="Phần thưởng reviewer"]'):kind==='claimSlashCredit'?page.locator('section[aria-label="Bồi thường do reviewer quá hạn"]'):page.locator('section[aria-label="Ngân sách reviewer của dự án"]');
    const action=scope.getByRole('button',{name:label,exact:true});await action.waitFor();await action.click();
    const dialog=page.getByRole('dialog');assert((await dialog.textContent()).includes(amount+' mUSDC'),'amount absent in claim confirmation');
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const confirm=dialog.getByRole('button',{name:'Xác nhận '+label,exact:true});await confirm.focus();await page.keyboard.press('Tab');assert(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')==='Đóng cửa sổ'),'claim focus escaped');await page.keyboard.press('Escape');assert(await action.evaluate(n=>n===document.activeElement),'claim focus return failed');
    await action.click();await confirm.click();
    await page.waitForFunction(()=>document.body.textContent.includes('Đã xác nhận'));
    const txHash=await page.evaluate(()=>JSON.parse(localStorage.getItem('step2-fixture-hashes')).at(-1));const [receipt,tx]=await Promise.all([client.getTransactionReceipt({hash:txHash}),client.getTransaction({hash:txHash})]);
    const decoded=decodeFunctionData({abi:artifact(kind==='claimSlashCredit'?'ReviewerStaking':'ReviewCoordinator'),data:tx.input});assert(decoded.functionName===kind&&receipt.status==='success','wrong claim call/receipt');
    await page.waitForFunction(({kind})=>{const section=document.querySelector(kind==='claimRewards'?'section[aria-label="Phần thưởng reviewer"]':kind==='claimSlashCredit'?'section[aria-label="Bồi thường do reviewer quá hạn"]':'section[aria-label="Ngân sách reviewer của dự án"]');return kind==='closeProjectBudget'?section.textContent.includes('Ngân sách đã chốt'):section.querySelector('.text-2xl')?.textContent==='0 mUSDC' && section.querySelector('button')?.disabled;},{kind});
    const after=await balances(f.projects[index].projectId,account);
    if(kind==='claimRewards'){assert(before.reward===20000000n&&after.reward===0n&&after.token-before.token===20000000n,'reward accounting/token delta');}
    if(kind==='claimSlashCredit'){assert(before.compensation===10000000n&&after.compensation===0n&&after.token-before.token===10000000n,'compensation accounting/token delta');}
    if(kind==='claimProjectRefund'){assert(before.project.refundable===10000000n&&after.project.refundable===0n&&after.token-before.token===10000000n,'refund accounting/token delta');}
    if(kind==='closeProjectBudget'){assert(after.project.closed&&after.project.refundable===10000000n&&after.token===before.token,'close must not pay token');}
    financialEvidence.push({claimType:kind,projectContext:kind==='claimRewards'||kind==='claimSlashCredit'?'GLOBAL WALLET CREDIT':f.projects[index].projectId,account,txHash,target:tx.to,args:decoded.args,receiptBlock:receipt.blockNumber,receiptBlockHash:receipt.blockHash,before,after});writes.push(kind);
  }
  try {
    for(const index of [0,1]){
      await page.goto(origin+'/sepolia/reviewer');await page.evaluate(creator=>window.__setWallet(creator),f.creator);await project(index);await invite();
      await page.evaluate(reviewer=>window.__setWallet(reviewer),f.reviewer);await dashboard();if(index===0)await stake('200');await accept(index);
      const review=page.getByRole('article',{name:'Đánh giá milestone'}).filter({has:page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)});
      await review.getByRole('checkbox').check();await review.getByRole('textbox').fill('Financial claim fixture: valid evidence.');await review.getByRole('button',{name:'Duyệt milestone',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Duyệt milestone',exact:true}).click();await review.getByText('Đã chấp nhận milestone',{exact:true}).waitFor();
    }
    assert((await balances(f.projects[0].projectId,f.reviewer)).reward===20000000n,'global reward from two projects');
    const finalize=await write(f.creator,f.projects[0].escrow,'MilestoneEscrow','finalizeMilestone',[0n]);
    await page.evaluate(creator=>window.__setWallet(creator),f.creator);await page.goto(`${origin}/sepolia/projects/${f.projects[0].projectId}#review`);
    await claim('closeProjectBudget','Chốt ngân sách reviewer',0,f.creator,'10');
    assert((await balances(f.projects[0].projectId,f.reviewer)).reward===20000000n,'budget closure clawed back reviewer credit');
    await claim('claimProjectRefund','Nhận lại ngân sách reviewer',0,f.creator,'10');
    for(const width of [320,375,768,1280]){await page.setViewportSize({width,height:950});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`budget overflow ${width}`);viewports.push(width);}
    await page.screenshot({path:'/tmp/trustlaunch-step5-budget.png',fullPage:true});
    await page.evaluate(reviewer=>window.__setWallet(reviewer),f.reviewer);await dashboard();assert((await page.locator('section[aria-label="Phần thưởng reviewer"]').textContent()).includes('across Phase 3 projects'),'global reward label missing');
    await claim('claimRewards','Nhận phần thưởng reviewer',0,f.reviewer,'20');
    for(const width of viewports){await page.setViewportSize({width,height:950});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`reward overflow ${width}`);}
    await page.screenshot({path:'/tmp/trustlaunch-step5-reward.png',fullPage:true});
    await page.evaluate(creator=>window.__setWallet(creator),f.creator);await project(2);await invite();await page.evaluate(reviewer=>window.__setWallet(reviewer),f.reviewer);await dashboard();await accept(2);
    const active=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getProject',args:[f.projects[2].projectId]});const record=await client.readContract({address:f.coordinator,abi:artifact('ReviewCoordinator'),functionName:'getReview',args:[active.openReview]});
    await client.request({method:'evm_setNextBlockTimestamp',params:[Number(record.snapshot.deadline)+1]});await client.request({method:'evm_mine',params:[]});
    await page.evaluate(observer=>window.__setWallet(observer),f.observer);await page.goto(`${origin}/sepolia/projects/${f.projects[2].projectId}#review`);await page.locator('#review').getByRole('button',{name:'Xử lý đánh giá quá hạn',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Xác nhận xử lý quá hạn',exact:true}).click();await page.locator('#review').getByText('Đã xử lý quá hạn',{exact:true}).first().waitFor();
    assert(await page.getByRole('button',{name:'Nhận bồi thường quá hạn',exact:true}).count()===0,'observer compensation action');
    assert((await balances(f.projects[2].projectId,f.reviewer)).reward===0n,'timed out reviewer earned reward');
    await page.evaluate(creator=>window.__setWallet(creator),f.creator);await page.locator('section[aria-label="Bồi thường do reviewer quá hạn"]').waitFor();
    assert((await page.locator('section[aria-label="Bồi thường do reviewer quá hạn"]').textContent()).includes('Global wallet credit'),'global compensation label missing');
    await claim('claimSlashCredit','Nhận bồi thường quá hạn',2,f.creator,'10');
    for(const width of viewports){await page.setViewportSize({width,height:950});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`compensation overflow ${width}`);}
    await page.screenshot({path:'/tmp/trustlaunch-step5-compensation.png',fullPage:true});
    await page.evaluate(creator=>window.__setWallet(creator,'0x1'),f.creator);await page.locator('#review').getByText(/Ví đang ở mạng khác/).waitFor();assert(await page.getByRole('button',{name:'Nhận bồi thường quá hạn',exact:true}).isDisabled(),'wrong network compensation action');
    await page.waitForTimeout(500); // Let the explicit chainChanged read finish before measuring focus.
    const requests=await page.evaluate(()=>window.__walletRequests.length);await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));});await page.waitForTimeout(150);assert(await page.evaluate(()=>window.__walletRequests.length)===requests,'focus triggered RPC');
    assert(errors.length===0,errors.join('\n'));
    const preparationTransactions=await Promise.all((await page.evaluate(()=>JSON.parse(localStorage.getItem('step2-fixture-hashes')||'[]'))).map(async txHash=>{const [tx,receipt]=await Promise.all([client.getTransaction({hash:txHash}),client.getTransactionReceipt({hash:txHash})]);const name=tx.to.toLowerCase()===f.token.toLowerCase()?'MockUSDC':tx.to.toLowerCase()===f.staking.toLowerCase()?'ReviewerStaking':'ReviewCoordinator';const decoded=decodeFunctionData({abi:artifact(name),data:tx.input});return {txHash,sender:tx.from,target:tx.to,functionName:decoded.functionName,args:decoded.args,status:receipt.status,block:receipt.blockNumber,blockHash:receipt.blockHash,timestamp:(await client.getBlock({blockNumber:receipt.blockNumber})).timestamp};}));
    const result={preparationTransactions,status:'PASS',scope:'ANVIL ONLY — NOT SEPOLIA ACCEPTANCE',chainId:31337,fixture:f,viewports,writes,financialEvidence,finalize:{txHash:finalize.transactionHash,block:finalize.blockNumber},keyboardFocusTrap:true,roleGating:true,focusWalletRequests:0,errors};
    writeFileSync(process.env.STEP5_EVIDENCE_PATH||'/tmp/trustlaunch-step5-browser.json',JSON.stringify(result,(_k,v)=>typeof v==='bigint'?v.toString():v,2));console.log(JSON.stringify(result,(_k,v)=>typeof v==='bigint'?v.toString():v,2));
  }catch(error){console.error(await page.locator('body').innerText());throw error;}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
