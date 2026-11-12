import {Link, useSearchParams} from 'react-router-dom';
import {FileCode2, Fingerprint, GitBranch, Hash, Pickaxe, Scale} from 'lucide-react';
import {HashLabPage} from './HashLabPage';
import {MerkleLabPage} from './MerkleLabPage';
import {SignatureLabPage} from './SignatureLabPage';
import {EvmTransactionLabPage} from './EvmTransactionLabPage';
import {PowLabPage} from './PowLabPage';
import {PosLabPage} from './PosLabPage';
import './merkle-lab.css';

/** Keep /lab and its default Hash experience; the query selects only a local tool. */
export function LabPage() {
  const [search] = useSearchParams(), merkle = search.get('tool') === 'merkle', signature = search.get('tool') === 'signature', evm = search.get('tool') === 'evm', pow = search.get('tool') === 'pow', pos = search.get('tool') === 'pos';
  return <>
    <nav className="lab-switch" aria-label="Chọn phòng thí nghiệm">
      <Link to="/lab" aria-current={!merkle && !signature && !evm && !pow && !pos ? 'page' : undefined}><Hash size={16} aria-hidden="true"/>Hash Commitment</Link>
      <Link to="/lab?tool=pos" aria-current={pos ? 'page' : undefined}><Scale size={16} aria-hidden="true"/>PoS Simulation</Link>
      <Link to="/lab?tool=pow" aria-current={pow ? 'page' : undefined}><Pickaxe size={16} aria-hidden="true"/>PoW Simulation</Link>
      <Link to="/lab?tool=evm" aria-current={evm ? 'page' : undefined}><FileCode2 size={16} aria-hidden="true"/>EVM Transaction</Link>
      <Link to="/lab?tool=signature" aria-current={signature ? 'page' : undefined}><Fingerprint size={16} aria-hidden="true"/>Signature / EIP-712</Link>
      <Link to="/lab?tool=merkle" aria-current={merkle ? 'page' : undefined}><GitBranch size={16} aria-hidden="true"/>Merkle Tree</Link>
      <span>Tính toán ngay trong trình duyệt</span>
    </nav>
    {pos ? <PosLabPage/> : pow ? <PowLabPage/> : evm ? <EvmTransactionLabPage/> : signature ? <SignatureLabPage/> : merkle ? <MerkleLabPage/> : <HashLabPage/>}
  </>;
}
