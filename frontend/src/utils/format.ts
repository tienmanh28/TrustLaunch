import {getLocale} from '../i18n';
import {writeClipboard} from './clipboard';
/** Digit grouping of the language in use: 1.000,5 in Vietnamese, 1,000.5 in English. */
export const numberLocale = () => getLocale() === 'vi' ? 'vi-VN' : 'en-US';
export function formatUSDC(amount: number): string {
  return new Intl.NumberFormat(numberLocale(), {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount);
}

export function truncateAddress(address: string, start = 6, end = 4): string {
  if (!address || address.length < start + end) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}

export function truncateTxHash(hash: string, start = 8, end = 6): string {
  if (!hash || hash.length < start + end) return hash;
  return `${hash.slice(0, start)}...${hash.slice(-end)}`;
}

export function calculatePercentage(part: number, total: number): number {
  if (total <= 0) return 0;
  const val = (part / total) * 100;
  return Math.min(100, Math.round(val * 10) / 10);
}

export function getExplorerUrl(identifier: string, type: 'tx' | 'address' = 'tx'): string {
  void identifier;
  void type;
  return '#demo-mode-no-explorer';
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await writeClipboard(text);
    return true;
  } catch {
    return false;
  }
}
