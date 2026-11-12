/** Independent fixture provenance and offline Python/cast reproduction: evmTransactionLab.fixtures.ts.
 * viem 2.56.8 is the runtime dependency; cast/Alloy + Python supplied the fixed expected values.
 * No keys, signing, RPC, wallet client or runtime fixture generation.
 */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {parseTransaction, serializeTransaction} from 'viem';
import {analyzeTransactionReceipt, calculateExecutionFees, calculateNextBaseFee, decodeFunctionCalldata,
  encodeFunctionCalldata, EVM_FIELD_ORIGINS, EVM_LAB_LIMITS, EvmTransactionInputError, extractFunctionSelector,
  hashSignedType2Transaction, parseTransactionReceipt, parseType2Transaction} from './evmTransactionLab';
import {APPROVAL_REFERENCE as REF, BAZ_CALLDATA, PUBLIC_APPROVAL_RECEIPT as RECEIPT,
  PUBLIC_APPROVAL_SIGNED as RAW, PUBLIC_APPROVAL_TRANSACTION as TX, TRANSFER_CALLDATA} from './evmTransactionLab.fixtures';

const OTHER = '0x1111111111111111111111111111111111111111', HASH = '0x' + '11'.repeat(32);
const MAX = 115792089237316195423570985008687907853269984665640564039457584007913129639935n;
const clone = <T>(v: T): T => structuredClone(v);
const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});});
afterEach(() => {expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); vi.unstubAllGlobals(); vi.clearAllMocks();});
const fees = (change = {}) => calculateExecutionFees({baseFeePerGas: '30000000000', maxFeePerGas: '50000000000',
  maxPriorityFeePerGas: '2000000000', gasLimit: '100000', gasUsed: '42000', ...change});
const nextBase = (change = {}) => calculateNextBaseFee({baseFeePerGas: 1000000000n, gasLimit: 30000000n, gasUsed: 15000000n, ...change});
const analyze = (tx: unknown = TX, receipt: unknown = RECEIPT, block?: unknown) => analyzeTransactionReceipt(tx, receipt, block);

