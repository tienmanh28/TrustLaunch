/**
 * Independent references, reproduced 2026-11-12 (offline):
 * - Published Ether Mail: https://eips.ethereum.org/EIPS/eip-712#test-cases
 *   https://raw.githubusercontent.com/ethereum/EIPs/master/assets/eip-712/Example.js
 *   Published reference uses ethereumjs-util 7.1.3 / ethereumjs-abi 0.6.9.
 * - Additional UTF-8 authorization, large integer, empty version and array/scalar
 *   vectors: independent Python ABI-word encoding + Rust Keccak in Foundry cast.
 *   Python 3.14.4; cast 1.7.1, commit 4072e48705af9d93e3c0f6e29e93b5e9a40caed8.
 *   Rust/alloy typed-data hashing/recovery cross-checks every reference vector.
 * Tests contain fixed public data/signatures, no private key, signing or RPC.
 * The generator below is documentation only, NOT executed/imported by tests.
 * Reproduce by running the enclosed Python with cast on PATH; no npm install.
 * BEGIN INDEPENDENT PYTHON
 * import json, subprocess
 *
 * def run(*args):
 *     return subprocess.check_output(args, text=True).strip()
 * def kh(data):
 *     return run('cast', 'keccak', '0x' + data.hex())
 * def unhex(h):
 *     return bytes.fromhex(h.removeprefix('0x'))
 * def th(s):
 *     return unhex(kh(s.encode('utf-8')))
 * def uint(n):
 *     return (int(n) % (2**256)).to_bytes(32, 'big')
 * def addr(a):
 *     return unhex(a).rjust(32, b'\0')
 * DOMAIN_FIELDS = [{'name': n, 'type': t} for n,t in [('name','string'),('version','string'),('chainId','uint256'),('verifyingContract','address')]]
 * SIGNER = '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826'
 * CONTRACT = '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC'
 * PERSON = [{'name':'name','type':'string'}, {'name':'wallet','type':'address'}]
 * def domain(name='Ether Mail', version='1', chain=1):
 *     return dict(name=name, version=version, chainId=chain, verifyingContract=CONTRACT)
 * def dh(d):
 *     return kh(th('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)') + th(d['name']) + th(d['version']) + uint(d['chainId']) + addr(d['verifyingContract']))
 * def person(p):
 *     return unhex(kh(th('Person(string name,address wallet)') + th(p['name']) + addr(p['wallet'])))
 * def hashes(d, mh):
 *     h = dh(d)
 *     return dict(domainSeparator=h, messageHash=mh, signingDigest=kh(b'\x19\x01'+unhex(h)+unhex(mh)))
 * mail = dict(domain=domain(), types=dict(EIP712Domain=DOMAIN_FIELDS, Person=PERSON, Mail=[{'name':n,'type':t} for n,t in [('from','Person'),('to','Person'),('contents','string')]]), primaryType='Mail', message={'from':{'name':'Cow','wallet':SIGNER},'to':{'name':'Bob','wallet':'0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB'},'contents':'Hello, Bob!'})
 * mh = kh(th('Mail(Person from,Person to,string contents)Person(string name,address wallet)') + person(mail['message']['from']) + person(mail['message']['to']) + th(mail['message']['contents']))
 * mail_hashes = hashes(mail['domain'], mh)
 * assert mail_hashes == dict(domainSeparator='0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f', messageHash='0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e', signingDigest='0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2')
 * auth = dict(domain=domain('TrustLaunch Signature Lab', '1', 11155111), types=dict(EIP712Domain=DOMAIN_FIELDS, LabAuthorization=[{'name':n,'type':t} for n,t in [('action','string'),('nonce','uint256'),('deadline','uint256')]]), primaryType='LabAuthorization', message=dict(action='Học chữ ký 🚀',nonce=7,deadline=2000000000))
 * def ah(a):
 *     m=a['message']
 *     return hashes(a['domain'], kh(th('LabAuthorization(string action,uint256 nonce,uint256 deadline)') + th(m['action']) + uint(m['nonce']) + uint(m['deadline'])))
 * # Reference signing ONLY uses the PUBLIC example account defined in EIP-712 Example.js.
 * # It is never imported into runtime code, tests or a wallet; never use it for funds.
 * public_example_key = kh(b'cow')
 * results={}
 * for name, data, expected in [('mail',mail,mail_hashes), ('authorization',auth,ah(auth))]:
 *     sig=run('cast','wallet','sign','--data',json.dumps(data),'--private-key',public_example_key)
 *     # Rust/alloy EIP-712 hashing + recovery must agree with our independent ABI-word encoding.
 *     assert 'succeeded' in run('cast','wallet','verify','--data','--address',SIGNER,json.dumps(data),sig).lower()
 *     assert 'succeeded' in run('cast','wallet','verify','--no-hash','--address',SIGNER,expected['signingDigest'],sig).lower()
 *     results[name]=dict(typedData=data, hashes=expected, signature=sig, signer=SIGNER)
 * huge=json.loads(json.dumps(auth)); huge['message']['nonce']=9007199254740993
 * results['largeNonce']=ah(huge)
 * empty_version=json.loads(json.dumps(auth)); empty_version['domain']['version']=''
 * results['emptyVersion']=ah(empty_version)
 * mix=dict(domain=domain(), types=dict(EIP712Domain=DOMAIN_FIELDS, Person=PERSON, Example=[{'name':n,'type':t} for n,t in [('active','bool'),('data','bytes'),('tag','bytes4'),('delta','int8'),('values','uint256[]'),('people','Person[]')]]), primaryType='Example', message=dict(active=True,data='0x00ff',tag='0x12345678',delta=-7,values=[1,2,3],people=[mail['message']['from'],mail['message']['to']]))
 * mixed_hash=kh(th('Example(bool active,bytes data,bytes4 tag,int8 delta,uint256[] values,Person[] people)Person(string name,address wallet)')+uint(1)+unhex(kh(unhex('0x00ff')))+unhex('0x12345678').ljust(32,b'\0')+uint(-7)+unhex(kh(b''.join(uint(i) for i in [1,2,3])))+unhex(kh(b''.join(person(p) for p in mix['message']['people']))))
 * results['mixed']=dict(typedData=mix,hashes=hashes(mix['domain'],mixed_hash))
 * fixed=json.loads(json.dumps(mix)); fixed['types']['Example'][4]['type']='uint256[3]'
 * fixed_hash=kh(th('Example(bool active,bytes data,bytes4 tag,int8 delta,uint256[3] values,Person[] people)Person(string name,address wallet)')+uint(1)+unhex(kh(unhex('0x00ff')))+unhex('0x12345678').ljust(32,b'\0')+uint(-7)+unhex(kh(b''.join(uint(i) for i in [1,2,3])))+unhex(kh(b''.join(person(p) for p in mix['message']['people']))))
 * results['fixedArray']=hashes(fixed['domain'],fixed_hash)
 * for data, expected in [(huge,results['largeNonce']), (empty_version,results['emptyVersion']), (mix,results['mixed']['hashes']), (fixed,results['fixedArray'])]:
 *     sig=run('cast','wallet','sign','--data',json.dumps(data),'--private-key',public_example_key)
 *     assert 'succeeded' in run('cast','wallet','verify','--data','--address',SIGNER,json.dumps(data),sig).lower()
 *     assert 'succeeded' in run('cast','wallet','verify','--no-hash','--address',SIGNER,expected['signingDigest'],sig).lower()
 * print(json.dumps(results,ensure_ascii=False,indent=2))
 * END INDEPENDENT PYTHON
 */
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {evaluateSignaturePolicy, hashSignatureTypedData, recoverSignatureSigner, SIGNATURE_LAB_LIMITS,
  SignatureLabInputError, verifySignatureTypedData} from './signatureLab';

