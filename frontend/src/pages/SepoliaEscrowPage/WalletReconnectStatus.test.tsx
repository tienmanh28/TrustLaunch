import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it} from 'vitest';
import {WalletReconnectStatus} from './WalletReconnectStatus';
import type {WalletReconnectDiagnostic} from '../../blockchain/walletReconnect';

const creator = `0x${'a'.repeat(40)}` as const;
const completed: WalletReconnectDiagnostic = {
  startedAt: '2026-09-28T11:00:00.000Z', elapsedMs: 81, origin: 'http://127.0.0.1:3000',
  stage: 'complete', requestStatus: 'resolved', previousAccount: creator, returnedAccounts: [creator],
  readbackAccounts: [creator], chainId: 11155111, accountUnchanged: true,
  provider: {label: 'MetaMask', source: 'eip6963', uuid: 'selected-instance', candidateCount: 1},
};

describe('persistent reconnect result panel', () => {
  it('shows the unchanged authorized account, exact provider and permissions guidance after a silent resolution', () => {
    const markup = renderToStaticMarkup(<WalletReconnectStatus diagnostic={completed} />);
    expect(markup).toContain('Account không đổi');
    expect(markup).toContain(creator);
    expect(markup).toContain('resolved');
    expect(markup).toContain('selected-instance');
    expect(markup).toContain('eip6963');
    expect(markup).toContain('http://127.0.0.1:3000');
    expect(markup).toContain('không mở popup');
    expect(markup).toContain('Manage permissions');
    expect(markup).toContain('<details class="mt-2" open="">');
  });

  it.each([4001, -32002])('renders provider rejection %s in an alert without transaction-failure wording', code => {
    const markup = renderToStaticMarkup(<WalletReconnectStatus diagnostic={{...completed,
      stage: 'failed', requestStatus: 'rejected', accountUnchanged: undefined,
      error: {code, message: 'Original provider error', stage: 'requesting_accounts', timedOut: false},
    }} />);
    expect(markup).toContain('role="alert"');
    expect(markup).toContain(String(code));
    expect(markup).toContain('Original provider error');
    expect(markup).not.toContain('Giao dịch thất bại');
  });

  it('shows request success separately from a readback timeout', () => {
    const markup = renderToStaticMarkup(<WalletReconnectStatus diagnostic={{...completed, stage: 'failed',
      readbackAccounts: undefined, accountUnchanged: undefined,
      error: {message: 'Ví không phản hồi eth_accounts', stage: 'verifying_accounts', timedOut: true},
    }} />);
    expect(markup).toContain('resolved');
    expect(markup).toContain('timeout');
    expect(markup).toContain('verifying_accounts');
    expect(markup).toContain('Chưa đọc lại thành công');
    expect(markup).toContain(creator);
  });
});
