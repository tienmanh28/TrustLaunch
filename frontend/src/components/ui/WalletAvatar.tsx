import type {CSSProperties} from 'react';
import {Wallet} from 'lucide-react';
export function WalletAvatar({address}: {address?: string}) {
  const hue = address ? [...address].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 70 + 215 : 230;
  return <span className="wallet-avatar" style={{'--wallet-hue': hue} as CSSProperties} aria-hidden="true">{address ? <span/> : <Wallet size={20}/>}</span>;
}
