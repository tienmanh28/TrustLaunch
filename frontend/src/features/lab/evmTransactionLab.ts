/**
 * P6-EVM-01: offline Type-2 execution-gas / calldata learning model.
 * No clients, RPC, wallet, signing, clock, persistence or transaction submission.
 * ABI coding, RLP parsing/serialization and Keccak are provided by existing viem.
 *
 * parseType2Transaction accepts an explicitly supplied RPC-shaped projection:
 * gas -> gasLimit, input -> data. Missing optional observations stay absent;
 * null inclusion identifiers mean pending, not block zero. RPC from/hash/gasPrice
 * are reported metadata, not authenticated by parsing the object. Signed payload
 * fields do not include from, hash, block, base fee or receipt execution results.
 *
 * Fee eligibility checks caps for a GIVEN block base fee, not full inclusion:
 * no balance/state/nonce-sequence, intrinsic-gas/fork-specific gas-limit checks,
 * signature authorization, EVM execution or consensus validation are performed.
 * Receipt gasUsed is charged gas after applicable refunds; revert still costs gas.
 * Receipt success does not expose ABI return data or prove ERC20 returned true.
 * Only Ethereum L1 Type-2 execution gas, not blob/rollup/additional chain fees.
 *
 * Sources: https://eips.ethereum.org/EIPS/eip-1559
 * https://eips.ethereum.org/EIPS/eip-2681
 * https://docs.soliditylang.org/en/latest/abi-spec.html
 */
import {decodeFunctionData, encodeFunctionData, getAddress, isAddress, keccak256,
  parseTransaction, serializeTransaction, type Address, type Hex} from 'viem';

const U256 = (1n << 256n) - 1n, U64 = (1n << 64n) - 1n;
export const EVM_LAB_LIMITS = Object.freeze({dataBytes: 16_384, accessEntries: 128,
  storageKeys: 1024, logs: 256, logBytes: 262_144});
export class EvmTransactionInputError extends TypeError {
  constructor(public readonly path: string, message: string) {super(path + ': ' + message); this.name = 'EvmTransactionInputError';}
}
const bad = (path: string, message: string): never => {throw new EvmTransactionInputError(path, message);};
const own = (v: object, key: string) => Object.hasOwn(v, key);
function object(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return bad(path, 'Expected a plain object.');
  if (Reflect.ownKeys(value).some(k => typeof k !== 'string' || ['__proto__', 'constructor', 'prototype'].includes(k)
    || !('value' in Object.getOwnPropertyDescriptor(value, k)!))) return bad(path, 'Unsupported property.');
  return value as Record<string, unknown>;
}
function fields(v: Record<string, unknown>, required: string[], optional: string[], path: string) {
  if (required.some(k => !own(v, k)) || Object.getOwnPropertyNames(v).some(k => !required.includes(k) && !optional.includes(k))) {
    bad(path, 'Missing or unsupported fields in this lab projection.');
  }
}
function array(value: unknown, path: string, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length > maximum || Reflect.ownKeys(value).length !== value.length + 1) return bad(path, 'Invalid or excessive array.');
  return Array.from({length: value.length}, (_, i) => {
    const slot = Object.getOwnPropertyDescriptor(value, String(i));
    if (!slot || !('value' in slot)) return bad(path, 'Sparse/accessor arrays are unsupported.');
    return slot.value;
  });
}
/** Decimal strings or canonical RPC hex quantities; unsafe numbers are NEVER rounded/coerced. */
function uint(value: unknown, path: string, maximum = U256): bigint {
  if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0)) return bad(path, 'Expected a safe unsigned integer.');
  if (typeof value === 'string' && (value.length > 78 || !/^(?:0|[1-9][0-9]*|0x(?:0|[1-9a-fA-F][0-9a-fA-F]*))$/.test(value))) return bad(path, 'Expected decimal or canonical hex quantity.');
  if (!['string', 'number', 'bigint'].includes(typeof value)) return bad(path, 'Expected an unsigned integer.');
  const n = BigInt(value as string | number | bigint);
  if (n < 0n || n > maximum) bad(path, 'Unsigned integer outside its allowed range.');
  return n;
}
function hex(value: unknown, path: string, size?: number): Hex {
  if (typeof value !== 'string' || value.length > 2 + EVM_LAB_LIMITS.dataBytes * 2 || !/^0x(?:[0-9a-fA-F]{2})*$/.test(value)
    || size !== undefined && value.length !== 2 + size * 2) return bad(path, 'Expected bounded, even-length hex bytes of the required size.');
  return value.toLowerCase() as Hex;
}
function address(value: unknown, path: string): Address {
  if (typeof value !== 'string' || !isAddress(value)) return bad(path, 'Invalid address or mixed-case checksum.');
  return getAddress(value);
}
function type2(value: unknown, path: string) {
  if (value !== 'eip1559' && value !== '0x2' && value !== 2 && value !== 2n) bad(path, 'Only EIP-1559 Type-2 is supported.');
}
function caps(limit: bigint, maximum: bigint, priority: bigint) {
  if (priority > maximum) bad('maxPriorityFeePerGas', 'Priority cap cannot exceed the fee cap.');
  if (limit * maximum > U256) bad('maximumExecutionGasBudget', 'Execution gas budget exceeds uint256 capacity.');
}