const MAIL = {
  "domain": {
    "name": "Ether Mail",
    "version": "1",
    "chainId": 1,
    "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
  },
  "types": {
    "EIP712Domain": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "version",
        "type": "string"
      },
      {
        "name": "chainId",
        "type": "uint256"
      },
      {
        "name": "verifyingContract",
        "type": "address"
      }
    ],
    "Person": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "wallet",
        "type": "address"
      }
    ],
    "Mail": [
      {
        "name": "from",
        "type": "Person"
      },
      {
        "name": "to",
        "type": "Person"
      },
      {
        "name": "contents",
        "type": "string"
      }
    ]
  },
  "primaryType": "Mail",
  "message": {
    "from": {
      "name": "Cow",
      "wallet": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826"
    },
    "to": {
      "name": "Bob",
      "wallet": "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB"
    },
    "contents": "Hello, Bob!"
  }
};
const MAIL_HASHES = {
  "domainSeparator": "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f",
  "messageHash": "0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e",
  "signingDigest": "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2"
};
const MAIL_SIGNATURE = '0x4355c47d63924e8a72e509b65029052eb6c299d53a04e167c5775fd466751c9d07299936d304c153f6443dfa05f40ff007d72911b6f72307f996231605b915621c';
const AUTH = {
  "domain": {
    "name": "TrustLaunch Signature Lab",
    "version": "1",
    "chainId": 11155111,
    "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
  },
  "types": {
    "EIP712Domain": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "version",
        "type": "string"
      },
      {
        "name": "chainId",
        "type": "uint256"
      },
      {
        "name": "verifyingContract",
        "type": "address"
      }
    ],
    "LabAuthorization": [
      {
        "name": "action",
        "type": "string"
      },
      {
        "name": "nonce",
        "type": "uint256"
      },
      {
        "name": "deadline",
        "type": "uint256"
      }
    ]
  },
  "primaryType": "LabAuthorization",
  "message": {
    "action": "Học chữ ký 🚀",
    "nonce": 7,
    "deadline": 2000000000
  }
};
const AUTH_HASHES = {
  "domainSeparator": "0x2356636cc7956efa8dd93c4ea601238fcf1ddeaa4cda888c125baeb849829f77",
  "messageHash": "0x0313b0e44582d1d7b09e26a0ff06983f1943f804af8bd5f4814342e150bdddeb",
  "signingDigest": "0x6a7830f794adf038313292e0a48c549b94f68e241dccc2beda60f05a17e0f5ed"
};
const AUTH_SIGNATURE = '0x87a1976a7fcb8b391fdfbde466b19ff0808a78e51b625db0cbc5e294c42b68e51aa5b43cfa7f317447124479a9c5c6237c30af5c53571345044e3b0b1cfd5ade1c';
const MIXED = {
  "domain": {
    "name": "Ether Mail",
    "version": "1",
    "chainId": 1,
    "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
  },
  "types": {
    "EIP712Domain": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "version",
        "type": "string"
      },
      {
        "name": "chainId",
        "type": "uint256"
      },
      {
        "name": "verifyingContract",
        "type": "address"
      }
    ],
    "Person": [
      {
        "name": "name",
        "type": "string"
      },
      {
        "name": "wallet",
        "type": "address"
      }
    ],
    "Example": [
      {
        "name": "active",
        "type": "bool"
      },
      {
        "name": "data",
        "type": "bytes"
      },
      {
        "name": "tag",
        "type": "bytes4"
      },
      {
        "name": "delta",
        "type": "int8"
      },
      {
        "name": "values",
        "type": "uint256[]"
      },
      {
        "name": "people",
        "type": "Person[]"
      }
    ]
  },
  "primaryType": "Example",
  "message": {
    "active": true,
    "data": "0x00ff",
    "tag": "0x12345678",
    "delta": -7,
    "values": [
      1,
      2,
      3
    ],
    "people": [
      {
        "name": "Cow",
        "wallet": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826"
      },
      {
        "name": "Bob",
        "wallet": "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB"
      }
    ]
  }
};
const MIXED_HASHES = {
  "domainSeparator": "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f",
  "messageHash": "0x7f9ab2bd34fa841bc9205a457215722861f3a73a9dc24387450cb40a808542f9",
  "signingDigest": "0xac53a6c01638f68723c8d4efce926164be66b3b2fc7fede4269a5cff93c07ee1"
};
const LARGE_NONCE_HASHES = {
  "domainSeparator": "0x2356636cc7956efa8dd93c4ea601238fcf1ddeaa4cda888c125baeb849829f77",
  "messageHash": "0x90e2514774f8de17cf919d5cddc623752ff67c7c4e25aa83c2b011cde31d6883",
  "signingDigest": "0x0488e4551e653b7331a77ce0408a69277a3ca78999709d5ca9b28831d9685004"
};
const EMPTY_VERSION_HASHES = {
  "domainSeparator": "0xedd8b58255c85f087c539cf47630e201fd84c44f20d59906dbab223ef6b5434c",
  "messageHash": "0x0313b0e44582d1d7b09e26a0ff06983f1943f804af8bd5f4814342e150bdddeb",
  "signingDigest": "0xc7cdced891ee569468e76efc500cd1eaea5f396578092f3bf9ae71578f6bdf76"
};
const FIXED_ARRAY_HASHES = {
  "domainSeparator": "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f",
  "messageHash": "0x7d831633148addc24a036e767271fa0612f65e25aaeef3fae5ae2cd0f959afcb",
  "signingDigest": "0x5df438c8d469026cd23dac9de8e8eb5f268ea96e9c15a4ad89efe1ad4f1b35a0"
};
const SIGNER = '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826';
const OTHER = '0x1111111111111111111111111111111111111111';

