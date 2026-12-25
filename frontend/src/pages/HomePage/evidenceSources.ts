import {messages} from '../../i18n';

const t = () => messages('sepolia').evidenceSources;
// Editorial metadata, checked at development time. No runtime URL availability probes.
export type EvidenceSourceType = 'secondary-journalism' | 'official-announcement' | 'official-legal-record' | 'blockchain-analysis';
export type EvidenceSource = {
  sourceId: string;
  caseId: string;
  publisher: string;
  articleTitle: string;
  author?: string;
  publicationDate?: string;
  url: string;
  sourceType: EvidenceSourceType;
  summary: string;
  relevantClaims: readonly string[];
  accessStatus: 'readable-tested' | 'restricted' | 'not-tested';
  checkedAt?: string;
  verificationMethod?: string;
  accessNote?: string;
};
export const sourceTypeLabels: Record<EvidenceSourceType, string> = {
  get 'secondary-journalism'() {return t().typeJournalism;},
  get 'official-announcement'() {return t().typeAnnouncement;},
  get 'official-legal-record'() {return t().typeLegal;},
  get 'blockchain-analysis'() {return t().typeAnalysis;},
};
const checkedAt = '2026-10-12';
const articleCheck = () => ({checkedAt, verificationMethod: t().articleMethod, accessStatus: 'readable-tested' as const});
const restrictedCheck = () => ({checkedAt, verificationMethod: t().restrictedMethod, accessStatus: 'restricted' as const, accessNote: t().restrictedNote});
const evidenceSources = (): readonly EvidenceSource[] => [
  {
    sourceId: 'evolved-decrypt', caseId: 'evolved-apes', publisher: 'Decrypt', author: 'Jason Nelson', publicationDate: '2024-06-07',
    articleTitle: 'Feds Charge UK Nationals With $3 Million ‘Evolved Apes’ Ethereum NFT Scam',
    url: 'https://decrypt.co/234302/evolved-apes-nft-game-ethereum-crypto-rug-pull', sourceType: 'secondary-journalism',
    summary: t().evolvedDecrypt,
    relevantClaims: ['game-promise', 'alleged-abandonment'], ...articleCheck(),
  },
  {
    sourceId: 'evolved-art', caseId: 'evolved-apes', publisher: 'The Art Newspaper', author: 'Riah Pryor', publicationDate: '2024-06-14',
    articleTitle: 'US authorities charge three UK nationals in Evolved Apes NFT fraud scheme',
    url: 'https://www.theartnewspaper.com/2024/06/14/evolved-apes-nfts-fraud-charges-uk-nationals', sourceType: 'secondary-journalism',
    summary: t().evolvedArt, relevantClaims: ['game-promise', 'alleged-abandonment'], ...articleCheck(),
  },
  {
    sourceId: 'evolved-coindesk', caseId: 'evolved-apes', publisher: 'CoinDesk', author: 'Sam Reynolds', publicationDate: '2024-06-06',
    articleTitle: 'U.S. Charges Three in Connection With Evolved Apes NFT Scam',
    url: 'https://www.coindesk.com/policy/2024/06/06/us-charges-three-in-connection-with-evolved-apes-nft-scam', sourceType: 'secondary-journalism',
    summary: t().evolvedCoindesk, relevantClaims: ['game-promise', 'alleged-abandonment'], ...articleCheck(),
  },
  {
    sourceId: 'evolved-doj', caseId: 'evolved-apes', publisher: 'U.S. DOJ · Southern District of New York', publicationDate: '2024-06-06',
    articleTitle: 'Three United Kingdom Nationals Charged In Connection With “Evolved Apes” NFT Scam',
    url: 'https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam', sourceType: 'official-announcement',
    summary: t().evolvedDoj, relevantClaims: ['game-promise', 'alleged-abandonment'], ...restrictedCheck(),
  },
  {
    sourceId: 'evolved-indictment', caseId: 'evolved-apes', publisher: t().indictmentPublisher,
    articleTitle: 'U.S. v. Atcha et al. — Indictment (PDF)', url: 'https://www.justice.gov/usao-sdny/media/1354696/dl', sourceType: 'official-legal-record',
    summary: t().evolvedIndictment, relevantClaims: ['game-promise', 'alleged-abandonment'],
    checkedAt, accessStatus: 'not-tested', verificationMethod: t().indictmentMethod,
    accessNote: t().indictmentNote,
  },
  {
    sourceId: 'baller-vnexpress', caseId: 'baller-ape-club', publisher: 'VnExpress', author: 'Lưu Quý', publicationDate: '2022-07-01',
    articleTitle: 'Một người Việt bị cáo buộc lừa đảo NFT tại Mỹ',
    url: 'https://vnexpress.net/mot-nguoi-viet-bi-cao-buoc-lua-dao-nft-tai-my-4482660.html', sourceType: 'secondary-journalism',
    summary: t().ballerVnexpress,
    relevantClaims: ['alleged-project-closure', 'alleged-2-6m'], ...articleCheck(),
  },
  {
    sourceId: 'baller-doj', caseId: 'baller-ape-club', publisher: 'U.S. DOJ · Criminal Division',
    articleTitle: 'United States v. Le Ahn Tuan',
    url: 'https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan', sourceType: 'official-announcement',
    summary: t().ballerDoj,
    relevantClaims: ['alleged-project-closure', 'alleged-2-6m'], ...restrictedCheck(),
  },
  {
    sourceId: 'baller-opa', caseId: 'baller-ape-club', publisher: 'U.S. DOJ · Office of Public Affairs', publicationDate: '2022-06-30',
    articleTitle: 'Justice Department Announces Enforcement Action Charging Six Individuals with Cryptocurrency Fraud Offenses in Cases Involving Over $100 Million in Intended Losses',
    url: 'https://www.justice.gov/archives/opa/pr/justice-department-announces-enforcement-action-charging-six-individuals-cryptocurrency-fraud', sourceType: 'official-announcement',
    summary: t().ballerOpa, relevantClaims: ['alleged-project-closure', 'alleged-2-6m'], ...restrictedCheck(),
  },
  {
    sourceId: 'anubis-decrypt', caseId: 'anubisdao', publisher: 'Decrypt', author: 'Tim Hakki', publicationDate: '2021-10-31',
    articleTitle: 'AnubisDAO Investors Lose $60 Million in Alleged Rug Pull',
    url: 'https://decrypt.co/84924/anubisdao-investors-lose-60-million-in-alleged-rug-pull', sourceType: 'secondary-journalism',
    summary: t().anubisDecrypt,
    relevantClaims: ['near-60m', 'liquidity-20h'], ...articleCheck(),
  },
  {
    sourceId: 'anubis-chainalysis', caseId: 'anubisdao', publisher: 'Chainalysis', author: 'Chainalysis Team', publicationDate: '2021-12-16',
    articleTitle: 'The Biggest Threat to Trust in Cryptocurrency: Rug Pulls Put 2021 Cryptocurrency Scam Revenue Close to All-time Highs',
    url: 'https://www.chainalysis.com/blog/2021-crypto-scam-revenues/', sourceType: 'blockchain-analysis',
    summary: t().anubisChainalysis, relevantClaims: ['near-60m', 'liquidity-20h'], ...articleCheck(),
    accessNote: t().chainalysisNote,
  },
];

export function sourcesForCase(caseId: string) {return evidenceSources().filter(source => source.caseId === caseId);}
export function primaryReadingSource(caseId: string, sourceId: string) {
  const readable = sourcesForCase(caseId).filter(source => source.accessStatus === 'readable-tested');
  return readable.find(source => source.sourceId === sourceId)
    ?? readable.find(source => source.sourceType === 'secondary-journalism')
    ?? readable.find(source => source.sourceType === 'blockchain-analysis');
}
export function evidenceDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return t().noDate;
  const [year, month, day] = value.split('-');
  return t().date(day, month, year);
}