export const EVM_FIELD_ORIGINS = Object.freeze({
  envelope: ['type'],
  signedPayload: ['chainId', 'nonce', 'maxPriorityFeePerGas', 'maxFeePerGas', 'gas', 'to', 'value', 'input', 'accessList'],
  signature: ['yParity', 'r', 's'],
  rpcObservations: ['from', 'hash', 'blockHash', 'blockNumber', 'transactionIndex', 'gasPrice', 'blockTimestamp'],
  blockContext: ['baseFeePerGas'],
  receipt: ['status', 'gasUsed', 'effectiveGasPrice', 'cumulativeGasUsed', 'logs', 'logsBloom', 'contractAddress'],
});
export interface LabType2Transaction {
  type: 'eip1559'; chainId: bigint; nonce: bigint; to: Address | null; value: bigint; data: Hex;
  gasLimit: bigint; maxFeePerGas: bigint; maxPriorityFeePerGas: bigint;
  accessList: {address: Address; storageKeys: Hex[]}[];
  from?: Address; hash?: Hex; blockHash?: Hex | null; blockNumber?: bigint | null; transactionIndex?: bigint | null;
  gasPrice?: bigint; blockTimestamp?: bigint; r?: Hex; s?: Hex; yParity?: bigint; v?: bigint;
}
export function parseType2Transaction(input: unknown): LabType2Transaction {
  const v = object(input, 'transaction');
  fields(v, ['type', 'chainId', 'nonce', 'to', 'value', 'input', 'gas', 'maxFeePerGas', 'maxPriorityFeePerGas', 'accessList'],
    ['from', 'hash', 'blockHash', 'blockNumber', 'transactionIndex', 'gasPrice', 'blockTimestamp', 'r', 's', 'yParity', 'v'], 'transaction');
  type2(v.type, 'transaction.type');
  const chainId = uint(v.chainId, 'transaction.chainId');
  if (!chainId) bad('transaction.chainId', 'Chain ID must be positive.');
  let storageKeys = 0;
  const result: LabType2Transaction = {type: 'eip1559', chainId,
    nonce: uint(v.nonce, 'transaction.nonce', U64 - 1n), to: v.to === null ? null : address(v.to, 'transaction.to'),
    value: uint(v.value, 'transaction.value'), data: hex(v.input, 'transaction.input'), gasLimit: uint(v.gas, 'transaction.gas', U64),
    maxFeePerGas: uint(v.maxFeePerGas, 'transaction.maxFeePerGas'), maxPriorityFeePerGas: uint(v.maxPriorityFeePerGas, 'transaction.maxPriorityFeePerGas'),
    accessList: array(v.accessList, 'transaction.accessList', EVM_LAB_LIMITS.accessEntries).map((entry, i) => {
      const path = 'transaction.accessList[' + i + ']', e = object(entry, path); fields(e, ['address', 'storageKeys'], [], path);
      const keys = array(e.storageKeys, path + '.storageKeys', EVM_LAB_LIMITS.storageKeys);
      storageKeys += keys.length;
      if (storageKeys > EVM_LAB_LIMITS.storageKeys) bad(path, 'Total storage-key limit exceeded.');
      return {address: address(e.address, path + '.address'), storageKeys: keys.map(k => hex(k, path + '.storageKeys', 32))};
    })};
  caps(result.gasLimit, result.maxFeePerGas, result.maxPriorityFeePerGas);
  if (own(v, 'from')) result.from = address(v.from, 'transaction.from');
  if (own(v, 'hash')) result.hash = hex(v.hash, 'transaction.hash', 32);
  const included = ['blockHash', 'blockNumber', 'transactionIndex'];
  if (included.some(k => own(v, k))) {
    if (included.some(k => !own(v, k)) || included.some(k => v[k] === null) && !included.every(k => v[k] === null)) bad('transaction.block', 'Inclusion identifiers must all be supplied, all null or all non-null.');
    result.blockHash = v.blockHash === null ? null : hex(v.blockHash, 'transaction.blockHash', 32);
    result.blockNumber = v.blockNumber === null ? null : uint(v.blockNumber, 'transaction.blockNumber');
    result.transactionIndex = v.transactionIndex === null ? null : uint(v.transactionIndex, 'transaction.transactionIndex');
  }
  if (own(v, 'gasPrice')) result.gasPrice = uint(v.gasPrice, 'transaction.gasPrice');
  if (own(v, 'blockTimestamp')) result.blockTimestamp = uint(v.blockTimestamp, 'transaction.blockTimestamp');
  if (['r', 's', 'yParity', 'v'].some(k => own(v, k))) {
    if (!own(v, 'r') || !own(v, 's') || !own(v, 'yParity') && !own(v, 'v')) bad('transaction.signature', 'Incomplete signature fields.');
    result.r = hex(v.r, 'transaction.r', 32); result.s = hex(v.s, 'transaction.s', 32);
    if (own(v, 'yParity')) result.yParity = uint(v.yParity, 'transaction.yParity', 1n);
    if (own(v, 'v')) result.v = uint(v.v, 'transaction.v', 1n);
    if (result.yParity !== undefined && result.v !== undefined && result.yParity !== result.v) bad('transaction.signature', 'Parity fields disagree.');
  }
  return result;
}