const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {
  vi.stubGlobal('fetch', fetch.mockRejectedValue(new Error('No network in this lab')));
  vi.stubGlobal('ethereum', {request: wallet.mockRejectedValue(new Error('No wallet in this lab'))});
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled();
  vi.unstubAllGlobals(); fetch.mockReset(); wallet.mockReset();
});
const clone = <T>(value: T): T => structuredClone(value);
const verifyMail = (input: unknown = MAIL, signature: unknown = MAIL_SIGNATURE, expected: unknown = SIGNER) =>
  verifySignatureTypedData(input, signature, expected);
const policy = (context: unknown = {expectedNonce: 7, now: 1_999_999_999}, input: unknown = AUTH, signature: unknown = AUTH_SIGNATURE) =>
  evaluateSignaturePolicy(input, signature, SIGNER, context);

describe('published and independent EIP-712 golden vectors', () => {
  it('matches the published Ether Mail domain separator, message hash and signing digest', () => {
    expect(hashSignatureTypedData(MAIL)).toEqual(MAIL_HASHES);
    expect(new Set(Object.values(MAIL_HASHES)).size).toBe(3);
  });
  it('matches the independently encoded UTF-8 authorization vector', () => {
    expect(hashSignatureTypedData(AUTH)).toEqual(AUTH_HASHES);
  });
  it('matches independent bool, bytes, bytes4, int8, uint256[] and Person[] encoding', () => {
    expect(hashSignatureTypedData(MIXED)).toEqual(MIXED_HASHES);
  });
  it('retains an explicitly signed empty version string in the domain', () => {
    expect(hashSignatureTypedData({...AUTH, domain: {...AUTH.domain, version: ''}})).toEqual(EMPTY_VERSION_HASHES);
  });
  it('uses the same canonical four-field domain if EIP712Domain is omitted from types', () => {
    const {EIP712Domain: _, ...types} = MAIL.types;
    expect(hashSignatureTypedData({...MAIL, types})).toEqual(MAIL_HASHES);
  });
  it.each([9007199254740993n, '9007199254740993'])('keeps large nonce %s precise', nonce => {
    expect(hashSignatureTypedData({...AUTH, message: {...AUTH.message, nonce}})).toEqual(LARGE_NONCE_HASHES);
  });
  it('normalizes only integer/address representation, preserving signed bytes', () => {
    const doc = {...AUTH, domain: {...AUTH.domain, chainId: '11155111', verifyingContract: AUTH.domain.verifyingContract.toLowerCase()},
      message: {...AUTH.message, nonce: 7n, deadline: '2000000000'}};
    expect(hashSignatureTypedData(doc)).toEqual(AUTH_HASHES);
  });
  it('does not trim or normalize Unicode text', () => {
    const roots = ['é', 'e\u0301', ' é', 'é '].map(action => hashSignatureTypedData({...AUTH, message: {...AUTH.message, action}}).signingDigest);
    expect(new Set(roots).size).toBe(4);
  });
  it('preserves field order as part of the signed type, not JavaScript property order', () => {
    const reversed = {...MAIL, message: {contents: MAIL.message.contents, to: MAIL.message.to, from: MAIL.message.from}};
    expect(hashSignatureTypedData(reversed)).toEqual(MAIL_HASHES);
    const changed = {...MAIL, types: {...MAIL.types, Mail: [...MAIL.types.Mail].reverse()}};
    expect(hashSignatureTypedData(changed).signingDigest).not.toBe(MAIL_HASHES.signingDigest);
  });
  it('is deterministic and never mutates frozen typed data', async () => {
    function freeze(value: unknown) {
      if (value && typeof value === 'object') {Object.values(value).forEach(freeze); Object.freeze(value);}
    }
    const doc = clone(MAIL), before = JSON.stringify(doc); freeze(doc);
    for (let i = 0; i < 3; i++) {
      expect(hashSignatureTypedData(doc)).toEqual(MAIL_HASHES);
      expect(await recoverSignatureSigner(doc, MAIL_SIGNATURE)).toBe(SIGNER);
    }
    expect(JSON.stringify(doc)).toBe(before);
  });
});

