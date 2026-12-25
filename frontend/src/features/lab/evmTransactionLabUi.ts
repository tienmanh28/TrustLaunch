/** Worker adapter. All transaction, ABI, fee and receipt decisions stay in P6-EVM-01. */
import {analyzeTransactionReceipt, calculateExecutionFees, decodeFunctionCalldata, encodeFunctionCalldata,
  EvmTransactionInputError, hashSignedType2Transaction, parseTransactionReceipt, parseType2Transaction,
  type ExecutionFees, type LabType2Transaction} from './evmTransactionLab';
import {PUBLIC_APPROVAL_RECEIPT, PUBLIC_APPROVAL_SIGNED, PUBLIC_APPROVAL_TRANSACTION, TRANSFER_CALLDATA} from './evmTransactionLab.fixtures';
import {EVM_JSON_LIMIT, evmJson, type EvmForm, type EvmSection} from './evmTransactionLabForms';

export interface EvmJob {id: number; section: EvmSection; form: EvmForm; operation?: 'encode' | 'decode'}
export type EvmErrorCode = 'INPUT ERROR' | 'INVALID TRANSACTION DATA' | 'ABI DECODE ERROR' | 'FEE CONFIGURATION INVALID' | 'RECEIPT MISMATCH';
type Analysis = {kind: 'transaction'; transaction: LabType2Transaction; fixtureBound: boolean; verifiedHash?: string}
  | {kind: 'abi'; operation: 'encode' | 'decode'; calldata: string; decoded: ReturnType<typeof decodeFunctionCalldata>; words: string[]}
  | {kind: 'fees'; fees: ExecutionFees; unusedGas?: bigint; budgetDifference?: bigint}
  | {kind: 'receipt'; analysis: ReturnType<typeof analyzeTransactionReceipt>; recorded: boolean}
  | {kind: 'input-error'; code: EvmErrorCode; message: string; path: string}
  | {kind: 'system-error'};
export type EvmReply = {id: number; section: EvmSection} & Analysis;
class JsonInputError extends Error {constructor(public path: string, message: string) {super(message);}}
function parseJson(text: string, path: string): unknown {
  if (text.length > EVM_JSON_LIMIT) throw new JsonInputError(path, 'jsonTooLong');
  try {return JSON.parse(text);} catch {throw new JsonInputError(path, 'jsonInvalid');}
}
function sameTransaction(transaction: LabType2Transaction) {
  return evmJson(transaction) === evmJson(parseType2Transaction(PUBLIC_APPROVAL_TRANSACTION));
}
/** A code, not a sentence: this runs in the Worker, which has no language. The page writes the text (labErrorText). */
function inputMessage(error: EvmTransactionInputError): string {
  const path = error.path;
  if (path === 'transaction.chainId') return 'chainId';
  if (path === 'transaction.nonce') return 'nonce';
  if (/from|to$|address|args\[0\]/.test(path)) return 'address';
  if (path.startsWith('args')) return 'argument';
  if (/calldata/i.test(path)) return 'calldata';
  if (/mismatch|identifiers disagree/.test(error.message)) return 'identifiers';
  if (/gasUsed/.test(path)) return 'gasUsed';
  if (/maxPriorityFeePerGas/.test(path)) return 'priorityFee';
  if (/Fee|gasLimit|Budget/.test(path)) return 'gasOrFee';
  return 'schema';
}
export function processEvmJob(job: EvmJob): EvmReply {
  const {id, section, form} = job, base = {id, section};
  try {
    if (section === 'transaction') {
      const transaction = parseType2Transaction(parseJson(form.transactionJson, 'transactionJson')), fixtureBound = sameTransaction(transaction);
      // Only the untouched public record has corresponding retained signed bytes.
      const verifiedHash = fixtureBound ? hashSignedType2Transaction(PUBLIC_APPROVAL_SIGNED) : undefined;
      if (verifiedHash !== undefined && verifiedHash !== transaction.hash) throw Error('Fixture identity disagreement');
      return {...base, kind: 'transaction', transaction, fixtureBound, ...(verifiedHash ? {verifiedHash} : {})};
    }
    if (section === 'abi') {
      const name = form.abiExample === 'transfer' ? 'transfer' : 'approve';
      const calldata = job.operation === 'encode' ? encodeFunctionCalldata('erc20', name, [form.recipient, form.amount]) : form.calldata;
      const expected = form.abiExample === 'transfer' ? TRANSFER_CALLDATA : PUBLIC_APPROVAL_TRANSACTION.input;
      const decoded = decodeFunctionCalldata('erc20', calldata, expected);
      const canonical = calldata.toLowerCase();
      return {...base, kind: 'abi', operation: job.operation ?? 'decode', calldata: canonical, decoded,
        words: canonical.slice(10).match(/.{64}/g)?.map(word => '0x' + word) ?? []};
    }
    if (section === 'fees') {
      const fees = calculateExecutionFees({baseFeePerGas: form.baseFeePerGas, maxFeePerGas: form.maxFeePerGas,
        maxPriorityFeePerGas: form.maxPriorityFeePerGas, gasLimit: form.gasLimit, ...(form.gasUsed === '' ? {} : {gasUsed: form.gasUsed})});
      return {...base, kind: 'fees', fees, ...(fees.feeEligible && fees.gasUsed !== undefined ? {
        unusedGas: BigInt(form.gasLimit) - fees.gasUsed, budgetDifference: fees.maximumExecutionGasBudget - fees.actualExecutionGasFee!} : {})};
    }
    const transaction = parseJson(form.transactionJson, 'transactionJson'), receipt = parseJson(form.receiptJson, 'receiptJson');
    const analysis = analyzeTransactionReceipt(transaction, receipt);
    const recorded = sameTransaction(analysis.transaction) && evmJson(analysis.receipt) === evmJson(parseTransactionReceipt(PUBLIC_APPROVAL_RECEIPT));
    return {...base, kind: 'receipt', analysis, recorded};
  } catch (error) {
    if (error instanceof JsonInputError) return {...base, kind: 'input-error', code: 'INPUT ERROR', message: error.message, path: error.path};
    if (!(error instanceof EvmTransactionInputError)) return {...base, kind: 'system-error'};
    const code: EvmErrorCode = section === 'abi' ? job.operation === 'encode' ? 'INPUT ERROR' : 'ABI DECODE ERROR'
      : section === 'fees' ? 'FEE CONFIGURATION INVALID'
        : section === 'receipt' && /mismatch|identifiers disagree/.test(error.message) ? 'RECEIPT MISMATCH' : 'INVALID TRANSACTION DATA';
    return {...base, kind: 'input-error', code, path: error.path, message: inputMessage(error)};
  }
}
