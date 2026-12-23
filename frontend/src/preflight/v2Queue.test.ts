// @vitest-environment node
import {decodeFunctionData, encodeAbiParameters, encodeEventTopics, encodeFunctionResult, getAddress, toFunctionSelector, type AbiFunction, type Hex} from 'viem';
import {beforeEach, describe, expect, it} from 'vitest';
import {loadArtifacts, loadChain, loadDemo} from '../../scripts/v2-common';
import {hex, STEPS, type ContractName, type Mode, type WalletTransaction} from './v2Deploy';
import {V2Queue, type QueueDeps, type Rpc, type Session} from './v2Queue';

const {chain, chainId} = loadChain('11155111'), artifacts = loadArtifacts(), {demo} = loadDemo();
const address = (n: number) => getAddress(`0x${n.toString(16).padStart(40, '0')}`), word = (n: number) => `0x${n.toString(16).padStart(64, '0')}` as Hex;
const deployer = chain.roles.deployer.address, creator = chain.roles.creator.address, wallet = {account: deployer, chainId: hex(chainId)};
const HELPER = address(1), REGISTRY = address(2), COORDINATOR = address(3), STAKING = address(4), NFT = address(5);
const T0 = 1_800_000_000;

/** One chain, seen through two providers that can be made to fail separately. */
class Chain {
  head = 100; nonces: Record<string, number> = {}; pendingNonces: Record<string, number> = {}; txs: Record<string, any> = {}; receipts: Record<string, any> = {}; history: {block: number; from: string; nonce: number; hash: string}[] = [];
  baseFee = 10n; balance = 10n ** 18n; gasEstimate = 1_000_000n; minimumGas = 0n; reads: Record<string, unknown> = {};
  overrides: Record<string, (method: string, params: any[]) => unknown> = {}; calls: string[] = [];
  constructor() {
    for (const r of Object.values(chain.roles)) this.nonces[r.address.toLowerCase()] = r.startNonce;
    this.reads = {decimals: 6, fundingToken: chain.fundingToken, token: chain.fundingToken, registry: REGISTRY, coordinator: COORDINATOR, staking: STAKING};
  }
  provider(name: string): Rpc {
    return {name, call: async <T>(method: string, params: any[] = []) => {
      this.calls.push(method); const own = this.overrides[name]?.(method, params);
      return (own === undefined ? this.answer(method, params) : own) as T;
    }};
  }
  answer(method: string, params: any[]): unknown {
    const nonce = (a: string, tag: string) => {
      const from = a.toLowerCase(); if (/^0x/.test(tag)) {const block = Number(tag); return this.nonces[from] - this.history.filter(h => h.from === from && h.block > block).length;}
      return this.nonces[from] + (tag === 'pending' ? this.pendingNonces[from] ?? 0 : 0);
    };
    switch (method) {
      case 'eth_chainId': return hex(chainId);
      case 'eth_blockNumber': return hex(this.head);
      case 'eth_getBlockByNumber': {const n = Number(params[0]); return {hash: word(n), timestamp: hex(T0), baseFeePerGas: hex(this.baseFee), gasLimit: hex(200_000_000), transactions: this.history.filter(h => h.block === n).map(h => this.txs[h.hash])};}
      case 'eth_getTransactionCount': return hex(nonce(params[0], params[1]));
      case 'eth_getBalance': return hex(this.balance);
      case 'eth_getCode': return '0x60';
      case 'eth_maxPriorityFeePerGas': return '0x1';
      case 'eth_estimateGas': if (params[0].gas && BigInt(params[0].gas) < this.minimumGas) throw Error('out of gas'); return hex(this.gasEstimate);
      case 'eth_getTransactionByHash': return this.txs[params[0]] ?? null;
      case 'eth_getTransactionReceipt': return this.receipts[params[0]] ?? null;
      case 'eth_call': {
        if (params[0].from) {if (params[0].gas && BigInt(params[0].gas) < this.minimumGas) throw Error('out of gas'); return '0x';}
        for (const name of ['MockUSDC', 'V2CoreDeployment', 'ReviewCoordinator', 'ReviewerStaking', 'CredentialNFT', 'ProjectRegistry', 'MilestoneEscrow'] as ContractName[]) {
          const f = artifacts[name].abi.find(x => x.type === 'function' && toFunctionSelector(x as AbiFunction) === params[0].data.slice(0, 10)) as AbiFunction | undefined;
          if (f) {const {functionName} = decodeFunctionData({abi: [f], data: params[0].data}); return encodeFunctionResult({abi: [f], functionName, result: this.reads[functionName] as never});}
        }
        throw Error('unknown call');
      }
    }
    throw Error(`unexpected ${method}`);
  }
  /** The wallet broadcast `tx`; it waits in the mempool. */
  send(tx: WalletTransaction, n: number, change: object = {}) {
    const hash = word(n + 0xabc000), from = tx.from.toLowerCase(); this.txs[hash] = {hash, from, to: tx.to ?? null, nonce: tx.nonce, input: tx.data, value: '0x0', chainId: tx.chainId, ...change}; this.pendingNonces[from] = 1; return hash;
  }
  mine(hash: string, status: Hex = '0x1', contract: string | null = HELPER) {
    const tx = this.txs[hash]; this.head++; this.nonces[tx.from]++; this.pendingNonces[tx.from] = 0; this.history.push({block: this.head, from: tx.from, nonce: Number(tx.nonce), hash});
    const topics = encodeEventTopics({abi: artifacts.V2CoreDeployment.abi, eventName: 'V2CoreDeployed', args: {registry: REGISTRY, coordinator: COORDINATOR, staking: STAKING}});
    this.receipts[hash] = {status, blockHash: word(this.head), blockNumber: hex(this.head), gasUsed: '0x5', effectiveGasPrice: '0x1', contractAddress: contract, transactionHash: hash,
      logs: contract === HELPER && status === '0x1' ? [{address: HELPER, topics, data: encodeAbiParameters([{type: 'address'}], [chain.fundingToken])}] : []};
    this.head += 3;
  }
}
let net: Chain, disk: string | null, journal: any[], clock: number, ids: number, verified: number, deps: QueueDeps;
const make = (mode: Mode = 'LIVE') => V2Queue.open({...deps, mode});
const status = (q: V2Queue, i = 0) => q.session.steps[i].status;
const failing = (r: {checks: {ok: boolean; name: string; detail: string}[]}) => r.checks.filter(c => !c.ok).map(c => `${c.name}: ${c.detail}`).join('\n');
const arm = async (q: V2Queue, who = wallet) => {const c = await q.check(who), r = await q.arm(c.step!, who, c.digest!); if (!r.armed) throw Error(failing(r.check)); return r;};
const deployCore = async (q: V2Queue) => {const a = await arm(q), hash = net.send(a.tx, 1); await q.sent('deploy-core', a.armId, hash); net.mine(hash); await q.tick(); return hash;};
beforeEach(() => {
  net = new Chain(); disk = null; journal = []; clock = T0 * 1000; ids = 0; verified = 0;
  deps = {mode: 'LIVE', chainId, chain, artifacts, demo, planDigest: word(1), gitCommit: 'test', rpcs: [net.provider('A'), net.provider('B')], now: () => clock, newId: () => `id-${++ids}`,
    store: {load: () => disk ? JSON.parse(disk) as Session : null, save: s => {disk = JSON.stringify(s);}, journal: e => {journal.push(e);}}, verify: async () => {verified++; return {status: 'OK', detail: 'ok'};}, published: async name => `${name} ok`};
});

