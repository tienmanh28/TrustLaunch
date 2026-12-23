/** State machine of the v2 signing queue. It prepares, records and checks transactions; the wallet page sends them.
 *
 * One rule decides every branch: a step that may already have been sent is never offered for signature again.
 *   PENDING -> ARMED      written to disk BEFORE the page receives the transaction
 *   ARMED   -> SENT       hash reported by the page, or found on chain through the wallet nonce
 *   ARMED   -> PENDING    only if the wallet said "rejected" and both RPCs show an untouched nonce
 *   SENT    -> CONFIRMED  identical receipt on both RPCs, reviewed content, expected state
 *   SENT    -> REVERTED   queue locked
 *   PENDING, REVERTED -> CONFIRMED (external)  only for a call open to anyone, when both RPCs show that its result already exists
 * What a bad answer does:
 *   wait         missing data, a dead or lagging RPC, or two RPCs that disagree: nothing changes, the next tick asks again
 *   `review`     both RPCs agree on a state nobody expected: locked until recheck() finds the finalized chain in order
 *   `halted`     both RPCs agree that the transaction or an immutable link of our bytecode is wrong: locked for good
 * Leaving ARMED/SENT/REVERTED without chain evidence needs the Owner's command-line release. */
import {encodeFunctionData, type Address, type Hex} from 'viem';
import {contentDigest, coreLinks, decodeRead, eth, fees, GAS_FACTORS, hex, isComplete, meets, nftLinks, sameTransaction, scaleGas, STEPS, VERIFY_AFTER,
  type Artifacts, type ChainConfig, type ChainTransaction, type Demo, type Expectation, type Log, type Mode, type PlanContext, type Role, type Values, type WalletTransaction} from './v2Deploy';
import {RpcDown, RpcPair, type Rpc} from './v2Rpc';

export type {Rpc} from './v2Rpc';
export type StepStatus = 'PENDING' | 'ARMED' | 'SENT' | 'CONFIRMED' | 'REVERTED';
export type Receipt = {status: Hex; blockHash: Hex; blockNumber: Hex; gasUsed: Hex; effectiveGasPrice?: Hex; contractAddress?: string | null; transactionHash: Hex; logs: Log[]};
export type Armed = {armId: string; tx: WalletTransaction; at: number; block: number; gasEstimate: string; note?: string};
export type StepRecord = {id: string; status: StepStatus; armed?: Armed; hash?: Hex; note?: string;
  receipt?: {blockNumber: number; blockHash: Hex; gasUsed: string; effectiveGasPrice: string; contractAddress?: string | null};
  /** Someone else made this open call. No signature and no nonce of ours was used for it. */
  external?: {blockNumber: number; blockHash: Hex};
  attempts: {armed: Armed; hash?: Hex; outcome: 'REJECTED' | 'RELEASED' | 'REVERTED'}[]};
export type Verification = {status: 'WAITING' | 'OK' | 'FAILED'; detail?: string};
export type Session = {schemaVersion: 1; id: string; mode: Mode; chainId: number; createdAt: string; gitCommit: string; planDigest: Hex;
  startNonces: Record<Role, number>; startBlock: number; values: Values; steps: StepRecord[]; verification: Verification; halted?: string; review?: {step: string; reason: string; at: string}};
export type Store = {load: () => Session | null; save: (s: Session) => void; journal: (entry: Record<string, unknown>) => void};
export type Wallet = {account?: string; chainId?: string};
export type Check = {name: string; ok: boolean; detail: string};
export type CheckResult = {step: string | null; ok: boolean; checks: Check[]; tx?: WalletTransaction; digest?: Hex; args?: [string, string][];
  gasEstimate?: string; gasLimit?: string; gasFactor?: string; maxCostWei?: string; maxCostEth?: string; block?: number};
/** Steps that write the hash of a file on chain for good. The file must be public before the signature. */
const PUBLIC_FILES = {'create-project': 'metadata.json', 'submit-evidence': 'evidence.md', 'record-decision': 'rationale.md'} as const;
export type PublicFile = typeof PUBLIC_FILES[keyof typeof PUBLIC_FILES];
export type QueueDeps = {mode: Mode; chainId: number; chain: ChainConfig; artifacts: Artifacts; demo: Demo;
  /** Approved providers in order of preference, at least two. */
  rpcs: Rpc[]; store: Store; planDigest: Hex; gitCommit: string;
  verify: (s: Session, rpcs: Rpc[]) => Promise<Verification>;
  /** Downloads the file by CID from public gateways and compares it with the reviewed bytes; throws when it is missing or different. Required in live mode. */
  published?: (name: PublicFile) => Promise<string>; now?: () => number; newId?: () => string};
const ROLES: Role[] = ['deployer', 'creator', 'reviewer'];
const message = (cause: unknown) => cause instanceof Error ? cause.message : String(cause);
const num = (v: Hex | string) => Number(BigInt(v));
/** What two RPCs say about a list of expected values. */
type Verdict = {kind: 'ok' | 'differ' | 'state' | 'bytecode'; detail: string};
const rpcPair = (d: QueueDeps) => new RpcPair(d.rpcs, e => d.store.journal({at: new Date((d.now ?? Date.now)()).toISOString(), event: 'rpc-replaced', ...e}));

export class V2Queue {
  session: Session;
  private lock: Promise<unknown> = Promise.resolve();
  private now: () => number;
  private constructor(private d: QueueDeps, session: Session, private rpc: RpcPair) {
    this.now = d.now ?? Date.now;
    this.session = session;
  }

