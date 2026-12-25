import type vi from './signatureLabUi.vi';

const en: typeof vi = {
  signatureFormat: 'The signature must be 65 bytes of hex (0x + 130 characters), and v must be 0, 1, 27 or 28.',
  signerAddress: 'The expected signer must be a 20-byte address. Check the checksum if you mix upper and lower case.',
  chainId: 'The chain ID must be a decimal whole number within the uint256 range.',
  contractAddress: 'The verifying contract must be a 20-byte address with a valid checksum.',
  domainText: 'The name and version must be valid UTF-8, at most 1,024 bytes.',
  policyValue: 'Policy values must be decimal whole numbers from 0 to 2²⁵⁶ − 1.',
  messageSchema: "The message doesn't match the schema or is over the model's limits. Use a decimal string for a large uint256, and keep the right types, number of fields and UTF-8.",
  jsonTooLong: 'The message JSON is over the limit of 16,384 characters.',
  jsonInvalid: 'The message must be valid JSON.',
};

export default en;
