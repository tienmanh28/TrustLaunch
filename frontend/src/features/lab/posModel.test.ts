import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {bytesToHex, type Hex} from 'viem';
import * as hashUtils from './hashLab';
import {POS_VECTORS as REF} from './posModel.fixtures';
import {createPosSimulation, createPosSnapshot, encodePosDraw, encodePosValidators, hashPosDraw, mapPosCandidate,
  parsePosSeed, POS_DRAW_BYTES, POS_HASH_SPACE, POS_LIMITS, POS_TICKET_DOMAIN, POS_UINT256_MAX, POS_UINT64_MAX,
  POS_VALIDATOR_DOMAIN, PosInputError, selectPosByTicket, selectPosProposer, type PosRoundResult,
  type PosSimulation, type PosSimulationProgress} from './posModel';

const fetch = vi.fn(), wallet = vi.fn(), worker = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet}); vi.stubGlobal('Worker', worker);});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); expect(worker).not.toHaveBeenCalled();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks();
});
const ZERO_HASH = ('0x' + '00'.repeat(32)) as Hex, MAX_HASH = ('0x' + 'ff'.repeat(32)) as Hex;
const SEED = REF.main.seed;
const validator = (id: unknown = 'only', stake: unknown = 1n, eligible: unknown = true) => ({id, stake, eligible});
const ONE = [validator()];
const request = {validators: REF.main.validators, seed: SEED, round: 0};
const simulate = (roundCount: unknown = 16, startRound: unknown = 0, validators: unknown = REF.main.validators, seed: unknown = SEED) =>
  createPosSimulation({validators, seed, startRound, roundCount});
interface GoldenRound {
  readonly round: string; readonly draws: number; readonly counter: number; readonly hash: string;
  readonly value: string; readonly ticket: string | null; readonly proposerId: string | null; readonly proposerIndex: number | null;
}
function checkRound(actual: PosRoundResult, expected: GoldenRound) {
  expect(actual).toMatchObject({round: BigInt(expected.round), draws: expected.draws, drawCounter: expected.counter,
    hash: expected.hash, hashValue: BigInt(expected.value), ticket: expected.ticket === null ? null : BigInt(expected.ticket),
    proposerIndex: expected.proposerIndex, status: expected.ticket === null ? 'sampling-exhausted' : 'selected'});
  expect(actual.proposer?.id ?? null).toBe(expected.proposerId);
}
function finish(job: PosSimulation, batch: number) {
  // Fixed test-side upper bound; a broken model must fail instead of hanging.
  for (let i = 0; i < Math.ceil(job.roundCount / batch); i++) job.step(batch);
  const result = job.snapshot(); expect(result.status).toBe('completed'); return result;
}
function consistent(p: PosSimulationProgress) {
  expect(p.results).toHaveLength(p.processedRounds);
  expect(p.selectedRounds + p.samplingExhaustedRounds).toBe(p.processedRounds);
  expect(p.frequencies.reduce((n, f) => n + f.selections, 0)).toBe(p.selectedRounds);
  expect(p.results.reduce((n, r) => n + r.draws, 0)).toBe(p.totalDraws);
}
/** Fault injection ONLY for control-flow/resource-cap tests; golden tests use real SHA-256. */
function injectDraws(candidate: (bytes: Uint8Array, call: number) => Hex) {
  const original = hashUtils.sha256Hex;
  let calls = 0;
  vi.spyOn(hashUtils, 'sha256Hex').mockImplementation(bytes => bytes instanceof Uint8Array && bytes.length === 102
    ? candidate(bytes, calls++) : original(bytes));
  return () => calls;
}

