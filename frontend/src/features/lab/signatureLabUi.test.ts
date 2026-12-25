import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createSignatureForm, MAX_SIGNATURE_JSON_CHARS, SIGNATURE_FIXTURES} from './signatureFixtures';
import {labErrorText} from './labErrorText';
import {processSignatureJob} from './signatureLabUi';

const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});});
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); vi.unstubAllGlobals();});
const execute = (change = {}, fixture: 'mail' | 'authorization' = 'mail') => processSignatureJob({id: 9, form: {...createSignatureForm(fixture), ...change}});
const read = async (change = {}, fixture: 'mail' | 'authorization' = 'mail') => {
  const result = await execute(change, fixture); if (result.kind !== 'result') throw Error('Expected analysis'); return result;
};

describe('public fixture and Worker/model integration', () => {
  it.each(SIGNATURE_FIXTURES)('matches independent literal hashes and recovered signer for $id', async fixture => {
    const result = await read({}, fixture.id);
    expect(result.hashes).toEqual(fixture.hashes);
    expect(result.verification).toMatchObject({status: 'valid', cryptographicallyValid: true, recoveredSigner: fixture.expectedSigner});
    expect(result.errors).toEqual({});
    expect(result.policy?.policyAccepted).toBe(fixture.id === 'authorization' ? true : undefined);
  });
  it('creates independent forms and keeps original signatures immutable through edits', () => {
    const form = createSignatureForm(); form.signature = 'edited'; form.name = 'changed';
    expect(createSignatureForm().signature).toBe(SIGNATURE_FIXTURES[0].signature);
    expect(createSignatureForm().name).toBe('Ether Mail');
  });
  it.each([{name: 'Another domain'}, {version: '2'}, {chainId: '2'},
    {verifyingContract: '0x1111111111111111111111111111111111111111'}, {expectedSigner: '0x1111111111111111111111111111111111111111'},
    {messageJson: JSON.stringify({...SIGNATURE_FIXTURES[0].document.message, contents: 'edited'})}])('reports signer mismatch for edits %j', async change => {
    const result = await read(change); expect(result.verification?.status).toBe('signer-mismatch'); expect(result.verification?.cryptographicallyValid).toBe(false);
  });
  it.each(['{', 'null', '[]', '{}', '{"contents":true}'])('reports malformed/invalid JSON message %s', async messageJson => {
    const result = await read({messageJson}); expect(result.hashes).toBeUndefined(); expect(result.errors.messageJson).toBeTruthy();
  });
  it('bounds JSON parsing before passing input to the model', async () => {
    expect(labErrorText('signatureLabUi', (await read({messageJson: 'a'.repeat(MAX_SIGNATURE_JSON_CHARS + 1)})).errors.messageJson)).toContain('16.384');
  });
  it.each([{signature: 'bad'}, {expectedSigner: 'bad'}, {chainId: '-1'}, {verifyingContract: 'bad'}])('maps invalid field %j to a visible input error', async change => {
    const result = await read(change); expect(result.errors[Object.keys(change)[0]]).toBeTruthy(); expect(result.verification).toBeUndefined();
  });
  it('retains typed-data hashes when only signature format is wrong', async () => {
    const result = await read({signature: '0x12'}); expect(result.hashes).toEqual(SIGNATURE_FIXTURES[0].hashes); expect(result.errors.signature).toBeTruthy();
  });
  it('distinguishes invalid curve scalars from malformed signature and never accepts them', async () => {
    const result = await read({signature: '0x' + '00'.repeat(64) + '1b'}, 'authorization');
    expect(result.errors).toEqual({}); expect(result.verification?.status).toBe('invalid-signature'); expect(result.policy?.policyAccepted).toBe(false);
  });
  it.each([
    [{expectedNonce: '8'}, ['nonce-used']], [{expectedNonce: '6'}, ['unexpected-nonce']],
    [{now: '2000000001'}, ['deadline-expired']], [{now: '2000000001', expectedNonce: '8'}, ['nonce-used', 'deadline-expired']],
  ])('separates valid cryptography from rejected policy %j', async (change, reasons) => {
    const result = await read(change, 'authorization'); expect(result.verification?.cryptographicallyValid).toBe(true);
    expect(result.hashes).toEqual(SIGNATURE_FIXTURES[1].hashes); expect(result.policy?.policyAccepted).toBe(false); expect(result.policy?.reasons).toEqual(reasons);
  });
  it('does not label invalid policy input accepted even when cryptography is valid', async () => {
    const result = await read({now: 'bad'}, 'authorization'); expect(result.verification?.cryptographicallyValid).toBe(true);
    expect(result.policy).toBeUndefined(); expect(result.errors.now).toBeTruthy();
  });
  it('preserves large uint256 strings and independently expected digest without rounding', async () => {
    const message = {...SIGNATURE_FIXTURES[1].document.message, nonce: '9007199254740993'};
    const result = await read({messageJson: JSON.stringify(message), expectedNonce: message.nonce}, 'authorization');
    expect(result.hashes?.signingDigest).toBe('0x0488e4551e653b7331a77ce0408a69277a3ca78999709d5ca9b28831d9685004');
    expect(result.policy?.nonceValid).toBe(true); expect(result.policy?.policyAccepted).toBe(false); expect(result.verification?.status).toBe('signer-mismatch');
  });
  it('rejects unsafe JSON number representations rather than silently accepting rounded values', async () => {
    const form = createSignatureForm('authorization');
    const result = await read({messageJson: form.messageJson.replace('"7"', '9007199254740993')}, 'authorization');
    expect(result.errors.messageJson).toBeTruthy(); expect(result.hashes).toBeUndefined();
  });
  it('keeps the uint256 maximum exact through the form/model boundary and rejects overflow', async () => {
    const maximum = ((1n << 256n) - 1n).toString();
    const message = {...SIGNATURE_FIXTURES[1].document.message, nonce: maximum, deadline: maximum};
    const result = await read({chainId: maximum, messageJson: JSON.stringify(message), expectedNonce: maximum, now: maximum}, 'authorization');
    expect(result.errors).toEqual({}); expect(result.verification?.status).toBe('signer-mismatch');
    expect(result.policy).toMatchObject({nonceValid: true, deadlineValid: true, policyAccepted: false});
    expect((await read({chainId: (1n << 256n).toString()})).errors.chainId).toBeTruthy();
  });
});