describe('offline EOA signature recovery and expected-signer verification', () => {
  it.each([[MAIL, MAIL_SIGNATURE, MAIL_HASHES], [AUTH, AUTH_SIGNATURE, AUTH_HASHES]])('recovers the known public fixture signer', async (doc, signature, hashes) => {
    expect(await recoverSignatureSigner(doc, signature)).toBe(SIGNER);
    expect(await verifySignatureTypedData(doc, signature, SIGNER)).toEqual({...hashes, status: 'valid',
      cryptographicallyValid: true, recoveredSigner: SIGNER, expectedSigner: SIGNER});
  });
  it('does not accept a recovered signer merely because recovery succeeds', async () => {
    expect(await verifyMail(MAIL, MAIL_SIGNATURE, OTHER)).toEqual({...MAIL_HASHES, status: 'signer-mismatch',
      cryptographicallyValid: false, recoveredSigner: SIGNER, expectedSigner: OTHER});
  });
  it('compares addresses by their bytes and returns checksum addresses', async () => {
    expect(await verifyMail(MAIL, MAIL_SIGNATURE, SIGNER.toLowerCase())).toMatchObject({status: 'valid', expectedSigner: SIGNER, recoveredSigner: SIGNER});
  });
  it('captures validated data before asynchronous recovery; later edits cannot change an in-flight result', async () => {
    const input = clone(MAIL), pending = verifyMail(input);
    input.message.contents = 'changed during recovery'; input.domain.chainId = 2;
    expect(await pending).toEqual({...MAIL_HASHES, status: 'valid', cryptographicallyValid: true,
      recoveredSigner: SIGNER, expectedSigner: SIGNER});
    expect((await verifyMail(input)).cryptographicallyValid).toBe(false);
  });
  it('rejects a signature for a modified message without changing the domain separator', async () => {
    const changed = {...MAIL, message: {...MAIL.message, contents: 'Hello, Alice!'}}, result = await verifyMail(changed);
    expect(result).toMatchObject({status: 'signer-mismatch', cryptographicallyValid: false, domainSeparator: MAIL_HASHES.domainSeparator});
    expect(result.messageHash).not.toBe(MAIL_HASHES.messageHash); expect(result.signingDigest).not.toBe(MAIL_HASHES.signingDigest);
    expect(result.recoveredSigner).not.toBe(SIGNER);
  });
  it.each([
    ['name', {name: 'Different application'}], ['version', {version: '2'}],
    ['chainId', {chainId: 2}], ['verifyingContract', {verifyingContract: OTHER}],
  ])('does not verify for the expected signer after changing domain %s', async (_, change) => {
    const result = await verifyMail({...MAIL, domain: {...MAIL.domain, ...change}});
    expect(result).toMatchObject({status: 'signer-mismatch', cryptographicallyValid: false, messageHash: MAIL_HASHES.messageHash});
    expect(result.domainSeparator).not.toBe(MAIL_HASHES.domainSeparator);
    expect(result.signingDigest).not.toBe(MAIL_HASHES.signingDigest); expect(result.recoveredSigner).not.toBe(SIGNER);
  });
  it('rejects a modified recovery bit as a different signer', async () => {
    const result = await verifyMail(MAIL, MAIL_SIGNATURE.slice(0, -2) + '1b');
    expect(result.status).toBe('signer-mismatch'); expect(result.cryptographicallyValid).toBe(false);
    expect(result.recoveredSigner).not.toBe(SIGNER);
  });
  it('accepts the equivalent 0/1 recovery-byte representation', async () => {
    expect(await verifyMail(MAIL, MAIL_SIGNATURE.slice(0, -2) + '01')).toMatchObject({status: 'valid', recoveredSigner: SIGNER});
  });
  it('recovers the equivalent high-s signature without claiming uniqueness/replay protection', async () => {
    const order = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    const highS = (order - BigInt('0x' + MAIL_SIGNATURE.slice(66, 130))).toString(16).padStart(64, '0');
    const signature = MAIL_SIGNATURE.slice(0, 66) + highS + '1b';
    expect(await verifyMail(MAIL, signature)).toMatchObject({status: 'valid', recoveredSigner: SIGNER});
  });
  it.each([
    '0x' + '00'.repeat(64) + '1b',
    '0x' + 'ff'.repeat(32) + MAIL_SIGNATURE.slice(66),
    MAIL_SIGNATURE.slice(0, 66) + '00'.repeat(32) + '1c',
  ])('reports well-shaped but invalid curve scalars separately from malformed input', async signature => {
    expect(await recoverSignatureSigner(MAIL, signature)).toBeNull();
    expect(await verifyMail(MAIL, signature)).toEqual({...MAIL_HASHES, status: 'invalid-signature',
      cryptographicallyValid: false, recoveredSigner: null, expectedSigner: SIGNER});
  });
  it.each([null, 123, {}, '', '0x12', '0x' + 'gg'.repeat(65), MAIL_SIGNATURE.slice(0, -2), MAIL_SIGNATURE + '00',
    MAIL_SIGNATURE.slice(0, -2) + '23'])('rejects malformed/unsupported signature %s', async signature => {
    await expect(verifyMail(MAIL, signature)).rejects.toBeInstanceOf(SignatureLabInputError);
  });
  it.each(['', '0x123', 'not an address', SIGNER.slice(0, -1) + '7', null, 1])('rejects invalid expected signer %s', async expected => {
    await expect(verifyMail(MAIL, MAIL_SIGNATURE, expected)).rejects.toBeInstanceOf(SignatureLabInputError);
  });
});

