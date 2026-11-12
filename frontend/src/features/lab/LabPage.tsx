import {Link, useSearchParams} from 'react-router-dom';
import {GitBranch, Hash} from 'lucide-react';
import {HashLabPage} from './HashLabPage';
import {MerkleLabPage} from './MerkleLabPage';
import './merkle-lab.css';

/** Keep /lab and its default Hash experience; the query selects only a local tool. */
export function LabPage() {
  const [search] = useSearchParams(), merkle = search.get('tool') === 'merkle';
  return <>
    <nav className="lab-switch" aria-label="Chọn phòng thí nghiệm">
      <Link to="/lab" aria-current={!merkle ? 'page' : undefined}><Hash size={16} aria-hidden="true"/>Hash Commitment</Link>
      <Link to="/lab?tool=merkle" aria-current={merkle ? 'page' : undefined}><GitBranch size={16} aria-hidden="true"/>Merkle Tree</Link>
      <span>Tính toán ngay trong trình duyệt</span>
    </nav>
    {merkle ? <MerkleLabPage/> : <HashLabPage/>}
  </>;
}