/** Pinned public examples, not an arbitrary ABI importer. Both transfer and approve return bool. */
export const EVM_LAB_ABIS = {
  erc20: [
    {type: 'function', name: 'transfer', stateMutability: 'nonpayable', inputs: [{name: 'to', type: 'address'}, {name: 'value', type: 'uint256'}], outputs: [{type: 'bool'}]},
    {type: 'function', name: 'approve', stateMutability: 'nonpayable', inputs: [{name: 'spender', type: 'address'}, {name: 'value', type: 'uint256'}], outputs: [{type: 'bool'}]},
  ],
  solidityExample: [{type: 'function', name: 'baz', stateMutability: 'pure', inputs: [{name: 'x', type: 'uint32'}, {name: 'y', type: 'bool'}], outputs: [{type: 'bool'}]}],
} as const;
export type EvmLabAbiId = keyof typeof EVM_LAB_ABIS;
function abi(id: unknown) {
  if (id !== 'erc20' && id !== 'solidityExample') return bad('abi', 'Unknown lab ABI.');
  return EVM_LAB_ABIS[id];
}
function argumentsFor(id: unknown, name: unknown, args: unknown) {
  const schema = abi(id).find(f => f.name === name);
  if (!schema) return bad('functionName', 'Function not present in the selected ABI.');
  const values = array(args, 'args', 2);
  if (values.length !== schema.inputs.length) bad('args', 'Argument count does not match the ABI.');
  return values.map((value, i) => {
    const t = schema.inputs[i].type, path = 'args[' + i + ']';
    if (t === 'address') return address(value, path);
    if (t === 'bool') {if (typeof value !== 'boolean') return bad(path, 'Expected a boolean.'); return value;}
    return uint(value, path, t === 'uint32' ? (1n << 32n) - 1n : U256);
  });
}
/** Selector = first four calldata bytes. Calldata is input, NOT a transaction hash. */
export function extractFunctionSelector(data: unknown): Hex {
  const encoded = hex(data, 'calldata');
  if (encoded.length < 10) return bad('calldata', 'Function calldata needs a four-byte selector.');
  return encoded.slice(0, 10) as Hex;
}
export function encodeFunctionCalldata(id: unknown, functionName: unknown, args: unknown): Hex {
  const schema = abi(id), values = argumentsFor(id, functionName, args);
  return encodeFunctionData({abi: schema, functionName: functionName as never, args: values as never});
}
/** Strict canonical lab decoding; valid argument tampering requires an expected payload to detect. */
export function decodeFunctionCalldata(id: unknown, data: unknown, expectedData?: unknown) {
  const schema = abi(id), encoded = hex(data, 'calldata'), selector = extractFunctionSelector(encoded);
  try {
    const decoded = decodeFunctionData({abi: schema, data: encoded});
    const args = argumentsFor(id, decoded.functionName, decoded.args);
    if (encodeFunctionCalldata(id, decoded.functionName, args).toLowerCase() !== encoded) bad('calldata', 'Noncanonical, padded or trailing calldata is outside this lab.');
    return {selector, functionName: decoded.functionName, args,
      ...(expectedData === undefined ? {} : {matchesExpected: encoded === hex(expectedData, 'expectedCalldata')})};
  } catch (error) {
    if (error instanceof EvmTransactionInputError) throw error;
    return bad('calldata', 'Calldata does not match the selected ABI selector/arguments.');
  }
}