describe('public source identity and Type-2 field projection', () => {
  it.each([
    ['approve-transaction-2026-09-28.json', '1ce6760846081775eb9486b5aa6b76b8cd17668a4b164ec0aa09160f33936271', TX],
    ['approve-receipt-2026-09-28.json', '511c873147f7666d7f390cb33d5d77e197259649d80a3c622afe4cadaeae0081', RECEIPT],
  ])('retains the exact public record %s without editing sealed evidence', (name, hash, fixture) => {
    const raw = readFileSync(new URL('../../../../docs/evidence/phase2-sepolia-b/' + name, import.meta.url));
    expect(createHash('sha256').update(raw).digest('hex')).toBe(hash); expect(JSON.parse(raw.toString())).toEqual(fixture);
  });
  it('parses the real Type-2 fields and independently verified identities precisely', () => {
    expect(parseType2Transaction(TX)).toMatchObject({type: 'eip1559', chainId: 11155111n, nonce: 8n,
      from: '0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69', to: '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609',
      value: 0n, gasLimit: 69808n, data: TX.input, maxFeePerGas: 2942807392n, maxPriorityFeePerGas: 1500000000n,
      accessList: [], hash: REF.hash, blockNumber: 11795608n, transactionIndex: 8n, gasPrice: 2448347371n, yParity: 1n});
  });
  it('distinguishes signed fields, RPC observations, block context and receipt results', () => {
    expect(EVM_FIELD_ORIGINS.signedPayload).toContain('maxFeePerGas');
    expect(EVM_FIELD_ORIGINS.signedPayload).not.toContain('from'); expect(EVM_FIELD_ORIGINS.rpcObservations).toContain('from');
    expect(EVM_FIELD_ORIGINS.blockContext).toEqual(['baseFeePerGas']); expect(EVM_FIELD_ORIGINS.receipt).toContain('gasUsed');
  });
  it('does not manufacture sender, hash or inclusion data for an unsigned field projection', () => {
    const {from: _, hash: __, blockHash: ___, blockNumber: ____, transactionIndex: _____, gasPrice: ______,
      blockTimestamp: _______, r: ________, s: _________, yParity: __________, v: ___________, ...unsigned} = TX;
    const result = parseType2Transaction(unsigned);
    for (const key of ['from', 'hash', 'blockHash', 'blockNumber', 'transactionIndex', 'gasPrice', 'gasUsed', 'effectiveGasPrice']) expect(result).not.toHaveProperty(key);
    expect(parseType2Transaction({...unsigned, to: null}).to).toBeNull();
  });
  it.each([2, 2n, 'eip1559'])('accepts the explicit Type-2 representation %s', type => {
    expect(parseType2Transaction({...TX, type})).toEqual(parseType2Transaction(TX));
  });
  it('preserves uint256 and nonce values above JS safe integers as bigint', () => {
    const result = parseType2Transaction({...TX, chainId: '9007199254740993', nonce: '9007199254740993', value: MAX.toString()});
    expect(result.chainId).toBe(9007199254740993n); expect(result.nonce).toBe(9007199254740993n); expect(result.value).toBe(MAX);
    expect(parseType2Transaction({...TX, nonce: 18446744073709551614n}).nonce).toBe(18446744073709551614n);
  });
  it('treats absent and pending inclusion as distinct and rejects a pending/receipt pairing', () => {
    const pending = {...TX, blockHash: null, blockNumber: null, transactionIndex: null};
    expect(parseType2Transaction(pending)).toMatchObject({blockHash: null, blockNumber: null, transactionIndex: null});
    expect(() => analyze(pending)).toThrow(EvmTransactionInputError);
  });
  it('does not deduplicate or reorder access-list addresses/keys', () => {
    const entry = {address: OTHER, storageKeys: [HASH, HASH]};
    const result = parseType2Transaction({...TX, accessList: [entry, entry]});
    expect(result.accessList).toEqual([entry, entry]); entry.storageKeys[0] = 'changed';
    expect(result.accessList[0].storageKeys[0]).toBe(HASH); expect(result.accessList[0]).not.toBe(result.accessList[1]);
  });
  it('is deterministic and never changes frozen transaction/receipt inputs', () => {
    function freeze(v: unknown) {if (v && typeof v === 'object') {Object.values(v).forEach(freeze); Object.freeze(v);}}
    const tx = clone(TX), receipt = clone(RECEIPT); freeze(tx); freeze(receipt);
    const before = JSON.stringify([tx, receipt]), result = analyze(tx, receipt);
    for (let i = 0; i < 3; i++) expect(analyze(tx, receipt)).toEqual(result);
    expect(JSON.stringify([tx, receipt])).toBe(before);
  });
  it.each(['type', 'chainId', 'nonce', 'to', 'value', 'input', 'gas', 'maxFeePerGas', 'maxPriorityFeePerGas', 'accessList'])('rejects missing %s rather than defaulting it', key => {
    const tx: Record<string, unknown> = {...TX}; delete tx[key]; expect(() => parseType2Transaction(tx)).toThrow(EvmTransactionInputError);
  });
  it.each([
    {type: '0x0'}, {type: '0x3'}, {type: '0x4'}, {chainId: 0}, {chainId: -1}, {chainId: MAX + 1n},
    {chainId: 9007199254740992}, {nonce: -1}, {nonce: 1.5}, {nonce: '18446744073709551615'},
    {nonce: '0x00'}, {nonce: '1e3'}, {nonce: true}, {nonce: NaN}, {nonce: Infinity}, {nonce: '9'.repeat(1000)},
    {to: '0x123'}, {to: '0x52908400098527886E0F7030069857D2E4169Ee7'}, {from: null},
    {value: MAX + 1n}, {value: Number.MAX_SAFE_INTEGER + 1}, {gas: -1}, {gas: 18446744073709551616n},
    {input: '0x0'}, {input: 'xyz'}, {input: '0xgg'}, {hash: '0x12'}, {hash: null},
    {blockHash: null}, {blockNumber: undefined}, {transactionIndex: -1},
    {gasPrice: '1.1'}, {r: '0x01'}, {yParity: 2}, {v: 0}, {r: undefined},
    {maxFeePerGas: 0n, maxPriorityFeePerGas: 1n}, {maxFeePerGas: MAX, gas: 2n},
    {accessList: {}}, {accessList: [{address: OTHER, storageKeys: ['0x01']}]},
    {accessList: [{address: OTHER, storageKeys: [], extra: true}]}, {accessList: Array(1)},
    {gasUsed: '1'}, {baseFeePerGas: '1'},
  ])('rejects invalid transaction projection case %#', change => {
    expect(() => parseType2Transaction({...TX, ...change})).toThrow(EvmTransactionInputError);
  });
  it('bounds data/access-list work and rejects accessors without executing them', () => {
    expect(() => parseType2Transaction({...TX, input: '0x' + '00'.repeat(EVM_LAB_LIMITS.dataBytes + 1)})).toThrow(EvmTransactionInputError);
    expect(() => parseType2Transaction({...TX, accessList: Array(129).fill({address: OTHER, storageKeys: []})})).toThrow(EvmTransactionInputError);
    expect(() => parseType2Transaction({...TX, accessList: Array(128).fill({address: OTHER, storageKeys: Array(9).fill(HASH)})})).toThrow(EvmTransactionInputError);
    const getter = vi.fn(); const tx = {...TX}; Object.defineProperty(tx, 'input', {get: getter});
    expect(() => parseType2Transaction(tx)).toThrow(EvmTransactionInputError); expect(getter).not.toHaveBeenCalled();
    expect(() => parseType2Transaction(JSON.parse('{"__proto__":{}}'))).toThrow(EvmTransactionInputError);
  });
});

