import {Link} from 'react-router-dom';
import evidence from './phase5Evidence.json';
export function Phase5Evidence() {
  return <section className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
    <header><p>SEPOLIA TESTNET · HISTORICAL READ-ONLY</p><h1 className="text-2xl font-bold">Token, vesting và governance · bằng chứng Phase 5</h1>
      <p>Owner đã chấp nhận sandbox ngày {evidence.acceptedOn}: 17 giao dịch được kiểm chứng, một bước được Owner cho phép bỏ qua. Không phải token launch hoặc treasury mainnet.</p></header>
    <p>Snapshot nghiệm thu tại block {evidence.blockNumber}, chain {evidence.chainId}; đây là dữ liệu lịch sử từ báo cáo nghiệm thu, không phải số dư hay trạng thái hiện tại.</p>
    <div className="flex flex-wrap gap-4"><Link className="tl-action tl-action--secondary" to="/vesting">Thử Vesting Demo</Link><Link className="tl-action tl-action--secondary" to="/governance">Thử Governance Demo</Link></div>
    <section className="space-y-3"><h2 className="text-xl font-semibold">Contract sandbox đã triển khai</h2><ul className="space-y-2 break-all">{evidence.contracts.map(c => <li key={c.address}>{c.name}: <a className="underline" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/address/${c.address}`}>{c.address}</a></li>)}</ul></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">18 bước nghiệm thu</h2><ol className="space-y-3">{evidence.steps.map(s => <li key={s.step} className="rounded-xl border p-3"><p>{s.step}. {s.title}</p>{s.transactionHash ? <a className="break-all underline" target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/tx/${s.transactionHash}`}>{s.transactionHash}</a> : <p>Bỏ qua theo phê duyệt Owner: cửa sổ 20 block kết thúc trước khi ký Vote Against. Tally được chấp nhận là 0 / 600 / 0; voter thứ hai không vote.</p>}</li>)}</ol></section>
    <p>Các liên kết mở dữ liệu Sepolia công khai. Website không tạo hoặc gửi giao dịch trong luồng này.</p>
  </section>;
}