export type ExecutionFees = {feeEligible: false; reason: 'max-fee-below-base-fee'; maximumExecutionGasBudget: bigint}
  | {feeEligible: true; maximumExecutionGasBudget: bigint; effectivePriorityFeePerGas: bigint; effectiveGasPrice: bigint;
      gasUsed?: bigint; actualExecutionGasFee?: bigint; baseFeeBurn?: bigint; priorityFeePaid?: bigint};
/** Gas limit is a ceiling, not usage. Budget = gasLimit * maxFeePerGas; actual
 * execution fee = gasUsed * effectiveGasPrice. ETH value is separate from both.
 * Without gasUsed no actual fee is invented. The base portion burns; only the tip
 * is paid to the block proposer. This is fee-cap eligibility, not block admission.
 */
export function calculateExecutionFees(input: unknown): ExecutionFees {
  const v = object(input, 'fees'); fields(v, ['baseFeePerGas', 'maxFeePerGas', 'maxPriorityFeePerGas', 'gasLimit'], ['gasUsed'], 'fees');
  const base = uint(v.baseFeePerGas, 'baseFeePerGas'), max = uint(v.maxFeePerGas, 'maxFeePerGas'), priority = uint(v.maxPriorityFeePerGas, 'maxPriorityFeePerGas');
  const limit = uint(v.gasLimit, 'gasLimit', U64), used = own(v, 'gasUsed') ? uint(v.gasUsed, 'gasUsed', U64) : undefined;
  caps(limit, max, priority);
  if (used !== undefined && used > limit) bad('gasUsed', 'Gas used exceeds gas limit.');
  const maximumExecutionGasBudget = limit * max;
  if (max < base) return {feeEligible: false, reason: 'max-fee-below-base-fee', maximumExecutionGasBudget};
  const tip = priority < max - base ? priority : max - base, price = base + tip;
  return {feeEligible: true, maximumExecutionGasBudget, effectivePriorityFeePerGas: tip, effectiveGasPrice: price,
    ...(used === undefined ? {} : {gasUsed: used, actualExecutionGasFee: used * price, baseFeeBurn: used * base, priorityFeePaid: used * tip})};
}
/** Ordinary post-London next-block base fee, denominator 8 / elasticity 2; excludes fork transition. */
export function calculateNextBaseFee(input: unknown): bigint {
  const v = object(input, 'parentBlock'); fields(v, ['baseFeePerGas', 'gasLimit', 'gasUsed'], [], 'parentBlock');
  const base = uint(v.baseFeePerGas, 'parentBlock.baseFeePerGas'), limit = uint(v.gasLimit, 'parentBlock.gasLimit', U64), used = uint(v.gasUsed, 'parentBlock.gasUsed', U64);
  const target = limit / 2n;
  if (!target || used > limit) return bad('parentBlock', 'Invalid gas target or gas usage.');
  if (used === target) return base;
  const delta = base * (used > target ? used - target : target - used) / target / 8n;
  const next = used > target ? base + (delta > 0n ? delta : 1n) : base - delta;
  if (next > U256) return bad('parentBlock.baseFeePerGas', 'Next base fee exceeds uint256.');
  return next;
}

