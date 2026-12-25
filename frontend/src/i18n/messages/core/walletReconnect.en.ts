import type {Value} from '../../text';
import type vi from './walletReconnect.vi';

const en: typeof vi = {
  resultUnread: 'Could not read the result of the wallet connection.',
  sessionEnded: 'This connection was ended. An old response does not reconnect the website.',
  accountsInvalid: 'eth_requestAccounts returned invalid account data.',
  accountsEmpty: 'eth_requestAccounts resolved but returned []. No account has been allowed for this site yet.',
  accountMismatch: (account: Value, account2: Value) => `MetaMask returned ${account} when connecting, but the provider used for signing still returns ${account2}. Check this site's connection permission in MetaMask, then connect again.`,
  accountAbsent: (account: Value) => `MetaMask returned ${account} when connecting, but the provider used for signing still returns no account. Check this site's connection permission in MetaMask, then connect again.`,
};

export default en;