describe('typed data validation and workload bounds', () => {
  const invalid: [string, unknown][] = [
    ['null', null], ['array', []], ['missing typed data', {}], ['extra root field', {...MAIL, extra: true}],
    ['missing domain', {...MAIL, domain: undefined}], ['extra domain field', {...MAIL, domain: {...MAIL.domain, salt: '0x00'}}],
    ['negative chain', {...MAIL, domain: {...MAIL.domain, chainId: -1}}],
    ['fractional chain', {...MAIL, domain: {...MAIL.domain, chainId: 1.5}}],
    ['unsafe chain', {...MAIL, domain: {...MAIL.domain, chainId: 9007199254740993}}],
    ['overflow chain', {...MAIL, domain: {...MAIL.domain, chainId: 1n << 256n}}],
    ['hex chain string', {...MAIL, domain: {...MAIL.domain, chainId: '0x1'}}],
    ['invalid contract', {...MAIL, domain: {...MAIL.domain, verifyingContract: '0x123'}}],
    ['malformed domain text', {...MAIL, domain: {...MAIL.domain, name: 1}}],
    ['unknown primary type', {...MAIL, primaryType: 'Missing'}], ['domain-only message', {...MAIL, primaryType: 'EIP712Domain'}],
    ['no types', {...MAIL, types: {}}], ['missing message', {...MAIL, message: undefined}],
    ['missing contents', {...MAIL, message: {from: MAIL.message.from, to: MAIL.message.to}}],
    ['untyped extra nonce', {...MAIL, message: {...MAIL.message, nonce: 7}}],
    ['wrong nested object', {...MAIL, message: {...MAIL.message, from: []}}],
    ['invalid nested address', {...MAIL, message: {...MAIL.message, from: {...MAIL.message.from, wallet: 'bad'}}}],
    ['non-string contents', {...MAIL, message: {...MAIL.message, contents: false}}],
    ['unpaired high surrogate', {...MAIL, message: {...MAIL.message, contents: '\ud800'}}],
    ['unpaired low surrogate', {...MAIL, message: {...MAIL.message, contents: '\udc00'}}],
    ['too many UTF-8 bytes', {...MAIL, message: {...MAIL.message, contents: '🚀'.repeat(257)}}],
    ['array count limit', {...MIXED, message: {...MIXED.message, values: Array(257).fill(1)}}],
    ['integer array hole', {...MIXED, message: {...MIXED.message, values: Array(2)}}],
    ['non-boolean', {...MIXED, message: {...MIXED.message, active: 'true'}}],
    ['odd bytes', {...MIXED, message: {...MIXED.message, data: '0x123'}}],
    ['bad bytes', {...MIXED, message: {...MIXED.message, data: '0xgg'}}],
    ['wrong bytes4 length', {...MIXED, message: {...MIXED.message, tag: '0x1234'}}],
    ['int8 overflow', {...MIXED, message: {...MIXED.message, delta: 128}}],
    ['int8 underflow', {...MIXED, message: {...MIXED.message, delta: -129}}],
    ['negative uint256', {...AUTH, message: {...AUTH.message, nonce: -1}}],
    ['overflow uint256', {...AUTH, message: {...AUTH.message, nonce: 1n << 256n}}],
    ['numeric exponent string', {...AUTH, message: {...AUTH.message, nonce: '1e3'}}],
    ['unsafe nonce', {...AUTH, message: {...AUTH.message, nonce: 9007199254740993}}],
  ];
  it.each(invalid)('rejects %s', (_, input) => {expect(() => hashSignatureTypedData(input)).toThrow(SignatureLabInputError);});
  it.each(['uint', 'int', 'uint7', 'int264', 'bytes0', 'bytes33', 'uint256[0]', 'uint256[257]', 'uint256[01]', 'Missing'])('rejects invalid field type %s', type => {
    expect(() => hashSignatureTypedData({...AUTH, types: {LabAuthorization: [{name: 'nonce', type}]}, message: {nonce: 1}})).toThrow(SignatureLabInputError);
  });
  it('rejects duplicate fields and custom overrides of the domain schema', () => {
    expect(() => hashSignatureTypedData({...MAIL, types: {...MAIL.types, Mail: [...MAIL.types.Mail, MAIL.types.Mail[0]]}})).toThrow(SignatureLabInputError);
    expect(() => hashSignatureTypedData({...MAIL, types: {...MAIL.types, EIP712Domain: [...MAIL.types.EIP712Domain].reverse()}})).toThrow(SignatureLabInputError);
  });
  it('rejects prototype keys, getters and host objects without invoking the getter', () => {
    expect(() => hashSignatureTypedData({...MAIL, types: JSON.parse('{"__proto__": []}')})).toThrow(SignatureLabInputError);
    const getter = vi.fn(() => MAIL.domain), input = {...MAIL}; Object.defineProperty(input, 'domain', {get: getter});
    expect(() => hashSignatureTypedData(input)).toThrow(SignatureLabInputError); expect(getter).not.toHaveBeenCalled();
    expect(() => hashSignatureTypedData(new Date(0))).toThrow(SignatureLabInputError);
  });
  it('rejects cyclic types and excessive schema depth before hashing', () => {
    const recursive = {...MAIL, primaryType: 'Node', types: {Node: [{name: 'children', type: 'Node[]'}]}, message: {children: []}};
    expect(() => hashSignatureTypedData(recursive)).toThrow(SignatureLabInputError);
    const types = Object.fromEntries(Array.from({length: 10}, (_, i) => ['T' + i, i ? [{name: 'next', type: 'T' + (i - 1)}] : []]));
    expect(() => hashSignatureTypedData({...MAIL, primaryType: 'T9', types, message: {}})).toThrow(SignatureLabInputError);
  });
  it('bounds repeated references in an acyclic schema and validates every occurrence', () => {
    const shared = {...MAIL, types: {...MAIL.types, Mail: Array.from({length: 32}, (_, i) => ({name: 'p' + i, type: 'Person'}))},
      message: Object.fromEntries(Array.from({length: 32}, (_, i) => ['p' + i, MAIL.message.from]))};
    const invalid = {...shared, message: {...shared.message, p31: {name: 'Cow', wallet: 'bad'}}};
    expect(() => hashSignatureTypedData(invalid)).toThrow(SignatureLabInputError);
    expect(hashSignatureTypedData(shared).domainSeparator).toBe(MAIL_HASHES.domainSeparator);
  });
  it('rejects schema count, field count, array depth and total workload over the bounds', () => {
    const types = Object.fromEntries(Array.from({length: 17}, (_, i) => ['T' + i, []]));
    expect(() => hashSignatureTypedData({...MAIL, primaryType: 'T0', types, message: {}})).toThrow(SignatureLabInputError);
    const manyFields = Array.from({length: 33}, (_, i) => ({name: 'f' + i, type: 'uint256'}));
    expect(() => hashSignatureTypedData({...AUTH, types: {LabAuthorization: manyFields}})).toThrow(SignatureLabInputError);
    expect(() => hashSignatureTypedData({...AUTH, types: {LabAuthorization: [{name: 'nonce', type: 'uint256' + '[]'.repeat(9)}]}})).toThrow(SignatureLabInputError);
    const fields = Array.from({length: 5}, (_, i) => ({name: 'f' + i, type: 'uint256[]'}));
    expect(() => hashSignatureTypedData({...AUTH, types: {LabAuthorization: fields},
      message: Object.fromEntries(fields.map(f => [f.name, Array(256).fill(1)]))})).toThrow(SignatureLabInputError);
    expect(() => hashSignatureTypedData({...AUTH, types: {LabAuthorization: [{name: 'texts', type: 'string[]'}]},
      message: {texts: Array(17).fill('a'.repeat(1024))}})).toThrow(SignatureLabInputError);
  });
  it('validates fixed arrays without silently padding/truncating them', () => {
    const types = {...MIXED.types, Example: MIXED.types.Example.map(f => f.name === 'values' ? {...f, type: 'uint256[3]'} : f)};
    expect(() => hashSignatureTypedData({...MIXED, types, message: {...MIXED.message, values: [1, 2]}})).toThrow(SignatureLabInputError);
    expect(hashSignatureTypedData({...MIXED, types})).toEqual(FIXED_ARRAY_HASHES);
  });
  it('exposes a bounded error path without including the original input content', () => {
    try {hashSignatureTypedData({...MAIL, message: {...MAIL.message, contents: 'PRIVATE'.repeat(1024)}}); throw Error('Expected rejection');}
    catch (error) {
      expect(error).toBeInstanceOf(SignatureLabInputError); expect((error as SignatureLabInputError).path).toBe('message.contents');
      expect((error as Error).message).not.toContain('PRIVATE');
    }
    expect(SIGNATURE_LAB_LIMITS).toMatchObject({types: 16, fields: 32, depth: 8, arrayLength: 256});
  });
});

