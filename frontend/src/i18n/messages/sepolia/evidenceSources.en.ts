import type vi from './evidenceSources.vi';

// The month is a word: 03/04 is April in one country and March in another.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const en: typeof vi = {
  typeJournalism: 'News article',
  typeAnnouncement: 'Official announcement',
  typeLegal: 'Legal document',
  typeAnalysis: 'Blockchain analysis',
  articleMethod: 'Content compared with related sources, and the page read in Chromium at a width of 390px. Not tested in Safari on iPhone.',
  restrictedMethod: 'Content compared using a research tool; Chromium returned 403 Access Denied.',
  restrictedNote: "The DOJ page returned Access Denied in the test environment. It's kept as a legal reference and may be restricted by region or browser.",
  evolvedDecrypt: "News report on the allegations about Evolved Apes' promise to build a game and how the NFT sale money was used.",
  evolvedArt: 'An art-press view of the indictment and an NFT project tied to a promise to develop a game.',
  evolvedCoindesk: 'A further check on the three people charged in the Evolved Apes case.',
  evolvedDoj: 'Announcement of the indictment; not a conviction.',
  indictmentPublisher: 'U.S. DOJ · Court records',
  evolvedIndictment: 'The indictment linked from the DOJ announcement.',
  indictmentMethod: "Link checked against the DOJ page; the research tool received a 9-page PDF. Reading the PDF in a browser hasn't been verified.",
  indictmentNote: "PDF on the DOJ website; opening it on iPhone hasn't been verified. An indictment contains only allegations.",
  ballerVnexpress: 'Article in Vietnamese about the allegations over Baller Ape Club, a project that stopped operating after its sale, and about $2.6 million.',
  ballerDoj: "Case information page; it also carries updates on other cases. Don't mistake the outcomes of those cases for Baller Ape Club's.",
  ballerOpa: 'Announcement covering several cases; the Baller Ape Club section helps check the allegations and the amount.',
  anubisDecrypt: 'Reports that money left the AnubisDAO liquidity pool about 20 hours after the token sale began; the cause and who is responsible are still disputed.',
  anubisChainalysis: 'Analysis of the money leaving the AnubisDAO pool, supporting the figure of nearly $60 million and the timing of about 20 hours.',
  chainalysisNote: 'The analysis covers many projects; look for the AnubisDAO section to check the flow of money and the timing.',
  date: (day: string, month: string, year: string) => `${Number(day)} ${MONTHS[Number(month) - 1] ?? month} ${year}`,
  noDate: 'Publication date unknown',
};

export default en;
