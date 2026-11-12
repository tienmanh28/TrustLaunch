import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createEvmForm, EVM_JSON_LIMIT, evmJson, receiptExampleJson, transactionExampleJson, abiExampleForm} from './evmTransactionLabForms';
import {PUBLIC_APPROVAL_TRANSACTION as TX, TRANSFER_CALLDATA} from './evmTransactionLab.fixtures';
import {processEvmJob} from './evmTransactionLabUi';
import type {EvmSection} from './evmTransactionLabForms';
const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});});
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); vi.unstubAllGlobals(); vi.clearAllMocks();});
const execute = (section: EvmSection, change = {}, operation?: 'encode' | 'decode') => processEvmJob({id: 19, section, form: {...createEvmForm(), ...change}, operation});

describe('EVM form/Worker/model integration', () => {
  it('loads the public transaction and binds its hash only to the exact validated fixture', () => {
    const r = execute('transaction'); expect(r.kind).toBe('transaction');
    if (r.kind !== 'transaction') throw Error('Expected parsed transaction');
    expect(r.fixtureBound).toBe(true); expect(r.verifiedHash).toBe('0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43');
    expect(r.transaction).toMatchObject({chainId: 11155111n, nonce: 8n, gasLimit: 69808n});
  });
  it('recognizes formatting/quantity representation changes without fabricating a different hash', () => {
    const r = execute('transaction', {transactionJson: JSON.stringify({...TX, nonce: '8', value: '0'})});
    expect(r).toMatchObject({kind: 'transaction', fixtureBound: true, verifiedHash: TX.hash});
  });
  it.each([{nonce: '9'}, {chainId: '1'}, {to: '0x1111111111111111111111111111111111111111'}, {value: '9007199254740993'}])('never gives an edited payload the original verified hash, case %#', change => {
    const r = execute('transaction', {transactionJson: evmJson({...TX, ...change})});
    expect(r).toMatchObject({kind: 'transaction', fixtureBound: false}); expect(r).not.toHaveProperty('verifiedHash');
  });
  it('does not invent sender/hash/block data in the unsigned projection', () => {
    const r = execute('transaction', {transactionJson: transactionExampleJson('unsigned')});
    if (r.kind !== 'transaction') throw Error('Expected parsed projection');
    expect(r.transaction).not.toHaveProperty('hash'); expect(r.transaction).not.toHaveProperty('from'); expect(r.verifiedHash).toBeUndefined();
  });
  it.each([{chainId: '0'}, {nonce: '-1'}, {to: 'bad'}, {input: '0x1'}, {value: '115792089237316195423570985008687907853269984665640564039457584007913129639936'}])('classifies invalid transaction fields, case %#', change => {
    expect(execute('transaction', {transactionJson: evmJson({...TX, ...change})})).toMatchObject({kind: 'input-error', code: 'INVALID TRANSACTION DATA'});
  });
  it.each(['{', 'x'.repeat(EVM_JSON_LIMIT + 1)])('bounds JSON parsing and exposes INPUT ERROR, case %#', transactionJson => {
    expect(execute('transaction', {transactionJson})).toMatchObject({kind: 'input-error', code: 'INPUT ERROR'});
  });
  it('encodes, extracts both argument words, and decodes the independently fixed transfer', () => {
    const r = execute('abi', {}, 'encode');
    expect(r).toMatchObject({kind: 'abi', calldata: TRANSFER_CALLDATA, decoded: {selector: '0xa9059cbb', args: ['0x1111111111111111111111111111111111111111', 1000000000000000000n]}});
    if (r.kind !== 'abi') throw Error('Expected ABI result');
    expect(r.words).toEqual(['0x0000000000000000000000001111111111111111111111111111111111111111', '0x0000000000000000000000000000000000000000000000000de0b6b3a7640000']);
    expect(execute('abi', {calldata: r.calldata}, 'decode')).toMatchObject({kind: 'abi', decoded: {matchesExpected: true}});
  });
  it('loads and decodes the actual approval fixture', () => {
    expect(execute('abi', abiExampleForm('approval'), 'decode')).toMatchObject({kind: 'abi', decoded: {selector: '0x095ea7b3', functionName: 'approve', args: ['0x4358D56F29aEDb5Ddb630669D830594E16d54F51', 1000000000n]}});
  });
  it('preserves the uint256 maximum and exposes semantically valid tampering as a comparison', () => {
    const maximum = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
    const r = execute('abi', {amount: maximum}, 'encode');
    expect(r).toMatchObject({kind: 'abi', decoded: {args: ['0x1111111111111111111111111111111111111111', BigInt(maximum)], matchesExpected: false}});
  });
  it.each(['0x12', '0xdeadbeef', TRANSFER_CALLDATA + '00'])('classifies ABI decode failures, case %#', calldata => {
    expect(execute('abi', {calldata}, 'decode')).toMatchObject({kind: 'input-error', code: 'ABI DECODE ERROR'});
  });
  it.each([{recipient: 'bad'}, {amount: '-1'}, {amount: '1.5'}, {amount: '115792089237316195423570985008687907853269984665640564039457584007913129639936'}])('classifies invalid encoding arguments without success, case %#', change => {
    expect(execute('abi', change, 'encode')).toMatchObject({kind: 'input-error', code: 'INPUT ERROR'});
  });
  it('renders fee math only from model-validated quantities, with independently expected differences', () => {
    expect(execute('fees')).toMatchObject({kind: 'fees', fees: {feeEligible: true, maximumExecutionGasBudget: 5000000000000000n,
      actualExecutionGasFee: 1344000000000000n, baseFeeBurn: 1260000000000000n, priorityFeePaid: 84000000000000n}, unusedGas: 58000n, budgetDifference: 3656000000000000n});
  });
  it('keeps zero tip, missing usage and below-base eligibility distinct', () => {
    expect(execute('fees', {maxPriorityFeePerGas: '0'})).toMatchObject({kind: 'fees', fees: {effectivePriorityFeePerGas: 0n, priorityFeePaid: 0n}});
    const unknown = execute('fees', {gasUsed: ''});
    expect(unknown).not.toHaveProperty('unusedGas'); if (unknown.kind !== 'fees') throw Error('Expected fees');
    expect(unknown.fees).not.toHaveProperty('actualExecutionGasFee');
    expect(execute('fees', {maxFeePerGas: '29000000000'})).toMatchObject({kind: 'fees', fees: {feeEligible: false, reason: 'max-fee-below-base-fee'}});
  });
  it.each([{gasUsed: '100001'}, {baseFeePerGas: '-1'}, {maxPriorityFeePerGas: '50000000001'}])('classifies invalid fee configurations, case %#', change => {
    expect(execute('fees', change)).toMatchObject({kind: 'input-error', code: 'FEE CONFIGURATION INVALID'});
  });
  it('uses actual receipt gas/price independently of the simulator, never a guessed base fee', () => {
    const r = execute('receipt', {baseFeePerGas: '-1', gasUsed: 'not usage'});
    expect(r).toMatchObject({kind: 'receipt', recorded: true, analysis: {actualExecutionGasFee: 113008369603247n, receipt: {status: 'success'}}});
    if (r.kind !== 'receipt') throw Error('Expected receipt'); expect(r.analysis).not.toHaveProperty('feeBreakdown');
  });
  it('labels hypothetical revert and edited receipts as illustrations while gas is still charged', () => {
    expect(execute('receipt', {receiptJson: receiptExampleJson('reverted')})).toMatchObject({kind: 'receipt', recorded: false,
      analysis: {actualExecutionGasFee: 113008369603247n, receipt: {status: 'reverted', logs: []}}});
    expect(execute('receipt', {transactionJson: evmJson({...TX, nonce: '9'})})).toMatchObject({kind: 'receipt', recorded: false});
  });
  it('distinguishes receipt mismatch, invalid transaction data and broken JSON', () => {
    expect(execute('receipt', {receiptJson: receiptExampleJson('mismatch')})).toMatchObject({kind: 'input-error', code: 'RECEIPT MISMATCH'});
    expect(execute('receipt', {transactionJson: transactionExampleJson('unsigned')})).toMatchObject({kind: 'input-error', code: 'RECEIPT MISMATCH'});
    expect(execute('receipt', {receiptJson: '{}'})).toMatchObject({kind: 'input-error', code: 'INVALID TRANSACTION DATA'});
    expect(execute('receipt', {receiptJson: '{'})).toMatchObject({kind: 'input-error', code: 'INPUT ERROR'});
  });
  it('creates isolated resets, with no mutation of the fixture or retained signature', () => {
    const edited = createEvmForm(); edited.amount = 'edited'; edited.transactionJson = '{}';
    expect(createEvmForm().amount).toBe('1000000000000000000'); expect(createEvmForm().transactionJson).toContain(TX.hash);
  });
});
