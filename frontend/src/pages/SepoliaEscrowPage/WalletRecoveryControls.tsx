import React from 'react';
import {Loader2, RefreshCw, Wallet} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {messages} from '../../i18n';

const t = () => messages('sepolia').walletRecoveryControls;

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
      {reconnecting ? t().connecting : account ? t().reconnect : t().connect}
    </Button>
    <Button variant="outline" onClick={onRefresh} disabled={transactionBusy}
      leftIcon={reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} className="tl-action tl-action--utility">
      {t().readAgain}
    </Button>
  </>;
}