describe('independent ABI literals and strict calldata handling', () => {
  it('encodes/decodes ERC20 transfer with the fixed independent ABI-word vector', () => {
    expect(encodeFunctionCalldata('erc20', 'transfer', [OTHER, 1000000000000000000n])).toBe(TRANSFER_CALLDATA);
    expect(decodeFunctionCalldata('erc20', TRANSFER_CALLDATA)).toEqual({selector: '0xa9059cbb', functionName: 'transfer', args: [OTHER, 1000000000000000000n]});
    expect(extractFunctionSelector(TRANSFER_CALLDATA)).toBe('0xa9059cbb');
  });
  it('matches the published Solidity baz(69,true) example, not an expected value generated by viem', () => {
    expect(encodeFunctionCalldata('solidityExample', 'baz', [69n, true])).toBe(BAZ_CALLDATA);
    expect(decodeFunctionCalldata('solidityExample', BAZ_CALLDATA)).toEqual({selector: '0xcdcd77c0', functionName: 'baz', args: [69n, true]});
  });
  it('decodes the actual retained approval calldata and re-encodes it exactly', () => {
    const decoded = decodeFunctionCalldata('erc20', TX.input, TX.input);
    expect(decoded).toEqual({selector: '0x095ea7b3', functionName: 'approve', args: ['0x4358D56F29aEDb5Ddb630669D830594E16d54F51', 1000000000n], matchesExpected: true});
    expect(encodeFunctionCalldata('erc20', decoded.functionName, decoded.args)).toBe(TX.input);
  });
  it.each([0n, 9007199254740993n, MAX])('round-trips exact uint256 %s without Number coercion', value => {
    const data = encodeFunctionCalldata('erc20', 'transfer', [OTHER, value]); expect(decodeFunctionCalldata('erc20', data).args).toEqual([OTHER, value]);
    if (value === MAX) expect(data).toBe('0xa9059cbb0000000000000000000000001111111111111111111111111111111111111111ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff');
  });
  it('distinguishes valid argument tampering from malformed calldata and absent expectations', () => {
    const changed = TX.input.slice(0, -2) + '01'; const result = decodeFunctionCalldata('erc20', changed, TX.input);
    expect(result.args[1]).toBe(1000000001n); expect(result.matchesExpected).toBe(false);
    expect(decodeFunctionCalldata('erc20', changed)).not.toHaveProperty('matchesExpected');
    expect(extractFunctionSelector(changed)).toBe('0x095ea7b3');
  });
  it('does not mistake a transaction hash for calldata with a matching ABI', () => {
    expect(() => decodeFunctionCalldata('erc20', REF.hash)).toThrow(EvmTransactionInputError);
    expect(TX.input).not.toBe(REF.hash);
  });
  it.each(['0x', '0xa9', '0xa9059cb', '0xa9059cbb', 'not hex', '0xgg', '0xdeadbeef', TRANSFER_CALLDATA + '00', TRANSFER_CALLDATA.slice(0, -2)])('rejects wrong selector, malformed, truncated or trailing calldata %s', data => {
    expect(() => decodeFunctionCalldata('erc20', data)).toThrow(EvmTransactionInputError);
  });
  it('rejects wrong ABI and noncanonical address/bool/uint padding', () => {
    expect(() => decodeFunctionCalldata('solidityExample', TRANSFER_CALLDATA)).toThrow(EvmTransactionInputError);
    expect(() => decodeFunctionCalldata('unknown', TRANSFER_CALLDATA)).toThrow(EvmTransactionInputError);
    expect(() => decodeFunctionCalldata('erc20', TRANSFER_CALLDATA.slice(0, 10) + '01' + TRANSFER_CALLDATA.slice(12))).toThrow(EvmTransactionInputError);
    expect(() => decodeFunctionCalldata('solidityExample', BAZ_CALLDATA.slice(0, -2) + '02')).toThrow(EvmTransactionInputError);
    expect(() => decodeFunctionCalldata('erc20', TRANSFER_CALLDATA, 'invalid')).toThrow(EvmTransactionInputError);
  });
  it.each([[OTHER, -1n], [OTHER, MAX + 1n], [OTHER, 9007199254740992], [OTHER, true], ['bad', 1n], [OTHER], [OTHER, 1n, 2n], {0: OTHER, 1: 1n}])('rejects invalid transfer args case %#', args => {
    expect(() => encodeFunctionCalldata('erc20', 'transfer', args)).toThrow(EvmTransactionInputError);
  });
  it('validates function selection, uint32 and bool argument types before coding', () => {
    expect(() => encodeFunctionCalldata('erc20', 'baz', [1n, true])).toThrow(EvmTransactionInputError);
    expect(() => encodeFunctionCalldata('solidityExample', 'baz', [1n << 32n, true])).toThrow(EvmTransactionInputError);
    expect(() => encodeFunctionCalldata('solidityExample', 'baz', [1n, 1])).toThrow(EvmTransactionInputError);
  });
});