describe('independent Python hashlib/struct golden vectors', () => {
  it('fixes domains, integer widths and big-endian byte offsets without JSON hashing', () => {
    expect(POS_VALIDATOR_DOMAIN).toBe('TrustLaunch:PoS:validators:v1\0');
    expect(POS_TICKET_DOMAIN).toBe('TrustLaunch:PoS:ticket:v1\0'); expect(POS_DRAW_BYTES).toBe(102);
    expect(POS_HASH_SPACE).toBe(115792089237316195423570985008687907853269984665640564039457584007913129639936n);
    expect(POS_UINT256_MAX).toBe(115792089237316195423570985008687907853269984665640564039457584007913129639935n);
    expect(POS_UINT64_MAX).toBe(18446744073709551615n);
    const snapshot = encodePosValidators(REF.main.validators), draw = encodePosDraw({seed: SEED,
      snapshotHash: REF.main.snapshot.hash, round: '72623859790382856', drawCounter: '270544960'});
    expect(bytesToHex(snapshot.subarray(0, 30))).toBe(REF.domains.validators);
    expect(bytesToHex(snapshot.subarray(30, 32))).toBe('0x0005');
    expect(bytesToHex(snapshot.subarray(32, 35))).toBe('0x014101'); // length, A, eligible
    expect(bytesToHex(snapshot.subarray(35, 67))).toBe('0x' + '00'.repeat(31) + '0a');
    expect(bytesToHex(draw.subarray(0, 26))).toBe(REF.domains.ticket);
    expect(bytesToHex(draw.subarray(26, 58))).toBe(SEED);
    expect(bytesToHex(draw.subarray(58, 90))).toBe(REF.main.snapshot.hash);
    expect(bytesToHex(draw.subarray(90, 98))).toBe('0x0102030405060708');
    expect(bytesToHex(draw.subarray(98))).toBe('0x10203040');
  });
  const cases = [['main', REF.main], ['large', REF.large], ['precision', REF.precision],
    ['rejection', REF.rejection], ['reordered', REF.reordered], ['changedStake', REF.changedStake], ['maxTotal', REF.maxTotal]] as const;
  it.each(cases)('matches independent snapshot bytes/hash/weights: %s', (_, fixture) => {
    const actual = createPosSnapshot(fixture.validators);
    expect(bytesToHex(encodePosValidators(fixture.validators))).toBe(fixture.snapshot.bytes);
    expect(actual).toMatchObject({encoding: fixture.snapshot.bytes, hash: fixture.snapshot.hash,
      totalEligibleStake: BigInt(fixture.snapshot.total), samplingLimit: BigInt(fixture.snapshot.limit)});
    expect(actual.validators.map(v => ({id: v.id, weight: v.weight, lower: v.lower, upper: v.upper}))).toEqual(
      fixture.snapshot.weights.map(w => ({id: w.id, weight: BigInt(w.weight), lower: BigInt(w.lower), upper: BigInt(w.upper)})));
    for (const row of actual.validators) expect(row.theoreticalShare).toEqual({numerator: row.weight, denominator: BigInt(fixture.snapshot.total)});
  });
  for (const [name, fixture] of cases) {
    it.each(fixture.rounds as readonly GoldenRound[])(`matches independent ${name} proposer at round $round`, expected => {
      const actual = selectPosProposer({validators: fixture.validators, seed: fixture.seed, round: expected.round});
      checkRound(actual, expected);
      expect(actual).toMatchObject({seed: fixture.seed, snapshotHash: fixture.snapshot.hash,
        totalEligibleStake: BigInt(fixture.snapshot.total), limit: BigInt(fixture.snapshot.limit)});
    });
  }
  it.each(REF.main.draws)('matches independent serialized draw round=$round counter=$counter', d => {
    const input = {seed: SEED, snapshotHash: REF.main.snapshot.hash, round: d.round, drawCounter: d.counter};
    expect(bytesToHex(encodePosDraw(input))).toBe(d.bytes); expect(hashPosDraw(input)).toBe(d.hash);
    expect(BigInt(hashPosDraw(input))).toBe(BigInt(d.value));
  });
  it.each(REF.main.alternativeSeedRounds)('matches a second public seed at round $round', d => {
    checkRound(selectPosProposer({...request, seed: REF.main.alternativeSeed, round: d.round}), d);
  });
  it('reproduces the natural five-draw rejection trace with real SHA-256', () => {
    const original = hashUtils.sha256Hex, seen: string[] = [];
    vi.spyOn(hashUtils, 'sha256Hex').mockImplementation(bytes => {
      const hash = original(bytes);
      if (bytes instanceof Uint8Array && bytes.length === 102) seen.push(hash);
      return hash;
    });
    const result = selectPosProposer({validators: REF.rejection.validators, seed: SEED, round: REF.rejection.traceResult.round});
    checkRound(result, REF.rejection.traceResult);
    expect(seen).toEqual(REF.rejection.trace.map(t => t.hash));
    for (const t of REF.rejection.trace) expect(mapPosCandidate(t.value, REF.rejection.snapshot.total)).toMatchObject({
      accepted: t.accepted, ticket: t.ticket === null ? null : BigInt(t.ticket)});
  });
  it('keeps object property order and exact decimal/bigint representations equivalent', () => {
    const rows = REF.main.validators.map(v => Object.assign(Object.create(null), {eligible: v.eligible, stake: BigInt(v.stake), id: v.id}));
    expect(createPosSnapshot(rows)).toEqual(createPosSnapshot(REF.main.validators));
    expect(selectPosProposer({...request, validators: rows, seed: SEED.toUpperCase().replace('0X', '0x')})).toEqual(selectPosProposer(request));
  });
  it('binds validator order/stake/eligibility/IDs even when some weights are zero', () => {
    expect(createPosSnapshot([...REF.main.validators].reverse()).hash).toBe(REF.reordered.snapshot.hash);
    expect(REF.reordered.snapshot.hash).not.toBe(REF.main.snapshot.hash);
    expect(REF.changedStake.snapshot.hash).not.toBe(REF.main.snapshot.hash);
    for (const change of [{id: 'excluded'}, {stake: '1001'}, {eligible: true}]) {
      expect(createPosSnapshot(REF.main.validators.map((v, i) => i === 4 ? {...v, ...change} : v)).hash).not.toBe(REF.main.snapshot.hash);
    }
  });
});