describe('signed nonce/deadline versus independent application policy', () => {
  it('accepts a valid signature, expected nonce and unexpired deadline at a fixed time', async () => {
    expect(await policy()).toEqual({...AUTH_HASHES, status: 'valid', cryptographicallyValid: true,
      recoveredSigner: SIGNER, expectedSigner: SIGNER, nonceValid: true, deadlineValid: true, policyAccepted: true, reasons: []});
  });
  it('rejects an already-used nonce while ECDSA verification still succeeds', async () => {
    expect(await policy({expectedNonce: 8, now: 1_999_999_999})).toMatchObject({cryptographicallyValid: true,
      recoveredSigner: SIGNER, nonceValid: false, deadlineValid: true, policyAccepted: false, reasons: ['nonce-used']});
  });
  it('rejects a nonce ahead of the expected sequence', async () => {
    expect(await policy({expectedNonce: 6, now: 1_999_999_999})).toMatchObject({cryptographicallyValid: true, policyAccepted: false, reasons: ['unexpected-nonce']});
  });
  it.each([[1_999_999_999, true], [2_000_000_000, true], [2_000_000_001, false]])('has inclusive deadline semantics at %s', async (now, accepted) => {
    const result = await policy({expectedNonce: 7, now});
    expect(result.cryptographicallyValid).toBe(true); expect(result.deadlineValid).toBe(accepted); expect(result.policyAccepted).toBe(accepted);
    expect(result.reasons).toEqual(accepted ? [] : ['deadline-expired']);
  });
  it('reports simultaneous replay and expiry without invalidating the cryptographic result', async () => {
    expect(await policy({expectedNonce: 8, now: 2_000_000_001})).toMatchObject({cryptographicallyValid: true, policyAccepted: false,
      reasons: ['nonce-used', 'deadline-expired']});
  });
  it('requires a valid signature even when nonce/deadline policy checks pass', async () => {
    const changed = {...AUTH, message: {...AUTH.message, action: 'different action'}};
    expect(await policy(undefined, changed)).toMatchObject({cryptographicallyValid: false, nonceValid: true,
      deadlineValid: true, policyAccepted: false, reasons: ['signature-not-valid']});
    expect(await policy(undefined, AUTH, '0x' + '00'.repeat(64) + '1b')).toMatchObject({status: 'invalid-signature', policyAccepted: false, reasons: ['signature-not-valid']});
  });
  it('binds nonce/deadline to the signed message rather than unsigned policy metadata', async () => {
    expect(await policy({expectedNonce: 8, now: 1_999_999_999}, {...AUTH, message: {...AUTH.message, nonce: 8}})).toMatchObject({
      cryptographicallyValid: false, nonceValid: true, policyAccepted: false, reasons: ['signature-not-valid']});
    expect(await policy({expectedNonce: 7, now: 2_000_000_001}, {...AUTH, message: {...AUTH.message, deadline: 2_000_000_002}})).toMatchObject({
      cryptographicallyValid: false, deadlineValid: true, policyAccepted: false, reasons: ['signature-not-valid']});
    await expect(policy(undefined, MAIL, MAIL_SIGNATURE)).rejects.toBeInstanceOf(SignatureLabInputError);
    const wrongType = {...AUTH, types: {...AUTH.types, LabAuthorization: AUTH.types.LabAuthorization.map(f => f.name === 'nonce' ? {...f, type: 'uint8'} : f)}};
    await expect(policy(undefined, wrongType)).rejects.toBeInstanceOf(SignatureLabInputError);
  });
  it('does not consume state; identical inputs can be accepted again until the caller advances the nonce', async () => {
    const context = Object.freeze({expectedNonce: 7n, now: 1_999_999_999n});
    const first = await policy(context), repeat = await policy(context);
    expect(first).toEqual(repeat); expect(repeat.policyAccepted).toBe(true); expect(context.expectedNonce).toBe(7n);
    expect((await policy({...context, expectedNonce: 8n})).reasons).toEqual(['nonce-used']);
  });
  it.each([null, {}, {expectedNonce: 7}, {expectedNonce: -1, now: 0}, {expectedNonce: 7, now: -1},
    {expectedNonce: 7, now: 1.1}, {expectedNonce: 7, now: NaN}, {expectedNonce: 7, now: 1n << 256n},
    {expectedNonce: 7, now: 1, extra: true}])('rejects invalid application policy %s', async context => {
    await expect(policy(context)).rejects.toBeInstanceOf(SignatureLabInputError);
  });
});
