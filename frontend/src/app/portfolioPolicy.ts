import {journeyProject, journeyEvidence} from '../pages/DemoJourneyPage/journey';

export const PORTFOLIO_LEGACY_PATH = `/sepolia/projects/${journeyProject.id}?registry=legacy`;
export const portfolioNavigation = [
  {to: '/', label: 'Trang chủ'}, {to: '/explore', label: 'Khám phá demo'},
  {to: '/features', label: 'Tất cả tính năng'},
  {to: '/demo/journey', label: 'Hành trình Project B'},
  {to: PORTFOLIO_LEGACY_PATH, label: 'Sepolia chỉ đọc'},
  {to: '/research', label: 'Nghiên cứu kinh doanh'},
  {to: '/lab', label: 'Phòng thí nghiệm'},
] as const;

/** Independent of router matching: reject active/ambiguous Registry and evidence identities. */
export function isPortfolioLocation(pathname: string, search = ''): boolean {
  if (['/', '/explore', '/features', '/demo/journey', '/research', '/lab', '/404'].includes(pathname)) return true;
  if (/^\/(projects|research)\/[a-zA-Z0-9-]+$/.test(pathname)) return true;
  const p = new URLSearchParams(search);
  if (pathname === `/sepolia/projects/${journeyProject.id}`)
    return p.getAll('registry').length === 1 && p.get('registry') === 'legacy';
  if (pathname === '/sepolia/evidence') {
    if (['projectId', 'escrow', 'chain'].some(key => p.getAll(key).length > 1)) return false;
    if (p.getAll('uri').length !== 1 || p.get('uri') !== journeyEvidence.uri
      || p.getAll('hash').length !== 1 || p.get('hash')?.toLowerCase() !== journeyEvidence.hash) return false;
    if (p.has('projectId') && p.get('projectId') !== journeyProject.id) return false;
    if (p.has('escrow') && p.get('escrow')?.toLowerCase() !== journeyProject.escrow.toLowerCase()) return false;
    if (p.has('chain') && p.get('chain') !== '11155111') return false;
    return true;
  }
  return false;
}