describe('strict validator schema, eligibility and exact bigint validation', () => {
  it.each([null, undefined, {}, 'validators', 1, true, [], new Array(1), new Array(129)])('rejects invalid validator arrays %#', input => {
    const spy = vi.spyOn(hashUtils, 'sha256Hex'); expect(() => createPosSnapshot(input)).toThrow(PosInputError); expect(spy).not.toHaveBeenCalled();
  });
  it.each([null, undefined, [], true, 1, 'validator', new Date(0), Object.create(validator())])('rejects invalid validator records %#', v => {
    expect(() => createPosSnapshot([v])).toThrow(PosInputError);
  });
  it.each(['id', 'stake', 'eligible'])('requires the explicit field %s', field => {
    const input: Record<string, unknown> = {...validator()}; delete input[field]; expect(() => createPosSnapshot([input])).toThrow(PosInputError);
  });
  it.each(['weight', 'version', '__proto__', 'constructor'])('rejects unsupported validator field %s', field => {
    expect(() => createPosSnapshot([Object.fromEntries([...Object.entries(validator()), [field, 1]])])).toThrow(PosInputError);
  });
  it('rejects accessor/symbol records and array fields without invoking user getters', () => {
    const getter = vi.fn(() => 1n), row = Object.defineProperty({...validator()}, 'stake', {get: getter});
    expect(() => createPosSnapshot([row])).toThrow(PosInputError);
    const array = Object.defineProperty([validator()], '0', {get: getter}); expect(() => createPosSnapshot(array)).toThrow(PosInputError);
    expect(() => createPosSnapshot([{...validator(), [Symbol('extra')]: 1}])).toThrow(PosInputError);
    expect(() => createPosSnapshot(Object.assign([validator()], {extra: 1}))).toThrow(PosInputError);
    expect(getter).not.toHaveBeenCalled();
  });
  it.each(['', ' ', ' A', 'A ', 'a.b', 'a/b', 'é', '\u0000', '\ud800', 'a'.repeat(65), null, undefined, 1])('rejects invalid IDs %#', id => {
    expect(() => createPosSnapshot([{...validator(), id}])).toThrow(PosInputError);
  });
  it('preserves ID case, permits exactly 64 ASCII bytes and rejects duplicates even if excluded', () => {
    const s = createPosSnapshot([validator('A'), validator('a'), validator('_-0'), validator('z'.repeat(64))]); expect(s.validators).toHaveLength(4);
    for (const duplicate of [validator('A', 0n), validator('A', 10n, false), validator('A')]) {
      expect(() => createPosSnapshot([validator('A'), duplicate])).toThrow(/Duplicate validator ID/);
    }
  });
  it.each([-1n, '-1', 0, 1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '', '01', '+1', ' 1', '1 ', '1.0',
    '1e3', '0x1', '1_000', '9'.repeat(79), POS_UINT256_MAX + 1n, null, undefined, true, {}, []])('rejects invalid or imprecise stake %#', stake => {
    expect(() => createPosSnapshot([validator('valid'), {...validator('bad'), stake, eligible: false}])).toThrow(PosInputError);
  });
  it.each([undefined, null, 0, 1, 'true', 'false', {}])('does not coerce eligibility %#', eligible => {
    expect(() => createPosSnapshot([{...validator('bad'), eligible}])).toThrow(PosInputError);
  });
  it.each([{rows: [validator('zero', 0n)]}, {rows: [validator('off', 10n, false)]},
    {rows: [validator('a', '0'), validator('b', '100', false)]}])('rejects zero total eligible stake %#', ({rows}) => {
    try {createPosSnapshot(rows); throw Error('Expected input rejection');}
    catch (error) {expect(error).toBeInstanceOf(PosInputError); expect(error).toMatchObject({path: 'totalEligibleStake', code: 'NO_ELIGIBLE_STAKE'});}
  });
  it('retains zero/ineligible records with exact zero theoretical probability', () => {
    const s = createPosSnapshot(REF.main.validators);
    expect(s.totalEligibleStake).toBe(100n); expect(s.validators[4]).toMatchObject({stake: 1000n, eligible: false, weight: 0n, lower: 100n, upper: 100n});
    for (const index of [3, 4]) expect(s.validators[index].theoreticalShare).toEqual({numerator: 0n, denominator: 100n});
  });
  it('accepts uint256 max, rejects eligible sum overflow and ignores ineligible stakes in the total', () => {
    expect(createPosSnapshot([validator('max', POS_UINT256_MAX), validator('off', POS_UINT256_MAX, false)]).totalEligibleStake).toBe(POS_UINT256_MAX);
    expect(() => createPosSnapshot([validator('max', POS_UINT256_MAX), validator('overflow', 1n)])).toThrow(/exceeds uint256/);
    expect(createPosSnapshot([validator('almost', POS_UINT256_MAX - 1n), validator('one', 1n)]).totalEligibleStake).toBe(POS_UINT256_MAX);
  });
  it('accepts exactly 128 validators and matches the independent max-count digest/selection', () => {
    const rows = Array.from({length: 128}, (_, i) => validator('v' + String(i).padStart(3, '0'), BigInt(i + 1)));
    const s = createPosSnapshot(rows); expect(s.totalEligibleStake).toBe(BigInt(REF.maxCount.total));
    expect(s.hash).toBe(REF.maxCount.snapshotHash); expect(encodePosValidators(rows)).toHaveLength(REF.maxCount.byteLength);
    expect(s.validators[127]).toMatchObject({id: 'v127', lower: 8128n, upper: 8256n, weight: 128n});
    checkRound(selectPosProposer({validators: rows, seed: SEED, round: 0}), REF.maxCount.round);
    expect(() => createPosSnapshot([...rows, validator('overflow')])).toThrow(PosInputError);
  });
});