export interface LabReceipt {
  transactionHash: Hex; blockHash: Hex; blockNumber: bigint; status: 'success' | 'reverted'; gasUsed: bigint; effectiveGasPrice: bigint;
  type?: 'eip1559';
  transactionIndex?: bigint; from?: Address; to?: Address | null; cumulativeGasUsed?: bigint; logsBloom?: Hex; contractAddress?: Address | null;
  logs?: {address: Address; topics: Hex[]; data: Hex; logIndex?: bigint; transactionHash?: Hex; blockHash?: Hex;
    blockNumber?: bigint; transactionIndex?: bigint; blockTimestamp?: bigint; removed?: boolean}[];
}
export function parseTransactionReceipt(input: unknown): LabReceipt {
  const v = object(input, 'receipt');
  fields(v, ['transactionHash', 'blockHash', 'blockNumber', 'status', 'gasUsed', 'effectiveGasPrice'],
    ['type', 'transactionIndex', 'from', 'to', 'cumulativeGasUsed', 'logs', 'logsBloom', 'contractAddress'], 'receipt');
  if (own(v, 'type')) type2(v.type, 'receipt.type');
  const status = v.status === 'success' || v.status === 1 || v.status === 1n || v.status === '0x1' ? 'success'
    : v.status === 'reverted' || v.status === 0 || v.status === 0n || v.status === '0x0' ? 'reverted' : bad('receipt.status', 'Expected success/reverted or status 0/1.');
  const result: LabReceipt = {transactionHash: hex(v.transactionHash, 'receipt.transactionHash', 32), blockHash: hex(v.blockHash, 'receipt.blockHash', 32),
    blockNumber: uint(v.blockNumber, 'receipt.blockNumber'), status, gasUsed: uint(v.gasUsed, 'receipt.gasUsed', U64), effectiveGasPrice: uint(v.effectiveGasPrice, 'receipt.effectiveGasPrice')};
  if (own(v, 'type')) result.type = 'eip1559';
  if (own(v, 'transactionIndex')) result.transactionIndex = uint(v.transactionIndex, 'receipt.transactionIndex');
  if (own(v, 'from')) result.from = address(v.from, 'receipt.from');
  if (own(v, 'to')) result.to = v.to === null ? null : address(v.to, 'receipt.to');
  if (own(v, 'contractAddress')) result.contractAddress = v.contractAddress === null ? null : address(v.contractAddress, 'receipt.contractAddress');
  if (result.contractAddress && (status === 'reverted' || result.to !== undefined && result.to !== null)) bad('receipt.contractAddress', 'Only successful creation can have a contract address.');
  if (own(v, 'cumulativeGasUsed')) {
    result.cumulativeGasUsed = uint(v.cumulativeGasUsed, 'receipt.cumulativeGasUsed', U64);
    if (result.cumulativeGasUsed < result.gasUsed) bad('receipt.cumulativeGasUsed', 'Cumulative gas cannot be below transaction gas used.');
  }
  if (own(v, 'logsBloom')) result.logsBloom = hex(v.logsBloom, 'receipt.logsBloom', 256);
  if (own(v, 'logs')) {
    let bytes = 0;
    result.logs = array(v.logs, 'receipt.logs', EVM_LAB_LIMITS.logs).map((log, i) => {
      const path = 'receipt.logs[' + i + ']', l = object(log, path);
      fields(l, ['address', 'topics', 'data'], ['logIndex', 'transactionHash', 'blockHash', 'blockNumber', 'transactionIndex', 'removed', 'blockTimestamp'], path);
      const entry: NonNullable<LabReceipt['logs']>[number] = {address: address(l.address, path + '.address'),
        topics: array(l.topics, path + '.topics', 4).map(t => hex(t, path + '.topics', 32)), data: hex(l.data, path + '.data')};
      bytes += (entry.data.length - 2) / 2 + entry.topics.length * 32;
      if (bytes > EVM_LAB_LIMITS.logBytes) bad(path, 'Total log-byte limit exceeded.');
      for (const key of ['logIndex', 'blockNumber', 'transactionIndex', 'blockTimestamp'] as const) if (own(l, key)) entry[key] = uint(l[key], path + '.' + key);
      for (const key of ['transactionHash', 'blockHash'] as const) if (own(l, key)) entry[key] = hex(l[key], path + '.' + key, 32);
      if (own(l, 'removed')) {if (l.removed !== false) bad(path + '.removed', 'Removed logs do not belong in an included receipt.'); entry.removed = false;}
      for (const key of ['transactionHash', 'blockHash', 'blockNumber', 'transactionIndex'] as const) {
        if (entry[key] !== undefined && result[key] !== undefined && entry[key] !== result[key]) bad(path, 'Log identifiers disagree with the receipt.');
      }
      return entry;
    });
    if (status === 'reverted' && result.logs.length) bad('receipt.logs', 'Reverted execution cannot retain logs.');
  }
  return result;
}
/** Never pairs records by address alone. Missing transaction hash is an error. No live-chain claim. */
export function analyzeTransactionReceipt(transactionInput: unknown, receiptInput: unknown, blockContext?: unknown) {
  const transaction = parseType2Transaction(transactionInput), receipt = parseTransactionReceipt(receiptInput);
  if (!transaction.hash || transaction.hash !== receipt.transactionHash) bad('receipt.transactionHash', 'Transaction/receipt hash mismatch or missing transaction hash.');
  for (const key of ['blockHash', 'blockNumber', 'transactionIndex', 'from', 'to'] as const) {
    if (transaction[key] !== undefined && receipt[key] !== undefined && transaction[key] !== receipt[key]) bad('receipt.' + key, 'Transaction/receipt identifier mismatch.');
  }
  if (receipt.contractAddress && transaction.to !== null) bad('receipt.contractAddress', 'A non-creation transaction cannot create the top-level receipt contract.');
  if (receipt.gasUsed > transaction.gasLimit) bad('receipt.gasUsed', 'Gas used exceeds the signed gas limit.');
  if (receipt.effectiveGasPrice > transaction.maxFeePerGas) bad('receipt.effectiveGasPrice', 'Effective price exceeds the signed fee cap.');
  if (transaction.gasPrice !== undefined && transaction.gasPrice !== receipt.effectiveGasPrice) bad('receipt.effectiveGasPrice', 'RPC gasPrice and receipt price disagree.');
  let feeBreakdown: Extract<ExecutionFees, {feeEligible: true}> | undefined;
  if (blockContext !== undefined) {
    const b = object(blockContext, 'block'); fields(b, ['blockHash', 'blockNumber', 'baseFeePerGas'], [], 'block');
    if (hex(b.blockHash, 'block.blockHash', 32) !== receipt.blockHash || uint(b.blockNumber, 'block.blockNumber') !== receipt.blockNumber) bad('block', 'Block context does not identify this receipt block.');
    const fees = calculateExecutionFees({baseFeePerGas: b.baseFeePerGas, maxFeePerGas: transaction.maxFeePerGas,
      maxPriorityFeePerGas: transaction.maxPriorityFeePerGas, gasLimit: transaction.gasLimit, gasUsed: receipt.gasUsed});
    if (!fees.feeEligible || fees.effectiveGasPrice !== receipt.effectiveGasPrice) return bad('receipt.effectiveGasPrice', 'Receipt price disagrees with the identified block fee model.');
    feeBreakdown = fees;
  }
  return {transaction, receipt, actualExecutionGasFee: receipt.gasUsed * receipt.effectiveGasPrice,
    maximumExecutionGasBudget: transaction.gasLimit * transaction.maxFeePerGas,
    ...(feeBreakdown === undefined ? {} : {feeBreakdown})};
}