describe('session', () => {
  it('starts live only at the reviewed nonces, so a lost state file cannot deploy twice', async () => {
    net.nonces[deployer.toLowerCase()]++;
    await expect(make()).rejects.toThrow(/đã duyệt/); expect(disk).toBeNull(); await expect(make('FORK')).resolves.toBeTruthy();
  });
  it('does not start with a pending transaction', async () => {net.pendingNonces[creator.toLowerCase()] = 1; await expect(make()).rejects.toThrow(/không thống nhất/);});
  it('does not resume under other content, mode or chain', async () => {
    await make(); await expect(make('FORK')).rejects.toThrow(); deps.planDigest = word(2); await expect(make()).rejects.toThrow(/đã đổi/);
  });
});

describe('preflight', () => {
  const locked = async (reason: RegExp, who: {account?: string; chainId?: string} = wallet) => {const r = await (await make()).check(who); expect(r.ok).toBe(false); expect(failing(r)).toMatch(reason);};
  it('passes on a healthy pair and prices the step', async () => {
    const r = await (await make()).check(wallet);
    expect(failing(r)).toBe(''); expect(r).toMatchObject({ok: true, gasLimit: '1300000', gasFactor: '1.3', tx: {nonce: hex(chain.roles.deployer.startNonce), value: '0x0'}}); expect(r.tx!.to).toBeUndefined();
  });
  it('locks on the wrong wallet, no wallet and the wrong chain', async () => {await locked(/Ví đang chọn/, {...wallet, account: creator}); await locked(/chưa kết nối/, {chainId: wallet.chainId}); await locked(/chain 0x1/, {...wallet, chainId: '0x1'});});
  it('locks when the two RPCs disagree on chain, height, block or nonce', async () => {
    const only = async (method: string, value: unknown, reason: RegExp) => {net.overrides.B = m => m === method ? value : undefined; await locked(reason);};
    await make(); await only('eth_chainId', '0x1', /Chain id/); await only('eth_blockNumber', hex(90), /lệch nhau/);
    await only('eth_getBlockByNumber', {hash: word(9), timestamp: hex(T0), baseFeePerGas: '0xa', gasLimit: hex(200_000_000)}, /khác nhau/); await only('eth_getTransactionCount', '0x1', /Nonce của/);
  });
  it('locks when one RPC is dead or both are stale', async () => {
    await make(); net.overrides.B = () => {throw Error('B không trả lời');}; await locked(/không trả lời/);
    net.overrides = {}; clock += 600_000; await locked(/cách hiện tại/);
  });
  it('locks on an unexpected state, low balance and a fee above the cap', async () => {
    net.reads.decimals = 18; await locked(/decimals = 18/); net.reads.decimals = 6;
    net.balance = 1000n; await locked(/Số dư/); net.balance = 10n ** 18n; net.baseFee = 5_000_000_000n; await locked(/vượt trần/);
  });
  it('raises the gas limit to 1.5 only when 1.3 fails, and locks when both fail', async () => {
    net.minimumGas = 1_400_000n; expect(await (await make()).check(wallet)).toMatchObject({ok: true, gasLimit: '1500000', gasFactor: '1.5'});
    net.minimumGas = 1_600_000n; await locked(/out of gas/);
  });
});