describe('EIP-1559 execution fee arithmetic with independent integer expectations', () => {
  it('separates gas budget, actual fee, burned base fee and paid priority fee', () => {
    expect(fees()).toEqual({feeEligible: true, maximumExecutionGasBudget: 5000000000000000n,
      effectivePriorityFeePerGas: 2000000000n, effectiveGasPrice: 32000000000n, gasUsed: 42000n,
      actualExecutionGasFee: 1344000000000000n, baseFeeBurn: 1260000000000000n, priorityFeePaid: 84000000000000n});
  });
  it('caps priority fee at the room remaining after the base fee', () => {
    expect(fees({maxFeePerGas: 31000000000n})).toMatchObject({feeEligible: true, effectivePriorityFeePerGas: 1000000000n,
      effectiveGasPrice: 31000000000n, actualExecutionGasFee: 1302000000000000n, maximumExecutionGasBudget: 3100000000000000n});
  });
  it('reports a cap below the current base fee as ineligible with no invented actual fee', () => {
    const result = fees({maxFeePerGas: 29000000000n});
    expect(result).toEqual({feeEligible: false, reason: 'max-fee-below-base-fee', maximumExecutionGasBudget: 2900000000000000n});
    expect(result).not.toHaveProperty('effectiveGasPrice'); expect(result).not.toHaveProperty('actualExecutionGasFee');
  });
  it('keeps actual usage unknown when only gas limit is supplied', () => {
    const result = calculateExecutionFees({baseFeePerGas: 30n, maxFeePerGas: 50n, maxPriorityFeePerGas: 2n, gasLimit: 100000n});
    expect(result).toEqual({feeEligible: true, maximumExecutionGasBudget: 5000000n, effectiveGasPrice: 32n, effectivePriorityFeePerGas: 2n});
  });
  it('supports zero priority, zero fees and fee cap equal to base fee', () => {
    expect(fees({maxPriorityFeePerGas: 0n})).toMatchObject({feeEligible: true, effectivePriorityFeePerGas: 0n, effectiveGasPrice: 30000000000n, priorityFeePaid: 0n});
    expect(fees({maxFeePerGas: 30000000000n})).toMatchObject({feeEligible: true, effectivePriorityFeePerGas: 0n, effectiveGasPrice: 30000000000n});
    expect(fees({baseFeePerGas: 0n, maxFeePerGas: 0n, maxPriorityFeePerGas: 0n, gasUsed: 0n})).toMatchObject({feeEligible: true, actualExecutionGasFee: 0n, maximumExecutionGasBudget: 0n});
  });
  it('keeps gas quantities larger than 2^53 exact with a fixed Python integer expectation', () => {
    expect(fees({gasLimit: '9007199254740993', gasUsed: '9007199254740993'})).toMatchObject({actualExecutionGasFee: 288230376151711776000000000n});
    expect(fees({baseFeePerGas: MAX, maxFeePerGas: MAX, maxPriorityFeePerGas: 0n, gasLimit: 1n, gasUsed: 1n})).toMatchObject({actualExecutionGasFee: MAX, maximumExecutionGasBudget: MAX});
  });
  it.each([{baseFeePerGas: -1}, {maxFeePerGas: '1.5'}, {maxPriorityFeePerGas: 50000000001n},
    {maxFeePerGas: 0n, maxPriorityFeePerGas: 1n}, {gasUsed: 100001n}, {gasLimit: -1}, {gasUsed: null},
    {baseFeePerGas: Number.MAX_SAFE_INTEGER + 1}, {maxFeePerGas: MAX + 1n}, {maxFeePerGas: MAX, gasLimit: 2n}, {value: 1n}])('rejects invalid fee inputs case %#', change => {
    expect(() => fees(change)).toThrow(EvmTransactionInputError);
  });
  it.each([[15000000n, 1000000000n], [30000000n, 1125000000n], [0n, 875000000n], [15000001n, 1000000008n]])('next base fee at parent usage %s matches the EIP reference formula', (used, expected) => {
    expect(nextBase({gasUsed: used})).toBe(expected);
  });
  it('uses integer truncation, a minimum one-wei increase, and no minimum decrease', () => {
    expect(nextBase({baseFeePerGas: 1n, gasUsed: 15000001n})).toBe(2n);
    expect(nextBase({baseFeePerGas: 1n, gasUsed: 14999999n})).toBe(1n);
    expect(nextBase({baseFeePerGas: 80n, gasLimit: 11n, gasUsed: 10n})).toBe(90n);
  });
  it.each([{gasLimit: 1n}, {gasUsed: 30000001n}, {baseFeePerGas: -1}, {baseFeePerGas: MAX, gasUsed: 30000000n}])('rejects invalid parent block arithmetic case %#', change => {
    expect(() => nextBase(change)).toThrow(EvmTransactionInputError);
  });
});

