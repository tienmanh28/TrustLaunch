export type FeatureKind = 'DEMO / SIMULATION' | 'TESTNET · READ-ONLY' | 'READ-ONLY' | 'DEVELOPMENT-ONLY';
export type PublishedFeature = {id: string; title: string; kind: FeatureKind; description: string; href: string; group: string};

// Discovery contains public locations and product copy only, never internal
// endpoints, private deployment tools, signing authority or source paths.
export const publishedFeatures: readonly PublishedFeature[] = [
  {id: 'projects-demo', title: 'Khám phá và tài trợ dự án Demo', kind: 'DEMO / SIMULATION', group: 'Dự án và escrow', href: '/owner/explore', description: 'Thử đóng góp, xem milestone và kết quả dự án bằng dữ liệu lưu trong trình duyệt.'},
  {id: 'create-demo', title: 'Tạo dự án Demo', kind: 'DEMO / SIMULATION', group: 'Dự án và escrow', href: '/owner/create', description: 'Điền dự án, ngân sách và milestones. Không triển khai contract hoặc chuyển token.'},
  {id: 'portfolio-demo', title: 'Portfolio nhà đầu tư Demo', kind: 'DEMO / SIMULATION', group: 'Dự án và escrow', href: '/owner/dashboard', description: 'Xem đóng góp, bỏ phiếu và các khoản hoàn tiền mô phỏng.'},
  {id: 'activity-demo', title: 'Lịch sử hoạt động Demo', kind: 'DEMO / SIMULATION', group: 'Dự án và escrow', href: '/owner/activity', description: 'Theo dõi thao tác thử nghiệm của bạn; các hash Demo không phải receipt blockchain.'},
  {id: 'journey', title: 'Hành trình dự án đã kiểm chứng', kind: 'READ-ONLY', group: 'Dự án và escrow', href: '/demo/journey', description: 'Đối chiếu lịch sử có bằng chứng công khai và liên kết explorer.'},
  {id: 'registry', title: 'Registry và dự án Sepolia', kind: 'TESTNET · READ-ONLY', group: 'Dữ liệu on-chain', href: '/owner/sepolia/projects', description: 'Đọc dự án và trạng thái escrow thật; snapshot lịch sử được ghi rõ khi RPC không sẵn sàng.'},
  {id: 'creator', title: 'Dashboard Creator và Investor', kind: 'TESTNET · READ-ONLY', group: 'Dữ liệu on-chain', href: '/owner/sepolia/dashboard', description: 'Chủ động kết nối ví để đọc dự án của account hiện tại. Website không ký hoặc gửi giao dịch.'},
  {id: 'reviewer', title: 'Dashboard Reviewer', kind: 'TESTNET · READ-ONLY', group: 'Dữ liệu on-chain', href: '/owner/sepolia/reviewer', description: 'Xem staking, nhiệm vụ review, evidence, timeout và lịch sử. Các thao tác ghi bị khóa.'},
  {id: 'escrow', title: 'Milestone escrow Sepolia', kind: 'TESTNET · READ-ONLY', group: 'Dữ liệu on-chain', href: '/owner/sepolia', description: 'Kiểm tra số dư, funding, milestone và điều kiện hành động; thực hành thay đổi trạng thái trong Demo.'},
  {id: 'credential', title: 'CredentialNFT v1', kind: 'TESTNET · READ-ONLY', group: 'Dữ liệu on-chain', href: '/owner/credentials', description: 'Xác minh issuer, bindings, eligibility, trạng thái và metadata. Không có mint, revoke hoặc chuyển NFT.'},
  {id: 'phase4', title: 'Challenge và reputation', kind: 'DEMO / SIMULATION', group: 'Review và token', href: '/owner/challenges', description: 'Khám phá event mẫu, counter-evidence và reputation projection. Các LIVE scenario chưa nghiệm thu vẫn giữ giới hạn.'},
  {id: 'vesting', title: 'Token Vesting', kind: 'DEMO / SIMULATION', group: 'Review và token', href: '/owner/vesting', description: 'Khám phá dashboard, allocation, cliff, vested/releasable và preview claim bằng fixture đã ghi rõ.'},
  {id: 'governance', title: 'Governance và voting', kind: 'DEMO / SIMULATION', group: 'Review và token', href: '/owner/governance', description: 'Khám phá proposal, voting power, delegate, timelock và preview trong sandbox Demo.'},
  {id: 'phase5', title: 'Bằng chứng token và governance Sepolia', kind: 'READ-ONLY', group: 'Review và token', href: '/owner/phase5', description: 'Xem lịch sử sandbox đã nghiệm thu và các giới hạn; không coi snapshot cũ là trạng thái chain mới nhất.'},
  {id: 'research', title: 'Nghiên cứu và mô hình kinh tế Demo', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/research', description: 'Khám phá case nghiên cứu, nguồn tham khảo và các giả định mô hình.'},
  {id: 'hash', title: 'Hash Commitment Lab', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab', description: 'Hash text/file, avalanche và đối chiếu D2 commitments ngay trong trình duyệt.'},
  {id: 'merkle', title: 'Merkle Tree Lab', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab?tool=merkle', description: 'Tạo root/proof và thử thay đổi leaf, sibling, root hoặc index.'},
  {id: 'signature', title: 'Signature / EIP-712 Lab', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab?tool=signature', description: 'Phân tích chữ ký mẫu và domain separation; không yêu cầu chữ ký từ ví.'},
  {id: 'evm', title: 'EVM Transaction Lab', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab?tool=evm', description: 'Khám phá transaction, ABI, fees và receipt bằng dữ liệu mẫu, không broadcast.'},
  {id: 'pow', title: 'PoW Simulation', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab?tool=pow', description: 'Thử tìm nonce, pause/cancel và kiểm tra lời giải bằng Worker.'},
  {id: 'pos', title: 'PoS Simulation', kind: 'DEMO / SIMULATION', group: 'Research Labs', href: '/lab?tool=pos', description: 'Khám phá chọn proposer theo trọng số và seed có thể tái lập.'},
];