describe('never sends a step twice', () => {
  it('writes ARMED to disk before handing out the transaction, and refuses a second request', async () => {
    const q = await make(), a = await arm(q); expect((JSON.parse(disk!) as Session).steps[0]).toMatchObject({status: 'ARMED', armed: {armId: a.armId}});
    expect((await q.arm('deploy-core', wallet, 'x')).armed).toBe(false); expect(journal.filter(e => e.event === 'armed')).toHaveLength(1);
  });
  it('hands out nothing if the disk write fails', async () => {
    const q = await make(), c = await q.check(wallet); deps.store.save = () => {throw Error('ENOSPC');}; await expect(q.arm('deploy-core', wallet, c.digest!)).rejects.toThrow('ENOSPC');
  });
  it('hands out nothing when the reviewed content changed', async () => {const q = await make(); await q.check(wallet); expect((await q.arm('deploy-core', wallet, word(5))).armed).toBe(false); expect(status(q)).toBe('PENDING');});
  it('stays locked after a restart in ARMED, then finds the transaction by nonce', async () => {
    const a = await arm(await make()), hash = net.send(a.tx, 1), q = await make(); await q.tick();
    expect(status(q)).toBe('ARMED'); expect((await q.check(wallet)).ok).toBe(false); await expect(q.release(1)).rejects.toThrow(/Nonce/);
    net.mine(hash); await q.tick(); await q.tick(); expect(status(q)).toBe('CONFIRMED'); expect(q.session.values).toMatchObject({helper: HELPER, registry: REGISTRY, coordinator: COORDINATOR, staking: STAKING});
  });
  it('finds it through the second RPC when the first keeps no old state', async () => {
    const q = await make(), a = await arm(q), hash = net.send(a.tx, 1); net.mine(hash);
    net.overrides.A = (m, p) => {if (m === 'eth_getTransactionCount' && /^0x/.test(p[1])) throw Error('state not available'); return undefined;};
    await q.tick(); expect(q.session.steps[0]).toMatchObject({status: 'SENT', hash});
  });
  it('returns to PENDING on a rejection only if the nonce is untouched', async () => {
    const q = await make(), a = await arm(q); await expect(q.rejected('deploy-core', a.armId, -32000)).rejects.toThrow();
    net.send(a.tx, 1); expect(await q.rejected('deploy-core', a.armId, 4001)).toBe('ARMED');
    net.pendingNonces[deployer.toLowerCase()] = 0; expect(await q.rejected('deploy-core', a.armId, 4001)).toBe('PENDING');
  });
  it('stays locked after an unknown wallet error and ignores reports for another attempt', async () => {
    const q = await make(), a = await arm(q); expect(await q.unknown('deploy-core', a.armId, 'lost')).toBe('ARMED');
    await expect(q.sent('deploy-core', 'other', word(1))).rejects.toThrow(); await expect(q.sent('deploy-core', a.armId, '0x1')).rejects.toThrow();
  });
  it('adopts a released transaction that is mined after all', async () => {
    const q = await make(), a = await arm(q); await expect(q.release(1)).rejects.toThrow(/Mới qua/); clock += 901_000;
    await expect(q.release(2)).rejects.toThrow(); await q.release(1); expect(status(q)).toBe('PENDING'); clock = T0 * 1000;
    const hash = net.send(a.tx, 1); net.mine(hash); expect(failing(await q.check(wallet))).toMatch(/Nonce/);
    await q.reconcile(); await q.tick(); expect(q.session.steps[0]).toMatchObject({status: 'CONFIRMED', hash});
  });
  it('counts a transaction sent outside the queue only through reconcile', async () => {
    const q = await make(), c = await q.check(wallet), hash = net.send({...c.tx!, to: address(9), data: '0x'}, 8); net.mine(hash, '0x1', null);
    expect((await q.check(wallet)).ok).toBe(false); await q.reconcile(); expect((await q.check(wallet)).tx!.nonce).toBe(hex(chain.roles.deployer.startNonce + 1)); expect(journal.some(e => e.event === 'outside-transaction' && e.hash === hash)).toBe(true);
  });
});

