import {readFileSync} from 'node:fs';
import {getContractAddress, keccak256, type Hex} from 'viem';
import {describe, expect, it} from 'vitest';
import {boundary, buildDeployTransaction, DEPLOYER, deployFees, GAS_LIMIT, INITCODE_KECCAK, isMetaMaskAnnouncement, PREDICTED_ADDRESS,
  requireReviewedNonce, verifyDeployReceipt, verifyInitcode, ORIGIN, HOST} from './credentialDeploy';
import {resolveMode} from '../../scripts/serve-credential-deploy';

// v1: the bytes the deploy plan reviewed and Sepolia holds, i.e. CredentialNFT creation code of tag v1-sepolia-final ++ abi.encode(ReviewCoordinator).
// They are a stored copy because the v2 source no longer compiles to them; `check:sepolia-bytecode` rebuilds the tag and compares it with the chain.
const coordinatorWord = '0000000000000000000000007526bdd1f33f98fb30fa60eaea404a2023713555';
const INITCODE = `${readFileSync(new URL('../../../contracts/deployments/sepolia/bytecode/CredentialNFT.creation.hex', import.meta.url), 'utf8').trim()}${coordinatorWord}` as Hex;
// v2: what this source tree compiles to, against the pins reviewed for the v2 deployment.
const compiled = JSON.parse(readFileSync(new URL('../../../contracts/out/CredentialNFT.sol/CredentialNFT.json', import.meta.url), 'utf8')).bytecode.object as Hex;
const pins = JSON.parse(readFileSync(new URL('../../../contracts/deployments/v2-bytecode.json', import.meta.url), 'utf8')).contracts;

describe('initcode guard', () => {
  it('accepts exactly the reviewed v1 initcode and rejects any change', () => {
    expect(verifyInitcode(`${INITCODE}\n`)).toBe(INITCODE);
    expect(() => verifyInitcode(`${INITCODE.slice(0, -2)}00`)).toThrow(/keccak .* != reviewed/);
    expect(() => verifyInitcode('0x12345')).toThrow(/even-length/);
    expect(() => verifyInitcode('not hex')).toThrow(/even-length/);
  });
  it('the current source compiles to the reviewed v2 bytecode, which the v1 deploy page refuses', () => {
    expect(keccak256(compiled)).toBe(pins.CredentialNFT.initcodeKeccak256);
    expect((compiled.length - 2) / 2).toBe(pins.CredentialNFT.initcodeBytes);
    expect(() => verifyInitcode(`${compiled}${coordinatorWord}`)).toThrow(/keccak .* != reviewed/);
  });
});

describe('nonce startup guard', () => {
  it('passes only when every RPC reports 14 for latest and pending', () => {
    expect(() => requireReviewedNonce([{rpc: 'a', latest: 14, pending: 14}, {rpc: 'b', latest: 14, pending: 14}])).not.toThrow();
    expect(() => requireReviewedNonce([{rpc: 'a', latest: 14, pending: 14}, {rpc: 'b', latest: 15, pending: 15}])).toThrow(/b: deployer nonce latest=15.*Something else used this wallet/);
    expect(() => requireReviewedNonce([{rpc: 'a', latest: 14, pending: 15}])).toThrow(/pending=15/); // a transaction is already in flight
  });
  it('the predicted address is CREATE(deployer, 14)', () => {
    expect(PREDICTED_ADDRESS).toBe('0xF4AC81A27e1112130D11d332b80D065742deC9a5');
    expect(PREDICTED_ADDRESS).toBe(getContractAddress({from: DEPLOYER, nonce: 14n}));
  });
});

describe('fees and transaction', () => {
  const obs = (rpc: string, base: bigint, priority: bigint, blockHash = '0xb') => ({rpc, blockHash, baseFeeWei: base, priorityWei: priority});
  it('maxFee = 2 x base + max priority, only when both RPCs agree on block and base fee', () => {
    expect(deployFees([obs('a', 19n, 50n), obs('b', 19n, 40n)])).toEqual({baseFeeWei: 19n, maxPriorityFeePerGas: 50n, maxFeePerGas: 88n});
    expect(() => deployFees([obs('a', 19n, 50n), obs('b', 20n, 50n)])).toThrow(/base fee/);
    expect(() => deployFees([obs('a', 19n, 50n), obs('b', 19n, 50n, '0xc')])).toThrow(/block/);
    expect(() => deployFees([obs('a', 19n, 50n)])).toThrow(/block/);
  });
  it('builds a type-2 Sepolia contract creation with the fixed gas limit and no recipient', () => {
    const tx = buildDeployTransaction(INITCODE, {maxFeePerGas: 88n, maxPriorityFeePerGas: 50n});
    expect(tx).toEqual({type: '0x2', chainId: '0xaa36a7', from: DEPLOYER, nonce: '0xe', gas: '0xdb278a', maxFeePerGas: '0x58', maxPriorityFeePerGas: '0x32', value: '0x0', data: INITCODE});
    expect('to' in tx).toBe(false);
    expect(BigInt(tx.gas)).toBe(GAS_LIMIT);
  });
});

describe('wallet filter', () => {
  const provider = {isMetaMask: true, request: async () => null};
  it('accepts only MetaMask announced over EIP-6963', () => {
    expect(isMetaMaskAnnouncement({info: {rdns: 'io.metamask'}, provider})).toBe(true);
    expect(isMetaMaskAnnouncement({info: {rdns: 'xyz.tempo'}, provider})).toBe(false); // even if it claims isMetaMask
    expect(isMetaMaskAnnouncement({info: {rdns: 'io.metamask'}, provider: {request: provider.request}})).toBe(false);
    expect(isMetaMaskAnnouncement({info: {rdns: 'io.metamask'}, provider: {isMetaMask: true}})).toBe(false);
    expect(isMetaMaskAnnouncement(undefined)).toBe(false);
  });
});

