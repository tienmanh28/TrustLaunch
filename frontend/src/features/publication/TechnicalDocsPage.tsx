import {Link} from 'react-router-dom';
import {ExternalLink} from 'lucide-react';
import {SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {v2Deployment} from '../../blockchain/deployments';
import deployment from '../../blockchain/phase3Deployment.json';
import credential from './credentialPublication.json';
import {KindBadge} from './FeatureHub';
import './publication.css';

const v2 = v2Deployment(SEPOLIA_CHAIN_ID);

/** The current release first; v1 stays on chain with its defects, so it is listed as replaced, not hidden. */
const current = v2 ? [
  {name: 'ProjectRegistry', address: v2.registry, role: 'Tạo một MilestoneEscrow riêng cho mỗi dự án; projectId = keccak256(creator, keccak256(slug)).'},
  {name: 'ReviewCoordinator', address: v2.coordinator, role: 'Điều phối review từng milestone, thời hạn, retry và timeout.'},
  {name: 'ReviewerStaking', address: v2.staking, role: 'Stake của reviewer; reviewer bị phạt khi không hoạt động đúng hạn.'},
  {name: 'CredentialNFT', address: v2.credential, role: 'ERC-721 + ERC-5192 soulbound. issue(projectId) công khai, chỉ thành công khi escrow ở trạng thái Completed; không admin, không revoke.'},
  {name: 'MockUSDC (funding token)', address: v2.fundingToken, role: 'Token thử nghiệm trên Sepolia, không có giá trị tiền thật.'},
] : [];

const replaced = [
  {name: 'ProjectRegistry v1', address: deployment.registry.address},
  {name: 'ReviewCoordinator v1', address: deployment.reviewCoordinator.address},
  {name: 'ReviewerStaking v1', address: deployment.reviewerStaking.address},
  {name: 'CredentialNFT v1', address: credential.credential.address},
];

const sourceUrl = (address: string) => `https://sepolia.etherscan.io/address/${address}#code`;

const limitations = [
  'Chưa có audit độc lập hay bug bounty. Kiểm chứng hình thức (Halmos) mới phủ các mốc thời gian của escrow, chưa phủ toàn hệ thống. Test pass không chứng minh không còn lỗi.',
  'Chỉ chạy trên Sepolia testnet với MockUSDC; không có triển khai mainnet.',
  'Mô hình reviewer: creator chọn reviewer; reviewer chỉ bị phạt khi không hoạt động, không bị phạt vì quyết định sai.',
  'Hai lỗi của v1 (H1: dự án đủ vốn nhưng chưa đăng ký có thể khóa tiền; M1: deadline milestone quá sát nhau) đã sửa ở v2. Contract v1 không sửa được nên vẫn còn lỗi; website khóa tạo dự án và góp vốn trên v1.',
  'Dự án demo v2 đã Hoàn tất trên Sepolia, nhưng cả ba ví thuộc một người. Nhánh bị từ chối và hoàn tiền của v2 mới chạy trong test và trên bản fork, chưa chạy trên Sepolia.',
  'Phase 3 phạm vi gốc PARTIAL (G1/G7 BLOCKED do cần nguồn RPC độc lập bên thứ ba); Phase 4 PARTIAL, năm LIVE scenario được Owner deferred, và source Solidity của các contract khiếu nại không có trong repo.',
  'PROD-REPUTATION-001 OPEN: MetaMask từng cảnh báo domain này; nguồn cảnh báo chưa được xác minh. Kết nối ví luôn là tùy chọn; không trang nào cần ví để xem.',
  'Trang Sepolia phụ thuộc RPC công cộng. Khi RPC lỗi, trang báo lỗi hoặc dùng snapshot lịch sử có ghi rõ block, không thay bằng dữ liệu Demo.',
  'Dữ liệu Demo chỉ lưu trong trình duyệt hiện tại và có thể mất khi xóa dữ liệu trang.',
];

export function TechnicalDocsPage() {
  return <article className="tl-page-surface mx-auto max-w-5xl space-y-8 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">TÀI LIỆU KỸ THUẬT</p>
      <h1 className="text-3xl font-bold">Kiến trúc, bảo mật và giới hạn</h1>
      <p>TrustLaunch là dự án học tập/portfolio về gọi vốn theo milestone trên Ethereum Sepolia. Trang này tóm tắt cách hệ thống được xây và những gì website công khai này được phép làm.</p>
    </header>

    <section aria-labelledby="docs-contracts" className="space-y-3">
      <h2 id="docs-contracts" className="text-xl font-semibold">Smart contracts trên Sepolia</h2>
      <p className="text-sm">Solidity 0.8.30, Foundry (unit, fuzz và invariant test). Mỗi dự án có escrow riêng nên tiền của các dự án không trộn lẫn.</p>
      <p className="text-sm">Bản đang dùng là <strong>v2</strong>, triển khai ngày 24/12/2026. Mỗi địa chỉ mở thẳng source đã verify trên Etherscan.</p>
      <div className="grid gap-3 sm:grid-cols-2">{current.map(c => <div key={c.name} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900">
        <h3 className="font-semibold">{c.name}</h3><p className="mt-1 text-slate-600 dark:text-slate-300">{c.role}</p>
        <a className="tl-link tl-link--external mt-2 inline-flex max-w-full items-center gap-1 break-all font-mono text-xs" href={sourceUrl(c.address)} target="_blank" rel="noopener noreferrer">{c.address}<ExternalLink size={12} aria-hidden="true"/></a>
      </div>)}</div>
      <p className="text-sm">Bản v1 vẫn còn trên Sepolia nhưng đã được thay thế: không nhận dự án mới hay tiền góp qua website.</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">{replaced.map(c => <li key={c.name}>{c.name}: <a className="tl-link tl-link--external break-all font-mono text-xs" href={sourceUrl(c.address)} target="_blank" rel="noopener noreferrer">{c.address}</a></li>)}</ul>
      <p className="text-sm">Phase 5 sandbox (ProjectToken, ProjectVestingVault, ProtocolGovernor, TimelockedProtocolGovernor) chỉ quản trị một cấu hình sandbox; lịch sử nghiệm thu xem tại <Link className="tl-link" to="/phase5">Bằng chứng token và governance</Link>.</p>
    </section>

    <section aria-labelledby="docs-flow" className="space-y-3">
      <h2 id="docs-flow" className="text-xl font-semibold">Vòng đời milestone escrow</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Creator tạo dự án qua Registry: mục tiêu vốn, deadline gọi vốn và danh sách milestone.</li>
        <li>Creator nạp quỹ thẩm định và đăng ký dự án với ReviewCoordinator. Chưa đăng ký thì escrow từ chối mọi khoản góp.</li>
        <li>Người ủng hộ approve rồi contribute MockUSDC vào escrow của dự án.</li>
        <li>Đạt mục tiêu: creator kích hoạt chậm nhất 7 ngày sau deadline gọi vốn, milestone đầu tiên bắt đầu. Quá 7 ngày thì ai cũng có thể mở hoàn tiền.</li>
        <li>Creator nộp bằng chứng (URI + hash); reviewer duyệt hoặc từ chối trong thời hạn, được một lần retry.</li>
        <li>Milestone được duyệt và finalize thì creator rút phần vốn tương ứng.</li>
        <li>Không đạt mục tiêu, trễ hạn, hoặc bị từ chối/quá hạn review hai lần: escrow chuyển sang hoàn tiền, mỗi người ủng hộ tự claim phần chưa giải ngân.</li>
        <li>Dự án hoàn tất: bất kỳ ai cũng có thể gọi CredentialNFT.issue để cấp credential soulbound cho creator.</li>
      </ol>
      <p className="text-sm">Thử toàn bộ vòng đời này trong <Link className="tl-link" to="/">bản mô phỏng</Link>, xem Project B (Registry đời đầu, trước ReviewCoordinator) đi từ góp vốn đến rút tiền ở <Link className="tl-link" to="/demo/journey">Hành trình Project B</Link>, và credential thật của dự án D2 ở <Link className="tl-link" to="/credentials">CredentialNFT</Link>.</p>
    </section>

    <section aria-labelledby="docs-frontend" className="space-y-3">
      <h2 id="docs-frontend" className="text-xl font-semibold">Frontend</h2>
      <p className="text-sm">React + TypeScript + Vite, đọc chain bằng viem. Một codebase tạo hai bản build: website công khai này (Interactive Demo + Sepolia read-only) và bản Full DApp chỉ chạy local, nơi Owner ký giao dịch thật bằng MetaMask. Kiểm thử bằng Vitest và Playwright; CI chạy contract, frontend và các guard của bản build.</p>
    </section>

    <section aria-labelledby="docs-security" className="space-y-3">
      <h2 id="docs-security" className="text-xl font-semibold">Ranh giới bảo mật của website công khai</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        <li>Không tự tìm hoặc kết nối ví khi mở trang hay chuyển route. Ví chỉ được hỏi sau khi bạn bấm Kết nối.</li>
        <li>Sau khi kết nối, chỉ cho phép <code>eth_chainId</code>, <code>eth_accounts</code>, <code>eth_requestAccounts</code>. Mọi yêu cầu ký, gửi giao dịch hay xin quyền khác bị chặn ở tầng transport, không chỉ ở nút bấm.</li>
        <li>Bộ chạy giao dịch dừng trước khi đọc ví, mô phỏng hay ký. Website không broadcast giao dịch và không mint NFT.</li>
        <li>Bản build không chứa trang deploy/admin, API local, RPC Anvil hay secret; CI kiểm tra điều này trên artifact.</li>
        <li>Trình xem bằng chứng chỉ tự tải nguồn IPFS và đối chiếu hash; không tự tải URL HTTPS tùy ý hoặc địa chỉ nội bộ.</li>
      </ul>
      <p className="text-sm"><KindBadge kind="RESTRICTED"/> Các chức năng ghi on-chain có trong hệ thống nhưng bị khóa trên website; danh sách ở <Link className="tl-link" to="/">trang chủ</Link>.</p>
    </section>

    <section aria-labelledby="docs-limits" className="space-y-3">
      <h2 id="docs-limits" className="text-xl font-semibold">Giới hạn đã biết</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm">{limitations.map(x => <li key={x}>{x}</li>)}</ul>
    </section>
  </article>;
}
