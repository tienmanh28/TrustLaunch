import type vi from './vestingConfig.vi';

const en: typeof vi = {
  developmentOnly: 'Vesting is only available in Full DApp development on local Anvil.',
  loopbackOnly: 'Vesting only supports Anvil loopback HTTP chain 31337.',
  vaultMissing: 'A valid vesting vault address is missing.',
};

export default en;
