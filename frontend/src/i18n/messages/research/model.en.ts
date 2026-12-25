import type vi from './model.vi';

const en: typeof vi = {
  unknown: 'No verified public data available.',
  classification_REAL_REPORTED: 'Published by the company',
  classification_REAL_CALCULATED: 'Calculated from sourced data',
  classification_TESTNET_VERIFIED: 'Verified testnet data',
  classification_QUALITATIVE_ANALYSIS: 'Educational analysis / hypothesis',
  classification_UNVERIFIED: 'Not verified',
  scope_CONSOLIDATED: 'Consolidated',
  scope_SEPARATE: 'Separate',
  scope_ANNOUNCEMENT: 'Transaction announcement',
  scope_PROJECT: 'Project',
  scope_INVESTOR: 'Investor',
  invalidPeriod: 'The data period is not valid',
  invalidPublicationDate: 'The publication date is not valid',
  valueNotDecimal: 'The value must be a decimal string',
  unverifiedWithValue: 'Unverified or qualitative information has no numeric KPI',
  missingValueVerified: 'A missing value cannot be verified',
  missingCurrency: 'The currency is missing',
  missingSource: 'A verified source or location is missing',
  calculationNotVerified: 'The calculation does not qualify as verified',
  inputUnitsDiffer: 'The inputs have different currencies or units',
  missingFormula: 'The formula or the inputs are missing',
  inputsIncompatible: 'The inputs are incompatible or not verified',
};

export default en;
