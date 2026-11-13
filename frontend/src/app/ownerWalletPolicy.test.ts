// @vitest-environment happy-dom
import {afterEach, expect, it, vi} from 'vitest';
import {createWalletClient} from 'viem';
import targets from '../../presentation.targets.json';
import {resolvePresentationTarget} from '../../presentation.config';
import {runTransaction} from '../blockchain/transactions';
import {selectWalletProvider, sessionWalletTransport} from '../blockchain/walletProvider';

afterEach(() => {vi.unstubAllEnvs(); vi.unstubAllGlobals();});
it('builds the published website from the explicit owner target and refuses overrides', () => {
  expect(resolvePresentationTarget('build', 'owner', targets)).toEqual({presentation: 'owner-review', outDir: 'dist'});
  expect(() => resolvePresentationTarget('build', 'owner', targets, 'full-dapp')).toThrow(/conflicts/);
  expect(() => resolvePresentationTarget('build', 'owner', {...targets, owner: targets.full})).toThrow(/inconsistent/);
});
it('does not discover an already-authorized provider before a click; identity consent never grants writes', async () => {
  vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
  const policy = await import('./ownerWalletPolicy');
  const request = vi.fn(async () => '0xaa36a7');
  vi.stubGlobal('ethereum', {request, isMetaMask: true});
  await expect(selectWalletProvider()).rejects.toThrow(/Bấm Kết nối/);
  expect(request).not.toHaveBeenCalled();
  policy.authorizeOwnerWalletReads();
  const wallet = createWalletClient({transport: sessionWalletTransport({request} as never, () => true)});
  await expect(wallet.request({method: 'eth_chainId'})).resolves.toBe('0xaa36a7');
  const count = request.mock.calls.length;
  for (const method of ['eth_sendTransaction', 'eth_sendRawTransaction', 'wallet_sendCalls', 'personal_sign', 'eth_signTypedData_v4', 'wallet_requestPermissions', 'unknown_future_method'])
    await expect(wallet.request({method} as never)).rejects.toThrow(/READ-ONLY/);
  expect(request).toHaveBeenCalledTimes(count);
});
it('stops the generic transaction runner before preflight, simulation, or a wallet read', async () => {
  vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
  const getChainId = vi.fn(), prepareSignature = vi.fn(), requestSignature = vi.fn(), waitForReceipt = vi.fn(), onUpdate = vi.fn();
  await expect(runTransaction({expectedChainId: 11155111, getChainId, prepareSignature, requestSignature, waitForReceipt, onUpdate})).rejects.toThrow(/READ-ONLY/);
  for (const fn of [getChainId, prepareSignature, requestSignature, waitForReceipt]) expect(fn).not.toHaveBeenCalled();
  expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({phase: 'preparation_failed'}));
});
