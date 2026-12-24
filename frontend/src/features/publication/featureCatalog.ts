import type {LucideIcon} from 'lucide-react';
import {BadgeCheck, BookOpenText, Database, FileCode2, Fingerprint, FlaskConical, Gavel, GitBranch, HandHeart, Hash, History, Home, Hourglass, Info, Landmark, LayoutDashboard, LineChart, Pickaxe, Rocket, Route, Scale, SearchCheck, ShieldCheck, Vote} from 'lucide-react';

/**
 * Classification shown on every feature. On this website nothing is LIVE ON-CHAIN:
 * on-chain writes exist only in the local Full DApp under Owner signing.
 */
export type FeatureKind = 'LIVE ON-CHAIN' | 'SEPOLIA READ-ONLY' | 'DEMO / SIMULATION' | 'RESTRICTED';
export type FeatureGroup = 'Thử bằng mô phỏng' | 'Dữ liệu Sepolia (chỉ đọc)' | 'Phòng thí nghiệm' | 'Tìm hiểu TrustLaunch';
export type PublishedFeature = {
  id: string; title: string; kind?: FeatureKind; description: string; href: string; group: FeatureGroup; icon: LucideIcon;
  /** Short sidebar label; omitted items are reachable from feature discovery only. */
  nav?: string; parent?: string;
  /** Extra path prefixes that keep the sidebar item active (detail pages). */
  match?: readonly string[];
};

export const featureGroups: readonly {group: FeatureGroup; summary: string}[] = [
  {group: 'Thử bằng mô phỏng', summary: 'Đi thử toàn bộ vòng đời gọi vốn bằng bộ mô phỏng trong trình duyệt. Không có giao dịch hoặc token thật.'},
  {group: 'Dữ liệu Sepolia (chỉ đọc)', summary: 'Dữ liệu blockchain thật trên Sepolia testnet, chỉ đọc. Kết nối ví là tùy chọn và chỉ để đọc account.'},
  {group: 'Phòng thí nghiệm', summary: 'Công cụ học hash, Merkle, chữ ký, transaction và đồng thuận chạy ngay trong trình duyệt.'},
  {group: 'Tìm hiểu TrustLaunch', summary: 'Vấn đề TrustLaunch giải quyết, cơ chế milestone escrow, kiến trúc, bảo mật và giới hạn.'},
];

