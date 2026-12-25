import type vi from './evmTransactionLabUi.vi';

const en: typeof vi = {
  jsonTooLong: 'The JSON is over the limit of 65,536 characters.',
  jsonInvalid: 'Valid JSON is required. For large numbers, use a decimal string or a hex quantity.',
  chainId: "The chain ID must be a positive whole number within uint256. Don't use a number beyond safe precision.",
  nonce: 'The nonce must be a whole number from 0 to 2⁶⁴ − 2. Use a string for large numbers.',
  address: 'The address must be 20 bytes, with a correct checksum if you mix upper and lower case.',
  argument: "Invalid argument: the amount must be within uint256. Don't use a negative number, a float or an unsafe number.",
  calldata: 'Calldata must be hex with whole bytes, a selector from the chosen ERC20 ABI and canonical arguments, with no extra bytes.',
  identifiers: "The identifiers of the transaction, receipt or logs don't match, so these records can't be paired.",
  gasUsed: 'Gas used must be a non-negative whole number, and must not exceed the gas limit when pairing records or calculating fees.',
  priorityFee: 'The priority fee cap must be a non-negative whole number and must not exceed the max fee per gas.',
  gasOrFee: "Gas and fee values must be valid whole numbers within the model's range, and the budget must not exceed uint256.",
  schema: "The data doesn't match the model's schema or ranges. Check the field shown; nothing here counts as a success.",
};

export default en;