describe('results', () => {
  it('confirms only when both RPCs have the receipt with enough confirmations', async () => {
    const q = await make(), a = await arm(q), hash = net.send(a.tx, 1); await q.sent('deploy-core', a.armId, hash); await q.tick(); expect(status(q)).toBe('SENT');
    net.mine(hash); net.overrides.B = m => m === 'eth_getTransactionReceipt' ? null : undefined; await q.tick(); expect(status(q)).toBe('SENT');
    net.overrides = {}; net.head -= 3; await q.tick(); expect(status(q)).toBe('SENT'); net.head += 3; await q.tick(); expect(status(q)).toBe('CONFIRMED');
  });
  it('halts for good when the wallet sent other content, or the state after success is wrong', async () => {
    let q = await make(), a = await arm(q), hash = net.send(a.tx, 1, {input: '0x00'}); await q.sent('deploy-core', a.armId, hash); net.mine(hash); await q.tick();
    expect(q.session.halted).toMatch(/dữ liệu gọi khác/); expect((await (await make()).check(wallet)).ok).toBe(false);
    net = new Chain(); disk = null; deps.rpcs = [net.provider('A'), net.provider('B')]; q = await make(); a = await arm(q); hash = net.send(a.tx, 1); await q.sent('deploy-core', a.armId, hash); net.reads.staking = address(66); net.mine(hash); await q.tick();
    expect(q.session.halted).toMatch(/trạng thái sai/);
  });
  it('locks after a revert until the Owner releases it, then uses the next nonce', async () => {
    const q = await make(), a = await arm(q), hash = net.send(a.tx, 1); await q.sent('deploy-core', a.armId, hash); net.mine(hash, '0x0'); await q.tick();
    expect(status(q)).toBe('REVERTED'); expect(failing(await q.check(wallet))).toMatch(/revert/); await q.release(1); expect((await arm(q)).tx.nonce).toBe(hex(chain.roles.deployer.startNonce + 1));
  });
  it('opens step 3 only after the deployment check, and reports a later reorg through the nonces', async () => {
    const q = await make(); await deployCore(q); net.reads.coordinator = COORDINATOR;
    const a = await arm(q), hash = net.send(a.tx, 2); await q.sent('deploy-nft', a.armId, hash); net.mine(hash, '0x1', NFT); await q.tick(); expect(status(q, 1)).toBe('CONFIRMED'); expect(q.session.values.nft).toBe(NFT);
    const who = {account: creator, chainId: wallet.chainId}; expect(failing(await q.check(who))).toMatch(/Chờ kiểm contract/); expect(verified).toBe(0);
    await q.tick(); expect(verified).toBe(1); expect(failing(await q.check(who))).toBe('');
    net.nonces[deployer.toLowerCase()]--; expect(failing(await q.check(who))).toMatch(/Nonce của deployer/);
    expect(q.view().steps).toHaveLength(STEPS.length);
  });
});

