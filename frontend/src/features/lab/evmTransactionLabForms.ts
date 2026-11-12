import {PUBLIC_APPROVAL_RECEIPT, PUBLIC_APPROVAL_TRANSACTION, TRANSFER_CALLDATA} from './evmTransactionLab.fixtures';

export const EVM_JSON_LIMIT = 65_536;
export const evmJson = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2);
export type EvmSection = 'transaction' | 'abi' | 'fees' | 'receipt';
export type EvmExample = 'recorded' | 'unsigned';
export interface EvmForm {
  transactionExample: EvmExample; transactionJson: string; receiptJson: string;
  abiExample: 'transfer' | 'approval'; recipient: string; amount: string; calldata: string;
  baseFeePerGas: string; maxFeePerGas: string; maxPriorityFeePerGas: string; gasLimit: string; gasUsed: string;
}
export const EVM_FEE_SAMPLE = {baseFeePerGas: '30000000000', maxFeePerGas: '50000000000',
  maxPriorityFeePerGas: '2000000000', gasLimit: '100000', gasUsed: '42000'};
export function transactionExampleJson(example: EvmExample): string {
  if (example === 'recorded') return evmJson(PUBLIC_APPROVAL_TRANSACTION);
  // Same explicitly supplied payload, with observations/signature omitted, never fabricated.
  const keys = ['type', 'chainId', 'nonce', 'to', 'value', 'gas', 'input', 'accessList', 'maxFeePerGas', 'maxPriorityFeePerGas'];
  return evmJson(Object.fromEntries(Object.entries(PUBLIC_APPROVAL_TRANSACTION).filter(([key]) => keys.includes(key))));
}
export function receiptExampleJson(example: 'recorded' | 'reverted' | 'mismatch'): string {
  if (example === 'recorded') return evmJson(PUBLIC_APPROVAL_RECEIPT);
  if (example === 'reverted') {
    const {logsBloom: _, ...receipt} = PUBLIC_APPROVAL_RECEIPT;
    return evmJson({...receipt, status: '0x0', logs: []}); // Explicit hypothetical outcome, not another chain record.
  }
  const transactionHash = '0x' + '11'.repeat(32);
  return evmJson({...PUBLIC_APPROVAL_RECEIPT, transactionHash,
    logs: PUBLIC_APPROVAL_RECEIPT.logs.map(log => ({...log, transactionHash}))});
}
export function abiExampleForm(example: EvmForm['abiExample']) {
  return {abiExample: example, recipient: example === 'transfer' ? '0x1111111111111111111111111111111111111111'
    : '0x4358d56f29aedb5ddb630669d830594e16d54f51', amount: example === 'transfer' ? '1000000000000000000' : '1000000000',
    calldata: example === 'transfer' ? TRANSFER_CALLDATA : PUBLIC_APPROVAL_TRANSACTION.input};
}
export function createEvmForm(): EvmForm {
  return {transactionExample: 'recorded', transactionJson: transactionExampleJson('recorded'), receiptJson: receiptExampleJson('recorded'),
    ...abiExampleForm('transfer'), ...EVM_FEE_SAMPLE};
}
