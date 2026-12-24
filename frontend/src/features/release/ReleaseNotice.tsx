import {Link} from 'react-router-dom';
import type {Release} from '../../blockchain/deployments';
import {V1_KNOWN_ISSUES, V2_NOT_DEPLOYED_TEXT, v2Available, type ReleaseInfo} from '../../blockchain/releases';
import {Term} from '../../components/ui/Term';
import {defaultRelease, withRelease} from './releaseRoute';
import './release.css';

function KnownIssues() {
  return <ul className="release-issues">{V1_KNOWN_ISSUES.map(issue => <li key={issue.id}>{issue.text} <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external release-issue-link" href={issue.href} target="_blank" rel="noopener noreferrer">Chi tiết lỗi {issue.id}</a></li>)}</ul>;
}

/** Says which contract release the page shows: superseded with reasons, or that v2 is not deployed yet. */
export function ReleaseNotice({info}: {info: Pick<ReleaseInfo, 'release' | 'superseded'>}) {
  if (info.superseded && info.release !== 'v2') return <aside className="release-notice" data-release-state="superseded" aria-label="Phiên bản contract">
    <p><span className="release-badge">{info.release === 'v1' ? 'v1 · đã được thay thế' : 'Bản cũ · đã được thay thế'}</span></p>
    <p>Đây là <Term termKey="superseded">bản đã được thay thế</Term>: không tạo dự án mới và không góp thêm tiền. Người đã góp vẫn nhận hoàn tiền được, người tạo dự án vẫn rút được khoản đã duyệt.</p>
    {info.release === 'v1' && <><p>Lý do thay thế:</p><KnownIssues/></>}
  </aside>;
  if (info.release === 'v1' && !v2Available()) return <aside className="release-notice" data-release-state="v2-pending" aria-label="Phiên bản contract">
    <p>{V2_NOT_DEPLOYED_TEXT}</p>
    <details><summary className="tl-action tl-action--disclosure">Lỗi đã biết của bản v1</summary><KnownIssues/></details>
  </aside>;
  return null;
}

/** Choice between v2 and v1 data. Appears only once v2 is the current release. */
export function ReleaseSwitch({path, release}: {path: string; release: Release}) {
  if (defaultRelease() !== 'v2') return null;
  return <nav className="release-switch" aria-label="Chọn phiên bản contract">{([['v2', 'Bản v2'], ['v1', 'Bản v1 (đã thay thế)']] as const).map(([value, label]) =>
    <Link key={value} className="tl-action tl-action--secondary tl-link" to={withRelease(path, value)} aria-current={release === value ? 'page' : undefined}>{label}</Link>)}</nav>;
}
