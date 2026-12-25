import type vi from './amount.vi';

const en: typeof vi = {
  ambiguous: (value: string, digits: string) => `${value} could mean thousands or a decimal. If you mean thousands, type ${digits} with no separator.`,
  format: 'Please type numbers only, for example 100 or 12.5.',
};

export default en;
