import type vi from './tokenAmount.vi';

const en: typeof vi = {
  positive: 'Enter an mUSDC amount greater than 0.',
  ambiguous: (value: string, digits: string) => `${value} could mean thousands or a decimal. For thousands, type ${digits} with no separator. For a decimal, add a 0 at the end, for example 1.2500.`,
  precision: 'Amounts can have at most 6 digits after the decimal point. Please correct the number.',
  format: 'Enter a valid mUSDC amount with a dot for decimals. Commas, negative numbers and scientific notation are not accepted.',
  range: 'This mUSDC amount is larger than the system supports.',
};

export default en;
