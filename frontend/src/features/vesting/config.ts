import {getAddress, isAddress, zeroAddress, type Address} from 'viem';
import {requireFullDapp} from '../../app/presentation';
import {configuredChainId} from '../../blockchain/config';
import {messages} from '../../i18n';

const t = () => messages('full').vestingConfig;

export type VestingConfig = Readonly<{chainId: 31337; rpcUrl: string; vault: Address}>;
export function requireVestingDevelopment() {
  requireFullDapp();
  if (!import.meta.env.DEV) throw new Error(t().developmentOnly);
}
export function validateVestingConfig(config: VestingConfig): VestingConfig {
  requireVestingDevelopment();
  const url = new URL(config.rpcUrl);
  if (config.chainId !== 31337 || url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)
    || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error(t().loopbackOnly);
  if (!isAddress(config.vault) || getAddress(config.vault) === zeroAddress) throw new Error(t().vaultMissing);
  return Object.freeze({...config, vault: getAddress(config.vault), rpcUrl: url.href});
}
export function readVestingConfig(): VestingConfig | undefined {
  try {
    if (configuredChainId() !== 31337) return;
    return validateVestingConfig({chainId: 31337, rpcUrl: import.meta.env.VITE_VESTING_RPC_URL ?? '', vault: import.meta.env.VITE_VESTING_VAULT_ADDRESS as Address});
  } catch {return;}
}
