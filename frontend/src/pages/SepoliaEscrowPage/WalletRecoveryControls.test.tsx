import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe, expect, it, vi} from 'vitest';
import {WalletRecoveryControls} from './WalletRecoveryControls';

describe('wallet recovery controls after F5', () => {
  it('keeps reconnect and read usable when stale Creator is shown during a pending chain read', () => {
    const markup = renderToStaticMarkup(<WalletRecoveryControls
      account="0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce"
      reading={true} transactionBusy={false} onReconnect={vi.fn()} onRefresh={vi.fn()}
    />);
    expect(markup).toContain('Kết nối lại MetaMask');
    expect(markup).toContain('Đọc lại từ chain');
    expect(markup.match(/<button /g)).toHaveLength(2);
    expect(markup).not.toContain('disabled=""');
    expect(markup).toContain('animate-spin');
  });

  it('keeps recovery controls disabled during a transaction request', () => {
    const markup = renderToStaticMarkup(<WalletRecoveryControls
      account="0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce"
      reading={true} transactionBusy={true} onReconnect={vi.fn()} onRefresh={vi.fn()}
    />);
    expect(markup.match(/disabled=""/g)).toHaveLength(2);
  });
});