describe('route boundary and start mode', () => {
  it('serves only fixed loopback routes; POST needs the exact origin and JSON', () => {
    expect(() => boundary('GET', HOST, undefined, '/')).not.toThrow();
    expect(() => boundary('POST', HOST, ORIGIN, '/api/deploy/hash', 'application/json')).not.toThrow();
    expect(() => boundary('GET', 'localhost:4338', undefined, '/')).toThrow();
    expect(() => boundary('GET', HOST, undefined, '/admin')).toThrow();
    expect(() => boundary('POST', HOST, undefined, '/api/deploy/hash', 'application/json')).toThrow();
    expect(() => boundary('POST', HOST, 'http://evil.example', '/api/deploy/hash', 'application/json')).toThrow();
    expect(() => boundary('POST', HOST, ORIGIN, '/api/deploy/hash', 'text/plain')).toThrow();
    expect(() => boundary('POST', HOST, ORIGIN, '/api/deploy/tx', 'application/json')).toThrow();
  });
  it('refuses to start without an explicit mode; test mode is loopback-only and never LIVE', () => {
    expect(() => resolveMode({})).toThrow(/Refusing to start/);
    expect(resolveMode({CREDENTIAL_DEPLOY_LIVE: '1'}).mode).toBe('LIVE_SEPOLIA');
    expect(resolveMode({CREDENTIAL_DEPLOY_LIVE: '1'}).receiptPath).toMatch(/DEPLOY_RECEIPT\.json$/);
    const test = resolveMode({CREDENTIAL_DEPLOY_TEST_RPC: 'http://127.0.0.1:18551/'});
    expect(test.mode).toBe('ANVIL_FORK_TEST');
    expect(test.receiptPath).toMatch(/DEPLOY_RECEIPT\.anvil-fork-test\.json$/);
    expect(() => resolveMode({CREDENTIAL_DEPLOY_TEST_RPC: 'https://ethereum-sepolia-rpc.publicnode.com'})).toThrow(/loopback/);
    expect(() => resolveMode({CREDENTIAL_DEPLOY_TEST_RPC: 'http://127.0.0.1:18551/', CREDENTIAL_DEPLOY_LIVE: '1'})).toThrow(/never combined/);
    expect(() => resolveMode({CREDENTIAL_DEPLOY_LIVE: 'yes'})).toThrow(/Refusing/);
  });
});

describe('receipt verification', () => {
  const sent = buildDeployTransaction(INITCODE, {maxFeePerGas: 88n, maxPriorityFeePerGas: 50n});
  const hash = `0x${'ab'.repeat(32)}` as Hex;
  const mined = (over: Record<string, unknown> = {}, receipt: Record<string, unknown> = {}) => ({
    tx: {from: DEPLOYER.toLowerCase(), to: null, nonce: '0xe', gas: '0xdb278a', value: '0x0', input: INITCODE, chainId: '0xaa36a7', ...over},
    receipt: {status: '0x1', blockHash: '0xbb', blockNumber: '0x10', contractAddress: PREDICTED_ADDRESS.toLowerCase(), transactionHash: hash, ...receipt}});
  const pair = (a = mined(), b = mined()) => [{rpc: 'a', ...a}, {rpc: 'b', ...b}];
  it('success at the predicted address when both RPCs agree and the transaction is the reviewed one', () => {
    expect(verifyDeployReceipt(hash, sent, pair())).toMatchObject({status: 'SUCCESS', contractAddress: PREDICTED_ADDRESS, matchesPrediction: true, nonce: 14, nonceMatches: true});
  });
  it('records (not hides) a wallet-chosen nonce and the real contract address', () => {
    const other = getContractAddress({from: DEPLOYER, nonce: 15n});
    const r = verifyDeployReceipt(hash, sent, pair(mined({nonce: '0xf'}, {contractAddress: other}), mined({nonce: '0xf'}, {contractAddress: other})));
    expect(r).toMatchObject({status: 'SUCCESS', contractAddress: other, matchesPrediction: false, nonce: 15, nonceMatches: false});
  });
  it('reports a reverted deployment', () => {
    expect(verifyDeployReceipt(hash, sent, pair(mined({}, {status: '0x0', contractAddress: null}), mined({}, {status: '0x0', contractAddress: null})))).toMatchObject({status: 'REVERTED', contractAddress: null});
  });
  it.each<[string, Record<string, unknown>, Record<string, unknown>]>([
    ['different data', {input: `${INITCODE.slice(0, -2)}00`}, {}],
    ['a recipient', {to: DEPLOYER}, {}],
    ['another sender', {from: '0x0000000000000000000000000000000000000001'}, {}],
    ['another gas limit', {gas: '0x1'}, {}],
    ['non-zero value', {value: '0x1'}, {}],
    ['another chain', {chainId: '0x1'}, {}],
    ['another block on one RPC', {}, {blockHash: '0xcc'}],
    ['another hash', {}, {transactionHash: `0x${'cd'.repeat(32)}`}],
    ['another contract address on one RPC', {}, {contractAddress: DEPLOYER.toLowerCase()}],
  ])('STOPs on %s', (_label, tx, receipt) => {
    expect(() => verifyDeployReceipt(hash, sent, pair(mined(), mined(tx, receipt)))).toThrow(/STOP/);
  });
  it('the reviewed keccak constant is the plan value', () => {expect(INITCODE_KECCAK).toBe('0x37dade229a451d8ba6fe7f6f4e035fced81858abd2fe8a2bb9a75623705b3e73');});
});
