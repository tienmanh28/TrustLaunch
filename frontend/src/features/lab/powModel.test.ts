import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bytesToHex} from 'viem';
import * as hashUtils from './hashLab';
import {POW_VECTORS as REF} from './powModel.fixtures';
import {createPowSearch, encodePowHeader, hashPowHeader, hashPowPayload, parsePowTarget, POW_DOMAIN,
  POW_HEADER_BYTES, POW_LIMITS, POW_UINT64_MAX, POW_UINT256_MAX, PowInputError, powHashMeetsTarget,
  powHashValue, targetForDifficulty, verifyPowProof, type PowSearch} from './powModel';

const fetch = vi.fn(), wallet = vi.fn(), worker = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet}); vi.stubGlobal('Worker', worker);});
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); expect(worker).not.toHaveBeenCalled();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks();});
const MAIN = {...REF.main.template, nonce: '0'};
const ZERO_HASH = '0x' + '00'.repeat(32), MAX_HASH = '0x' + 'ff'.repeat(32);
const proof = (p: {nonce: string; hash: string}) => ({nonce: p.nonce, hash: p.hash});
const search = (template: unknown = REF.hard.template, startNonce: unknown = 0, maxAttempts: unknown = 12) => createPowSearch({template, startNonce, maxAttempts});