describe('a stranger makes an open call first', () => {
  const ESCROW = address(6), PROJECT = word(0x77), at = (id: string) => STEPS.findIndex(x => x.id === id);
  /** A live session whose steps before `id` are signed and confirmed. */
  const upTo = async (id: string) => {
    const q = await make();
    STEPS.slice(0, at(id)).forEach((step, i) => {q.session.steps[i].status = 'CONFIRMED'; net.nonces[chain.roles[step.role].address.toLowerCase()]++;});
    q.session.verification = {status: 'OK'}; q.session.values = {helper: HELPER, registry: REGISTRY, coordinator: COORDINATOR, staking: STAKING, nft: NFT, projectId: PROJECT, escrow: ESCROW};
    Object.assign(net.reads, {projectState: 0, totalContributed: BigInt(demo.goal), isEnrolledEscrow: true, isIssued: false, tokenIdFor: 99n, ownerOf: creator, locked: true,
      getMilestone: {allocation: 0n, submissionDeadline: 0n, reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, criteriaHash: word(0), evidenceHash: word(0), evidenceURI: '', state: 3}});
    return q;
  };
  const nonce = (q: V2Queue) => q.expectedNonce('deployer');
  it('offers the four open calls only, and signs normally while nobody called them', async () => {
    expect(STEPS.filter(x => x.anyone).map(x => x.id)).toEqual(['contribute', 'activate-project', 'finalize-milestone', 'issue-credential']);
    const q = await upTo('activate-project'); await q.tick(); expect(status(q, 8)).toBe('PENDING'); expect((await arm(q)).tx.nonce).toBe(hex(nonce(q)));
  });
  /** Step 8 with `total` already in the Escrow. The deployer holds and has approved the full goal. */
  const funding = async (total: bigint) => {const q = await upTo('contribute'); Object.assign(net.reads, {totalContributed: total, allowance: BigInt(demo.goal), balanceOf: BigInt(demo.goal)}); return q;};
  const amount = (tx: WalletTransaction) => decodeFunctionData({abi: artifacts.MilestoneEscrow.abi, data: tx.data}).args![0];
  it('step 8: contributes the whole goal when nobody has contributed', async () => expect(amount((await arm(await funding(0n))).tx)).toBe(BigInt(demo.goal)));
  it('step 8: contributes only what is missing after a partial contribution by someone else', async () => {
    const q = await funding(4_000_001n); await q.tick(); expect(status(q, 7)).toBe('PENDING');
    const check = await q.check(wallet); expect(failing(check)).toBe(''); expect(check.args).toEqual([['requestedAmount', String(BigInt(demo.goal) - 4_000_001n)]]);
    expect(amount((await arm(q)).tx)).toBe(BigInt(demo.goal) - 4_000_001n);
  });
  it('step 8: moves on without a signature when someone else completed the funding', async () => {
    const q = await funding(BigInt(demo.goal)), before = nonce(q); const locked = await q.check(wallet); expect(locked.ok).toBe(false); expect(locked.tx).toBeUndefined(); expect(failing(locked)).toMatch(/đủ vốn/);
    await q.tick(); expect(q.session.steps[7]).toMatchObject({status: 'CONFIRMED', external: {}}); expect(nonce(q)).toBe(before); expect(q.currentIndex()).toBe(8);
  });
  it('step 8: a contribution that arrives between review and signature changes the amount, so the old one is not armed', async () => {
    const q = await funding(0n), seen = await q.check(wallet); net.reads.totalContributed = 1n; const r = await q.arm('contribute', wallet, seen.digest!);
    expect(r.armed).toBe(false); expect(status(q, 7)).toBe('PENDING'); if (!r.armed) expect(failing(r.check)).toMatch(/vừa đổi/);
  });
  it('step 8: locks while the two RPCs disagree on the amount already contributed', async () => {
    const q = await funding(0n), old = net.answer('eth_call', [{data: toFunctionSelector('totalContributed()')}]); net.reads.totalContributed = 5n;
    net.overrides.B = (m, params) => m === 'eth_call' && params[0].data === toFunctionSelector('totalContributed()') ? old : undefined; const r = await q.check(wallet);
    expect(r.ok).toBe(false); expect(failing(r)).toMatch(/totalContributed/);
  });
  it('step 8: our signed amount lost the race and reverted; after the release only the rest is offered', async () => {
    const q = await funding(0n), a = await arm(q), hash = net.send(a.tx, 8); await q.sent('contribute', a.armId, hash); net.reads.totalContributed = 3n; net.mine(hash, '0x0', null);
    await q.tick(); await q.tick(); expect(status(q, 7)).toBe('REVERTED'); expect((await q.check(wallet)).ok).toBe(false); await q.release(8);
    const again = await arm(q); expect(amount(again.tx)).toBe(BigInt(demo.goal) - 3n); expect(Number(again.tx.nonce)).toBe(Number(a.tx.nonce) + 1);
  });
  it('step 9: moves on without a signature and without counting a nonce, also after a restart', async () => {
    const q = await upTo('activate-project'), before = nonce(q); net.reads.projectState = 1;
    expect(failing(await q.check(wallet))).toMatch(/projectState = 1/); await q.tick();
    expect(q.session.steps[8]).toMatchObject({status: 'CONFIRMED', external: {blockNumber: net.head - chain.limits.confirmations}}); expect(q.session.steps[8].hash).toBeUndefined();
    expect(nonce(q)).toBe(before); expect(q.currentIndex()).toBe(9); expect(q.view().steps[8]).toMatchObject({external: true}); expect(nonce(await make())).toBe(before);
    expect(journal.at(-1)).toMatchObject({event: 'done-by-someone-else', step: 'activate-project'});
  });
  it('step 17: moves on', async () => {const q = await upTo('finalize-milestone'); net.reads.projectState = 3; await q.tick(); expect(q.currentIndex()).toBe(at('issue-credential'));});
  it('step 18: reads the token id from chain', async () => {
    const q = await upTo('issue-credential'); net.reads.projectState = 3; await q.tick(); expect(status(q, 17)).toBe('PENDING');
    net.reads.isIssued = true; await q.tick(); expect(status(q, 17)).toBe('CONFIRMED'); expect(q.session.values.tokenId).toBe('99');
  });
  it('step 18: stops when the token belongs to someone else', async () => {
    const q = await upTo('issue-credential'); Object.assign(net.reads, {projectState: 3, isIssued: true, ownerOf: deployer}); await q.tick();
    expect(q.session.halted).toMatch(/ownerOf/); expect(status(q, 17)).toBe('PENDING');
  });
  it('waits while only one RPC sees the result, or the common block differs', async () => {
    const q = await upTo('activate-project'), stale = net.answer('eth_call', [{data: toFunctionSelector('projectState()')}]); net.reads.projectState = 1;
    net.overrides.B = (m, params) => m === 'eth_call' && params[0].data === toFunctionSelector('projectState()') ? stale : undefined; await q.tick(); expect(status(q, 8)).toBe('PENDING');
    net.overrides.B = m => m === 'eth_getBlockByNumber' ? {hash: word(9)} : undefined; await q.tick(); expect(status(q, 8)).toBe('PENDING'); expect(q.session.steps[8].note).toMatch(/Người khác/);
    net.overrides = {}; await q.tick(); expect(status(q, 8)).toBe('CONFIRMED');
  });
  it('waits for confirmations', async () => {
    const q = await upTo('activate-project'), old = net.answer('eth_call', [{data: toFunctionSelector('projectState()')}]); net.reads.projectState = 1;
    net.overrides.A = net.overrides.B = (m, params) => m === 'eth_call' && params[1] !== 'latest' && params[0].data === toFunctionSelector('projectState()') ? old : undefined;
    await q.tick(); expect(status(q, 8)).toBe('PENDING'); expect(q.session.steps[8].note).toMatch(/xác nhận/);
  });
  it('our own call lost the race and reverted: the used nonce is counted once, no release needed', async () => {
    const q = await upTo('activate-project'), before = nonce(q), a = await arm(q), hash = net.send(a.tx, 9); await q.sent('activate-project', a.armId, hash);
    net.reads.projectState = 1; net.mine(hash, '0x0', null); await q.tick(); expect(status(q, 8)).toBe('REVERTED');
    await q.tick(); expect(status(q, 8)).toBe('CONFIRMED'); expect(q.session.steps[8].attempts.map(x => x.outcome)).toEqual(['REVERTED']); expect(nonce(q)).toBe(before + 1);
  });
  it('never skips a step the wallet may still send, and leaves an unexplained nonce to --reconcile', async () => {
    const q = await upTo('activate-project'), a = await arm(q); net.reads.projectState = 1; await q.tick(); expect(status(q, 8)).toBe('ARMED');
    await q.rejected('activate-project', a.armId, 4001); net.nonces[deployer.toLowerCase()]++; await q.tick(); expect(status(q, 8)).toBe('PENDING'); expect(q.session.steps[8].note).toMatch(/--reconcile/);
  });
});