describe('receipt identity, charged gas, outcomes and block context', () => {
  it('uses the historical receipt for actual execution fee, not gas limit or cumulativeGasUsed', () => {
    const result = analyze();
    expect(result.receipt).toMatchObject({status: 'success', gasUsed: 46157n, effectiveGasPrice: 2448347371n});
    expect(result.actualExecutionGasFee).toBe(113008369603247n); expect(result.maximumExecutionGasBudget).toBe(205431498420736n);
    expect(result.receipt.logs).toHaveLength(1); expect(result.receipt.logs![0].topics).toHaveLength(3);
    expect(result).not.toHaveProperty('feeBreakdown'); expect(result).not.toHaveProperty('returnValue');
  });
  it('charges gas on a hypothetical reverted variant, without claiming a real additional receipt', () => {
    const result = analyze(TX, {...RECEIPT, status: '0x0', logs: []});
    expect(result.receipt.status).toBe('reverted'); expect(result.actualExecutionGasFee).toBe(113008369603247n);
    expect(() => analyze(TX, {...RECEIPT, status: '0x0'})).toThrow(EvmTransactionInputError);
  });
  it('does not fill omitted optional logs, sender, recipient or cumulative gas', () => {
    const {logs: _, logsBloom: __, from: ___, to: ____, cumulativeGasUsed: _____, contractAddress: ______, transactionIndex: _______, type: ________, ...minimal} = RECEIPT;
    expect(parseTransactionReceipt(minimal)).not.toHaveProperty('logs'); expect(parseTransactionReceipt(minimal)).not.toHaveProperty('from');
    expect(analyze(TX, minimal).actualExecutionGasFee).toBe(113008369603247n);
  });
  it('verifies a caller-supplied block context and refuses to infer one when absent', () => {
    // TEST CONTEXT ONLY: inferred under the EIP formula from price < fee cap, so tip=maxPriority.
    // 2448347371 - 1500000000 = 948347371. Not a retained/live block-header observation.
    const block = {blockHash: RECEIPT.blockHash, blockNumber: RECEIPT.blockNumber, baseFeePerGas: 948347371n};
    expect(analyze(TX, RECEIPT, block).feeBreakdown).toMatchObject({feeEligible: true, effectiveGasPrice: 2448347371n, actualExecutionGasFee: 113008369603247n});
    for (const change of [{blockHash: HASH}, {blockNumber: 1n}, {baseFeePerGas: 948347372n}, {baseFeePerGas: 3000000000n}]) {
      expect(() => analyze(TX, RECEIPT, {...block, ...change})).toThrow(EvmTransactionInputError);
    }
  });
  it.each([{transactionHash: HASH}, {blockHash: HASH}, {blockNumber: 1n}, {transactionIndex: 1n}, {from: OTHER}, {to: OTHER},
    {gasUsed: '69809'}, {effectiveGasPrice: '2942807393'}])('refuses mismatched or impossible pairing case %#', change => {
    expect(() => analyze(TX, {...RECEIPT, ...change})).toThrow(EvmTransactionInputError);
  });
  it('requires a transaction hash to pair and verifies RPC effective price if supplied', () => {
    const {hash: _, ...unidentified} = TX; expect(() => analyze(unidentified)).toThrow(EvmTransactionInputError);
    expect(() => analyze({...TX, gasPrice: 1n})).toThrow(EvmTransactionInputError);
  });
  it('rejects contradictory contract-creation metadata, even when receipt.to is omitted', () => {
    expect(() => parseTransactionReceipt({...RECEIPT, contractAddress: OTHER})).toThrow(EvmTransactionInputError);
    const {to: _, ...withoutTo} = RECEIPT;
    expect(() => analyze(TX, {...withoutTo, contractAddress: OTHER})).toThrow(EvmTransactionInputError);
    expect(() => parseTransactionReceipt({...withoutTo, status: 'reverted', logs: [], contractAddress: OTHER})).toThrow(EvmTransactionInputError);
  });
  it.each(['transactionHash', 'blockHash', 'blockNumber', 'status', 'gasUsed', 'effectiveGasPrice'])('rejects missing receipt field %s', key => {
    const receipt: Record<string, unknown> = {...RECEIPT}; delete receipt[key]; expect(() => parseTransactionReceipt(receipt)).toThrow(EvmTransactionInputError);
  });
  it.each([null, {}, {...RECEIPT, status: '0x2'}, {...RECEIPT, type: '0x3'}, {...RECEIPT, blockNumber: null},
    {...RECEIPT, effectiveGasPrice: -1}, {...RECEIPT, gasUsed: '1.5'}, {...RECEIPT, cumulativeGasUsed: 1n},
    {...RECEIPT, logsBloom: '0x'}, {...RECEIPT, contractAddress: 'bad'}, {...RECEIPT, gasUsed: 9007199254740992},
    {...RECEIPT, returnValue: true}])('rejects invalid receipt data case %#', receipt => {
    expect(() => parseTransactionReceipt(receipt)).toThrow(EvmTransactionInputError);
  });
  it.each([{topics: [HASH, HASH, HASH, HASH, HASH]}, {topics: ['0x12']}, {removed: true}, {transactionHash: HASH},
    {blockHash: HASH}, {blockNumber: 0n}, {transactionIndex: 1n}, {address: 'bad'}, {data: '0x0'}, {logIndex: -1}])('rejects malformed or inconsistent log case %#', change => {
    expect(() => parseTransactionReceipt({...RECEIPT, logs: [{...RECEIPT.logs[0], ...change}]})).toThrow(EvmTransactionInputError);
  });
  it('bounds receipt log count, individual data size and total payload', () => {
    expect(() => parseTransactionReceipt({...RECEIPT, logs: Array(257).fill(RECEIPT.logs[0])})).toThrow(EvmTransactionInputError);
    expect(() => parseTransactionReceipt({...RECEIPT, logs: [{...RECEIPT.logs[0], data: '0x' + '00'.repeat(16385)}]})).toThrow(EvmTransactionInputError);
    expect(() => parseTransactionReceipt({...RECEIPT, logs: Array(17).fill({...RECEIPT.logs[0], data: '0x' + '00'.repeat(16384)})})).toThrow(EvmTransactionInputError);
  });
});

