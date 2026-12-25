import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {labErrorText} from './labErrorText';
import {createPowSearch, POW_UINT256_MAX, PowInputError} from './powModel';
import {POW_VECTORS as REF} from './powModel.fixtures';
import {createPowForm, createPowTamper, flipPowHash, powInputError, powPreset, preparePowForm,
  validatePowEvent, verifyPowTamper, type PowEvent} from './powLabUi';
const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});});
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); vi.unstubAllGlobals(); vi.clearAllMocks();});
function event() {
  const prepared = preparePowForm(createPowForm()), session = createPowSearch({template: prepared.template, startNonce: 0, maxAttempts: 4096});
  session.step(); const progress = session.step().progress;
  return {prepared, event: {type: 'FOUND', jobId: 1, progress} as PowEvent};
}
describe('PoW form/model/protocol adapters', () => {
  it('matches the exact approved first header, target and payload hash with no search', () => {
    const p = preparePowForm(createPowForm());
    expect(p.headerHex).toBe(REF.main.first.headerHex); expect(p.initialHash).toBe(REF.main.first.hash);
    expect(p.initialProgress.attempts).toBe(0); expect(p.template.payloadHash).toBe(REF.main.template.payloadHash);
    expect(p.targetHex).toBe(REF.difficulty[7].targetHex); expect(p.probabilityDenominator).toBe(256n);
  });
  it.each([1, 8, 20])('derives exact target/probability for %s bits', bits => {
    const p = preparePowForm({...createPowForm(), difficultyBits: String(bits)});
    expect(p.targetHex).toBe(REF.difficulty[bits - 1].targetHex); expect(p.probabilityDenominator.toString()).toBe(({1: '2', 8: '256', 20: '1048576'})[bits]);
  });
  it('provides bounded deterministic presets and the exact uint64 boundary', () => {
    expect(preparePowForm(powPreset('exhausted')).maxAttempts).toBe(376);
    const controls = preparePowForm(powPreset('controls')); expect(controls.maxAttempts).toBe(100000);
    expect(controls.initialHash).toBe('0x7b5617f221915c8005cf0051c8618283095a3aad2a263913675499d5a7d1b127');
    expect(preparePowForm(powPreset('boundary')).startNonce).toBe(18446744073709551615n);
    expect(createPowForm()).not.toBe(createPowForm());
  });
  it.each([{difficultyBits: '0'}, {difficultyBits: '21'}, {startNonce: '-1'}, {height: '18446744073709551616'},
    {maxAttempts: '100001'}, {startNonce: '18446744073709551615'}, {payload: '🚀'.repeat(257)}, {previousHash: 'bad'}])('rejects invalid form before creating a Worker case %#', change => {
    expect(() => preparePowForm({...createPowForm(), ...change})).toThrow(PowInputError);
  });
  it('rejects non-text/extra/accessor form fields without executing getters', () => {
    const getter = vi.fn(), form = createPowForm(); Object.defineProperty(form, 'payload', {get: getter});
    for (const v of [form, null, {...createPowForm(), maxAttempts: 100}, {...createPowForm(), extra: 'field'}]) expect(() => preparePowForm(v)).toThrow(PowInputError);
    expect(getter).not.toHaveBeenCalled();
  });
  it('accepts genuine FOUND and rejects fabricated/contradictory Worker outcomes', () => {
    const {prepared, event: valid} = event(); expect(() => validatePowEvent(valid, prepared, 256)).not.toThrow();
    if (valid.type !== 'FOUND') throw Error('Expected proof');
    const changes = [
      {...valid, progress: {...valid.progress, attempts: 0}},
      {...valid, progress: {...valid.progress, nextNonce: 376n}},
      {...valid, progress: {...valid.progress, remainingAttempts: 1}},
      {...valid, progress: {...valid.progress, solution: {...valid.progress.solution!, hash: '0x' + '00'.repeat(32)}}},
      {...valid, progress: {...valid.progress, lastAttempt: {...valid.progress.lastAttempt!, hash: '0x' + '00'.repeat(32)}}},
      {...valid, type: 'EXHAUSTED'}, {...valid, type: 'PAUSED'}, {...valid, type: 'unknown'},
    ];
    for (const invalid of changes) expect(() => validatePowEvent(invalid as PowEvent, prepared, 256)).toThrow();
    expect(() => validatePowEvent(valid, prepared, 378)).toThrow();
  });
  it('rejects false exhaustion and unbounded errors while accepting real empty progress', () => {
    const p = preparePowForm(createPowForm());
    expect(() => validatePowEvent({type: 'RUNNING', jobId: 1, progress: p.initialProgress}, p, 0)).not.toThrow();
    expect(() => validatePowEvent({type: 'EXHAUSTED', jobId: 1, progress: {...p.initialProgress, status: 'exhausted', exhaustionReason: 'attempt-budget'}}, p, 0)).toThrow();
    expect(() => validatePowEvent({type: 'INPUT_ERROR', jobId: 1, error: {path: 'x', message: 'x'.repeat(241)}}, p, 0)).toThrow();
  });
  it('checks the original claim and recomputed PoW separately, with an independently fixed valid tampering case', () => {
    const p = preparePowForm(createPowForm()), proof = {nonce: 376n, hash: REF.main.solution.hash}, form = createPowTamper(p.template, proof);
    expect(verifyPowTamper(p.template, proof, form)).toMatchObject({valid: true, originalMatches: true, hash: REF.main.solution.hash});
    const changed = verifyPowTamper(p.template, proof, {...form, target: POW_UINT256_MAX.toString()});
    expect(changed).toMatchObject({valid: true, originalMatches: false, nonce: 376n, hash: '0x71d3a5023777d38c1f797c4e37cb9be85d28da81e3aff84634dfce2707b49d04'});
  });
  it.each(['nonce', 'previousHash', 'payloadHash', 'target'] as const)('detects the old claim no longer matches after changing %s, without searching', key => {
    const p = preparePowForm(createPowForm()), proof = {nonce: 376n, hash: REF.main.solution.hash}, form = createPowTamper(p.template, proof);
    const value = key === 'nonce' ? '377' : key === 'target' ? POW_UINT256_MAX.toString() : flipPowHash(form[key]);
    expect(verifyPowTamper(p.template, proof, {...form, [key]: value}).originalMatches).toBe(false);
  });
  it('keeps tampering invalid inputs separate from a valid-but-failed comparison', () => {
    const p = preparePowForm(createPowForm()), proof = {nonce: 376n, hash: REF.main.solution.hash}, form = createPowTamper(p.template, proof);
    expect(() => verifyPowTamper(p.template, proof, {...form, target: '0'})).toThrow(PowInputError);
    expect(labErrorText('powLabUi', powInputError(new PowInputError('search.range', 'private raw exception')).message)).toContain('vượt miền uint64');
    expect(powInputError(new PowInputError('header.previousHash', 'raw input')).message).not.toContain('raw input');
  });
});
