import type {ReactNode} from 'react';
import type vi from './wrappedCallNote.vi';

const en: typeof vi = {
  question: 'Does your wallet say “Redeem Delegations”?',
  why: (DELEGATION_MANAGER: ReactNode) => <>When “Added protection” is on, MetaMask may wrap this action in a transaction sent to MetaMask's DelegationManager (<code className="break-all">{DELEGATION_MANAGER}</code>). Your wallet or Etherscan then shows “Redeem Delegations” instead of the name of the action.</>,
  whatToDo: "Check the balance changes your wallet shows, and sign only if they match this window. This page reports success only when the TrustLaunch contract has recorded the right action, and never relies on the transaction's name. If this page says the action was not carried out, refresh the project before you try again.",
};

export default en;
