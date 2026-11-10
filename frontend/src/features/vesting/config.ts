import {getAddress, isAddress, zeroAddress, type Address} from 'viem';
import {requireFullDapp} from '../../app/presentation';
import {configuredChainId} from '../../blockchain/config';

export type VestingConfig = Readonly<{chainId: 31337; rpcUrl: string; vault: Address}>;
export function requireVestingDevelopment() {
  requireFullDapp();
  if (!import.meta.env.DEV) throw new Error('Vesting chỉ khả dụng trong Full DApp development trên Anvil local.');
}
export function validateVestingConfig(config: VestingConfig): VestingConfig {
  requireVestingDevelopment();
  const url = new URL(config.rpcUrl);
  if (config.chainId !== 31337 || url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)
    || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('Vesting chỉ hỗ trợ Anvil loopback HTTP chain 31337.');
  if (!isAddress(config.vault) || getAddress(config.vault) === zeroAddress) throw new Error('Thiếu địa chỉ vesting vault hợp lệ.');
  return Object.freeze({...config, vault: getAddress(config.vault), rpcUrl: url.href});
}
export function readVestingConfig(): VestingConfig | undefined {
  try {
    if (configuredChainId() !== 31337) return;
    return validateVestingConfig({chainId: 31337, rpcUrl: import.meta.env.VITE_VESTING_RPC_URL ?? '', vault: import.meta.env.VITE_VESTING_VAULT_ADDRESS as Address});
  } catch {return;}
}
