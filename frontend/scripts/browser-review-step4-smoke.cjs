// Real, disposable local Anvil contracts + injected unlocked test wallet only.
const {readFileSync} = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {createPublicClient, http, parseAbi, decodeFunctionData, zeroHash} = require('viem');
const f = JSON.parse(readFileSync('/tmp/trustlaunch-step2-anvil.json', 'utf8'));
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4302';
const assert = (value, message) => {if (!value) throw new Error(message);};
const stakingAbi = parseAbi(['function availableStake(address) view returns(uint256)', 'function activeReviewCount(address) view returns(uint256)', 'function lockedStake(address) view returns(uint256)']);
const coordinatorAbi = parseAbi(['function getProject(bytes32) view returns((bool exists,bool closed,address creator,address escrow,uint256 available,uint256 reserved,uint256 refundable,bytes32 openProposal,bytes32 openReview))']);
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
  const client = createPublicClient({transport: http(f.rpc)}), writes = [], errors = [], viewportStates = [];
  const context = await browser.newContext({viewport: {width: 375, height: 950}}), page = await context.newPage();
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
  async function project(index = 0) {await page.goto(`${origin}/sepolia/projects/${f.projects[index].projectId}#review`); await page.locator('#review').getByRole('heading', {name: 'Đánh giá milestone · Phase 3', exact: true}).waitFor(); await page.locator('#review').getByText('Timeout và retry', {exact:true}).waitFor();}
  async function invite(candidate = f.reviewer) {
    await page.locator('#proposal-reviewer').fill(candidate);
    await page.locator('#review').getByRole('button', {name: 'Mời reviewer', exact: true}).click();
    await page.getByRole('dialog').waitFor(); assert((await page.getByRole('dialog').textContent()).includes('Hạn chấp nhận dự kiến'), 'missing expiry summary');
    await inspectWidths('proposal confirmation');
    await page.getByRole('button', {name: 'Gửi lời mời review', exact: true}).click();
    await page.locator('#review').getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.locator('#review').getByText('Đang chờ reviewer', {exact: true}).first().waitFor();
    await inspectWidths('invitation');
    const txLink = page.locator('#review section[aria-live="polite"] a[href*="/tx/"]'); const submittedHash = await txLink.textContent();
    await page.getByRole('button', {name: 'Refresh live Registry', exact: true}).click();
    await page.getByText('Live from Sepolia · Registry verified', {exact: true}).waitFor(); assert(await txLink.textContent() === submittedHash, 'Registry refresh discarded transaction hash');
    writes.push('proposeReview');
  }
  async function dashboard() {await page.goto(`${origin}/sepolia/reviewer`); await page.getByRole('heading', {name: 'Reviewer dashboard · Sepolia testnet'}).waitFor(); await page.getByRole('heading', {name: 'Invitations · Lời mời reviewer'}).waitFor();}
  async function stake(amount) {
    await page.locator('#stake-amount').fill(amount);
    const approval = page.getByRole('button', {name: '1. Approve mUSDC', exact: true});
    if (await approval.count()) {await approval.click(); await page.getByRole('button', {name: '2. Stake mUSDC', exact: true}).waitFor();}
    await page.getByRole('button', {name: '2. Stake mUSDC', exact: true}).click();
    await page.getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor({timeout: 15000}); writes.push(`stake ${amount}`);
  }
  async function accept(index) {
    const card = page.getByRole('article', {name: 'Lời mời review'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)});
    await card.getByRole('button', {name: 'Nhận đánh giá', exact: true}).click();
    await inspectWidths('accept confirmation');
    const confirm = page.getByRole('button', {name: 'Nhận đánh giá và khóa bảo đảm', exact: true});
    await confirm.focus(); await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Đóng cửa sổ'), 'confirmation focus escaped'); await page.keyboard.press('Shift+Tab'); assert(await confirm.evaluate(node => node === document.activeElement), 'confirmation reverse focus escaped');
    await confirm.click();
    await page.getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.getByRole('article', {name: 'Đánh giá milestone'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)}).getByText('Đang khóa 100 mUSDC bảo đảm · chưa chi tiêu.', {exact: true}).waitFor(); await inspectWidths('active review'); writes.push('acceptReview');
  }
  try {
    await project(); await invite();
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.reviewer); await dashboard(); await stake('100'); await accept(0);
    const escrowAbi = parseAbi(['function getMilestone(uint256) view returns((uint256 allocation,uint64 submissionDeadline,uint64 reviewDeadline,uint64 retryDeadline,uint8 rejectionCount,bytes32 criteriaHash,bytes32 evidenceHash,string evidenceURI,uint8 state))', 'function submitEvidence(uint256,bytes32,string)']);
    const wallet = require('viem').createWalletClient({chain:require('viem/chains').foundry,transport:http(f.rpc)});
    const m = () => client.readContract({address:f.projects[0].escrow,abi:escrowAbi,functionName:'getMilestone',args:[0n]});
    const initial = await m();
    await client.request({method:'evm_setNextBlockTimestamp',params:[Number(initial.reviewDeadline)+1]}); await client.request({method:'evm_mine',params:[]});
    await page.evaluate(observer => window.__setWallet(observer), f.observer); await project();
    await page.locator('#review').getByText('Quá hạn — chưa xử lý timeout',{exact:true}).first().waitFor();
    await inspectWidths('overdue review');
    assert(await page.locator('#review').getByRole('button',{name:'Approve milestone',exact:true}).count() === 0,'late decision offered');
    await page.locator('#review').getByRole('button',{name:'Xử lý review quá hạn',exact:true}).click();
    await inspectWidths('timeout confirmation');
    const confirm = page.getByRole('button',{name:'Xác nhận xử lý timeout',exact:true}); await confirm.focus(); await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Đóng cửa sổ'),'timeout focus escaped'); await confirm.click();
    await page.locator('#review').getByText('Confirmed — Đã xác nhận',{exact:true}).waitFor({timeout:15000});
    await page.locator('#review').getByText('Inactivity slash: 10 mUSDC',{exact:false}).waitFor();
    await page.locator('#review').getByText('Bồi hoàn do review quá hạn (tổng credit của Creator): 10 mUSDC',{exact:false}).waitFor();
    const timeoutHash = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).at(-1));
    const stakeRead = name => client.readContract({address:f.staking,abi:parseAbi([`function ${name}(address) view returns(uint256)`]),functionName:name,args:[f.reviewer]});
    const slashReadback = {}; for (const name of ['principal','lockedStake','availableStake','activeReviewCount','remainingCapacity']) slashReadback[name] = String(await stakeRead(name));
    assert(slashReadback.principal === '90000000' && slashReadback.lockedStake === '0' && slashReadback.activeReviewCount === '0','timeout readback mismatch');
    await page.locator('#review').getByText('Attempt 2 — Chưa bắt đầu · Đang chờ evidence mới',{exact:true}).waitFor();
    const evidenceReceipt = await client.waitForTransactionReceipt({hash:await wallet.writeContract({account:f.creator,address:f.projects[0].escrow,abi:escrowAbi,functionName:'submitEvidence',args:[0n,require('viem').keccak256(require('viem').toBytes('retry evidence')),'https://example.test/retry'],gas:500000n})}); assert(evidenceReceipt.status === 'success','retry evidence failed');
    await page.evaluate(creator => window.__setWallet(creator), f.creator); await project(); await invite(f.observer);
    await client.waitForTransactionReceipt({hash:await wallet.writeContract({account:f.creator,address:f.token,abi:parseAbi(['function transfer(address,uint256) returns(bool)']),functionName:'transfer',args:[f.observer,200000000n],gas:100000n})});
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.observer); await dashboard();
    assert(await page.getByRole('button',{name:'Nhận đánh giá',exact:true}).isDisabled(),'unstaked retry acceptance offered');
    await stake('100'); await accept(0);
    await project(); const second = await client.readContract({address:f.coordinator,abi:coordinatorAbi,functionName:'getProject',args:[f.projects[0].projectId]});
    const viewports = []; for (const width of [320,375,768,1280]) {await page.setViewportSize({width,height:950}); await page.waitForTimeout(100); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),`retry overflow ${width}`); viewports.push(width);}
    assert(await page.locator('#review').getByText('Attempt 1 — Đã xử lý timeout',{exact:false}).count() === 1,'attempt1 history lost');
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.reviewer); await dashboard(); assert(await page.getByRole('button',{name:'Approve milestone',exact:true}).count() === 0,'old reviewer can decide retry');
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.observer); await project();
    const retryMilestone = await m(); await client.request({method:'evm_setNextBlockTimestamp',params:[Number(retryMilestone.reviewDeadline)+1]}); await client.request({method:'evm_mine',params:[]});
    await page.locator('#review').getByRole('button',{name:'Đọc lại từ chain',exact:true}).click();
    await page.locator('#review').getByRole('button',{name:'Xử lý review quá hạn',exact:true}).click(); await page.getByRole('button',{name:'Xác nhận xử lý timeout',exact:true}).click();
    await page.locator('#review').getByText('Đã hết lượt review lại',{exact:true}).waitFor({timeout:15000});
    assert(await page.locator('#review').getByRole('button',{name:'Mời reviewer',exact:true}).count() === 0,'attempt3 invite offered');
    assert((await m()).rejectionCount === 2 && (await m()).state === 6,'attempt2 terminal escrow mismatch');
    const attempt2TimeoutHash = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).at(-1));

    // Exercise terminal Refundable cleanup, distinct from the Completed path
    // in Step 5. Two inactivity timeouts leave the whole 20 mUSDC unused.
    await page.evaluate(creator => window.__setWallet(creator), f.creator);
    await page.locator('section[aria-label="Inactivity compensation"]').waitFor();
    const tokenAbi = parseAbi(['function balanceOf(address) view returns(uint256)']);
    const creatorBalance = () => client.readContract({address:f.token,abi:tokenAbi,functionName:'balanceOf',args:[f.creator]});
    const balanceBefore = await creatorBalance();
    for (const label of ['Claim inactivity compensation', 'Chốt ngân sách reviewer', 'Claim unused reviewer budget']) {
      await page.getByRole('button',{name:label,exact:true}).click();
      await page.getByRole('dialog').getByRole('button',{name:'Xác nhận '+label,exact:true}).click();
      await page.locator('#review').getByText('Confirmed — Đã xác nhận',{exact:true}).waitFor();
      await page.waitForFunction(() => !document.querySelector('#review')?.textContent.includes('Đang đọc trạng thái đánh giá'));
      if (label === 'Chốt ngân sách reviewer') {
        await page.getByText('Ngân sách đã chốt',{exact:false}).waitFor();
        await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent==='Claim unused reviewer budget' && !b.disabled));
      } else {
        await page.waitForFunction(label => [...document.querySelectorAll('button')].some(b => b.textContent===label && b.disabled),label);
      }
    }
    const terminalBudget = await client.readContract({address:f.coordinator,abi:coordinatorAbi,functionName:'getProject',args:[f.projects[0].projectId]});
    assert(terminalBudget.closed && terminalBudget.refundable===0n && terminalBudget.available===0n && terminalBudget.reserved===0n,'Refundable budget not cleared');
    const balanceAfter = await creatorBalance();
    assert(balanceAfter-balanceBefore===40000000n,'two compensation credits plus full unused budget refund must pay 40 mUSDC');
    for (const width of viewports) {await page.setViewportSize({width,height:950});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'terminal overflow '+width);}
    const lastHash = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).at(-1));
    assert(await page.locator('#review section[aria-live="polite"] a[href*="/tx/"]').textContent()===lastHash,'current tx hash/context replaced');
    const sendsBeforeReload = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).length);
    await page.reload();
    await page.locator('#review').getByText('Đã hết lượt review lại',{exact:true}).waitFor();
    assert(await page.locator('#review a[href*="/tx/"]').count()===0,'in-memory hash unexpectedly restored from fixture storage');
    assert(await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).length)===sendsBeforeReload,'reload resent a transaction');
    const txReload = {lastHash,fullReloadHashRetained:false,chainStateRebuilt:true,automaticResends:0,testWalletHashStorage:'fixture only, not production application'};
    const hashes = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')));
    const receipts = []; for (const hash of hashes) {const tx = await client.getTransaction({hash}), receipt = await client.getTransactionReceipt({hash}), block = await client.getBlock({blockNumber:receipt.blockNumber}); receipts.push({hash,sender:tx.from,target:tx.to,input:tx.input,block:String(receipt.blockNumber),blockHash:receipt.blockHash,timestamp:String(block.timestamp),status:receipt.status});}
    assert(errors.length === 0, errors.join('\n'));
    console.log(JSON.stringify({status:'PASS',scope:'ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE',chain:31337,fixture:f,viewports,viewportStates,txReload,timeoutHash,attempt2TimeoutHash,retryExhausted:true,terminalClaims:{compensation:'20000000',refund:'20000000',balanceBefore:String(balanceBefore),balanceAfter:String(balanceAfter)},deadline:String(initial.reviewDeadline),slashReadback,retryEvidence:{hash:evidenceReceipt.transactionHash,block:String(evidenceReceipt.blockNumber)},attempt2Id:second.openReview,attempt2Reviewer:f.observer,receipts,errors},null,2));
  } catch (error) {try {console.error('Dimensions:', await page.evaluate(() => ({inner:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => ({tag:n.tagName,cls:n.className,scroll:n.scrollWidth,client:n.clientWidth,text:n.textContent.slice(0,100)})).slice(-20)}))); console.error('Overflow:', await page.evaluate(() => [...document.querySelectorAll('body *')].filter(n => n.getBoundingClientRect().right > innerWidth + 1).map(n => ({tag:n.tagName, cls:n.className, text:n.textContent.slice(0,85),right:n.getBoundingClientRect().right})).slice(-16))); console.error('Browser state:', await page.locator('body').innerText());} catch {} throw error;} finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