describe('independent Python hashlib/struct serialization and SHA-256 literals', () => {
  it('locks the exact versioned domain, widths, offsets and single-SHA convention', () => {
    expect(POW_DOMAIN).toBe('TrustLaunch:PoW:v1\0'); expect(POW_HEADER_BYTES).toBe(131);
    const bytes = encodePowHeader(MAIN);
    expect(bytesToHex(bytes.subarray(0, 19))).toBe('0x54727573744c61756e63683a506f573a763100');
    expect(bytesToHex(bytes.subarray(19, 51))).toBe(ZERO_HASH);
    expect(bytesToHex(bytes.subarray(51, 83))).toBe('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(bytesToHex(bytes.subarray(83, 115))).toBe('0x0100000000000000000000000000000000000000000000000000000000000000');
    expect(bytesToHex(bytes.subarray(115, 123))).toBe('0x0000000000000001');
    expect(bytesToHex(bytes.subarray(123))).toBe('0x0000000000000000');
    expect(hashPowHeader(MAIN)).not.toBe(REF.main.doubleHash);
  });
  it.each([
    {name: 'main first candidate', template: REF.main.template, candidate: REF.main.first},
    {name: 'main solution', template: REF.main.template, candidate: REF.main.solution},
    {name: 'uint64/uint256 maxima', template: REF.upper.template, candidate: REF.upper.candidate},
    {name: 'asymmetric endian pattern', template: REF.pattern.template, candidate: REF.pattern.candidate},
  ])('matches all independent outputs: $name', ({template, candidate}) => {
    const input = {...template, nonce: candidate.nonce};
    expect(bytesToHex(encodePowHeader(input))).toBe(candidate.headerHex);
    expect(encodePowHeader(input)).toHaveLength(131);
    expect(hashPowHeader(input)).toBe(candidate.hash);
    expect(powHashValue(candidate.hash)).toBe(BigInt(candidate.hashValue));
    expect(powHashMeetsTarget(candidate.hash, template.target)).toBe(candidate.valid);
  });
  it.each(REF.payloads)('preserves exact UTF-8 for payload $text', ({text, hash, utf8Hex}) => {
    expect(bytesToHex(new TextEncoder().encode(text))).toBe(utf8Hex);
    expect(hashPowPayload(text)).toBe(hash);
  });
  it.each([
    ['a'.repeat(1024), REF.payloadLimits.ascii1024], ['é'.repeat(512), REF.payloadLimits.accent512], ['🚀'.repeat(256), REF.payloadLimits.rocket256],
  ])('allows exactly 1024 bytes, including multibyte payload case %#', (text, hash) => {expect(hashPowPayload(text)).toBe(hash);});
  it.each(['a'.repeat(1025), 'é'.repeat(513), '🚀'.repeat(257)])('bounds UTF-8 byte length, not character count, case %#', text => {
    expect(() => hashPowPayload(text)).toThrow(PowInputError);
  });
  it.each([null, undefined, 1, true, {}, [], new Uint8Array(1), '\ud800', '\udc00', 'a\ud800b', '\udc00\ud800'])('rejects invalid payload case %#', text => {
    expect(() => hashPowPayload(text)).toThrow(PowInputError);
  });
  it('does not trim or normalize text', () => {
    expect(hashPowPayload('e\u0301')).not.toBe(hashPowPayload('é'));
    expect(hashPowPayload(' abc ')).not.toBe(hashPowPayload('abc'));
    expect(hashPowPayload('')).toBe('0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  it('is independent of object property order, quantity representation and hash letter case', () => {
    const h = {...REF.pattern.template, nonce: REF.pattern.candidate.nonce};
    expect(bytesToHex(encodePowHeader(Object.fromEntries(Object.entries(h).reverse())))).toBe(REF.pattern.candidate.headerHex);
    expect(hashPowHeader({...h, height: BigInt(h.height), nonce: '0x807060504030201',
      previousHash: h.previousHash.toUpperCase().replace('0X', '0x')})).toBe(REF.pattern.candidate.hash);
    expect(hashPowHeader(Object.assign(Object.create(null), h))).toBe(REF.pattern.candidate.hash);
  });
  it('does not expose mutable shared encoding buffers', () => {
    const bytes = encodePowHeader(MAIN), again = encodePowHeader(MAIN); bytes.fill(255);
    expect(bytesToHex(again)).toBe(REF.main.first.headerHex); expect(hashPowHeader(MAIN)).toBe(REF.main.first.hash);
  });
});

describe('strict header schema and numeric input boundaries', () => {
  it.each(['previousHash', 'payloadHash', 'target', 'height', 'nonce'])('requires explicit %s without fabricating fields', key => {
    const input: Record<string, unknown> = {...MAIN}; delete input[key]; expect(() => encodePowHeader(input)).toThrow(PowInputError);
  });
  it.each([null, undefined, [], 1, true, 'header', new Date(0), Object.create(MAIN)])('rejects non-plain headers case %#', input => {
    expect(() => hashPowHeader(input)).toThrow(PowInputError);
  });
  it.each(['version', 'timestamp', 'difficulty', '__proto__', 'constructor'])('rejects unsupported header field %s', key => {
    expect(() => hashPowHeader(Object.fromEntries([...Object.entries(MAIN), [key, 1]]))).toThrow(PowInputError);
  });
  it.each(['previousHash', 'payloadHash'])('rejects malformed bytes32 in %s', key => {
    for (const value of ['0x', '0x11', '0x' + '11'.repeat(33), '0x' + 'gg'.repeat(32), MAIN.payloadHash.replace('0x', '0X'), null, 1]) {
      expect(() => hashPowHeader({...MAIN, [key]: value})).toThrow(PowInputError);
    }
  });
  it.each([
    {height: -1}, {height: POW_UINT64_MAX + 1n}, {height: 1.5}, {height: null}, {height: '0x00'},
    {nonce: -1n}, {nonce: POW_UINT64_MAX + 1n}, {nonce: Number.MAX_SAFE_INTEGER + 1}, {nonce: NaN}, {nonce: true},
    {target: 0}, {target: -1}, {target: POW_UINT256_MAX + 1n}, {target: Infinity}, {target: '1.5'}, {nonce: undefined},
  ])('rejects invalid quantities before hashing case %#', change => {
    const spy = vi.spyOn(hashUtils, 'sha256Hex');
    expect(() => hashPowHeader({...MAIN, ...change})).toThrow(PowInputError); expect(spy).not.toHaveBeenCalled();
  });
  it('accepts all uint64 values without Number coercion', () => {
    expect(hashPowHeader({...REF.upper.template, nonce: POW_UINT64_MAX})).toBe(REF.upper.candidate.hash);
    const high = hashPowHeader({...MAIN, nonce: '9007199254740993'}), rounded = hashPowHeader({...MAIN, nonce: '9007199254740992'});
    expect(high).not.toBe(rounded);
    expect(bytesToHex(encodePowHeader({...MAIN, nonce: '9007199254740993'}).subarray(123))).toBe('0x0020000000000001');
    expect(hashPowHeader({...REF.hard.template, height: 1, nonce: 0})).toBe(REF.hard.prefix[0].hash);
  });
  it('rejects accessors without executing them and preserves useful error paths', () => {
    const getter = vi.fn(() => {throw Error('must not execute');}), input = {...MAIN};
    Object.defineProperty(input, 'nonce', {get: getter});
    expect(() => hashPowHeader(input)).toThrow(PowInputError); expect(getter).not.toHaveBeenCalled();
    try {encodePowHeader({...MAIN, nonce: '-1'}); throw Error('Expected rejection');}
    catch (error) {expect(error).toBeInstanceOf(PowInputError); expect((error as PowInputError).path).toBe('header.nonce');}
  });
});

describe('exact uint256 target comparison and monotonic difficulty presets', () => {
  it.each([1, 1n, '1', '0x1', POW_UINT256_MAX, POW_UINT256_MAX.toString(), MAX_HASH])('accepts valid target case %#', value => {
    expect(parsePowTarget(value)).toBe(BigInt(value));
  });
  it.each([0, 0n, '0x0', -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, POW_UINT256_MAX + 1n,
    null, undefined, true, {}, [], '', '00', '0x00', '0X1', '1e3', '+1', ' 1', '1 ', '9'.repeat(79)])('rejects invalid target case %#', value => {
    expect(() => parsePowTarget(value)).toThrow(PowInputError);
  });
  it('uses strict < at zero, equality, one-step boundaries and the uint256 maximum', () => {
    expect(powHashMeetsTarget(ZERO_HASH, 1)).toBe(true);
    expect(powHashMeetsTarget('0x' + '00'.repeat(31) + '01', 1)).toBe(false);
    expect(powHashMeetsTarget(MAX_HASH, POW_UINT256_MAX)).toBe(false);
    expect(powHashMeetsTarget('0x' + 'ff'.repeat(31) + 'fe', POW_UINT256_MAX)).toBe(true);
    const value = BigInt(REF.main.first.hashValue);
    expect(powHashMeetsTarget(REF.main.first.hash, value + 1n)).toBe(true);
    expect(powHashMeetsTarget(REF.main.first.hash, value)).toBe(false);
    expect(powHashMeetsTarget(REF.main.first.hash, value - 1n)).toBe(false);
  });
  it('preserves values above 2^53, leading zero digest bytes and big-endian interpretation', () => {
    const hash = '0x0000000000000000000000000000000000000000000000000020000000000001';
    expect(powHashValue(hash)).toBe(9007199254740993n);
    expect(powHashMeetsTarget(hash, '9007199254740993')).toBe(false);
    expect(powHashMeetsTarget(hash, '9007199254740994')).toBe(true);
    expect(powHashValue(REF.main.solution.hash)).toBe(BigInt(REF.main.solution.hashValue));
  });
  it.each(['0x', '0x01', '0x' + '00'.repeat(33), '0x' + 'gg'.repeat(32), 1, null, {}])('rejects malformed digest case %#', hash => {
    expect(() => powHashValue(hash)).toThrow(PowInputError); expect(() => powHashMeetsTarget(hash, 1)).toThrow(PowInputError);
  });
  it.each(REF.difficulty)('matches independently fixed target for difficulty $bits', ({bits, target, targetHex}) => {
    expect(targetForDifficulty(bits)).toBe(BigInt(target));
    expect(powHashMeetsTarget(targetHex, target)).toBe(false);
  });
  it('reduces target at every increase and cannot expand the accepted set for a fixed digest', () => {
    for (let d = 2; d <= 20; d++) expect(targetForDifficulty(d)).toBeLessThan(targetForDifficulty(d - 1));
    let failed = false;
    for (let d = 1; d <= 20; d++) {
      const accepted = powHashMeetsTarget(REF.main.solution.hash, targetForDifficulty(d));
      if (failed) expect(accepted).toBe(false);
      if (!accepted) failed = true;
    }
    expect(targetForDifficulty('0x8')).toBe(452312848583266388373324160190187140051835877600158453279131187530910662656n);
    expect(targetForDifficulty(20n)).toBe(BigInt(REF.difficulty[19].target));
  });
  it.each([0, -1, 21, 256, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '0', '01', '0x00', '1e1', null, undefined, false])('rejects out-of-range/invalid difficulty case %#', bits => {
    expect(() => targetForDifficulty(bits)).toThrow(PowInputError);
  });
});

describe('verification is bound to the expected header and recomputed digest', () => {
  it('accepts the independent proof but rejects a correctly hashed unsolved candidate', () => {
    expect(verifyPowProof(REF.main.template, proof(REF.main.solution))).toBe(true);
    expect(verifyPowProof(REF.main.template, proof(REF.main.beforeSolution))).toBe(false);
    expect(verifyPowProof(REF.upper.template, proof(REF.upper.candidate))).toBe(true);
  });
  it.each([
    {previousHash: MAX_HASH}, {payloadHash: ZERO_HASH}, {target: '1'}, {height: '2'}, {target: REF.easy.template.target},
  ])('rejects a proof belonging to different expected header fields case %#', change => {
    expect(verifyPowProof({...REF.main.template, ...change}, proof(REF.main.solution))).toBe(false);
  });
  it.each([
    null, undefined, {}, {nonce: '376'}, {hash: REF.main.solution.hash}, {nonce: '375', hash: REF.main.solution.hash},
    {nonce: '376', hash: ZERO_HASH}, {nonce: -1, hash: REF.main.solution.hash}, {nonce: POW_UINT64_MAX + 1n, hash: REF.main.solution.hash},
    {nonce: '376', hash: '0x00'}, {...proof(REF.main.solution), valid: true}, {nonce: Number.MAX_SAFE_INTEGER + 1, hash: ZERO_HASH},
  ])('returns false for invalid/forged proof case %#', value => {expect(verifyPowProof(REF.main.template, value)).toBe(false);});
  it('handles malformed templates, accessors and hex case without executing arbitrary getters', () => {
    expect(verifyPowProof({...REF.main.template, target: 0}, proof(REF.main.solution))).toBe(false);
    expect(verifyPowProof({...REF.main.template, nonce: 376}, proof(REF.main.solution))).toBe(false);
    const getter = vi.fn(), p = {...proof(REF.main.solution)}; Object.defineProperty(p, 'hash', {get: getter});
    expect(verifyPowProof(REF.main.template, p)).toBe(false); expect(getter).not.toHaveBeenCalled();
    expect(verifyPowProof(REF.main.template, {...proof(REF.main.solution), hash: REF.main.solution.hash.toUpperCase().replace('0X', '0x')})).toBe(true);
  });
});

describe('bounded sessions, batch progress, exact cursors and cancellation', () => {
  it('starts without hashing/scheduling and reports the default finite budget', () => {
    const hash = vi.spyOn(hashUtils, 'sha256Hex'), job = createPowSearch({template: REF.hard.template, startNonce: 0});
    expect(hash).not.toHaveBeenCalled(); expect(job.maxAttempts).toBe(4096);
    expect(job.snapshot()).toEqual({status: 'ready', startNonce: 0n, nextNonce: 0n, attempts: 0, remainingAttempts: 4096,
      lastAttempt: null, solution: null, exhaustionReason: null});
    expect(POW_LIMITS).toEqual({payloadBytes: 1024, defaultDifficultyBits: 8, maxDifficultyBits: 20, defaultAttempts: 4096, maxAttempts: 100000, batchAttempts: 256});
  });
  it('finds the independent first solution across two steps with exact attempt counts', () => {
    const job = search(REF.main.template, 0, 4096), a = job.step();
    expect(a.attemptedThisBatch).toBe(256); expect(a.progress).toMatchObject({status: 'searching', attempts: 256, nextNonce: 256n, solution: null});
    const b = job.step(); expect(b.attemptedThisBatch).toBe(121);
    expect(b.progress).toMatchObject({status: 'found', attempts: 377, remainingAttempts: 3719, nextNonce: 377n,
      solution: {nonce: 376n, hash: REF.main.solution.hash}, lastAttempt: {nonce: 376n, hash: REF.main.solution.hash}});
    expect(verifyPowProof(job.template, b.progress.solution)).toBe(true);
    expect(job.step()).toEqual({attemptedThisBatch: 0, progress: b.progress}); expect(job.cancel()).toEqual(b.progress);
  });
  it('distinguishes budget exhaustion from a proof and explicitly resumes at the first untried nonce', () => {
    const job = search(REF.main.template, 0, 376); job.step(); const exhausted = job.step();
    expect(exhausted.attemptedThisBatch).toBe(120);
    expect(exhausted.progress).toMatchObject({status: 'exhausted', attempts: 376, remainingAttempts: 0, nextNonce: 376n,
      lastAttempt: {nonce: 375n, hash: REF.main.beforeSolution.hash}, solution: null, exhaustionReason: 'attempt-budget'});
    const resumed = search(job.template, exhausted.progress.nextNonce, 1).step();
    expect(resumed).toMatchObject({attemptedThisBatch: 1, progress: {status: 'found', attempts: 1, nextNonce: 377n, solution: {nonce: 376n, hash: REF.main.solution.hash}}});
    expect(job.step().attemptedThisBatch).toBe(0); expect(job.cancel()).toEqual(exhausted.progress);
  });
  it('accepts a solution on the last permitted attempt and stops at the first of several solutions', () => {
    const last = search(REF.main.template, 371, 6).step(); expect(last.attemptedThisBatch).toBe(6); expect(last.progress.solution?.nonce).toBe(376n);
    const first = search(REF.easy.template, 0, 16).step(); expect(first.progress.solution).toEqual({nonce: 3n, hash: REF.easy.solutions[0].hash});
    expect(first.progress.attempts).toBe(4);
    const next = search(REF.easy.template, first.progress.nextNonce, 12).step(); expect(next.progress.solution).toEqual({nonce: 5n, hash: REF.easy.solutions[1].hash});
  });
  it('tries every nonce once in order across unequal steps, matching independent per-candidate digests', () => {
    const original = hashUtils.sha256Hex, seen: {nonce: bigint; hash: string}[] = [];
    vi.spyOn(hashUtils, 'sha256Hex').mockImplementation(input => {
      const hash = original(input);
      if (input instanceof Uint8Array && input.length === 131) seen.push({nonce: BigInt(bytesToHex(input.subarray(123))), hash});
      return hash;
    });
    const job = search(); expect(job.step(3).attemptedThisBatch).toBe(3); expect(job.step('0x4').attemptedThisBatch).toBe(4); expect(job.step(5n).attemptedThisBatch).toBe(5);
    expect(seen).toEqual(REF.hard.prefix.map(p => ({nonce: BigInt(p.nonce), hash: p.hash})));
    expect(job.snapshot()).toMatchObject({status: 'exhausted', attempts: 12, nextNonce: 12n});
  });
  it('caps each batch at 256 and trims the final batch to the remaining budget', () => {
    const job = search(REF.hard.template, 0, 600);
    for (const [i, count] of [256, 256, 88].entries()) {
      const result = job.step(); expect(result.attemptedThisBatch).toBe(count);
      expect(result.progress.lastAttempt).toEqual({nonce: BigInt(REF.hard.landmarks[i].nonce), hash: REF.hard.landmarks[i].hash});
    }
    expect(job.snapshot()).toMatchObject({status: 'exhausted', attempts: 600, nextNonce: 600n, remainingAttempts: 0});
    expect(job.step().attemptedThisBatch).toBe(0);
  });
  it('enforces the maximum total budget, without a machine-speed correctness assertion', () => {
    const job = search(REF.hard.template, 0, 100000);
    for (let i = 0; i < 391; i++) job.step();
    expect(job.snapshot()).toMatchObject({status: 'exhausted', attempts: 100000, remainingAttempts: 0, nextNonce: 100000n,
      lastAttempt: {nonce: 99999n, hash: REF.hard.landmarks[4].hash}, solution: null});
    expect(job.step().attemptedThisBatch).toBe(0);
  });
  it.each([0, -1, 100001, 1.5, NaN, Infinity, '1e3', null, undefined, true, Number.MAX_SAFE_INTEGER + 1])('rejects invalid explicit total budgets case %#', maxAttempts => {
    expect(() => createPowSearch({template: REF.hard.template, startNonce: 0, maxAttempts})).toThrow(PowInputError);
  });
  it.each([0, -1, 257, 1.5, NaN, Infinity, '1e2', '01', null, true, {}])('rejects invalid batches before doing any work case %#', size => {
    const job = search(), before = job.snapshot(), hash = vi.spyOn(hashUtils, 'sha256Hex');
    expect(() => job.step(size)).toThrow(PowInputError); expect(job.snapshot()).toEqual(before); expect(hash).not.toHaveBeenCalled();
  });
  it.each([null, {}, {template: REF.main.template}, {template: REF.main.template, startNonce: 0, jobId: 'unexpected'},
    {template: {...REF.main.template, nonce: 0}, startNonce: 0}, {template: REF.main.template, startNonce: -1},
    {template: REF.main.template, startNonce: POW_UINT64_MAX + 1n}, {template: REF.main.template, startNonce: Number.MAX_SAFE_INTEGER + 1}])('rejects invalid search requests case %#', request => {
    expect(() => createPowSearch(request)).toThrow(PowInputError);
  });
  it('rejects a range crossing uint64, including an overflowing default budget', () => {
    expect(() => search(REF.hard.template, POW_UINT64_MAX, 2)).toThrow(PowInputError);
    expect(() => createPowSearch({template: REF.hard.template, startNonce: POW_UINT64_MAX})).toThrow(PowInputError);
  });
  it('uses uint64 max exactly once, never wraps or advertises an invalid next nonce', () => {
    const job = search(REF.hard.template, '18446744073709551612', 4);
    for (const expected of REF.hard.boundary) {
      const r = job.step(1); expect(r.progress.lastAttempt).toEqual({nonce: BigInt(expected.nonce), hash: expected.hash});
    }
    expect(job.snapshot()).toMatchObject({status: 'exhausted', attempts: 4, nextNonce: null, exhaustionReason: 'nonce-space'});
    expect(job.step().attemptedThisBatch).toBe(0);
    const solved = search(REF.upper.template, POW_UINT64_MAX, 1).step();
    expect(solved.progress).toMatchObject({status: 'found', attempts: 1, nextNonce: null, solution: {nonce: POW_UINT64_MAX, hash: REF.upper.candidate.hash}});
  });
  it('cancels before work or between batches, without resuming a cancelled job', () => {
    const untouched = search(); expect(untouched.cancel()).toMatchObject({status: 'cancelled', attempts: 0, nextNonce: 0n});
    expect(untouched.step().attemptedThisBatch).toBe(0);
    const job = search(REF.hard.template, 0, 50); job.step(7); const cancelled = job.cancel();
    expect(cancelled).toMatchObject({status: 'cancelled', attempts: 7, nextNonce: 7n, remainingAttempts: 43, solution: null});
    expect(job.cancel()).toEqual(cancelled); expect(job.step()).toEqual({attemptedThisBatch: 0, progress: cancelled});
    const explicitNewJob = search(job.template, cancelled.nextNonce, 5); expect(explicitNewJob.step().progress.attempts).toBe(5);
  });
  it('returns immutable independent snapshots and cannot be redirected through caller mutation', () => {
    const request = {template: {...REF.hard.template} as Record<string, unknown>, startNonce: 0, maxAttempts: 12};
    const job = createPowSearch(request), old = job.snapshot();
    request.template.target = POW_UINT256_MAX; request.startNonce = 500; request.maxAttempts = 1;
    expect(Object.isFrozen(job)).toBe(true); expect(Object.isFrozen(job.template)).toBe(true); expect(Object.isFrozen(old)).toBe(true);
    expect(Reflect.set(old, 'attempts', 100000)).toBe(false); expect(Reflect.set(job.template, 'target', POW_UINT256_MAX)).toBe(false);
    const result = job.step(); expect(Object.isFrozen(result)).toBe(true); expect(Object.isFrozen(result.progress.lastAttempt)).toBe(true);
    expect(result.progress).toMatchObject({status: 'exhausted', attempts: 12, lastAttempt: {nonce: 11n, hash: REF.hard.prefix[11].hash}});
    expect(old).toMatchObject({status: 'ready', attempts: 0, nextNonce: 0n, lastAttempt: null});
  });
  it('has independent sessions and deterministic output under different batch partitions', () => {
    const one = search(REF.main.template, 0, 4096), two = search(REF.main.template, 0, 4096), unrelated = search();
    for (let i = 0; i < 377; i++) one.step(1);
    two.step(100); unrelated.step(2); two.step(); two.step(32);
    expect(one.snapshot()).toEqual(two.snapshot()); expect(unrelated.snapshot().attempts).toBe(2);
    const {step, cancel} = unrelated; expect(step(1).progress.nextNonce).toBe(3n); expect(cancel().status).toBe('cancelled');
  });
  it('does not read a clock/random source or schedule background CPU work', () => {
    const fail = () => {throw Error('No runtime scheduling/clock/random in the model');};
    const now = vi.spyOn(Date, 'now').mockImplementation(fail), random = vi.spyOn(Math, 'random').mockImplementation(fail);
    const timer = vi.spyOn(globalThis, 'setTimeout').mockImplementation(fail);
    let job: PowSearch;
    try {job = search(); job.step(1); job.cancel();}
    finally {now.mockRestore(); random.mockRestore(); timer.mockRestore();}
    expect(job!.snapshot()).toMatchObject({status: 'cancelled', attempts: 1});
  });
});