/** Hash canonical Type-2 bytes WITH signature fields, never an unsigned field object.
 * Structural check, not signature authorization/consensus validation. viem represents raw
 * chainId/nonce as safe numbers; larger values are supported only in the bigint object model.
 */
export function hashSignedType2Transaction(input: unknown): Hex {
  const raw = hex(input, 'signedTransaction');
  if (!raw.startsWith('0x02')) return bad('signedTransaction', 'Expected a Type-2 signed envelope.');
  try {
    const parsed = parseTransaction(raw);
    if (parsed.type !== 'eip1559' || parsed.yParity === undefined || !parsed.r || !parsed.s
      || BigInt(parsed.r) === 0n || BigInt(parsed.s) === 0n) bad('signedTransaction', 'Signature fields are missing or zero.');
    // viem omits explicitly encoded empty/zero RLP fields. These defaults decode
    // those bytes; they do not fill in missing fields of an RPC fixture.
    parseType2Transaction({type: parsed.type, chainId: parsed.chainId, nonce: parsed.nonce, to: parsed.to ?? null,
      gas: parsed.gas ?? 0n, value: parsed.value ?? 0n, input: parsed.data ?? '0x', accessList: parsed.accessList ?? [],
      maxFeePerGas: parsed.maxFeePerGas ?? 0n, maxPriorityFeePerGas: parsed.maxPriorityFeePerGas ?? 0n});
    if (serializeTransaction(parsed) !== raw) bad('signedTransaction', 'Noncanonical or trailing RLP bytes.');
    return keccak256(raw);
  } catch (error) {
    if (error instanceof EvmTransactionInputError) throw error;
    return bad('signedTransaction', 'Malformed/unsupported signed Type-2 envelope.');
  }
}
