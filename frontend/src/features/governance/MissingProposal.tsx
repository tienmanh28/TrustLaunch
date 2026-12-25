import {Link} from 'react-router-dom';
import {messages} from '../../i18n';

const t = () => messages('sepolia').missingProposal;

/** Shown for a proposal or voting contract that is not in the known list. Its heading also names the browser tab. */
export function MissingProposal() {
  return <section className="mx-auto max-w-6xl space-y-3 p-4">
    <h1 className="text-2xl font-bold">{t().title}</h1>
    <p role="alert">{t().explanation}</p>
    <Link className="tl-action tl-action--secondary tl-link" to="/governance">{t().seeProposals}</Link>
  </section>;
}