describe('signed transaction identity without creating a signature', () => {
  it('hashes the independently RLP-reconstructed public signed bytes to the recorded hash', () => {
    expect(hashSignedType2Transaction(RAW)).toBe('0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43');
    expect(hashSignedType2Transaction(RAW.toUpperCase().replace('0X', '0x'))).toBe(REF.hash);
    expect(hashSignedType2Transaction(RAW)).not.toBe(TX.input);
  });
  it('never derives a transaction hash from an unsigned object or unsigned serialization', () => {
    expect(() => hashSignedType2Transaction(TX)).toThrow(EvmTransactionInputError);
    const parsed = parseTransaction(RAW);
    const unsigned = serializeTransaction({...parsed, r: undefined, s: undefined, v: undefined, yParity: undefined});
    expect(() => hashSignedType2Transaction(unsigned)).toThrow(EvmTransactionInputError);
  });
  it('changes identity on tampering and rejects a zero signature or trailing bytes', () => {
    const parsed = parseTransaction(RAW);
    expect(hashSignedType2Transaction(serializeTransaction({...parsed, value: 1n}))).not.toBe(REF.hash);
    expect(() => hashSignedType2Transaction(serializeTransaction({...parsed, r: '0x' + '00'.repeat(32) as `0x${string}`}))).toThrow(EvmTransactionInputError);
    expect(() => hashSignedType2Transaction(RAW + '00')).toThrow(EvmTransactionInputError);
  });
  it.each(['0x', '0x02', '0x02c0', '0x02ff', '0x03c0', '0xf8', '0x0', '0xgg', 2])('rejects invalid/unsupported signed envelope %s', raw => {
    expect(() => hashSignedType2Transaction(raw)).toThrow(EvmTransactionInputError);
  });
});
