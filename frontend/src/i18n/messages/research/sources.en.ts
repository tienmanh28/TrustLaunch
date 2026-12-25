import type vi from './sources.vi';

const en: typeof vi = {
  titleGlosses: {
    'golden-gate-ir': 'Shareholder relations: reports',
    'golden-gate-2025': '2025 annual report: audited consolidated financial statements',
    'vinhomes-2025': 'Vinhomes 2025 annual report: audited consolidated financial statements',
    'vinhomes-ir': 'Vinhomes financial statements',
    'vn-personal-data': 'Law on Personal Data Protection',
  },
  'openai-founding': {
    publisher: 'OpenAI',
    reportingPeriod: '2015',
    section: 'Introduction and initial funding commitments',
    note: '',
  },
  'openai-funding': {
    publisher: 'OpenAI',
    reportingPeriod: 'Announcement of 27 Feb 2026',
    section: 'Funding and partner announcement',
    note: 'A historical announcement. It does not confirm that all the money was transferred, and it is not a revenue report.',
  },
  'openai-structure': {
    publisher: 'OpenAI',
    reportingPeriod: 'Structure at the restructuring of 28 Oct 2025',
    section: 'Equity holders; control by the Foundation',
    note: 'Historical ownership percentages are not the current ownership table after new funding rounds.',
  },
  'openai-products': {
    publisher: 'OpenAI',
    reportingPeriod: 'Product page checked on 8 Oct 2026',
    section: 'Business plans, custom contracts and API',
    note: 'List prices are not used to infer revenue or profit.',
  },
  'golden-gate-ir': {
    publisher: 'Golden Gate',
    reportingPeriod: 'List checked on 8 Oct 2026',
    section: 'List of annual reports and financial statements',
    note: '',
  },
  'golden-gate-2025': {
    publisher: 'Golden Gate / EY Vietnam',
    reportingPeriod: '1 Jan 2025–31 Dec 2025; comparative column 2024',
    section: 'PDF 47: audit; PDF 50: B02; PDF 51: B03; printed pages 92–101',
    note: 'The official document was downloaded and read. Costs are normalized to positive numbers so they can be subtracted. Nothing is attributed to Vuvuzela or to individual outlets.',
  },
  'vinhomes-2025': {
    publisher: 'Vinhomes / EY Vietnam',
    reportingPeriod: '1 Jan 2025–31 Dec 2025; comparative column 2024',
    section: 'PDF 89: audit; PDF 92: B02; PDF 93: B03; printed pages 176–185',
    note: 'The official PDF was downloaded and read. The audit was signed on 23 Mar 2026; the publication date of the annual report has not been verified. The original unit is VND million, normalized × 1,000,000. These are not the figures of a single project.',
  },
  'vinhomes-ir': {
    publisher: 'Vinhomes',
    reportingPeriod: 'List of reports',
    section: 'Reports page',
    note: 'The page returned HTTP 403 to our tool; the official PDF is used instead.',
  },
  'who-water': {
    publisher: 'WHO',
    reportingPeriod: 'Public health document',
    section: 'Contamination risks and safe water management',
    note: '',
  },
  gs1: {
    publisher: 'GS1',
    reportingPeriod: 'Guideline version 2.0',
    section: 'Introduction and sharing of supply chain events',
    note: '',
  },
  'w3c-vc': {
    publisher: 'W3C',
    reportingPeriod: 'W3C Recommendation 2.0',
    section: 'Trust model; zero-knowledge proofs; privacy',
    note: '',
  },
  'ethereum-gas': {
    publisher: 'Ethereum.org',
    reportingPeriod: 'Document checked on 8 Oct 2026',
    section: 'Gas, fees and EVM execution',
    note: '',
  },
  unesco: {
    publisher: 'UNESCO',
    reportingPeriod: 'GEM Report 2023',
    section: 'The role and limits of technology in education',
    note: '',
  },
  'fao-soil': {
    publisher: 'FAO',
    reportingPeriod: 'Environmental document, 2023',
    section: 'Difficulties in measuring and monitoring soil carbon',
    note: '',
  },
  'openai-2025-funding': {
    publisher: 'OpenAI',
    reportingPeriod: 'Announcement of 31 Mar 2025',
    section: 'Announced funding and post-money valuation',
    note: 'Announcement of USD 40 billion at a post-money valuation of USD 300 billion. It does not confirm the cash actually received.',
  },
  claude: {
    publisher: 'Anthropic',
    reportingPeriod: 'Product page checked on 8 Oct 2026',
    section: 'AI product',
    note: '',
  },
  gemini: {
    publisher: 'Google',
    reportingPeriod: 'Product page checked on 8 Oct 2026',
    section: 'AI product',
    note: '',
  },
  gdpr: {
    publisher: 'Council of the EU',
    reportingPeriod: 'EU; applies since 25 May 2018',
    section: 'Scope and obligations for processing data',
    note: 'The publication date shown here is the review date given on the source. We draw no conclusion about compliance for any company or demo.',
  },
  'vn-personal-data': {
    publisher: 'Ministry of Public Security of Vietnam',
    reportingPeriod: 'Vietnam; in force from 1 Jan 2026',
    section: 'Document properties: number, status, effective date',
    note: 'The document properties were checked. Neither the full provisions nor the guiding documents have been analyzed for each project.',
  },
  'bis-chips': {
    publisher: 'BIS / U.S. Department of Commerce',
    reportingPeriod: 'United States; historical announcement, May 2025',
    section: 'PDF page 1',
    note: 'The PDF is dated 12 May 2025; the BIS news page lists 13 May 2025. The date of the PDF itself is recorded here. A historical announcement is not used to conclude that a ban is in force today.',
  },
};

export default en;
