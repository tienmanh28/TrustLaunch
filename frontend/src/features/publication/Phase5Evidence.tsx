import {Link} from 'react-router-dom';
import evidence from './phase5Evidence.json';
import {messages} from '../../i18n';

const t = () => messages('sepolia').phase5Evidence;
export function Phase5Evidence() {
  return <section className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
    <header><p>SEPOLIA TESTNET · HISTORICAL READ-ONLY</p><h1 className="text-2xl font-bold">{t().title}</h1>
      <p>{t().intro(evidence.acceptedOn)}</p></header>
    <p>{t().snapshot(evidence.blockNumber, evidence.chainId)}</p>
    <div className="flex flex-wrap gap-4"><Link className="tl-action tl-action--secondary" to="/vesting">{t().tryVesting}</Link><Link className="tl-action tl-action--secondary" to="/governance">{t().tryGovernance}</Link></div>
    <section className="space-y-3"><h2 className="text-xl font-semibold">{t().contracts}</h2><ul className="space-y-2 break-all">{evidence.contracts.map(c => <li key={c.address}>{c.name}: <a className="underline" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/address/${c.address}`}>{c.address}</a></li>)}</ul></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">{t().steps}</h2><ol className="space-y-3">{evidence.steps.map(s => <li key={s.step} className="rounded-xl border p-3"><p>{s.step}. {s.title}</p>{s.transactionHash ? <a className="break-all underline" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/tx/${s.transactionHash}`}>{s.transactionHash}</a> : <p>{t().skipped}</p>}</li>)}</ol></section>
    <p>{t().footer}</p>
  </section>;
}