  /** Resume the recorded session, or start one. A live session starts only at the reviewed nonces: a lost state file must not
   * turn into a second deployment. */
  static async open(d: QueueDeps): Promise<V2Queue> {
    const rpc = rpcPair(d);
    const old = d.store.load();
    if (old) {
      if (old.schemaVersion !== 1 || old.mode !== d.mode || old.chainId !== d.chainId) throw Error('File trạng thái thuộc chế độ hoặc chain khác. DỪNG');
      if (old.planDigest !== d.planDigest) throw Error('Bytecode, cấu hình chain hoặc nội dung demo đã đổi so với phiên đang dở. DỪNG');
      if (old.steps.map(s => s.id).join() !== STEPS.map(s => s.id).join()) throw Error('Danh sách bước đã đổi so với phiên đang dở. DỪNG');
      return new V2Queue(d, old, rpc);
    }
    const startNonces = {} as Record<Role, number>;
    let startBlock = 0;
    await rpc.run(async () => {for (const r of ROLES) {
      const {address, startNonce} = d.chain.roles[r];
      const seen = (await Promise.all(['latest', 'pending'].map(tag => rpc.both<Hex>('eth_getTransactionCount', [address, tag])))).flat().map(num);
      if (seen.some(n => n !== seen[0])) throw Error(`Nonce của ${r} không thống nhất giữa hai RPC hoặc đang có giao dịch chờ: ${seen.join(', ')}. DỪNG`);
      if (d.mode === 'LIVE' && seen[0] !== startNonce) throw Error(`Nonce của ${r} là ${seen[0]}, đã duyệt ${startNonce}. Có thể phiên trước đã gửi giao dịch và file trạng thái bị mất. DỪNG`);
      startNonces[r] = seen[0];
    }
    startBlock = Math.min(...(await rpc.both<Hex>('eth_blockNumber')).map(num));});
    const session: Session = {schemaVersion: 1, id: (d.newId ?? (() => crypto.randomUUID()))(), mode: d.mode, chainId: d.chainId, createdAt: new Date((d.now ?? Date.now)()).toISOString(),
      gitCommit: d.gitCommit, planDigest: d.planDigest, startNonces, startBlock, values: {}, steps: STEPS.map(s => ({id: s.id, status: 'PENDING', attempts: []})), verification: {status: 'WAITING'}};
    d.store.save(session);
    d.store.journal({event: 'session-created', id: session.id, startNonces});
    return new V2Queue(d, session, rpc);
  }