describe('cumulative interval selection and unbiased candidate mapping', () => {
  it.each([[0n, 'A'], [9n, 'A'], [10n, 'B'], [39n, 'B'], [40n, 'C'], [99n, 'C']] as const)('selects ticket %s at the correct half-open boundary', (ticket, id) => {
    expect(selectPosByTicket(REF.main.validators, ticket).id).toBe(id);
  });
  it.each([-1n, 100n, 0, 1.5, '01', null, undefined])('rejects invalid/out-of-range tickets %#', ticket => {
    expect(() => selectPosByTicket(REF.main.validators, ticket)).toThrow(PosInputError);
  });
  it('never selects leading/middle/trailing zero-length or ineligible intervals', () => {
    const rows = [validator('zero0', 0n), validator('off0', 99n, false), validator('A', 1n), validator('zero1', 0n),
      validator('B', 1n), validator('off1', 99n, false)];
    expect(selectPosByTicket(rows, 0n).id).toBe('A'); expect(selectPosByTicket(rows, 1n).id).toBe('B');
  });
  it.each([['9007199254740992', 'A'], ['9007199254740993', 'B'], ['9007199254740994', 'C'], ['18014398509481988', 'C']] as const)(
    'preserves a one-unit interval above 2^53 at ticket %s', (ticket, id) => {
      expect(selectPosByTicket(REF.precision.validators, ticket).id).toBe(id);
    });
  it('enumerates all 100 tickets with exactly 10/30/60 selections without random frequency thresholds', () => {
    const counts: Record<string, number> = {A: 0, B: 0, C: 0, Zero: 0, Excluded: 0};
    for (let ticket = 0n; ticket < 100n; ticket++) counts[selectPosByTicket(REF.main.validators, ticket).id]++;
    expect(counts).toEqual({A: 10, B: 30, C: 60, Zero: 0, Excluded: 0});
  });
  it.each(REF.mapping)('matches independent cutoff candidate=$value total=$total', v => {
    expect(mapPosCandidate(v.value, v.total)).toEqual({value: BigInt(v.value), limit: BigInt(v.limit), accepted: v.accepted,
      ticket: v.ticket === null ? null : BigInt(v.ticket)});
  });
  it.each([3, 10, 100])('maps the last complete cycle bijectively and rejects the incomplete tail, total=%i', total => {
    const limit = BigInt(REF.mapping.find(v => v.total === String(total))!.limit), tickets: bigint[] = [];
    for (let x = limit - BigInt(total); x < limit; x++) {
      const m = mapPosCandidate(x, BigInt(total)); expect(m.accepted).toBe(true); tickets.push(m.ticket!);
    }
    expect(tickets).toEqual(Array.from({length: total}, (_, i) => BigInt(i)));
    for (let x = limit; x < 1n << 256n; x++) expect(mapPosCandidate(x, BigInt(total))).toMatchObject({accepted: false, ticket: null});
  });
  it.each([0n, -1n, POS_HASH_SPACE, 1, '01', undefined, null])('rejects invalid mapping totals %#', total => {
    expect(() => mapPosCandidate(0n, total)).toThrow(PosInputError);
  });
  it.each([-1n, POS_HASH_SPACE, 1, 1.5, '0x1', undefined])('rejects invalid uint256 candidates %#', candidate => {
    expect(() => mapPosCandidate(candidate, 100n)).toThrow(PosInputError);
  });
});