describe('files behind a hash on chain', () => {
  const at = (id: string) => STEPS.findIndex(x => x.id === id);
  const upTo = async (id: string, mode: Mode = 'LIVE') => {
    const q = await make(mode);
    STEPS.slice(0, at(id)).forEach((step, i) => {q.session.steps[i].status = 'CONFIRMED'; net.nonces[chain.roles[step.role].address.toLowerCase()]++;});
    q.session.verification = {status: 'OK'}; q.session.values = {helper: HELPER, registry: REGISTRY, coordinator: COORDINATOR, staking: STAKING, nft: NFT, projectId: word(0x77), escrow: address(6), reviewId: word(0x88)};
    return q;
  };
  const signer = (id: string) => ({account: chain.roles[STEPS[at(id)].role].address, chainId: wallet.chainId});
  const files = {'create-project': 'metadata.json', 'submit-evidence': 'evidence.md', 'record-decision': 'rationale.md'};
  const row = (r: {checks: {ok: boolean; name: string; detail: string}[]}) => r.checks.find(c => c.name === 'File công khai trên IPFS');
  for (const [id, name] of Object.entries(files)) {
    it(`${id}: locks while ${name} cannot be downloaded or differs, and arms nothing`, async () => {
      const asked: string[] = []; deps.published = async n => {asked.push(n); throw Error('không tải được');};
      const q = await upTo(id), r = await q.check(signer(id));
      expect(asked).toEqual([name]); expect(row(r)).toMatchObject({ok: false, detail: 'không tải được'}); expect(r.ok).toBe(false); expect(r.tx).toBeUndefined();
      expect((await q.arm(id, signer(id), word(1))).armed).toBe(false); expect(status(q, at(id))).toBe('PENDING');
    });
  }
  it('asks again when arming, so a file that disappeared after the review locks the step', async () => {
    let calls = 0, there = true; deps.published = async () => {calls++; if (!there) throw Error('mất'); return 'ok';};
    const q = await upTo('create-project'), first = await q.check(signer('create-project')); expect(failing(first)).toBe(''); expect(calls).toBe(1);
    there = false; expect((await q.arm('create-project', signer('create-project'), first.digest!)).armed).toBe(false); expect(status(q, at('create-project'))).toBe('PENDING'); expect(calls).toBe(2);
    there = true; expect((await q.arm('create-project', signer('create-project'), first.digest!)).armed).toBe(true);
  });
  it('live mode without the check is locked; a rehearsal may leave it out', async () => {
    delete deps.published; expect(row(await (await upTo('create-project')).check(signer('create-project')))).toMatchObject({ok: false});
    net = new Chain(); disk = null; deps.rpcs = [net.provider('A'), net.provider('B')]; expect(row(await (await upTo('create-project', 'FORK')).check(signer('create-project')))).toBeUndefined();
  });
  it('asks for no file at the other steps', async () => {
    deps.published = async () => {throw Error('not needed');}; expect(failing(await (await make()).check(wallet))).toBe('');
  });
});
