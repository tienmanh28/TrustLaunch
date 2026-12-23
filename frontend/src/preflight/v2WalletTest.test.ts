// @vitest-environment node
import {getAddress} from 'viem';
import {describe, expect, it} from 'vitest';
import {loadChain, readJson, DEPLOYMENTS} from '../../scripts/v2-common';
import {ESTIMATED_GAS, GAS_FACTORS, hex, scaleGas} from './v2Deploy';
import {describeResult, planTest, TEST_GAS_LIMIT, type TestInput} from './v2WalletTest';

const {chain, chainId} = loadChain('11155111'), account = '0x00000000000000000000000000000000007e57a1', gwei = 10n ** 9n;
const input = (change: Partial<TestInput> = {}): TestInput => ({chainId, chain, account, walletChainId: hex(chainId), baseFee: gwei, tips: [gwei / 10n, gwei / 10n], blockGasLimit: 200_000_000n, balances: [10n ** 18n, 10n ** 18n], nonces: [3, 3, 3, 3], ...change});
describe('wallet test transaction', () => {
  it('sends 0 ETH to the same wallet with the gas limit of step 1', () => {
    expect(TEST_GAS_LIMIT).toBe(82_281_202n); expect(TEST_GAS_LIMIT).toBe(scaleGas(BigInt(ESTIMATED_GAS['deploy-core']), GAS_FACTORS[0]));
    const {ok, tx} = planTest(input()); expect(ok).toBe(true); expect(tx).toMatchObject({to: getAddress(account), from: getAddress(account), value: '0x0', data: '0x', gas: hex(82_281_202n), nonce: '0x3'});
  });
  it('refuses each demo wallet in any letter case', () => {
    for (const r of Object.values(chain.roles)) for (const a of [r.address, r.address.toLowerCase()]) {const p = planTest(input({account: a})); expect(p.ok).toBe(false); expect(p.tx).toBeUndefined(); expect(p.reasons.join()).toMatch(/ví demo/);}
  });
  it('states the minimum balance and refuses one wei less', () => {
    const minimum = TEST_GAS_LIMIT * (2n * gwei + gwei / 10n); expect(planTest(input()).minimumEth).toBe('0.1727905242');
    expect(planTest(input({balances: [minimum, minimum]})).ok).toBe(true); expect(planTest(input({balances: [minimum, minimum - 1n]})).reasons.join()).toMatch(/cần ít nhất/);
    expect(planTest(input({account: '', balances: [], nonces: []}))).toMatchObject({ok: false, minimumEth: '0.1727905242'});
  });
  it('refuses another chain, a pending transaction and a small block', () => {
    for (const change of [{walletChainId: '0x1'}, {walletChainId: ''}, {nonces: [3, 3, 4, 3]}, {blockGasLimit: 60_000_000n}]) expect(planTest(input(change)).tx).toBeUndefined();
  });
  it('passes only when both RPCs show success with the unchanged gas limit', () => {
    const tx = {gas: hex(TEST_GAS_LIMIT)}, receipt = {status: '0x1', gasUsed: '0x5208', blockNumber: '0x5'} as const, both = (t: object, r: typeof receipt | null) => [{rpc: 'A', tx: t, receipt: r}, {rpc: 'B', tx: t, receipt: r}];
    expect(describeResult('0x', both(tx, receipt))).toMatchObject({done: true, passed: true}); expect(describeResult('0x', both(tx, null))).toMatchObject({done: false, passed: false});
    expect(describeResult('0x', both({gas: '0x5208'}, receipt))).toMatchObject({done: true, passed: false}); expect(describeResult('0x', [{rpc: 'A', tx, receipt}, {rpc: 'B', tx: null, receipt: null}]).done).toBe(false);
  });
});
it('source verification list uses checksummed addresses (Sourcify rejects others)', () => {
  for (const c of readJson(`${DEPLOYMENTS}/verify-v1.json`).chains[chainId]) expect(getAddress(c.address.toLowerCase())).toBe(c.address);
});