// Discovery contains public locations and product copy only, never internal
// endpoints, private deployment tools, signing authority or source paths.
export const publishedFeatures: readonly PublishedFeature[] = [
  // One beginner flow per role, all on the same simulated project. They replaced the older browser-only demo.
  {id: 'try-creator', nav: 'Thử tạo dự án', title: 'Thử vai chủ dự án', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: Rocket, href: '/bat-dau/tao-du-an', description: 'Tạo dự án, nộp bằng chứng, mời người thẩm định rồi nhận tiền từ két. Đi từng bước, không cần ví.'},
  {id: 'try-contributor', nav: 'Thử góp vốn', title: 'Thử vai người góp vốn', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: HandHeart, href: '/bat-dau/gop-von', description: 'Nhận token thử, góp vào két, theo dõi dự án và nhận lại tiền nếu dự án thất bại.'},
  {id: 'try-reviewer', nav: 'Thử thẩm định dự án', title: 'Thử vai người thẩm định', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: SearchCheck, href: '/bat-dau/tham-dinh', description: 'Đặt cọc, nhận lời mời, xem bằng chứng, quyết định và nhận tiền công.'},
  {id: 'phase4', nav: 'Challenge / Reputation', title: 'Challenge và reputation', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: Gavel, href: '/challenges', description: 'Khám phá event mẫu, counter-evidence và reputation projection. Các LIVE scenario chưa nghiệm thu vẫn giữ giới hạn.'},
  {id: 'vesting', nav: 'Token Vesting Demo', title: 'Token Vesting', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: Hourglass, href: '/vesting', description: 'Khám phá dashboard, allocation, cliff, vested/releasable và preview claim bằng fixture đã ghi rõ.'},
  {id: 'governance', nav: 'Governance Demo', title: 'Governance và voting', kind: 'DEMO / SIMULATION', group: 'Thử bằng mô phỏng', icon: Vote, href: '/governance', match: ['/governance/'], description: 'Khám phá proposal, voting power, delegate, timelock và preview trong sandbox Demo.'},

  {id: 'registry', nav: 'Sepolia Explorer', title: 'Sepolia Explorer', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: Database, href: '/sepolia/projects', match: ['/sepolia/projects/', '/sepolia/evidence'], description: 'Đọc Registry, dự án và trạng thái escrow thật; snapshot lịch sử được ghi rõ khi RPC không sẵn sàng.'},
  {id: 'creator', nav: 'Creator Dashboard', title: 'Creator Dashboard', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: LayoutDashboard, href: '/sepolia/dashboard', description: 'Dự án bạn tạo hoặc đóng góp trên Sepolia. Chủ động kết nối ví để đọc account; website không ký hoặc gửi giao dịch.'},
  {id: 'reviewer', nav: 'Reviewer Dashboard', title: 'Reviewer Dashboard', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: ShieldCheck, href: '/sepolia/reviewer', description: 'Xem staking, nhiệm vụ review, evidence, timeout và lịch sử. Các thao tác ghi bị khóa.'},
  {id: 'credential', nav: 'CredentialNFT', title: 'CredentialNFT v1', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: BadgeCheck, href: '/credentials', description: 'Xác minh issuer, bindings, eligibility, trạng thái và metadata. Không có mint, revoke hoặc chuyển NFT.'},
  {id: 'escrow', title: 'Milestone escrow Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: Landmark, href: '/sepolia', description: 'Kiểm tra số dư, funding, milestone và điều kiện hành động; muốn tự thao tác thì dùng bản mô phỏng.'},
  {id: 'journey', title: 'Hành trình Project B đã kiểm chứng', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: Route, href: '/demo/journey', description: 'Lịch sử một dự án thật trên Sepolia từ góp vốn đến rút tiền, kèm receipt và liên kết explorer.'},
  {id: 'phase5', title: 'Bằng chứng token và governance Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'Dữ liệu Sepolia (chỉ đọc)', icon: History, href: '/phase5', description: 'Lịch sử sandbox đã nghiệm thu và các giới hạn; snapshot cũ không phải trạng thái chain mới nhất.'},

  {id: 'hash', nav: 'Research Labs', title: 'Hash Commitment Lab', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: FlaskConical, href: '/lab', description: 'Hash text/file, avalanche và đối chiếu D2 commitments ngay trong trình duyệt.'},
  {id: 'hash-tool', nav: 'Hash Lab', parent: 'hash', title: 'Hash Lab', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: Hash, href: '/lab?tool=hash', description: 'Hash Commitment Lab.'},
  {id: 'merkle', nav: 'Merkle Tree Lab', parent: 'hash', title: 'Merkle Tree Lab', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: GitBranch, href: '/lab?tool=merkle', description: 'Tạo root/proof và thử thay đổi leaf, sibling, root hoặc index.'},
  {id: 'signature', nav: 'EIP-712 Signature Lab', parent: 'hash', title: 'Signature / EIP-712 Lab', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: Fingerprint, href: '/lab?tool=signature', description: 'Phân tích chữ ký mẫu và domain separation; không yêu cầu chữ ký từ ví.'},
  {id: 'evm', nav: 'EVM Transaction Lab', parent: 'hash', title: 'EVM Transaction Lab', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: FileCode2, href: '/lab?tool=evm', description: 'Khám phá transaction, ABI, fees và receipt bằng dữ liệu mẫu, không broadcast.'},
  {id: 'pow', nav: 'PoW Lab', parent: 'hash', title: 'PoW Simulation', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: Pickaxe, href: '/lab?tool=pow', description: 'Thử tìm nonce, pause/cancel và kiểm tra lời giải bằng Worker.'},
  {id: 'pos', nav: 'PoS Lab', parent: 'hash', title: 'PoS Simulation', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: Scale, href: '/lab?tool=pos', description: 'Khám phá chọn proposer theo trọng số và seed có thể tái lập.'},
  {id: 'research', nav: 'Nghiên cứu kinh doanh', title: 'Nghiên cứu và mô hình kinh tế Demo', kind: 'DEMO / SIMULATION', group: 'Phòng thí nghiệm', icon: LineChart, href: '/research', match: ['/research/'], description: 'Khám phá case nghiên cứu, nguồn tham khảo và các giả định mô hình.'},

  {id: 'about', nav: 'Giới thiệu TrustLaunch', title: 'Giới thiệu TrustLaunch', group: 'Tìm hiểu TrustLaunch', icon: Info, href: '/about', description: 'Vấn đề TrustLaunch giải quyết: gọi vốn theo milestone, bằng chứng, reviewer, escrow, hoàn tiền và vai trò của blockchain.'},
  {id: 'docs', nav: 'Tài liệu kỹ thuật', title: 'Tài liệu kỹ thuật', group: 'Tìm hiểu TrustLaunch', icon: BookOpenText, href: '/docs', description: 'Kiến trúc smart contract và frontend, ranh giới bảo mật của website và các giới hạn đã biết.'},
];

/** Discovery cards: one per feature (lab sub-tools are listed inside the Lab page and sidebar). */
export const discoveryFeatures = publishedFeatures.filter(f => !f.parent);

export const homeNavigation = {href: '/', nav: 'Trang chủ', icon: Home} as const;

/** Visible capabilities that this website deliberately does not provide. */
export const restrictedCapabilities: readonly {title: string; detail: string}[] = [
  {title: 'Tạo dự án on-chain', detail: 'Đăng ký Registry tạo contract mới. Muốn thực hành, mở Thử tạo dự án.'},
  {title: 'Góp vốn, rút tiền, hoàn tiền thật', detail: 'Escrow Sepolia chỉ đọc; thao tác tương ứng có trong bản mô phỏng.'},
  {title: 'Reviewer staking và review on-chain', detail: 'Dashboard Reviewer hiển thị dữ liệu; mọi thao tác ghi bị khóa. Muốn thực hành, mở Thử thẩm định dự án.'},
  {title: 'Mint CredentialNFT', detail: 'Chỉ xác minh credential đã có; không mint, revoke hoặc chuyển.'},
  {title: 'Vote, queue, execute và claim vesting thật', detail: 'Governance và Vesting chạy ở chế độ Demo/preview; sandbox Sepolia chỉ xem lịch sử.'},
  {title: 'Công cụ deploy/admin và API local', detail: 'Không có trong bản build công khai.'},
];

export function isFeatureActive(feature: Pick<PublishedFeature, 'href' | 'match' | 'parent'>, pathname: string, search: string) {
  const [path, query] = feature.href.split('?');
  if (path === '/lab' && pathname === '/lab') {
    const tool = new URLSearchParams(search).get('tool') ?? 'hash';
    if (!feature.parent) return true;
    return new URLSearchParams(query ?? '').get('tool') === tool;
  }
  return pathname === path || (feature.match ?? []).some(prefix => prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix);
}
