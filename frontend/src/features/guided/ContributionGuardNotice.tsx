import {Term} from '../../components/ui/Term';
import type {ContributionGuard} from '../../blockchain/contributionGuard';
import {messages} from '../../i18n';

const t = () => messages('sepolia').contributionGuardNotice;

const hours = (seconds: bigint) => t().hours(Number(seconds) / 3600);

/** Why contributing is closed for now (known issue G2-H1). Renders nothing when contributing is allowed. */
export function ContributionGuardNotice({guard}: {guard: ContributionGuard}) {
  if (guard.status === 'allowed') return null;
  if (guard.status === 'checking') return <p role="status" data-contribution-guard="checking">{t().checking(<Term termKey="coordinator"/>)}</p>;
  const body = guard.reason === 'superseded'
    ? <>{t().superseded}</>
    : guard.reason === 'untrusted-reviewer'
    ? <>{t().untrustedReviewer(x => <Term termKey="reviewer">{x}</Term>, <Term termKey="coordinator"/>, x => <Term termKey="stake">{x}</Term>)}</>
    : guard.reason === 'not-enrolled'
    ? <>{t().notEnrolled(<Term termKey="coordinator"/>, x => <Term termKey="escrow">{x}</Term>, <Term termKey="creator"/>)}</>
    : guard.reason === 'terms-mismatch'
      ? <>{t().termsMismatch(hours(guard.reviewPeriod), hours(guard.retryPeriod), <Term termKey="coordinator"/>, hours(guard.policyReviewPeriod), hours(guard.policyRetryPeriod), x => <Term termKey="escrow">{x}</Term>)}</>
      : <>{t().unread(<Term termKey="coordinator"/>)}</>;
  return <div role="status" data-contribution-guard={guard.reason} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
    <p className="font-semibold">{t().title}</p><p>{body}</p>
  </div>;
}