describe('seed/round/draw validation and deterministic replay', () => {
  it.each(['0x', '0x11', '0x' + 'ff'.repeat(33), '0x' + 'gg'.repeat(32), SEED.replace('0x', '0X'), '', null, 1, new Uint8Array(32)])(
    'rejects invalid seed %#', seed => {expect(() => parsePosSeed(seed)).toThrow(PosInputError); expect(() => selectPosProposer({...request, seed})).toThrow(PosInputError);});
  it.each([-1n, POS_UINT64_MAX + 1n, Number.MAX_SAFE_INTEGER + 1, 0.5, '01', '0x1', undefined, null])('rejects invalid round %# before hashing', round => {
    const spy = vi.spyOn(hashUtils, 'sha256Hex'); expect(() => selectPosProposer({...request, round})).toThrow(PosInputError); expect(spy).not.toHaveBeenCalled();
  });
  it.each([-1, 2n ** 32n, '01', 1.5, NaN, null])('rejects invalid draw counter %#', drawCounter => {
    expect(() => encodePosDraw({seed: SEED, snapshotHash: REF.main.snapshot.hash, round: 0, drawCounter})).toThrow(PosInputError);
  });
  it('requires every draw/selection field and rejects extra seed entropy knobs', () => {
    const draw = {seed: SEED, snapshotHash: REF.main.snapshot.hash, round: 0, drawCounter: 0};
    for (const key of Object.keys(draw)) {const v: Record<string, unknown> = {...draw}; delete v[key]; expect(() => encodePosDraw(v)).toThrow(PosInputError);}
    for (const key of Object.keys(request)) {const v: Record<string, unknown> = {...request}; delete v[key]; expect(() => selectPosProposer(v)).toThrow(PosInputError);}
    for (const extra of ['jobId', 'timestamp', 'random', 'snapshotHash']) expect(() => selectPosProposer({...request, [extra]: 1})).toThrow(PosInputError);
    expect(() => encodePosDraw({...draw, snapshotHash: '0x1234'})).toThrow(PosInputError);
    expect(() => encodePosDraw({...draw, extra: 1})).toThrow(PosInputError);
    expect(() => selectPosProposer(null)).toThrow(PosInputError);
  });
  it('is repeatable while independent seeds, rounds and counters match their separate golden digests', () => {
    expect(selectPosProposer(request)).toEqual(selectPosProposer(request));
    const digests = REF.main.draws.slice(0, 3).map(d => hashPosDraw({seed: SEED, snapshotHash: REF.main.snapshot.hash, round: d.round, drawCounter: d.counter}));
    expect(new Set(digests).size).toBe(3); expect(digests).toEqual(REF.main.draws.slice(0, 3).map(d => d.hash));
    expect(selectPosProposer({...request, seed: REF.main.alternativeSeed}).hash).not.toBe(selectPosProposer(request).hash);
  });
  it('uses neither uncontrolled randomness nor browser clock for any model calculation', () => {
    const fail = () => {throw Error('Unexpected random/clock use');};
    const random = vi.spyOn(Math, 'random').mockImplementation(fail), clock = vi.spyOn(Date, 'now').mockImplementation(fail);
    const performanceClock = vi.spyOn(performance, 'now').mockImplementation(fail);
    try {const job = simulate(3); job.step(2); job.cancel(); selectPosProposer(request);}
    finally {random.mockRestore(); clock.mockRestore(); performanceClock.mockRestore();}
  });
});

