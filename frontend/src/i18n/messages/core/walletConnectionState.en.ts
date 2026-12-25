import type vi from './walletConnectionState.vi';

const en: typeof vi = {
  alreadyPending: "MetaMask already has a connection request waiting. Open the MetaMask extension to approve or cancel that request, then press Check wallet again. You don't need to press connect again.",
  declined: "You declined the wallet connection. When you're ready, press Connect wallet and approve it in MetaMask.",
  disconnected: 'Your wallet is disconnected. Open MetaMask, check the network, then press Check wallet again.',
  missing: 'No wallet was found in this browser. Turn on the MetaMask extension, then reload the page.',
  noResponse: "Your wallet has not responded. Open MetaMask to handle the waiting request, then press Check wallet again. The request has not been canceled, so you don't need to press connect again.",
  failed: "Could not connect the wallet. Open MetaMask, check this site's connection permission, then press Check wallet again.",
};

export default en;
