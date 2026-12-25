import {Link} from 'react-router-dom';
import {messages} from '../../i18n';

const t = () => messages('core').homeActivityLink;

export const HOME_ESCROW_ANCHOR = 'smart-contract-escrow';
/** The escrow explanation is on /about in both builds; / asks beginners what they want to do. */
export const HOME_ESCROW_RETURN = `/about#${HOME_ESCROW_ANCHOR}`;
export const HOME_ACTIVITY_CONTEXT = {homepageReturn: HOME_ESCROW_RETURN};

/** A fixed, local destination: never navigate to an arbitrary value from state. */
export function isHomeActivityContext(state: unknown): boolean {
  return typeof state === 'object' && state !== null
    && 'homepageReturn' in state && state.homepageReturn === HOME_ESCROW_RETURN;
}

export function HomeActivityLink() {
  return <Link to="/demo/journey" state={HOME_ACTIVITY_CONTEXT} className="tl-action tl-action--secondary tl-link tl-link--action">{t().view}</Link>;
}
