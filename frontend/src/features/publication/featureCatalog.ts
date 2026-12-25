import type {LucideIcon} from 'lucide-react';
import {BadgeCheck, BookOpenText, Database, FileCode2, Fingerprint, FlaskConical, Gavel, GitBranch, HandHeart, Hash, History, Home, Hourglass, Info, Landmark, LayoutDashboard, LayoutGrid, LineChart, Pickaxe, Rocket, Route, Scale, SearchCheck, ShieldCheck, Vote} from 'lucide-react';

/**
 * Classification shown on every feature. On this website nothing is LIVE ON-CHAIN:
 * on-chain writes exist only in the local Full DApp under Owner signing.
 */
export type FeatureKind = 'LIVE ON-CHAIN' | 'SEPOLIA READ-ONLY' | 'DEMO / SIMULATION' | 'RESTRICTED';
/** The six entries of the main menu. Everything else is a tab or a card inside one of them. */
export type SectionId = 'home' | 'try' | 'sepolia' | 'lab' | 'about' | 'docs';
export type FeatureGroup = 'try' | 'sepolia' | 'lab' | 'learn';
export type PublishedFeature = {
  id: string; title: string; kind?: FeatureKind; description: string; href: string; group: FeatureGroup; icon: LucideIcon;
  /** Short tab label inside its menu section. Tools with a parent are listed inside that page instead. */
  nav: string; parent?: string;
  /** Extra path prefixes that keep the tab active (detail pages). */
  match?: readonly string[];
};

export const featureGroups: readonly {group: FeatureGroup; title: string; summary: string}[] = [
  {group: 'try', title: 'Thử bằng mô phỏng', summary: 'Đi thử toàn bộ vòng đời gọi vốn bằng bộ mô phỏng trong trình duyệt. Không có giao dịch hoặc token thật.'},
  {group: 'sepolia', title: 'Dữ liệu Sepolia (chỉ đọc)', summary: 'Dữ liệu blockchain thật trên Sepolia testnet, chỉ đọc. Kết nối ví là tùy chọn và chỉ để đọc account.'},
  {group: 'lab', title: 'Phòng thí nghiệm', summary: 'Công cụ học hash, Merkle, chữ ký, transaction và đồng thuận chạy ngay trong trình duyệt.'},
  {group: 'learn', title: 'Tìm hiểu TrustLaunch', summary: 'Vấn đề TrustLaunch giải quyết, cơ chế milestone escrow, kiến trúc, bảo mật và giới hạn.'},
];

