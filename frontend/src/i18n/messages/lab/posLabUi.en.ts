import type vi from './posLabUi.vi';

const en: typeof vi = {
  noEligibleStake: 'At least one eligible validator needs a positive stake; the total eligible stake must be greater than 0.',
  duplicateId: 'This validator ID is already used. Each validator needs a unique ID.',
  idFormat: "The ID must be 1 to 64 ASCII characters (letters, digits, _ or -). IDs aren't trimmed or merged.",
  stake: 'The stake must be a decimal whole number from 0 to 2²⁵⁶ − 1, not negative, a float, hex or with a leading zero.',
  eligible: 'Eligibility must be an explicit boolean.',
  totalStake: 'The total eligible stake must be greater than 0 and at most 2²⁵⁶ − 1.',
  seed: 'The seed must be 0x and exactly 64 hex characters (32 bytes). This is a public sample seed.',
  roundCount: 'The number of rounds per job must be a whole number from 1 to 1,024.',
  roundIndex: 'The round index must be a uint64 whole number, not negative or a float.',
  range: 'The start round plus the number of rounds goes past the uint64 range. Lower the index or the budget.',
  validators: 'The list must have 1 to 128 valid validators, with no extra fields or duplicate IDs.',
  other: "The data isn't valid. Check the validators, the seed and the round budget.",
};

export default en;