  // ---- helpers ----------------------------------------------------------------------------------------------
  private exclusive<T>(work: () => Promise<T>): Promise<T> {
    const run = this.lock.then(work, work);
    this.lock = run.catch(() => undefined);
    return run;
  }
  private save(entry: Record<string, unknown>) {
    this.d.store.save(this.session); // state first: the journal is only a history
    this.d.store.journal({at: new Date(this.now()).toISOString(), ...entry});
  }
  private halt(reason: string) {this.session.halted = reason; this.save({event: 'halted', reason});}
  private hold(record: StepRecord, reason: string) {this.session.review = {step: record.id, reason, at: new Date(this.now()).toISOString()}; this.save({event: 'review', step: record.id, reason});}
  currentIndex() {return this.session.steps.findIndex(s => s.status !== 'CONFIRMED');}
  private current() {const i = this.currentIndex(); return i < 0 ? null : {definition: STEPS[i], record: this.session.steps[i], n: i + 1};}
  private address(r: Role): Address {return this.d.chain.roles[r].address;}
  expectedNonce(r: Role): number {
    return STEPS.reduce((n, step, i) => {
      const record = this.session.steps[i];
      return step.role !== r ? n : n + (record.status === 'CONFIRMED' && !record.external || record.status === 'REVERTED' ? 1 : 0) + record.attempts.filter(a => a.outcome === 'REVERTED').length;
    }, this.session.startNonces[r]);
  }
  private context(timestamp: number): PlanContext {return {chain: this.d.chain, artifacts: this.d.artifacts, demo: this.d.demo, values: this.session.values, timestamp};}
  private both<T>(method: string, params: unknown[] = []): Promise<T[]> {return this.rpc.both<T>(method, params);}
  private async nonces(r: Role) {
    const [latest, pending] = await Promise.all(['latest', 'pending'].map(tag => this.both<Hex>('eth_getTransactionCount', [this.address(r), tag])));
    return this.rpc.active().map((rpc, i) => ({rpc: rpc.name, latest: num(latest[i]), pending: num(pending[i])}));
  }
  private async untouched(r: Role) {
    const expected = this.expectedNonce(r), seen = await this.nonces(r);
    return {expected, seen, ok: seen.every(o => o.latest === expected && o.pending === expected)};
  }
  private async readBoth(e: Expectation, block: string): Promise<string[]> {
    const data = encodeFunctionData({abi: this.d.artifacts[e.contract].abi, functionName: e.fn, args: e.args ?? []});
    return (await this.both<Hex>('eth_call', [{to: e.to, data}, block])).map(raw => decodeRead(this.d.artifacts, e, raw));
  }
  private async mismatches(list: Expectation[], block: string): Promise<string[]> {
    const rows = await Promise.all(list.map(async e => {
      const values = await this.readBoth(e, block);
      return values.flatMap((actual, i) => meets(e, actual) ? [] : [`${this.rpc.active()[i].name}: ${e.label} = ${actual}, cần ${e.min ? 'ít nhất ' : ''}${e.expected}`]);
    }));
    return rows.flat();
  }
  /** The same comparison, but it separates "the RPCs disagree" from "both say so". */
  private async assess(list: Expectation[], block: string): Promise<Verdict> {
    const rows = await Promise.all(list.map(async e => ({e, seen: await this.readBoth(e, block)}))), bad = rows.filter(({e, seen}) => !seen.every(v => meets(e, v)));
    const detail = bad.map(({e, seen}) => `${e.label} = ${[...new Set(seen)].join(' và ')}, cần ${e.min ? 'ít nhất ' : ''}${e.expected}`).join('; ');
    return {detail, kind: !bad.length ? 'ok' : bad.some(({seen}) => seen[0] !== seen[1]) ? 'differ' : bad.some(({e}) => e.fixed) ? 'bytecode' : 'state'};
  }
  /** Acts on a verdict: true when the step may go on. */
  private accept(record: StepRecord, what: string, v: Verdict): boolean {
    if (v.kind === 'ok') return true;
    if (v.kind === 'differ') this.note(record, `Hai RPC trả trạng thái khác nhau, chờ thống nhất: ${v.detail}`);
    else if (v.kind === 'bytecode') this.halt(`Bước ${record.id} ${what} nhưng trạng thái sai ở phần không đổi được của contract: ${v.detail}`);
    else this.hold(record, `Bước ${record.id} ${what} nhưng trạng thái khác dự kiến: ${v.detail}`);
    return false;
  }
  private learned(step: (typeof STEPS)[number], c: PlanContext, receipts: Receipt[]): Values {
    const [a, b] = receipts.map(r => step.learn?.(c, r) ?? {});
    if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`Bước ${step.id}: hai RPC trả event khác nhau, chờ thống nhất`);
    return a;
  }

  // ---- preflight --------------------------------------------------------------------------------------------
  /** Everything that must hold right before a signature. Any failure locks the button and says why. */
  check(wallet: Wallet): Promise<CheckResult> {return this.exclusive(() => this.inspect(wallet));}
  private inspect(wallet: Wallet) {return this.rpc.run(last => this.inspectOnce(wallet, last));}
  private async inspectOnce(wallet: Wallet, last: boolean): Promise<CheckResult> {
    const now = this.current();
    if (!now) return {step: null, ok: false, checks: [{name: 'Hàng đợi', ok: false, detail: 'Mọi bước đã xong'}]};
    const {definition: step, record} = now, checks: Check[] = [];
    const add = async (name: string, work: () => Promise<string> | string) => {
      try {checks.push({name, ok: true, detail: await work()}); return true;}
      catch (cause) {if (cause instanceof RpcDown && !last) throw cause; checks.push({name, ok: false, detail: message(cause)}); return false;}
    };
    const result = (extra: Partial<CheckResult> = {}): CheckResult => ({step: step.id, ok: checks.every(c => c.ok), checks, ...extra});

    await add('Hàng đợi', () => {
      if (this.session.halted) throw Error(`ĐÃ DỪNG: ${this.session.halted}`);
      if (this.session.review) throw Error(`CẦN KIỂM: ${this.session.review.reason}. Không ký; dừng server, đợi ít nhất 20 phút rồi chạy lại lệnh mở trang kèm --recheck.`);
      if (record.status === 'REVERTED') throw Error('Giao dịch của bước này đã revert. Xem nguyên nhân trước khi mở khoá bằng dòng lệnh.');
      if (record.status !== 'PENDING') throw Error(record.status === 'SENT' ? 'Giao dịch đã gửi, đang chờ kết quả.' : 'Bước này có thể đã được gửi. Không ký lại.');
      if (this.currentIndex() > STEPS.findIndex(s => s.id === VERIFY_AFTER) && this.session.verification.status !== 'OK')
        throw Error(`Chờ kiểm contract sau deploy: ${this.session.verification.detail ?? this.session.verification.status}`);
      return `Bước ${now.n}: ${step.title}`;
    });
    const from = this.address(step.role);
    await add('Ví đang chọn', () => {
      if (wallet.account?.toLowerCase() !== from.toLowerCase()) throw Error(`Ví đang chọn là ${wallet.account || '(chưa kết nối)'}; bước này cần ${step.role} ${from}`);
      return `${step.role} ${from}`;
    });
    await add('Chain của ví', () => {
      if (!wallet.chainId || !/^0x[0-9a-f]+$/i.test(wallet.chainId) || num(wallet.chainId) !== this.d.chainId) throw Error(`Ví đang ở chain ${wallet.chainId || '(không rõ)'}; cần ${this.d.chainId}`);
      return String(this.d.chainId);
    });
    if (!checks.every(c => c.ok)) return result();

    const file = (PUBLIC_FILES as Record<string, PublicFile | undefined>)[step.id];
    if (file && (this.d.published || this.d.mode === 'LIVE')) {
      const found = await add('File công khai trên IPFS', () => {
        if (!this.d.published) throw Error('Chưa cấu hình phần kiểm file công khai. DỪNG');
        return this.d.published(file);
      });
      if (!found) return result();
    }
    const limits = this.d.chain.limits;
    const online = await add('Hai RPC đúng chain', async () => {
      const ids = await this.both<Hex>('eth_chainId');
      if (ids.some(id => num(id) !== this.d.chainId)) throw Error(`Chain id: ${ids.join(', ')}`);
      return this.rpc.active().map(r => r.name).join(', ');
    });
    if (!online) return result();
    let block = 0, timestamp = 0, baseFee = 0n, blockGasLimit = 0n;
    const aligned = await add('Hai RPC cùng một chain lịch sử', async () => {
      const heads = (await this.both<Hex>('eth_blockNumber')).map(num);
      if (Math.abs(heads[0] - heads[1]) > limits.maxHeadLagBlocks) throw Error(`Hai RPC lệch nhau: block ${heads.join(' và ')}`);
      const common = await this.both<{hash: Hex; timestamp: Hex; baseFeePerGas: Hex; gasLimit: Hex} | null>('eth_getBlockByNumber', [hex(Math.min(...heads)), false]);
      if (common.some(b => !b)) throw Error('Một RPC chưa có block chung');
      const [a, b] = common as NonNullable<(typeof common)[0]>[];
      if (a.hash !== b.hash || a.baseFeePerGas !== b.baseFeePerGas) throw Error(`Hai RPC trả block ${Math.min(...heads)} khác nhau`);
      block = Math.min(...heads); timestamp = num(a.timestamp); baseFee = BigInt(a.baseFeePerGas); blockGasLimit = BigInt(a.gasLimit);
      const age = Math.round(this.now() / 1000) - timestamp;
      if (Math.abs(age) > limits.maxHeadAgeSeconds) throw Error(`Block chung cách hiện tại ${age} giây; RPC bị trễ hoặc đồng hồ máy sai`);
      return `block ${block}`;
    });
    if (!aligned) return result();
    // Every role, not only the signer: a reorg of an earlier step shows up as a lower nonce.
    await add('Nonce của ba ví', async () => {
      const lines = await Promise.all(ROLES.map(async r => {
        const u = await this.untouched(r);
        if (!u.ok) throw Error(`Nonce của ${r} cần ${u.expected}, thấy ${u.seen.map(o => `${o.rpc} latest ${o.latest} pending ${o.pending}`).join('; ')}`);
        return `${r} ${u.expected}`;
      }));
      return lines.join(', ');
    });
    // A delegated wallet runs the delegate's code. Any change since the review (a new, other or removed delegation) locks every signature.
    await add('Uỷ quyền EIP-7702 của ba ví', async () => {
      for (const r of ROLES) for (const [i, code] of (await this.both<Hex>('eth_getCode', [this.address(r), 'latest'])).entries())
        if (code.toLowerCase() !== this.d.chain.roles[r].code.toLowerCase()) throw Error(`${this.rpc.active()[i].name}: code của ${r} là ${code.slice(0, 60)}, đã duyệt ${this.d.chain.roles[r].code}. Không ký, báo Claude.`);
      return ROLES.map(r => `${r} ${this.d.chain.roles[r].code === '0x' ? 'không có' : `→ 0x${this.d.chain.roles[r].code.slice(8)}`}`).join(', ');
    });
    const c = this.context(timestamp);
    let built: ReturnType<typeof step.build> | undefined;
    await add('Trạng thái mong đợi', async () => {
      for (const e of step.observe?.(c) ?? []) {
        const [a, b] = await this.readBoth(e, 'latest');
        if (a !== b) throw Error(`Hai RPC trả ${e.label} khác nhau: ${a} và ${b}`);
        c.observed = {...c.observed, [e.fn]: a};
      }
      built = step.build(c);
      if (built.to) for (const [i, code] of (await this.both<Hex>('eth_getCode', [built.to, 'latest'])).entries()) if (code === '0x') throw Error(`${this.rpc.active()[i].name}: ${built.to} không có code`);
      const wrong = await this.mismatches(step.before?.(c) ?? [], 'latest');
      if (wrong.length) throw Error(wrong.join('; '));
      return `${(step.before?.(c) ?? []).length} điều kiện đúng trên cả hai RPC`;
    });
    if (!built || !checks.every(k => k.ok)) return result();
    const request = {from, ...(built.to ? {to: built.to} : {}), data: built.data, value: '0x0'};
    const partial = {digest: contentDigest(from, built.to, built.data), args: built.args, block};
    let gas = 0n, estimate = 0n, factor = '';
    const simulated = await add('Mô phỏng trên hai RPC', async () => {
      const estimates = (await this.both<Hex>('eth_estimateGas', [request])).map(BigInt);
      estimate = estimates.reduce((a, b) => a > b ? a : b);
      const failures: string[] = [];
      for (const f of GAS_FACTORS) {
        const candidate = scaleGas(estimate, f);
        if (candidate > blockGasLimit) throw Error(`Gas limit ${candidate} vượt gas limit của block ${blockGasLimit}`);
        const limited = {...request, gas: hex(candidate)};
        try {
          await Promise.all([this.both('eth_call', [limited, 'latest']), this.both('eth_estimateGas', [limited])]);
          gas = candidate; factor = `${Number(f[0]) / Number(f[1])}`;
          return `ước lượng ${estimates.join(' và ')}; gas limit ${gas} (× ${factor})`;
        } catch (cause) {if (cause instanceof RpcDown) throw cause; failures.push(`gas ${candidate}: ${message(cause)}`);}
      }
      throw Error(failures.join('; '));
    });
    if (!simulated) return result(partial);
    let tx: WalletTransaction | undefined, cost = 0n;
    await add('Phí và số dư', async () => {
      const fee = fees(baseFee, (await this.both<Hex>('eth_maxPriorityFeePerGas')).map(BigInt), limits);
      cost = gas * fee.maxFeePerGas;
      const balances = (await this.both<Hex>('eth_getBalance', [from, 'latest'])).map(BigInt), lowest = balances.reduce((a, b) => a < b ? a : b);
      if (lowest < 3n * cost) throw Error(`Số dư ${eth(lowest)} ETH thấp hơn 3 lần chi phí tối đa ${eth(cost)} ETH`);
      tx = {type: '0x2', chainId: hex(this.d.chainId), from, ...(built!.to ? {to: built!.to} : {}), nonce: hex(this.expectedNonce(step.role)), gas: hex(gas),
        maxFeePerGas: hex(fee.maxFeePerGas), maxPriorityFeePerGas: hex(fee.maxPriorityFeePerGas), value: '0x0', data: built!.data};
      return `tối đa ${eth(cost)} ETH; số dư ${eth(lowest)} ETH`;
    });
    return result({...partial, tx, gasEstimate: String(estimate), gasLimit: String(gas), gasFactor: factor, maxCostWei: String(cost), maxCostEth: eth(cost)});
  }

  // ---- transitions requested by the page --------------------------------------------------------------------
  /** Re-check, write ARMED to disk, and only then hand out the transaction. */
  arm(stepId: string, wallet: Wallet, digest: string) {
    return this.exclusive(async () => {
      const now = this.current();
      if (!now || now.definition.id !== stepId) throw Error('Trang đang hiện một bước cũ. Tải lại trang.');
      const check = await this.inspect(wallet);
      if (!check.ok || !check.tx) return {armed: false as const, check};
      if (check.digest !== digest) return {armed: false as const, check: {...check, ok: false, checks: [...check.checks, {name: 'Nội dung', ok: false, detail: 'Tham số vừa đổi so với bản đang hiện. Xem lại rồi bấm lần nữa.'}]}};
      const armed: Armed = {armId: (this.d.newId ?? (() => crypto.randomUUID()))(), tx: check.tx, at: this.now(), block: check.block!, gasEstimate: check.gasEstimate!};
      now.record.armed = armed; now.record.status = 'ARMED'; delete now.record.note; delete now.record.hash;
      this.save({event: 'armed', step: stepId, armId: armed.armId, nonce: num(armed.tx.nonce), digest});
      return {armed: true as const, armId: armed.armId, tx: armed.tx, check};
    });
  }
  private armedStep(stepId: string, armId: string) {
    const record = this.session.steps.find(s => s.id === stepId);
    if (!record?.armed || record.armed.armId !== armId) throw Error('Không khớp với lần chuẩn bị giao dịch đang ghi');
    return record;
  }
  sent(stepId: string, armId: string, hash: string) {
    return this.exclusive(async () => {
      if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Hash giao dịch không hợp lệ');
      const record = this.armedStep(stepId, armId), value = hash.toLowerCase() as Hex;
      if (record.status === 'ARMED') {
        record.hash = value; record.status = 'SENT'; delete record.note;
        this.save({event: 'sent', step: stepId, armId, hash: value});
      } else if (record.hash !== value) this.d.store.journal({event: 'other-hash-reported', step: stepId, armId, hash: value, recorded: record.hash});
      return record.status;
    });
  }
  /** `code` 4001 is the wallet's "user rejected"; "not-requested" means the page stopped before asking the wallet. */
  rejected(stepId: string, armId: string, code: unknown) {
    return this.exclusive(async () => {
      const record = this.armedStep(stepId, armId);
      if (record.status !== 'ARMED') return record.status;
      if (code !== 4001 && code !== 'not-requested') throw Error('Mã từ chối không hợp lệ');
      const step = STEPS.find(s => s.id === stepId)!;
      const u = await this.rpc.run(() => this.untouched(step.role));
      if (!u.ok) {record.note = 'Ví báo từ chối nhưng nonce đã thay đổi; đang tìm giao dịch trên chain.'; this.save({event: 'rejected-but-nonce-moved', step: stepId, armId, seen: u.seen}); return record.status;}
      this.reset(record, 'REJECTED'); this.save({event: 'rejected', step: stepId, armId, code});
      return record.status;
    });
  }
  /** Any other wallet error: the transaction may exist. Stay locked; tick() looks for it on chain. */
  unknown(stepId: string, armId: string, detail: string) {
    return this.exclusive(async () => {
      const record = this.armedStep(stepId, armId);
      if (record.status === 'ARMED') {record.note = `Ví báo lỗi không rõ kết quả: ${detail.slice(0, 300)}`; this.save({event: 'wallet-error', step: stepId, armId, detail: detail.slice(0, 1000)});}
      return record.status;
    });
  }
  private reset(record: StepRecord, outcome: 'REJECTED' | 'RELEASED' | 'REVERTED') {
    record.attempts.push({armed: record.armed!, hash: record.hash, outcome});
    record.status = 'PENDING'; delete record.armed; delete record.hash; delete record.note; delete record.receipt;
  }

  // ---- reconciliation with the chain ------------------------------------------------------------------------
  /** Safe to call at any time, including right after a crash. It only reads the chain and moves forward on evidence. */
  tick() {
    return this.exclusive(() => this.rpc.run(async () => {
      const now = this.current();
      if (this.session.halted || this.session.review) return;
      if (now && now.definition.id !== VERIFY_AFTER && this.session.verification.status !== 'OK' && this.currentIndex() === STEPS.findIndex(s => s.id === VERIFY_AFTER) + 1) {
        const v = await this.d.verify(this.session, this.rpc.active());
        if (v.status !== this.session.verification.status || v.detail !== this.session.verification.detail) {this.session.verification = v; this.save({event: 'verification', ...v});}
        return;
      }
      if (!now) return;
      if (now.record.status === 'ARMED') await this.resolveByNonce(now.definition.role, now.record);
      else if (now.record.status === 'SENT') await this.resolveSent(now.definition, now.record);
      else await this.acceptExternal(now.definition, now.record);
    }));
  }
  /** An unsigned (or reverted) step whose call is open to anyone: if its result is already on chain, signing would only revert, so
   * move on. Needs the same block, `confirmations` deep, on both RPCs, and a wallet nonce that proves our own attempt is not the cause. */
  private async acceptExternal(step: (typeof STEPS)[number], record: StepRecord) {
    if (!step.anyone) return;
    const c = this.context(0);
    if ((await this.mismatches(step.anyone.reached(c), 'latest')).length) return;
    if (!(await this.untouched(step.role)).ok) return this.note(record, 'Trạng thái đã đạt nhưng nonce của ví ký khác dự kiến. Chạy lại server với --reconcile.');
    const block = Math.min(...(await this.both<Hex>('eth_blockNumber')).map(num)) - this.d.chain.limits.confirmations, tag = hex(block);
    const [a, b] = await this.both<{hash: Hex} | null>('eth_getBlockByNumber', [tag, false]);
    if (!a || !b || a.hash !== b.hash || (await this.mismatches(step.anyone.reached(c), tag)).length)
      return this.note(record, `Người khác đã gọi hàm này. Không ký; chờ ${this.d.chain.limits.confirmations} xác nhận.`);
    const values = {...this.session.values};
    if (step.anyone.value) {
      const {key, read} = step.anyone.value(c), seen = await this.readBoth(read, tag);
      if (seen[0] !== seen[1]) return this.note(record, `Hai RPC trả ${read.label} khác nhau, chờ thống nhất.`);
      values[key] = seen[0];
    }
    if (!this.accept(record, 'đã được người khác gọi', await this.assess(step.after?.({...c, values}) ?? [], tag))) return;
    if (record.status === 'REVERTED') this.reset(record, 'REVERTED');
    this.session.values = values; record.status = 'CONFIRMED'; record.external = {blockNumber: block, blockHash: a.hash}; delete record.note;
    this.save({event: 'done-by-someone-else', step: record.id, block, blockHash: a.hash, values});
  }
  private note(record: StepRecord, text: string) {if (record.note !== text) {record.note = text; this.d.store.save(this.session);}}
  /** The wallet nonce moved on both RPCs: exactly one mined transaction used it. Find it and compare it with what was armed. */
  private async resolveByNonce(r: Role, record: StepRecord) {
    const nonce = num(record.armed!.tx.nonce), seen = await this.nonces(r);
    if (!seen.every(o => o.latest > nonce)) {
      if (record.status === 'ARMED') this.note(record, seen.some(o => o.latest > nonce || o.pending > nonce) ? 'Có giao dịch của ví này đang chờ vào block. Đợi, không ký lại.'
        : 'Đã đưa giao dịch cho ví nhưng chưa biết ví có gửi hay không. Đợi, không ký lại.');
      return;
    }
    const same = [record.armed!, ...record.attempts.map(a => a.armed)].filter(a => num(a.tx.nonce) === nonce); // a released attempt may still be mined
    const from = Math.min(...same.map(a => a.block));
    let hash: Hex;
    try {hash = await this.findByNonce(this.address(r), nonce, from);} catch (cause) {this.note(record, `Nonce ${nonce} đã được dùng nhưng chưa tìm được giao dịch: ${message(cause)}`); return;}
    if (hash === record.hash) return;
    const found = (await this.both<ChainTransaction | null>('eth_getTransactionByHash', [hash]));
    if (!found.every(isComplete)) {this.note(record, `Tìm thấy ${hash} nhưng chưa có đủ trên cả hai RPC`); return;}
    const armed = same.find(a => found.every(t => sameTransaction(a.tx, t!) === null));
    if (!armed) { // stops for good, so ask for the same proof as a success: both RPCs agree, and the block is `confirmations` deep
      const [a, b] = await this.both<Receipt | null>('eth_getTransactionReceipt', [hash]), heads = (await this.both<Hex>('eth_blockNumber')).map(num);
      if (!a || !b || a.blockHash !== b.blockHash || Math.min(...heads) - num(a.blockNumber) < this.d.chain.limits.confirmations
        || found.some(t => t!.from!.toLowerCase() !== this.address(r).toLowerCase() || num(t!.nonce!) !== nonce || same.some(x => sameTransaction(x.tx, t!) === null)))
        return this.note(record, `Nonce ${nonce} đã được giao dịch ${hash} dùng; chờ hai RPC thống nhất và đủ xác nhận.`);
      return this.halt(`Nonce ${nonce} của ${r} đã bị giao dịch khác dùng: ${hash} (${sameTransaction(record.armed!.tx, found[0]!)})`);
    }
    record.armed = armed; record.hash = hash; record.status = 'SENT'; delete record.note;
    this.save({event: 'recovered-by-nonce', step: record.id, nonce, hash});
  }
  /** Some public RPCs keep no old state, so ask them in turn. The caller compares the result on both. */
  private async findByNonce(address: Address, nonce: number, from: number): Promise<Hex> {
    const failures: string[] = [];
    for (const rpc of this.rpc.all()) try {return await this.searchNonce(rpc, address, nonce, from);} catch (cause) {failures.push(`${rpc.name}: ${message(cause)}`);}
    throw Error(failures.join('; '));
  }
  private async searchNonce(rpc: Rpc, address: Address, nonce: number, from: number): Promise<Hex> {
    let lo = Math.max(0, from), hi = num(await rpc.call<Hex>('eth_blockNumber'));
    const used = async (b: number) => num(await rpc.call<Hex>('eth_getTransactionCount', [address, hex(b)])) > nonce;
    if (!await used(hi) || await used(lo)) throw Error('nonce không nằm trong khoảng block đã ghi');
    while (hi - lo > 1) {const mid = (lo + hi) >> 1; if (await used(mid)) hi = mid; else lo = mid;}
    const block = await rpc.call<{transactions: ChainTransaction[]} | null>('eth_getBlockByNumber', [hex(hi), true]);
    const match = block?.transactions.find(t => t.from?.toLowerCase() === address.toLowerCase() && num(t.nonce!) === nonce);
    if (!match?.hash) throw Error(`block ${hi} không có giao dịch với nonce ${nonce}`);
    return match.hash.toLowerCase() as Hex;
  }
  private setReceipt(record: StepRecord, a: Receipt) {
    record.receipt = {blockNumber: num(a.blockNumber), blockHash: a.blockHash, gasUsed: String(BigInt(a.gasUsed)), effectiveGasPrice: String(BigInt(a.effectiveGasPrice ?? 0)), contractAddress: a.contractAddress};
  }
  private async resolveSent(step: (typeof STEPS)[number], record: StepRecord) {
    const hash = record.hash!;
    const [txs, receipts, heads] = await Promise.all([this.both<ChainTransaction | null>('eth_getTransactionByHash', [hash]), this.both<Receipt | null>('eth_getTransactionReceipt', [hash]), this.both<Hex>('eth_blockNumber')]);
    // Any local program can post a hash to this server. One that both RPCs give to another wallet, or to a nonce used before this step was
    // prepared, says nothing about our transaction: forget it and look for ours by nonce. The step stays locked.
    const armed = record.armed!.tx;
    if (txs.every(t => isComplete(t) && (t.from!.toLowerCase() !== armed.from.toLowerCase() || num(t.nonce!) < num(armed.nonce)))) {
      delete record.hash; record.status = 'ARMED'; record.note = 'Hash được báo không phải giao dịch của bước này. Đang tìm giao dịch thật theo nonce, không ký lại.';
      this.save({event: 'foreign-hash-dropped', step: record.id, hash}); return;
    }
    if (receipts.every(r => !r)) {
      // Sped up or cancelled in the wallet: the nonce is consumed by another hash.
      const nonce = num(record.armed!.tx.nonce), seen = await this.nonces(step.role);
      if (seen.every(o => o.latest > nonce)) await this.resolveByNonce(step.role, record);
      else this.note(record, txs.some(Boolean) ? 'Đã gửi, đang chờ vào block.' : 'Đã có hash nhưng chưa RPC nào thấy giao dịch. Đợi, không ký lại.');
      return;
    }
    if (receipts.some(r => !r) || !txs.every(isComplete)) {this.note(record, 'Mới có kết quả trên một RPC, chờ RPC còn lại.'); return;}
    const [a, b] = receipts as Receipt[];
    if (a.blockHash !== b.blockHash || a.status !== b.status || !['0x0', '0x1'].includes(a.status) || (a.contractAddress ?? '').toLowerCase() !== (b.contractAddress ?? '').toLowerCase()) {this.note(record, 'Hai RPC trả kết quả khác nhau, chờ thống nhất.'); return;}
    const different = txs.map(t => sameTransaction(armed, t!));
    if (different.every(Boolean)) return this.halt(`Giao dịch ${hash} khác nội dung đã duyệt: ${different[0]}`);
    if (different.some(Boolean)) {this.note(record, 'Hai RPC trả nội dung giao dịch khác nhau, chờ thống nhất.'); return;}
    const block = num(a.blockNumber), depth = Math.min(...heads.map(num)) - block, wanted = this.d.chain.limits.confirmations;
    if (depth < wanted) {this.note(record, `Đã vào block ${block}, chờ ${wanted} xác nhận (đang có ${Math.max(0, depth)}).`); return;}
    this.setReceipt(record, a);
    if (a.status !== '0x1') {record.status = 'REVERTED'; record.note = `Giao dịch đã vào block ${block} nhưng revert. Tìm nguyên nhân trước; sau đó mới mở khoá bằng --release ${this.session.steps.indexOf(record) + 1} --i-checked-wallet-activity.`; this.save({event: 'reverted', step: record.id, hash}); return;}
    const values = {...this.session.values, ...this.learned(step, this.context(0), [a, b])}, after = step.after?.({...this.context(0), values}) ?? [];
    // Prefer the state of that very block. An RPC may not have it (pruned, or a node behind the one that gave the receipt). Then ask for the
    // newest block both reported, by number: it is later than the receipt, and a node that lacks it fails instead of answering from an older one.
    const verdict = await this.assess(after, a.blockNumber).catch(cause => {if (cause instanceof RpcDown) throw cause; return this.assess(after, hex(Math.min(...heads.map(num))));});
    if (!this.accept(record, 'thành công', verdict)) return;
    this.session.values = values; record.status = 'CONFIRMED'; delete record.note;
    this.save({event: 'confirmed', step: record.id, hash, block, values});
  }

  // ---- Owner's command-line release ---------------------------------------------------------------------------
  /** The only way out of ARMED/SENT without chain evidence, and out of REVERTED. The new attempt reuses the same nonce when the old
   * one was not consumed, so at most one of the two can ever be mined. */
  release(n: number) {
    return this.exclusive(() => this.rpc.run(async () => {
      const now = this.current();
      if (!now || now.n !== n) throw Error(`Bước đang chờ là ${now?.n ?? '(không còn)'}, không phải ${n}`);
      if (this.session.halted) throw Error(`Phiên đã dừng: ${this.session.halted}`);
      if (this.session.review) throw Error('Phiên đang CẦN KIỂM. Dùng --recheck.');
      const {record, definition} = now;
      if (record.status === 'PENDING') throw Error('Bước này không bị khoá');
      const u = await this.untouched(definition.role);
      if (!u.ok) throw Error(`Nonce chưa ở mức ${u.expected} trên cả hai RPC: ${u.seen.map(o => `${o.rpc} latest ${o.latest} pending ${o.pending}`).join('; ')}`);
      if (record.status !== 'REVERTED') {
        const waited = Math.floor((this.now() - record.armed!.at) / 1000), wanted = this.d.chain.limits.releaseAfterSeconds;
        if (waited < wanted) throw Error(`Mới qua ${waited} giây từ lúc chuẩn bị giao dịch; cần ${wanted} giây`);
        if (record.hash && (await this.both<ChainTransaction | null>('eth_getTransactionByHash', [record.hash])).some(Boolean)) throw Error(`RPC vẫn thấy giao dịch ${record.hash}`);
      }
      this.reset(record, record.status === 'REVERTED' ? 'REVERTED' : 'RELEASED');
      this.save({event: 'released-by-owner', step: record.id});
    }));
  }

  /** Command line only. A wallet nonce is ahead of the queue while the current step is unsigned: either a released attempt was mined
   * after all (adopt it), or the wallet sent something outside the queue (count it). Every such transaction is looked up on chain. */
  reconcile() {
    const done: string[] = [];
    return this.exclusive(() => this.rpc.run(async () => {
      const now = this.current();
      if (!now || now.record.status !== 'PENDING' || this.session.halted || this.session.review) throw Error('Chỉ đối chiếu được khi bước hiện tại chưa ký và phiên chưa dừng');
      for (const r of ROLES) {
        const {expected, seen, ok} = await this.untouched(r);
        if (ok) continue;
        const used = seen[0].latest;
        if (used < expected || seen.some(o => o.latest !== used || o.pending !== used)) throw Error(`Nonce của ${r} chưa ổn định: ${seen.map(o => `${o.rpc} latest ${o.latest} pending ${o.pending}`).join('; ')}`);
        for (let nonce = expected; nonce < used; nonce++) {
          const hash = await this.findByNonce(this.address(r), nonce, this.session.startBlock), found = await this.both<ChainTransaction | null>('eth_getTransactionByHash', [hash]);
          if (found.some(t => !t)) throw Error(`Giao dịch ${hash} chưa có trên cả hai RPC`);
          const attempt = now.definition.role !== r ? undefined : now.record.attempts.find(a => a.outcome !== 'REVERTED' && num(a.armed.tx.nonce) === nonce && found.every(t => sameTransaction(a.armed.tx, t!) === null));
          if (attempt) {
            now.record.armed = attempt.armed; now.record.hash = hash; now.record.status = 'SENT';
            this.save({event: 'released-attempt-was-mined', step: now.record.id, nonce, hash}); done.push(`${r} nonce ${nonce}: chính là bước ${now.n}, ${hash}`);
            return done;
          }
          this.session.startNonces[r]++; this.save({event: 'outside-transaction', role: r, nonce, hash}); done.push(`${r} nonce ${nonce}: giao dịch ngoài hàng đợi, ${hash}`);
        }
      }
      return done;
    }));
  }

  /** Command line only; the way out of `review`. Reads the finalized chain again: every signed transaction must be there byte for byte with the
   * status on record, and the state must be the expected one. It never sends anything and never marks a step as unsent. */
  recheck() {
    return this.exclusive(() => this.rpc.run(async () => {
      const {session: s} = this, lines: string[] = [];
      if (s.halted) throw Error(`Phiên đã dừng hẳn: ${s.halted}`);
      const tops = await this.both<{number: Hex} | null>('eth_getBlockByNumber', ['finalized', false]);
      if (tops.some(t => !t?.number)) throw Error('Một RPC không cho biết block finalized');
      const final = Math.min(...tops.map(t => num(t!.number))), tag = hex(final), [x, y] = await this.both<{hash: Hex} | null>('eth_getBlockByNumber', [tag, false]);
      if (!x || !y || x.hash !== y.hash) throw Error(`Hai RPC trả block finalized ${final} khác nhau`);
      /** Both RPCs agree on `v` at the finalized block. Anything but "ok" ends the command; the lock stays. */
      const settle = (record: StepRecord, v: Verdict) => {
        if (!this.accept(record, `đối chiếu ở block finalized ${final}`, v)) throw Error(v.kind === 'differ' ? `Hai RPC trả trạng thái khác nhau: ${v.detail}` : s.halted ?? s.review!.reason);
      };
      let values: Values = {};
      const seenReceipts = new Map<StepRecord, Receipt>(); // written to the session only after everything holds
      for (const [i, step] of STEPS.entries()) {
        const record = s.steps[i], held = s.review?.step === record.id, c = {...this.context(0), values};
        for (const old of record.attempts) if (old.outcome === 'REVERTED' && old.hash) await this.finalReceipts(record, old.armed.tx, old.hash, final);
        if (record.hash && (record.status === 'CONFIRMED' || record.status === 'REVERTED' || held)) {
          const [a, b] = await this.finalReceipts(record, record.armed!.tx, record.hash, final);
          const wanted = record.status === 'REVERTED' ? '0x0' : '0x1';
          if (a.status !== wanted) {if (!s.review) this.hold(record, `Bước ${record.id} có status ${a.status} ở chuỗi finalized, đã ghi ${wanted}`); throw Error(`Bước ${i + 1}: status ở chuỗi finalized là ${a.status}, cần ${wanted}`);}
          if (a.status === '0x1') values = {...values, ...this.learned(step, c, [a, b])};
          lines.push(`Bước ${i + 1} ${record.id}: đúng từng byte, block ${num(a.blockNumber)} đã finalized`);
          seenReceipts.set(record, a);
          if (held && a.status === '0x1') settle(record, await this.assess(step.after?.({...c, values}) ?? [], tag));
        } else if (record.external || held && step.anyone) {
          if ((record.external?.blockNumber ?? 0) > final) throw Error(`Bước ${i + 1}: block ${record.external!.blockNumber} chưa finalized (đang ở ${final}). Đợi rồi chạy lại.`);
          if (step.anyone?.value) {
            const {key, read} = step.anyone.value(c), seen = await this.readBoth(read, tag);
            if (seen[0] !== seen[1]) throw Error(`Hai RPC trả ${read.label} khác nhau`);
            values = {...values, [key]: seen[0]};
          }
          settle(record, await this.assess(step.anyone!.reached({...c, values}), tag));
          if (held) settle(record, await this.assess(step.after?.({...c, values}) ?? [], tag));
          lines.push(`Bước ${i + 1} ${record.id}: người khác đã gọi, trạng thái đúng`);
        } else if (record.status === 'CONFIRMED') throw Error(`Bước ${i + 1} ghi là xong nhưng không có hash. DỪNG, báo Claude.`);
        else break;
      }
      const c = {...this.context(0), values}, first = s.steps[0];
      if (values.staking) settle(first, await this.assess([...coreLinks(c), ...values.nft ? nftLinks(c) : []], tag));
      const changed = Object.entries(values).filter(([k, v]) => s.values[k as keyof Values] !== undefined && s.values[k as keyof Values] !== v).map(([k, v]) => `${k}: ${s.values[k as keyof Values]} → ${v}`);
      for (const [record, r] of seenReceipts) {this.setReceipt(record, r); if (record.status === 'SENT') {record.status = 'CONFIRMED'; delete record.note;}}
      delete s.review; s.values = values;
      this.save({event: 'rechecked', block: final, blockHash: x.hash, values, changed});
      return [...lines, ...changed.map(l => `Đã đọc lại từ chain ${l}`), `Đối chiếu xong ở block finalized ${final}.`];
    }));
  }
  /** Receipts of one signed transaction from both RPCs, finalized, with exactly the content that was armed. */
  private async finalReceipts(record: StepRecord, tx: WalletTransaction, hash: Hex, final: number): Promise<Receipt[]> {
    const n = this.session.steps.indexOf(record) + 1;
    const [txs, receipts] = await Promise.all([this.both<ChainTransaction | null>('eth_getTransactionByHash', [hash]), this.both<Receipt | null>('eth_getTransactionReceipt', [hash])]);
    if (!txs.every(isComplete) || receipts.some(r => !r)) throw Error(`Bước ${n}: hai RPC chưa trả đủ dữ liệu của ${hash}. Đợi vài phút rồi chạy lại.`);
    const [a, b] = receipts as Receipt[];
    if (a.blockHash !== b.blockHash || a.status !== b.status) throw Error(`Bước ${n}: hai RPC trả kết quả khác nhau. Đợi rồi chạy lại.`);
    if (num(a.blockNumber) > final) throw Error(`Bước ${n}: block ${num(a.blockNumber)} chưa finalized (đang ở ${final}). Thường mất khoảng 15 phút; đợi rồi chạy lại.`);
    const different = txs.map(t => sameTransaction(tx, t!));
    if (different.every(Boolean)) {this.halt(`Giao dịch ${hash} khác nội dung đã duyệt: ${different[0]}`); throw Error(this.session.halted);}
    if (different.some(Boolean)) throw Error(`Bước ${n}: hai RPC trả nội dung giao dịch khác nhau. Đợi rồi chạy lại.`);
    return [a, b];
  }

  view() {
    const {session: s} = this;
    return {id: s.id, mode: s.mode, chainId: s.chainId, chain: this.d.chain.name, explorer: this.d.chain.explorer, halted: s.halted, review: s.review, verification: s.verification, values: s.values,
      current: this.currentIndex(), rpcs: this.rpc.active().map(r => r.name), standby: this.rpc.all().slice(2).map(r => r.name),
      steps: STEPS.map((step, i) => {
        const r = s.steps[i];
        return {n: i + 1, id: step.id, title: step.title, role: step.role, signer: this.address(step.role), optional: !!step.optional, call: `${step.contract}.${step.fn}`, status: r.status, note: r.note, hash: r.hash,
          external: !!r.external, armId: r.armed?.armId, gasUsed: r.receipt?.gasUsed, block: r.receipt?.blockNumber ?? r.external?.blockNumber};
      })};
  }
}