// Discovery contains public locations and product copy only, never internal
// endpoints, private deployment tools, signing authority or source paths.
export const publishedFeatures: readonly PublishedFeature[] = [
  // One beginner flow per role, all on the same simulated project. They replaced the older browser-only demo.
  {id: 'try-creator', nav: 'Tạo dự án', title: 'Thử vai chủ dự án', kind: 'DEMO / SIMULATION', group: 'try', icon: Rocket, href: '/bat-dau/tao-du-an', description: 'Tạo dự án, nộp bằng chứng, mời người thẩm định rồi nhận tiền từ két. Đi từng bước, không cần ví.'},
  {id: 'try-contributor', nav: 'Góp vốn', title: 'Thử vai người góp vốn', kind: 'DEMO / SIMULATION', group: 'try', icon: HandHeart, href: '/bat-dau/gop-von', description: 'Nhận token thử, góp vào két, theo dõi dự án và nhận lại tiền nếu dự án thất bại.'},
  {id: 'try-reviewer', nav: 'Thẩm định', title: 'Thử vai người thẩm định', kind: 'DEMO / SIMULATION', group: 'try', icon: SearchCheck, href: '/bat-dau/tham-dinh', description: 'Đặt cọc, nhận lời mời, xem bằng chứng, quyết định và nhận tiền công.'},
  {id: 'phase4', nav: 'Khiếu nại và uy tín', title: 'Khiếu nại và uy tín', kind: 'DEMO / SIMULATION', group: 'try', icon: Gavel, href: '/challenges', description: 'Khám phá event mẫu, counter-evidence và reputation projection. Các LIVE scenario chưa nghiệm thu vẫn giữ giới hạn.'},
  {id: 'vesting', nav: 'Mở khoá token', title: 'Mở khoá token dần', kind: 'DEMO / SIMULATION', group: 'try', icon: Hourglass, href: '/vesting', description: 'Khám phá dashboard, allocation, cliff, vested/releasable và preview claim bằng fixture đã ghi rõ.'},
  {id: 'governance', nav: 'Bỏ phiếu quản trị', title: 'Bỏ phiếu quản trị', kind: 'DEMO / SIMULATION', group: 'try', icon: Vote, href: '/governance', match: ['/governance/'], description: 'Khám phá proposal, voting power, delegate, timelock và preview trong sandbox Demo.'},

  {id: 'registry', nav: 'Danh sách dự án', title: 'Danh sách dự án trên Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Database, href: '/sepolia/projects', match: ['/sepolia/projects/', '/sepolia/evidence'], description: 'Đọc Registry, dự án và trạng thái escrow thật; snapshot lịch sử được ghi rõ khi RPC không sẵn sàng.'},
  {id: 'creator', nav: 'Dự án của tôi', title: 'Dự án của tôi trên Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: LayoutDashboard, href: '/sepolia/dashboard', description: 'Dự án bạn tạo hoặc đóng góp trên Sepolia. Chủ động kết nối ví để đọc account; website không ký hoặc gửi giao dịch.'},
  {id: 'reviewer', nav: 'Việc thẩm định', title: 'Việc thẩm định trên Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: ShieldCheck, href: '/sepolia/reviewer', description: 'Xem staking, nhiệm vụ review, evidence, timeout và lịch sử. Các thao tác ghi bị khóa.'},
  {id: 'credential', nav: 'Huy hiệu hoàn thành', title: 'Huy hiệu hoàn thành dự án', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: BadgeCheck, href: '/credentials', description: 'Xác minh issuer, bindings, eligibility, trạng thái và metadata. Không có mint, revoke hoặc chuyển NFT.'},
  {id: 'escrow', nav: 'Két giữ tiền', title: 'Két giữ tiền trên Sepolia', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Landmark, href: '/sepolia', description: 'Kiểm tra số dư, funding, milestone và điều kiện hành động; muốn tự thao tác thì dùng bản mô phỏng.'},
  {id: 'journey', nav: 'Một dự án đã xong', title: 'Hành trình một dự án đã xong', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: Route, href: '/demo/journey', description: 'Lịch sử một dự án thật trên Sepolia từ góp vốn đến rút tiền, kèm receipt và liên kết explorer.'},
  {id: 'phase5', nav: 'Token và bỏ phiếu', title: 'Bằng chứng token và bỏ phiếu', kind: 'SEPOLIA READ-ONLY', group: 'sepolia', icon: History, href: '/phase5', description: 'Lịch sử sandbox đã nghiệm thu và các giới hạn; snapshot cũ không phải trạng thái chain mới nhất.'},

  {id: 'hash', nav: 'Công cụ thí nghiệm', title: 'Phòng thí nghiệm mật mã', kind: 'DEMO / SIMULATION', group: 'lab', icon: FlaskConical, href: '/lab', description: 'Hash text/file, avalanche và đối chiếu D2 commitments ngay trong trình duyệt.'},
  {id: 'hash-tool', nav: 'Mã băm', parent: 'hash', title: 'Hash Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: Hash, href: '/lab?tool=hash', description: 'Hash Commitment Lab.'},
  {id: 'merkle', nav: 'Cây Merkle', parent: 'hash', title: 'Merkle Tree Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: GitBranch, href: '/lab?tool=merkle', description: 'Tạo root/proof và thử thay đổi leaf, sibling, root hoặc index.'},
  {id: 'signature', nav: 'Chữ ký', parent: 'hash', title: 'Signature / EIP-712 Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: Fingerprint, href: '/lab?tool=signature', description: 'Phân tích chữ ký mẫu và domain separation; không yêu cầu chữ ký từ ví.'},
  {id: 'evm', nav: 'Giao dịch EVM', parent: 'hash', title: 'EVM Transaction Lab', kind: 'DEMO / SIMULATION', group: 'lab', icon: FileCode2, href: '/lab?tool=evm', description: 'Khám phá transaction, ABI, fees và receipt bằng dữ liệu mẫu, không broadcast.'},
  {id: 'pow', nav: 'Đào khối (PoW)', parent: 'hash', title: 'PoW Simulation', kind: 'DEMO / SIMULATION', group: 'lab', icon: Pickaxe, href: '/lab?tool=pow', description: 'Thử tìm nonce, pause/cancel và kiểm tra lời giải bằng Worker.'},
  {id: 'pos', nav: 'Chọn người tạo khối (PoS)', parent: 'hash', title: 'PoS Simulation', kind: 'DEMO / SIMULATION', group: 'lab', icon: Scale, href: '/lab?tool=pos', description: 'Khám phá chọn proposer theo trọng số và seed có thể tái lập.'},
  {id: 'research', nav: 'Nghiên cứu kinh doanh', title: 'Nghiên cứu kinh doanh', kind: 'DEMO / SIMULATION', group: 'lab', icon: LineChart, href: '/research', match: ['/research/'], description: 'Khám phá case nghiên cứu, nguồn tham khảo và các giả định mô hình.'},

  {id: 'about', nav: 'Giới thiệu', title: 'Giới thiệu TrustLaunch', group: 'learn', icon: Info, href: '/about', description: 'Vấn đề TrustLaunch giải quyết: gọi vốn theo milestone, bằng chứng, reviewer, escrow, hoàn tiền và vai trò của blockchain.'},
  {id: 'docs', nav: 'Tài liệu', title: 'Tài liệu kỹ thuật', group: 'learn', icon: BookOpenText, href: '/docs', description: 'Kiến trúc smart contract và frontend, ranh giới bảo mật của website và các giới hạn đã biết.'},
];

/** Discovery cards: one per feature (lab sub-tools are listed inside the Lab page). */
export const discoveryFeatures = publishedFeatures.filter(f => !f.parent);

/** The main menu. Each section opens its first page; its other pages are tabs there, so nothing is more than two clicks away. */
export const siteSections: readonly {id: SectionId; nav: string; href: string; icon: LucideIcon}[] = [
  {id: 'home', nav: 'Trang chủ', href: '/', icon: Home},
  {id: 'try', nav: 'Dùng thử', href: '/dung-thu', icon: Rocket},
  {id: 'sepolia', nav: 'Dự án trên Sepolia', href: '/sepolia/projects', icon: Database},
  {id: 'lab', nav: 'Phòng thí nghiệm', href: '/lab', icon: FlaskConical},
  {id: 'about', nav: 'Giới thiệu', href: '/about', icon: Info},
  {id: 'docs', nav: 'Tài liệu', href: '/docs', icon: BookOpenText},
];

export type SectionTab = {id: string; nav: string; href: string; icon: LucideIcon; match?: readonly string[]};
const groupTabs = (group: FeatureGroup) => publishedFeatures.filter(f => f.group === group && !f.parent);
/** Pages of a section, in tab order. A section with a single page has no tabs. */
export const sectionTabs: Record<SectionId, readonly SectionTab[]> = {
  home: [], docs: [],
  try: [{id: 'try', nav: 'Tất cả bản thử', href: '/dung-thu', icon: LayoutGrid}, ...groupTabs('try')],
  sepolia: groupTabs('sepolia'), lab: groupTabs('lab'),
  about: [publishedFeatures.find(f => f.id === 'about')!, {id: 'features', nav: 'Tất cả tính năng', href: '/features', icon: LayoutGrid}],
};

/** Menu section that a path belongs to; undefined for the not-found page. */
export function sectionOf(pathname: string): SectionId | undefined {
  if (pathname === '/' || pathname === '/docs') return pathname === '/' ? 'home' : 'docs';
  if (pathname.startsWith('/bat-dau/')) return 'try';
  if (pathname.startsWith('/sepolia/')) return 'sepolia';
  return siteSections.find(section => sectionTabs[section.id].some(tab => isFeatureActive(tab, pathname, '')))?.id;
}

/** Visible capabilities that this website deliberately does not provide. */
export const restrictedCapabilities: readonly {title: string; detail: string}[] = [
  {title: 'Tạo dự án on-chain', detail: 'Đăng ký Registry tạo contract mới. Muốn thực hành, mở Dùng thử, Tạo dự án.'},
  {title: 'Góp vốn, rút tiền, hoàn tiền thật', detail: 'Escrow Sepolia chỉ đọc; thao tác tương ứng có trong bản mô phỏng.'},
  {title: 'Reviewer staking và review on-chain', detail: 'Dashboard Reviewer hiển thị dữ liệu; mọi thao tác ghi bị khóa. Muốn thực hành, mở Dùng thử, Thẩm định.'},
  {title: 'Mint CredentialNFT', detail: 'Chỉ xác minh credential đã có; không mint, revoke hoặc chuyển.'},
  {title: 'Vote, queue, execute và claim vesting thật', detail: 'Governance và Vesting chạy ở chế độ Demo/preview; sandbox Sepolia chỉ xem lịch sử.'},
  {title: 'Công cụ deploy/admin và API local', detail: 'Không có trong bản build công khai.'},
];

export function isFeatureActive(feature: {href: string; match?: readonly string[]; parent?: string}, pathname: string, search: string) {
  const [path, query] = feature.href.split('?');
  if (path === '/lab' && pathname === '/lab') {
    const tool = new URLSearchParams(search).get('tool') ?? 'hash';
    if (!feature.parent) return true;
    return new URLSearchParams(query ?? '').get('tool') === tool;
  }
  return pathname === path || (feature.match ?? []).some(prefix => prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix);
}