describe('bounded sampling exhaustion (fault injection only, not golden oracles)', () => {
  it('rejects all 128 candidates without modulo fallback or invented proposer', () => {
    const counters: string[] = [], calls = injectDraws(bytes => {counters.push(bytesToHex(bytes.subarray(98))); return MAX_HASH;});
    const result = selectPosProposer({...request, validators: REF.rejection.validators});
    expect(result).toMatchObject({status: 'sampling-exhausted', draws: 128, drawCounter: 127, hash: MAX_HASH,
      ticket: null, proposerIndex: null, proposer: null, limit: BigInt(REF.rejection.snapshot.limit)});
    expect(calls()).toBe(128); expect(counters).toEqual(Array.from({length: 128}, (_, i) => '0x' + i.toString(16).padStart(8, '0')));
  });
  it('accepts a candidate on the final permitted draw', () => {
    const calls = injectDraws((_, call) => call < 127 ? MAX_HASH : ZERO_HASH);
    expect(selectPosProposer({...request, validators: REF.rejection.validators})).toMatchObject({status: 'selected', draws: 128,
      drawCounter: 127, ticket: 0n, proposer: {id: 'R0'}}); expect(calls()).toBe(128);
  });
  it('accepts limit-1 at the actual sampling boundary without rounding away one unit', () => {
    const limit = BigInt(REF.rejection.snapshot.limit), candidate = ('0x' + (limit - 1n).toString(16).padStart(64, '0')) as Hex;
    const calls = injectDraws(() => candidate);
    expect(selectPosProposer({...request, validators: REF.rejection.validators})).toMatchObject({status: 'selected', draws: 1,
      ticket: limit - 1n, proposer: {id: 'R1'}}); expect(calls()).toBe(1);
  });
  it('rejects equality at the actual sampling cutoff and consumes the next counter', () => {
    const candidate = ('0x' + BigInt(REF.rejection.snapshot.limit).toString(16).padStart(64, '0')) as Hex;
    const calls = injectDraws((_, call) => call === 0 ? candidate : ZERO_HASH);
    expect(selectPosProposer({...request, validators: REF.rejection.validators})).toMatchObject({status: 'selected', draws: 2,
      drawCounter: 1, ticket: 0n, proposer: {id: 'R0'}}); expect(calls()).toBe(2);
  });
  it('does not clamp limit=2^256, so even the max candidate is accepted for total=1', () => {
    const calls = injectDraws(() => MAX_HASH);
    expect(selectPosProposer({...request, validators: ONE})).toMatchObject({status: 'selected', draws: 1,
      hashValue: POS_UINT256_MAX, limit: POS_HASH_SPACE, ticket: 0n, proposer: {id: 'only'}}); expect(calls()).toBe(1);
  });
  it('accounts for failed rounds separately and computes observed shares among successful selections', () => {
    const calls = injectDraws((_, call) => call < 128 ? MAX_HASH : ZERO_HASH), job = simulate(2, 0, REF.rejection.validators);
    const p = job.step(2).progress; consistent(p);
    expect(p).toMatchObject({status: 'completed', processedRounds: 2, selectedRounds: 1, samplingExhaustedRounds: 1, totalDraws: 129, nextRound: 2n});
    expect(p.results.map(r => r.status)).toEqual(['sampling-exhausted', 'selected']);
    expect(p.frequencies.map(f => f.observedShare)).toEqual([{numerator: 1n, denominator: 1n}, {numerator: 0n, denominator: 1n}]);
    expect(calls()).toBe(129); job.step(); job.cancel(); expect(calls()).toBe(129);
  });
  it('bounds one worst-case step to 16*128 draws and stops all further work on cancellation', () => {
    const calls = injectDraws(() => MAX_HASH), job = simulate(1024, 0, REF.rejection.validators);
    const p = job.step(16).progress; consistent(p);
    expect(p).toMatchObject({status: 'running', processedRounds: 16, samplingExhaustedRounds: 16, selectedRounds: 0, remainingRounds: 1008, totalDraws: 2048});
    for (const f of p.frequencies) {expect(f.observedShare).toBeNull(); expect(f.difference).toBeNull();}
    expect(calls()).toBe(2048); job.cancel(); job.step(16); expect(calls()).toBe(2048);
  });
});

