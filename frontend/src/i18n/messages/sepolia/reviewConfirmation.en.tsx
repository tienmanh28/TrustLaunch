import type {ReactNode} from 'react';
import type {Wrap} from '../../text';
import type vi from './reviewConfirmation.vi';

const en: typeof vi = {
  contractWallet: (target: ReactNode, wallet: ReactNode) => <>Contract: {target} · Wallet: {wallet}</>,
  unverified: 'Not verified yet',
  compareWallet: 'Check the connected wallet above',
  functionChain: (method: ReactNode, chainId: ReactNode) => <>Function: {method} · Chain ID: {chainId}</>,
  spender: (part: ReactNode) => <>Contract allowed to spend: {part}</>,
  noEth: (term: Wrap) => <>This transaction doesn't send ETH (value: 0 wei). Your wallet shows the {term('gas')} fee and the transaction data (calldata) before you sign.</>,
  network: (part: ReactNode) => <>Network: {part} · 1 transaction in this step.</>,
  unknownNetwork: 'Unknown',
  checkFirst: 'Check the wallet, the amount and the result above before you continue. Your wallet shows the actual gas fee. Each later step needs its own confirmation.',
};

export default en;
