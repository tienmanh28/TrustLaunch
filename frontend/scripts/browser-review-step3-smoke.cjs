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
  const client = createPublicClient({transport: http(f.rpc)}), writes = [], errors = [];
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
  async function project(index = 0) {await page.goto(`${origin}/sepolia/projects/${f.projects[index].projectId}#review`); await page.locator('#review').getByRole('heading', {name: 'Mời reviewer', exact: true}).waitFor();}
  async function invite() {
    await page.locator('#proposal-reviewer').fill(f.reviewer);
    await page.locator('#review').getByRole('button', {name: 'Mời reviewer', exact: true}).click();
    await page.getByRole('dialog').waitFor(); assert((await page.getByRole('dialog').textContent()).includes('Hạn chấp nhận dự kiến'), 'missing expiry summary');
    await page.getByRole('button', {name: 'Gửi lời mời review', exact: true}).click();
    await page.locator('#review').getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.locator('#review').getByText('Đang chờ reviewer', {exact: true}).first().waitFor();
    const txLink = page.locator('#review a[href*="/tx/"]'); const submittedHash = await txLink.textContent();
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
    const confirm = page.getByRole('button', {name: 'Nhận đánh giá và khóa bảo đảm', exact: true});
    await confirm.focus(); await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Đóng cửa sổ'), 'confirmation focus escaped'); await page.keyboard.press('Shift+Tab'); assert(await confirm.evaluate(node => node === document.activeElement), 'confirmation reverse focus escaped');
    await confirm.click();
    await page.getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor({timeout: 15000});
    await page.getByRole('article', {name: 'Đánh giá milestone'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)}).getByText('Đang khóa 100 mUSDC bảo đảm · chưa chi tiêu.', {exact: true}).waitFor(); writes.push('acceptReview');
  }
  try {
    await project(); await invite();
    const initial = await client.readContract({address: f.staking, abi: stakingAbi, functionName: 'lockedStake', args: [f.reviewer]}); assert(initial === 0n, 'proposal locked stake');
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.reviewer); await dashboard();
    const acceptButton = page.getByRole('button', {name: 'Nhận đánh giá', exact: true}); await acceptButton.waitFor(); assert(await acceptButton.isDisabled(), 'unstaked invitation not guarded');
    const viewports = [];
    for (const width of [320, 375, 768, 1280]) {await page.setViewportSize({width, height: 950}); await page.waitForTimeout(80); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `dashboard overflow ${width}`); viewports.push(width);}
    await page.setViewportSize({width: 375, height: 950});
    await stake('100'); await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Nhận đánh giá' && !b.disabled)); await accept(0);
    const read = name => client.readContract({address: f.staking, abi: stakingAbi, functionName: name, args: [f.reviewer]});
    assert(await read('lockedStake') === 100_000_000n && await read('activeReviewCount') === 1n && await read('availableStake') === 0n, 'accepted staking state mismatch');
    await page.evaluate(creator => window.__setWallet(creator), f.creator); await project(1); await invite();
    for (const width of [320,375,768,1280]) {await page.setViewportSize({width,height:950}); await page.waitForTimeout(100); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `project overflow ${width}`);}
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.reviewer); await dashboard(); await stake('150');
    await page.locator('#withdraw-amount').fill('100'); await page.getByRole('button', {name: 'Request withdrawal', exact: true}).click(); await page.getByText('Confirmed — Đã xác nhận', {exact: true}).waitFor(); writes.push('requestWithdraw 100');
    await page.waitForFunction(() => document.body.textContent.includes('Yêu cầu rút đang giữ 100 mUSDC'));
    assert(await page.getByRole('button', {name: 'Nhận đánh giá', exact: true}).isDisabled(), 'pending withdrawal did not block accept');
    const before = await client.readContract({address: f.coordinator, abi: coordinatorAbi, functionName: 'getProject', args: [f.projects[1].projectId]}); assert(before.openReview === zeroHash && before.openProposal !== zeroHash, 'failed eligibility assigned reviewer');
    await page.getByRole('button', {name: 'Cancel withdrawal', exact: true}).click(); writes.push('cancelWithdraw'); await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Nhận đánh giá' && !b.disabled)); await accept(1);
    assert(await read('lockedStake') === 200_000_000n && await read('activeReviewCount') === 2n && await read('availableStake') === 50_000_000n, 'second acceptance accounting');
    const decisionEvidence = [];
    for (const [index, approved] of [[0, true], [1, false]]) {
      const card = page.getByRole('article', {name: 'Đánh giá milestone'}).filter({has: page.locator(`a[href="/sepolia/projects/${f.projects[index].projectId}#review"]`)});
      await card.getByText('Evidence hash:', {exact: false}).waitFor();
      await card.getByRole('checkbox').check(); await card.getByRole('textbox').fill(approved ? 'Evidence meets the criterion.\nApproved.' : 'Evidence does not meet the criterion.\nRejected.');
      const label = approved ? 'Approve milestone' : 'Reject milestone';
      for (const width of [320,375,768,1280]) {await page.setViewportSize({width,height:950}); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `decision overflow ${width}`);}
      await card.getByRole('button', {name: label, exact: true}).click();
      const dialog = page.getByRole('dialog'); assert((await dialog.textContent()).includes(approved ? 'approving' : 'rejecting'), 'ambiguous decision confirmation');
      const confirm = dialog.getByRole('button', {name: label, exact:true}); await confirm.focus(); await page.keyboard.press('Tab'); assert(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Đóng cửa sổ'), 'decision focus escaped'); await page.keyboard.press('Escape'); assert(await card.getByRole('button', {name:label,exact:true}).evaluate(n => n === document.activeElement), 'decision focus did not return');
      await card.getByRole('button', {name:label,exact:true}).click(); await dialog.getByRole('button', {name:label,exact:true}).click();
      await card.getByText(approved ? 'Đã chấp nhận milestone' : 'Đã từ chối milestone', {exact:true}).waitFor({timeout:15000}); await card.getByText('Tài sản bảo đảm đã được giải phóng.', {exact:true}).waitFor();
      const escrowAbi = parseAbi(['function getMilestone(uint256) view returns((uint256 allocation,uint64 submissionDeadline,uint64 reviewDeadline,uint64 retryDeadline,uint8 rejectionCount,bytes32 criteriaHash,bytes32 evidenceHash,string evidenceURI,uint8 state))']);
      const milestone = await client.readContract({address:f.projects[index].escrow, abi:escrowAbi,functionName:'getMilestone',args:[0n]}); assert(milestone.state === (approved ? 3 : 4), 'escrow decision aftermath');
      const txHash = await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes')).at(-1));
      const transaction = await client.getTransaction({hash:txHash}), receipt = await client.getTransactionReceipt({hash:txHash});
      const decoded = decodeFunctionData({abi:parseAbi(['function recordDecision(bytes32 id,bool approved,bytes32 rationaleHash)']),data:transaction.input}); assert(decoded.args[1] === approved && receipt.status === 'success', 'decision calldata or receipt mismatch');
      await page.screenshot({path:`/tmp/trustlaunch-step3-${approved ? 'approve' : 'reject'}.png`,fullPage:true});
      decisionEvidence.push({txHash,sender:transaction.from,target:transaction.to,reviewId:decoded.args[0],rationaleHash:decoded.args[2],receiptBlock:String(receipt.blockNumber),receiptBlockHash:receipt.blockHash,project:f.projects[index].projectId,approved,escrowState:milestone.state,locked:String(await read('lockedStake')),available:String(await read('availableStake')),active:String(await read('activeReviewCount'))}); writes.push(label);
    }
    assert(await read('lockedStake') === 0n && await read('availableStake') === 250_000_000n && await read('activeReviewCount') === 0n, 'decision collateral readback');
    await page.getByText('Reward available: 20 mUSDC', {exact:false}).waitFor();
    await page.evaluate(reviewer => window.__setWallet(reviewer, '0x1'), f.reviewer); await page.getByText(/Chain 1 — Ví đang ở mạng khác/).waitFor(); assert(await page.locator('#stake-amount').count() === 0, 'wrong-network staking form');
    await page.evaluate(reviewer => window.__setWallet(reviewer), f.reviewer); await page.locator('#stake-amount').waitFor();
    await page.evaluate(observer => window.__setWallet(observer), f.observer); await page.getByText('Không có lời mời trong toàn bộ phạm vi đã kiểm tra.', {exact:true}).waitFor(); assert(await page.getByRole('button', {name: 'Nhận đánh giá', exact: true}).count() === 0, 'observer sees action');
    await page.evaluate(() => window.__setWallet(undefined)); await page.goto(`${origin}/sepolia/projects/${f.projects[0].projectId}#review`); await page.locator('#review').getByText('Đã chấp nhận milestone', {exact:true}).waitFor(); assert(await page.locator('#review').getByRole('button', {name: 'Nhận đánh giá', exact: true}).count() === 0, 'public role action');
    const promptsBefore = await page.evaluate(() => window.__walletRequests.length); await page.evaluate(() => {window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange'));}); await page.waitForTimeout(150); assert(await page.evaluate(() => window.__walletRequests.length) === promptsBefore, 'focus wallet RPC');
    assert(errors.length === 0, errors.join('\n'));
    console.log(JSON.stringify({status: 'PASS', chain: 'disposable Anvil 31337', viewports, writes, stakeAfterProposal: true, withdrawalBeforeAccept: true, atomicLockReadback: true, roleGating: true, transactionHashes: await page.evaluate(() => JSON.parse(localStorage.getItem('step2-fixture-hashes') || '[]')), readbackBlock: String(await client.getBlockNumber()), readbackBlockHash: (await client.getBlock()).hash, decisionEvidence, finalStake: {principal:'250 mUSDC', locked:'0 mUSDC', available:'250 mUSDC', active:0},rewardAvailable:'20 mUSDC', keyboardFocusTrap:true, networkInvalidation:true, errors}, null, 2));
  } catch (error) {try {console.error('Dimensions:', await page.evaluate(() => ({inner:innerWidth,root:document.documentElement.scrollWidth,body:document.body.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(n => n.scrollWidth > n.clientWidth + 1).map(n => ({tag:n.tagName,cls:n.className,scroll:n.scrollWidth,client:n.clientWidth,text:n.textContent.slice(0,100)})).slice(-20)}))); console.error('Overflow:', await page.evaluate(() => [...document.querySelectorAll('body *')].filter(n => n.getBoundingClientRect().right > innerWidth + 1).map(n => ({tag:n.tagName, cls:n.className, text:n.textContent.slice(0,85),right:n.getBoundingClientRect().right})).slice(-16))); console.error('Browser state:', await page.locator('body').innerText());} catch {} throw error;} finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
