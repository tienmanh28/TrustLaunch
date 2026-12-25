import {Link} from 'react-router-dom';
import {ExternalLink} from 'lucide-react';
import {SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {v2Deployment} from '../../blockchain/deployments';
import deployment from '../../blockchain/phase3Deployment.json';
import credential from './credentialPublication.json';
import {KindBadge} from './FeatureHub';
import './publication.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').technicalDocsPage;

const v2 = v2Deployment(SEPOLIA_CHAIN_ID);

/** The current release first; v1 stays on chain with its defects, so it is listed as replaced, not hidden. */
const current = v2 ? [
  {name: 'ProjectRegistry', address: v2.registry, get role() {return t().roleRegistry;}},
  {name: 'ReviewCoordinator', address: v2.coordinator, get role() {return t().roleCoordinator;}},
  {name: 'ReviewerStaking', address: v2.staking, get role() {return t().roleStaking;}},
  {name: 'CredentialNFT', address: v2.credential, get role() {return t().roleCredential;}},
  {name: 'MockUSDC (funding token)', address: v2.fundingToken, get role() {return t().roleToken;}},
] : [];

const replaced = [
  {name: 'ProjectRegistry v1', address: deployment.registry.address},
  {name: 'ReviewCoordinator v1', address: deployment.reviewCoordinator.address},
  {name: 'ReviewerStaking v1', address: deployment.reviewerStaking.address},
  {name: 'CredentialNFT v1', address: credential.credential.address},
];

const sourceUrl = (address: string) => `https://sepolia.etherscan.io/address/${address}#code`;

const limitations = () => [
  t().limitAudit,
  t().limitTestnet,
  t().limitReviewer,
  t().limitV1,
  t().limitDemo,
  t().limitPhases,
  t().limitReputation,
  t().limitRpc,
  t().limitDemoData,
];

export function TechnicalDocsPage() {
  return <article className="tl-page-surface mx-auto max-w-5xl space-y-8 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">{t().eyebrow}</p>
      <h1 className="text-3xl font-bold">{t().title}</h1>
      <p>{t().intro}</p>
    </header>

    <section aria-labelledby="docs-contracts" className="space-y-3">
      <h2 id="docs-contracts" className="text-xl font-semibold">{t().contractsTitle}</h2>
      <p className="text-sm">{t().contractsIntro}</p>
      <p className="text-sm">{t().currentRelease}</p>
      <div className="grid gap-3 sm:grid-cols-2">{current.map(c => <div key={c.name} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900">
        <h3 className="font-semibold">{c.name}</h3><p className="mt-1 text-slate-600 dark:text-slate-300">{c.role}</p>
        <a className="tl-link tl-link--external mt-2 inline-flex max-w-full items-center gap-1 break-all font-mono text-xs" href={sourceUrl(c.address)} target="_blank" rel="noopener noreferrer">{c.address}<ExternalLink size={12} aria-hidden="true"/></a>
      </div>)}</div>
      <p className="text-sm">{t().v1Replaced}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">{replaced.map(c => <li key={c.name}>{c.name}: <a className="tl-link tl-link--external break-all font-mono text-xs" href={sourceUrl(c.address)} target="_blank" rel="noopener noreferrer">{c.address}</a></li>)}</ul>
      <p className="text-sm">{t().phase5(x => <Link className="tl-link" to="/phase5">{x}</Link>)}</p>
    </section>

    <section aria-labelledby="docs-flow" className="space-y-3">
      <h2 id="docs-flow" className="text-xl font-semibold">{t().flowTitle}</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>{t().flowCreate}</li>
        <li>{t().flowRegister}</li>
        <li>{t().flowFund}</li>
        <li>{t().flowActivate}</li>
        <li>{t().flowReview}</li>
        <li>{t().flowPay}</li>
        <li>{t().flowRefund}</li>
        <li>{t().flowCredential}</li>
      </ol>
      <p className="text-sm">{t().flowTry(x => <Link className="tl-link" to="/">{x}</Link>, x => <Link className="tl-link" to="/demo/journey">{x}</Link>, x => <Link className="tl-link" to="/credentials">{x}</Link>)}</p>
    </section>

    <section aria-labelledby="docs-frontend" className="space-y-3">
      <h2 id="docs-frontend" className="text-xl font-semibold">Frontend</h2>
      <p className="text-sm">{t().frontend}</p>
    </section>

    <section aria-labelledby="docs-security" className="space-y-3">
      <h2 id="docs-security" className="text-xl font-semibold">{t().securityTitle}</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>{t().securityWallet}</li>
        <li>{t().securityMethods}</li>
        <li>{t().securityRunner}</li>
        <li>{t().securityBuild}</li>
        <li>{t().securityEvidence}</li>
      </ul>
      <p className="text-sm"><KindBadge kind="RESTRICTED"/>{t().restricted(x => <Link className="tl-link" to="/">{x}</Link>)}</p>
    </section>

    <section aria-labelledby="docs-limits" className="space-y-3">
      <h2 id="docs-limits" className="text-xl font-semibold">{t().limitsTitle}</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">{limitations().map(x => <li key={x}>{x}</li>)}</ul>
    </section>
  </article>;
}
