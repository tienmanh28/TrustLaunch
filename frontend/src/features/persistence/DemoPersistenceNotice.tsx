import {useLocation} from 'react-router-dom';
import {useProjectPersistenceIssues} from '../projects/ProjectContext';
import {useWalletPersistenceIssues} from '../wallet/WalletContext';
import type {MockStorageKey, PersistenceReason} from './safePersistence';
import {messages} from '../../i18n';

const t = () => messages('core').demoPersistenceNotice;

const labels: Record<MockStorageKey, string> = {
  get trustlaunch_projects() {return t().projects;}, get trustlaunch_votes() {return t().votes;}, get trustlaunch_refunds() {return t().refunds;},
  get trustlaunch_activities() {return t().activities;}, get trustlaunch_wallet() {return t().wallet;},
};
const reasonTexts: Record<PersistenceReason, string> = {
  get 'read-failed'() {return t().readFailed;},
  get 'invalid-data'() {return t().invalidData;},
  get 'write-failed'() {return t().writeFailed;},
  get 'external-change'() {return t().externalChange;},
};

export function DemoPersistenceNotice() {
  const {pathname} = useLocation();
  const issues = [...useWalletPersistenceIssues(), ...useProjectPersistenceIssues()];
  if (!issues.length) return null;
  const reasons = [...new Set(issues.map(issue => issue.reason))];
  return <aside role="status" aria-live="polite" aria-label={t().label}
    className="mx-auto max-w-6xl px-4 pt-4 text-sm text-slate-700 dark:text-slate-200">
    <p>{t().unsaved(reasons.map(reason => reasonTexts[reason]).join(' '))}</p>
    <p>{t().affected(issues.map(issue => labels[issue.key]).join(', '))}</p>
    {pathname.startsWith('/sepolia') && <p>{t().walletUnaffected}</p>}
  </aside>;
}
