import {ContractFunctionExecutionError, HttpRequestError, InsufficientFundsError, InternalRpcError, TimeoutError, UnknownRpcError, UserRejectedRequestError, type Abi} from 'viem';
import {describe, expect, it} from 'vitest';
import {humanCreateError} from '../pages/SepoliaCreateProjectPage/createCopy';
import {recoveryMessage} from '../features/guided/Guidance';
import {applyLocaleForTest} from '../i18n';
import {walletConnectionMessage} from './walletConnectionState';
import {readableError, runTransaction, TransactionFlowError, WrongNetworkError} from './transactions';

const abi = [{type: 'function', name: 'goal', inputs: [], outputs: [{type: 'uint256'}], stateMutability: 'view'}] as const satisfies Abi;
const asRead = (cause: Error) => new ContractFunctionExecutionError(cause as never, {abi, functionName: 'goal', args: []});
const url = 'https://rpc.example.test';
const offline = 'Không đọc được dữ liệu từ máy chủ RPC. Hãy đọc lại sau ít phút.';

describe('readableError in Vietnamese', () => {
  it.each([
    ['HTTP failure', new HttpRequestError({url, status: 503})],
    ['timeout', new TimeoutError({body: {}, url})],
    ['RPC pool unavailable', new UnknownRpcError(new Error('Live Sepolia unavailable: providers cooling down'))],
    ['RPC pool status', new UnknownRpcError(new Error('RPC HTTP 502'))],
    ['RPC pool timeout', new Error('RPC request timeout')],
  ])('explains a failed read: %s', (_name, cause) => {
    expect(readableError(cause)).toBe(offline);
    expect(readableError(asRead(cause))).toBe(offline);
  });

  it('says when the RPC server is overloaded', () => {
    expect(readableError(asRead(new UnknownRpcError(new Error('RPC HTTP 429'))))).toContain('quá tải (429)');
  });

  it('does not guess a reason for an RPC error that has none', () => {
    for (const cause of [new UnknownRpcError(new Error('odd')), new InternalRpcError(new Error('odd'))])
      expect(readableError(asRead(cause))).toBe('Máy chủ RPC hoặc ví báo lỗi nhưng không nêu rõ nguyên nhân. Hãy đọc lại trạng thái trước khi thao tác tiếp.');
  });

  it('explains the common wallet outcomes', () => {
    const rejected = 'Bạn đã từ chối yêu cầu trong ví.';
    expect(readableError(new UserRejectedRequestError(new Error('MetaMask: denied')))).toBe(rejected);
    expect(new TransactionFlowError('user_rejected', {code: 4001}).message).toBe(rejected);
    expect(readableError(new WrongNetworkError(11155111, 1))).toBe('Ví đang ở mạng khác (chain ID 1). Hãy chuyển sang chain ID 11155111.');
    expect(readableError(new InsufficientFundsError({cause: undefined}))).toBe('Ví không đủ ETH để trả phí mạng cho giao dịch này.');
    expect(readableError(new WrongNetworkError(1, 5))).not.toContain('Wrong network');
  });

  it('keeps the original text of an error it does not know', () => {
    expect(readableError(new Error('Registry returned duplicate project IDs'))).toBe('Registry returned duplicate project IDs');
  });

  it('still gets the right advice in the create form and the project page', () => {
    const network = readableError(new WrongNetworkError(11155111, 1));
    expect(humanCreateError(network)).toContain('đúng mạng'); expect(recoveryMessage(network)).toContain('mạng khác');
    const rejected = readableError({code: 4001});
    expect(humanCreateError(rejected)).toContain('hủy yêu cầu'); expect(recoveryMessage(rejected)).toContain('hủy yêu cầu');
    const poor = readableError(new InsufficientFundsError({cause: undefined}));
    expect(humanCreateError(poor)).toContain('số dư'); expect(recoveryMessage(poor)).toContain('số dư');
    expect(humanCreateError(offline)).toBe(offline);
    expect(recoveryMessage(offline)).toBe(offline);
    expect(recoveryMessage(readableError(new Error('RPC HTTP 429')))).toContain('quá tải');
  });

  it.each(['vi', 'en'] as const)('shows the wallet connection advice as it is, without calling a waiting request a refusal (%s)', async language => {
    await applyLocaleForTest(language);
    try {
      for (const cause of [{code: -32002}, {code: 'wallet_timeout'}, {code: 4001}, {code: 4900}, {code: 'wallet_missing'}, new Error('odd')]) {
        const text = walletConnectionMessage(cause);
        expect(recoveryMessage(text)).toBe(text);
      }
    } finally {await applyLocaleForTest('vi');}
  });

  it('never shows a bare wallet or RPC error while the outcome of a transaction is unknown', async () => {
    const updates: {phase: string; message?: string}[] = [];
    const run = (requestSignature: () => Promise<`0x${string}`>, waitForReceipt: () => Promise<never>) => runTransaction({
      expectedChainId: 1, getChainId: async () => 1, requestSignature, waitForReceipt, onUpdate: update => updates.push(update)}).catch(() => undefined);
    await run(async () => {throw new InternalRpcError(new Error('odd'));}, async () => {throw new Error('unused');});
    expect(updates.at(-1)).toMatchObject({phase: 'submission_unknown', message: expect.stringContaining('không gửi lại')});
    await run(async () => `0x${'1'.repeat(64)}`, async () => {throw new TimeoutError({body: {}, url});});
    expect(updates.at(-1)).toMatchObject({phase: 'confirmation_unknown', message: expect.stringContaining('Mở liên kết explorer')});
  });
});
