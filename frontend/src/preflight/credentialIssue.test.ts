import {encodeAbiParameters, keccak256, type Hex} from 'viem';
import {describe, expect, it} from 'vitest';
import {REGISTRY} from './credentialDeploy';
import {buildIssueTransaction, CREDENTIAL_NFT, D2_CREATOR, D2_PROJECT_ID, D2_TOKEN_ID, freshSignerNonce, ISSUE_CALLDATA, ISSUE_GAS_LIMIT,
  ISSUE_HOST, ISSUE_ORIGIN, issueBoundary, SIGNER, verifyIssueReceipt, verifyMinted} from './credentialIssue';
import {resolveIssueMode} from '../../scripts/serve-credential-issue';

describe('reviewed D2 mint constants', () => {
  it('calldata is issue(bytes32) with D2 projectId, exactly as reviewed', () => {
    expect(ISSUE_CALLDATA).toBe('0x0f75e81f5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38');
  });
  it('tokenId follows the contract formula keccak256(abi.encode(chainid, registry, projectId))', () => {
    const expected = BigInt(keccak256(encodeAbiParameters([{type: 'uint256'}, {type: 'address'}, {type: 'bytes32'}], [11155111n, REGISTRY, D2_PROJECT_ID])));
    expect(D2_TOKEN_ID).toBe(expected);
  });
  it('the signer only pays gas: recipient is D2 creator, not the signer', () => {expect(D2_CREATOR.toLowerCase()).not.toBe(SIGNER.toLowerCase());});
});

describe('transaction and nonce', () => {
  it('builds a type-2 Sepolia call to CredentialNFT with fixed gas, zero value and the fresh nonce', () => {
    expect(buildIssueTransaction(15, {maxFeePerGas: 90n, maxPriorityFeePerGas: 50n})).toEqual({type: '0x2', chainId: '0xaa36a7', from: SIGNER, to: CREDENTIAL_NFT,
      nonce: '0xf', gas: '0xd5316', maxFeePerGas: '0x5a', maxPriorityFeePerGas: '0x32', value: '0x0', data: ISSUE_CALLDATA});
    expect(ISSUE_GAS_LIMIT).toBe(873238n);
  });
  it('fresh nonce requires latest == pending and agreement across RPCs', () => {
    expect(freshSignerNonce([{rpc: 'a', latest: 15, pending: 15}, {rpc: 'b', latest: 15, pending: 15}])).toBe(15);
    expect(() => freshSignerNonce([{rpc: 'a', latest: 15, pending: 16}])).toThrow(/in flight/);
    expect(() => freshSignerNonce([{rpc: 'a', latest: 15, pending: 15}, {rpc: 'b', latest: 16, pending: 16}])).toThrow(/STOP/);
  });
});

describe('boundary and start mode', () => {
  it('serves only fixed loopback routes on 4339', () => {
    expect(() => issueBoundary('GET', ISSUE_HOST, undefined, '/api/issue/tx')).not.toThrow();
    expect(() => issueBoundary('POST', ISSUE_HOST, ISSUE_ORIGIN, '/api/issue/hash', 'application/json')).not.toThrow();
    expect(() => issueBoundary('GET', '127.0.0.1:4338', undefined, '/')).toThrow(); // the deploy page's port is not this page
    expect(() => issueBoundary('GET', ISSUE_HOST, undefined, '/api/deploy/tx')).toThrow();
    expect(() => issueBoundary('POST', ISSUE_HOST, 'http://evil.example', '/api/issue/hash', 'application/json')).toThrow();
    expect(() => issueBoundary('POST', ISSUE_HOST, ISSUE_ORIGIN, '/api/issue/hash', 'text/plain')).toThrow();
  });
  it('refuses to start without an explicit mode; test RPC must be loopback and never LIVE', () => {
    expect(() => resolveIssueMode({})).toThrow(/Refusing to start/);
    expect(resolveIssueMode({CREDENTIAL_ISSUE_LIVE: '1'}).receiptPath).toMatch(/phase6-credential-nft-issue-d2\/ISSUE_RECEIPT\.json$/);
    expect(resolveIssueMode({CREDENTIAL_ISSUE_TEST_RPC: 'http://127.0.0.1:18552/'}).receiptPath).toMatch(/ISSUE_RECEIPT\.anvil-fork-test\.json$/);
    expect(() => resolveIssueMode({CREDENTIAL_ISSUE_TEST_RPC: 'https://sepolia.gateway.tenderly.co'})).toThrow(/loopback/);
    expect(() => resolveIssueMode({CREDENTIAL_ISSUE_TEST_RPC: 'http://127.0.0.1:18552/', CREDENTIAL_ISSUE_LIVE: '1'})).toThrow(/never combined/);
    expect(() => resolveIssueMode({CREDENTIAL_DEPLOY_LIVE: '1'})).toThrow(/Refusing/); // the deploy page's approval does not carry over
  });
});

describe('receipt and post-mint verification', () => {
  const sent = buildIssueTransaction(15, {maxFeePerGas: 90n, maxPriorityFeePerGas: 50n});
  const hash = `0x${'ab'.repeat(32)}` as Hex;
  const mined = (tx: Record<string, unknown> = {}, receipt: Record<string, unknown> = {}) => ({
    tx: {from: SIGNER.toLowerCase(), to: CREDENTIAL_NFT.toLowerCase(), nonce: '0xf', gas: '0xd5316', value: '0x0', input: ISSUE_CALLDATA, chainId: '0xaa36a7', ...tx},
    receipt: {status: '0x1', blockHash: '0xbb', blockNumber: '0x10', transactionHash: hash, ...receipt}});
  const pair = (a = mined(), b = mined()) => [{rpc: 'a', ...a}, {rpc: 'b', ...b}];
  it('success when both RPCs agree on exactly the reviewed call', () => {
    expect(verifyIssueReceipt(hash, sent, pair())).toMatchObject({status: 'SUCCESS', nonce: 15, nonceMatches: true});
    expect(verifyIssueReceipt(hash, sent, pair(mined({}, {status: '0x0'}), mined({}, {status: '0x0'})))).toMatchObject({status: 'REVERTED'});
  });
  it.each<[string, Record<string, unknown>, Record<string, unknown>]>([
    ['another target', {to: D2_CREATOR}, {}], ['contract creation', {to: null}, {}], ['other calldata', {input: '0x0f75e81f' + '00'.repeat(32)}, {}],
    ['another sender', {from: D2_CREATOR}, {}], ['another gas limit', {gas: '0x1'}, {}], ['non-zero value', {value: '0x1'}, {}],
    ['another chain', {chainId: '0x1'}, {}], ['another block on one RPC', {}, {blockHash: '0xcc'}], ['status differs across RPCs', {}, {status: '0x0'}],
  ])('STOPs on %s', (_l, tx, receipt) => {expect(() => verifyIssueReceipt(hash, sent, pair(mined(), mined(tx, receipt)))).toThrow(/STOP/);});
  it('post-mint reads must show D2 creator as owner, locked and issued on every RPC', () => {
    const ok = {owner: D2_CREATOR, locked: true, issued: true};
    expect(verifyMinted([{rpc: 'a', ...ok}, {rpc: 'b', ...ok}])).toBe(true);
    expect(() => verifyMinted([{rpc: 'a', ...ok}, {rpc: 'b', ...ok, owner: SIGNER}])).toThrow(/STOP/);
    expect(() => verifyMinted([{rpc: 'a', ...ok, locked: false}])).toThrow(/STOP/);
    expect(() => verifyMinted([{rpc: 'a', ...ok, issued: false}])).toThrow(/STOP/);
  });
});
