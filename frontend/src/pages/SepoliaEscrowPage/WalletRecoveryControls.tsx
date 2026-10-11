import React from 'react';
import {Loader2, RefreshCw, Wallet} from 'lucide-react';
import {Button} from '../../components/ui/Button';

export function WalletRecoveryControls({account, reading, transactionBusy, reconnecting = false, onReconnect, onRefresh}: {
  account?: string;
  reading: boolean;
  transactionBusy: boolean;
  reconnecting?: boolean;
  onReconnect: () => void;
  onRefresh: () => void;
}) {
  return <>
    <Button variant="outline" onClick={onReconnect} disabled={transactionBusy || reconnecting} leftIcon={<Wallet className="h-4 w-4" />}>
      {reconnecting ? 'Đang kết nối MetaMask…' : account ? 'Kết nối lại MetaMask' : 'Kết nối ví thật'}
    </Button>
    <Button variant="outline" onClick={onRefresh} disabled={transactionBusy}
      leftIcon={reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} className="tl-action tl-action--utility">
      Đọc lại từ chain
    </Button>
  </>;
}
