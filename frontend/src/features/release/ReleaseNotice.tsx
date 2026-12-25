import {Link} from 'react-router-dom';
import type {Release} from '../../blockchain/deployments';
import {V1_KNOWN_ISSUES, v2NotDeployedText, v2Available, type ReleaseInfo} from '../../blockchain/releases';
import {Term} from '../../components/ui/Term';
import {defaultRelease, withRelease} from './releaseRoute';
import './release.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').releaseNotice;

function KnownIssues() {
  return <ul className="release-issues">{V1_KNOWN_ISSUES.map(issue => <li key={issue.id}>{issue.text} <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external release-issue-link" href={issue.href} target="_blank" rel="noopener noreferrer">{t().issueDetails(issue.id)}</a></li>)}</ul>;
}

/** Says which contract release the page shows: superseded with reasons, or that v2 is not deployed yet. */
export function ReleaseNotice({info}: {info: Pick<ReleaseInfo, 'release' | 'superseded'>}) {
  if (info.superseded && info.release !== 'v2') return <aside className="release-notice" data-release-state="superseded" aria-label={t().versionLabel}>
    <p><span className="release-badge">{info.release === 'v1' ? t().v1Replaced : t().oldReplaced}</span></p>
    <p>{t().replacedNote(x => <Term termKey="superseded">{x}</Term>)}</p>
    {info.release === 'v1' && <><p>{t().reason}</p><KnownIssues/></>}
  </aside>;
  if (info.release === 'v1' && !v2Available()) return <aside className="release-notice" data-release-state="v2-pending" aria-label={t().versionLabel}>
    <p>{v2NotDeployedText()}</p>
    <details><summary className="tl-action tl-action--disclosure">{t().knownIssues}</summary><KnownIssues/></details>
  </aside>;
  return null;
}

/** Choice between v2 and v1 data. Appears only once v2 is the current release. */
export function ReleaseSwitch({path, release}: {path: string; release: Release}) {
  if (defaultRelease() !== 'v2') return null;
  return <nav className="release-switch" aria-label={t().chooseVersion}>{([['v2', t().v2], ['v1', t().v1]] as const).map(([value, label]) =>
    <Link key={value} className="tl-action tl-action--secondary tl-link" to={withRelease(path, value)} aria-current={release === value ? 'page' : undefined}>{label}</Link>)}</nav>;
}