describe('bounded multi-round sessions, exact frequencies and cancellation-compatible stepping', () => {
  it('publishes explicit finite defaults and does not start hashing draws on creation', () => {
    expect(POS_LIMITS).toEqual({validators: 128, idBytes: 64, maxRounds: 1024, defaultRounds: 64, maxDraws: 128, batchRounds: 16, defaultBatchRounds: 1});
    const spy = vi.spyOn(hashUtils, 'sha256Hex'), job = createPosSimulation({validators: ONE, seed: SEED, startRound: 0});
    expect(job.roundCount).toBe(64); expect(spy).toHaveBeenCalledTimes(1); // snapshot hash, no candidate
    const p = job.snapshot(); consistent(p); expect(p).toMatchObject({status: 'ready', processedRounds: 0, remainingRounds: 64, totalDraws: 0, nextRound: 0n});
    expect(p.frequencies[0].observedShare).toBeNull(); expect(job.step().processedThisBatch).toBe(1);
  });
  it('matches every round, count and frequency of the independent 1024-round simulation', () => {
    const job = simulate(1024), p = finish(job, 16); consistent(p);
    expect(p).toMatchObject({processedRounds: 1024, selectedRounds: 1024, samplingExhaustedRounds: 0,
      remainingRounds: 0, nextRound: 1024n, totalDraws: REF.main.simulation1024.totalDraws});
    expect(p.results.map(r => r.proposer?.id).join('')).toBe(REF.main.simulation1024.proposers);
    expect(Object.fromEntries(p.frequencies.map(f => [f.id, f.selections]))).toEqual(REF.main.simulation1024.tallies);
    for (const [i, r] of p.results.entries()) expect(r.round).toBe(BigInt(i));
    expect(p.frequencies[0]).toMatchObject({theoreticalShare: {numerator: 10n, denominator: 100n},
      observedShare: {numerator: 107n, denominator: 1024n}, difference: {numerator: 460n, denominator: 102400n}});
    expect(p.frequencies[1].difference).toEqual({numerator: 4180n, denominator: 102400n});
    expect(p.frequencies[2].difference).toEqual({numerator: -4640n, denominator: 102400n});
    expect(p.frequencies.reduce((n, f) => n + f.difference!.numerator, 0n)).toBe(0n);
  });
  it('produces identical rounds across batch sizes and idle snapshots, without background work', () => {
    const reference = finish(simulate(16), 16), one = simulate(16);
    const before = one.snapshot(); expect(one.snapshot()).toEqual(before);
    expect(finish(one, 1)).toEqual(reference);
    const mixed = simulate(16); expect(mixed.step(3).processedThisBatch).toBe(3);
    expect(mixed.step(7).processedThisBatch).toBe(7); expect(mixed.step(16).processedThisBatch).toBe(6);
    expect(mixed.snapshot()).toEqual(reference); for (const [i, r] of reference.results.entries()) checkRound(r, REF.main.rounds[i]);
  });
  it('supports an explicit new job from nextRound with the same seed and input, without replay or lost rounds', () => {
    const first = simulate(16); first.step(5); const stopped = first.cancel();
    expect(stopped).toMatchObject({status: 'cancelled', nextRound: 5n, processedRounds: 5, remainingRounds: 11});
    const second = simulate(11, stopped.nextRound), rest = finish(second, 16);
    const combined = [...stopped.results, ...rest.results];
    expect(combined).toEqual(finish(simulate(16), 16).results);
    expect(rest.frequencies.reduce((n, f) => n + f.selections, 0)).toBe(11); // new-job local tallies
    expect(first.step(16)).toEqual({processedThisBatch: 0, progress: stopped});
  });
  it('keeps completed and cancelled sessions terminal/idempotent, including cancellation before the first round', () => {
    const spy = vi.spyOn(hashUtils, 'sha256Hex'), job = simulate(1), p = job.step().progress, calls = spy.mock.calls.length;
    expect(p.status).toBe('completed'); expect(job.cancel()).toEqual(p); expect(job.step().progress).toEqual(p); expect(spy).toHaveBeenCalledTimes(calls);
    const early = simulate(2), cancelled = early.cancel(), stoppedCalls = spy.mock.calls.length;
    expect(cancelled).toMatchObject({status: 'cancelled', nextRound: 0n, processedRounds: 0, totalDraws: 0});
    expect(early.step().processedThisBatch).toBe(0); expect(early.cancel()).toEqual(cancelled); expect(spy).toHaveBeenCalledTimes(stoppedCalls);
  });
  it('accepts the last uint64 round and reports null when no index remains', () => {
    const p = simulate(1, POS_UINT64_MAX, REF.maxTotal.validators).step().progress;
    expect(p).toMatchObject({status: 'completed', nextRound: null, processedRounds: 1}); checkRound(p.results[0], REF.maxTotal.lastRound);
    expect(() => simulate(2, POS_UINT64_MAX)).toThrow(/exceed uint64/);
    expect(() => simulate(1, p.nextRound)).toThrow(PosInputError);
  });
  it.each([0, -1, 1025, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '', '01', '0x1', null, undefined, true])(
    'rejects invalid round budgets %# before hashing', roundCount => {
      const spy = vi.spyOn(hashUtils, 'sha256Hex');
      expect(() => createPosSimulation({validators: REF.main.validators, seed: SEED, startRound: 0, roundCount})).toThrow(PosInputError);
      expect(spy).not.toHaveBeenCalled();
    });
  it.each([0, -1, 17, 1.5, NaN, Infinity, '', '01', '0x1', null, true])('rejects invalid step sizes %# without advancing state', batch => {
    const job = simulate(), before = job.snapshot(), spy = vi.spyOn(hashUtils, 'sha256Hex');
    expect(() => job.step(batch)).toThrow(PosInputError); expect(job.snapshot()).toEqual(before); expect(spy).not.toHaveBeenCalled();
  });
  it.each([-1n, POS_UINT64_MAX + 1n, 1.5, '01', '0x1', Number.MAX_SAFE_INTEGER + 1, null])('rejects invalid start round %#', startRound => {
    expect(() => simulate(1, startRound)).toThrow(PosInputError);
  });
  it('rejects malformed simulation schemas and prevents forged counters/budgets', () => {
    const valid = {validators: ONE, seed: SEED, startRound: 0};
    for (const key of Object.keys(valid)) {const v: Record<string, unknown> = {...valid}; delete v[key]; expect(() => createPosSimulation(v)).toThrow(PosInputError);}
    for (const extra of ['processedRounds', 'results', 'nextRound', 'random', 'jobId']) expect(() => createPosSimulation({...valid, [extra]: 1})).toThrow(PosInputError);
    expect(() => createPosSimulation([])).toThrow(PosInputError);
  });
  it('preserves large start indices and accepts exact decimal/bigint counts without Number rounding', () => {
    const large = simulate(1, '9007199254740993').step().progress;
    expect(large.startRound).toBe(9007199254740993n); expect(large.nextRound).toBe(9007199254740994n);
    expect(simulate('2', 0n).step(2n).progress).toEqual(simulate(2n, '0').step('2').progress);
  });
  it('owns immutable inputs, results, frequency fractions and detached encoding buffers', () => {
    const rows = REF.main.validators.map(v => ({id: v.id as string, stake: v.stake as string, eligible: v.eligible as boolean}));
    const job = simulate(2, 0, rows), initial = job.snapshot();
    rows[0].stake = '999'; rows.reverse();
    const frozen = job.validatorSnapshot, bytes = encodePosValidators(REF.main.validators), draw = encodePosDraw({seed: SEED, snapshotHash: frozen.hash, round: 0, drawCounter: 0});
    bytes.fill(255); draw.fill(255); expect(job.validatorSnapshot.hash).toBe(REF.main.snapshot.hash);
    expect(() => Object.assign(job, {roundCount: 999999})).toThrow(TypeError);
    expect(() => Object.assign(frozen.validators[0], {weight: 999n})).toThrow(TypeError);
    expect(() => Object.assign(frozen.validators[0].theoreticalShare, {numerator: 999n})).toThrow(TypeError);
    const first = job.step().progress; checkRound(first.results[0], REF.main.rounds[0]);
    expect(() => (first.results as PosRoundResult[]).pop()).toThrow(TypeError);
    expect(() => Object.assign(first.results[0], {round: 99n})).toThrow(TypeError);
    expect(() => Object.assign(first.frequencies[0].observedShare!, {numerator: 999n})).toThrow(TypeError);
    job.step(); expect(initial.processedRounds).toBe(0); expect(first.processedRounds).toBe(1); expect(first.results).toHaveLength(1);
    expect(hashPosDraw({seed: SEED, snapshotHash: frozen.hash, round: 0, drawCounter: 0})).toBe(REF.main.draws[0].hash);
  });
});
