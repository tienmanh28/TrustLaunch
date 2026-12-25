import type vi from './powLabUi.vi';

const en: typeof vi = {
  payload: "The payload must be valid UTF-8, at most 1,024 bytes. Broken surrogates aren't replaced.",
  hash: 'The hash must be exactly 32 bytes of hex (0x and 64 hex characters).',
  difficulty: 'Difficulty bits must be a whole number from 1 to 20.',
  budget: 'The budget must be a whole number from 1 to 100,000 attempts.',
  range: 'The start nonce plus the budget goes past the uint64 range. Lower the budget or the start nonce.',
  target: 'The target must be a whole number from 1 to 2²⁵⁶ − 1. You can use a canonical hex quantity.',
  nonceOrHeight: 'The nonce and height must be uint64 whole numbers. Use a string to keep them exact, not a negative number or a float.',
  other: "The data isn't valid within the model's limits. Check the fields again.",
};

export default en;
