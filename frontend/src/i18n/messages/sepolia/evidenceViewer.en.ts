import type vi from './evidenceViewer.vi';

const en: typeof vi = {
  invalidSource: "The evidence source isn't valid. The CID or IPFS path isn't valid.",
  redirected: 'The gateway redirected to a different source.',
  allTimedOut: 'Loading the evidence took too long: every gateway timed out.',
  network: "Network error: couldn't connect to the IPFS gateways.",
  unavailable: "Couldn't load the evidence: the gateways are unavailable or timed out.",
  allFailed: "Couldn't load the evidence: every gateway tried has failed. See the details or try again.",
  unsupported: "This format can't be shown here because the viewer doesn't support it yet. Open the original instead.",
  tooLarge: 'The evidence is over the 1 MB preview limit. Open the original instead.',
  empty: 'The source returned no evidence content.',
  notUtf8: "The content isn't valid UTF-8 text. Open the original instead.",
  badJson: "The JSON data isn't valid. Open the original instead.",
};

export default en;
