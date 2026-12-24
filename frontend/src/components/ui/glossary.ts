// Shared beginner glossary: one short Vietnamese sentence per English technical term.
// Plain data with no imports, so both Portfolio Public and Full DApp can use it.
export type GlossaryEntry = {key: string; term: string; explain: string};

export const glossary = [
  // The first 19 entries are the original beginnerGlossary (Guidance.tsx), word for word.
  {key: 'approve', term: 'Approve', explain: 'Cấp quyền cho một hợp đồng dùng tối đa số token bạn chọn. Đây chưa phải là chuyển tiền.'},
  {key: 'escrow', term: 'Escrow', explain: 'Hợp đồng giữ tiền đóng góp và giải ngân hoặc hoàn lại theo các điều kiện của dự án.'},
  {key: 'stake', term: 'Stake', explain: 'Khoản bảo đảm của reviewer. Tổng stake gồm cả phần khả dụng, đang khóa và đang chờ rút.'},
  {key: 'collateral', term: 'Collateral', explain: 'Phần stake bị khóa cho nhiệm vụ đã nhận. Phần này không thể dùng cho nhiệm vụ khác hoặc rút ngay.'},
  {key: 'reviewer', term: 'Reviewer', explain: 'Người đánh giá bằng chứng theo tiêu chí. Creator đề xuất, reviewer nhận lời mời. Dự án đời cũ thì Creator chỉ định địa chỉ. Ví khác không bảo đảm danh tính độc lập.'},
  {key: 'evidence', term: 'Evidence', explain: 'Tài liệu hoặc dữ liệu chứng minh kết quả cột mốc. Hợp đồng lưu dấu vân tay và đường dẫn, không lưu toàn bộ tệp.'},
  {key: 'evidence-hash', term: 'Evidence hash', explain: 'Dấu vân tay của đúng byte bằng chứng. Nội dung thay đổi sẽ tạo dấu vân tay khác; hash không chứng minh chất lượng nội dung.'},
  {key: 'cid', term: 'CID', explain: 'Định danh nội dung trên IPFS. CID không tự bảo đảm tệp luôn có thể tải được.'},
  {key: 'ipfs', term: 'IPFS', explain: 'Mạng lưu trữ nội dung theo định danh. Cần giữ tệp được lưu và kiểm tra lại đúng byte.'},
  {key: 'slash', term: 'Slash', explain: 'Phần bảo đảm bị phạt khi reviewer đã nhận nhưng không quyết định đúng hạn. Hệ thống phạt 10 mUSDC mỗi lần quá hạn được xử lý.'},
  {key: 'timeout', term: 'Timeout', explain: 'Xử lý nghĩa vụ quá hạn theo thời gian và trạng thái hợp đồng. Không tự xảy ra chỉ vì đồng hồ đã hết hạn.'},
  {key: 'refundable', term: 'Refundable', explain: 'Dự án đã cho phép hoàn tiền. Khoản thực nhận phụ thuộc đóng góp của bạn và quỹ hoàn còn lại.'},
  {key: 'milestone', term: 'Milestone', explain: 'Cột mốc có tiêu chí, phần vốn phân bổ và hạn nộp bằng chứng. Tiền chỉ được giải ngân theo quy tắc hợp đồng.'},
  {key: 'reward', term: 'Reward', explain: 'Phần thưởng được ghi có sau quyết định review hợp lệ. Ghi có và nhận token về ví là hai thao tác riêng.'},
  {key: 'wallet', term: 'Wallet', explain: 'Ví xác nhận danh tính và ký giao dịch. Không cung cấp khóa bí mật hoặc cụm từ khôi phục cho TrustLaunch.'},
  {key: 'network', term: 'Network', explain: 'Mạng blockchain đang dùng. Các giao dịch thử nghiệm này phải dùng đúng mạng được hiển thị.'},
  {key: 'gas', term: 'Gas', explain: 'Phí xử lý giao dịch của mạng, trả bằng token gốc của mạng. Phí này tách biệt số mUSDC của thao tác.'},
  {key: 'transaction-hash', term: 'Transaction hash', explain: 'Mã giao dịch để kiểm tra receipt và trạng thái. Có mã chưa có nghĩa giao dịch đã thành công.'},
  {key: 'smart-contract', term: 'Smart contract', explain: 'Chương trình thực thi quy tắc trên blockchain. Một giao dịch đã xác nhận không có nút hoàn tác trong ứng dụng.'},
  // New terms from the 2026-11-11 copy survey.
  {key: 'hash', term: 'hash', explain: 'Dấu vân tay số của dữ liệu: đổi một ký tự là ra hash khác hẳn.'},
  {key: 'keccak-256', term: 'Keccak-256', explain: 'Hàm hash mà Ethereum và TrustLaunch dùng để tạo dấu vân tay cho dữ liệu.'},
  {key: 'commitment', term: 'commitment', explain: 'Công bố hash trước để sau này chứng minh nội dung không bị sửa.'},
  {key: 'project-id', term: 'projectId', explain: 'Mã định danh duy nhất của dự án, tính bằng hash từ thông tin công khai của dự án.'},
  {key: 'token-id', term: 'tokenId', explain: 'Mã định danh duy nhất của credential NFT, tính bằng hash từ thông tin công khai của dự án.'},
  {key: 'finalize', term: 'finalize', explain: 'Bước chốt milestone đã duyệt để ghi nhận khoản tiền Creator được rút.'},
  {key: 'receipt', term: 'receipt', explain: 'Biên nhận của một giao dịch, cho biết giao dịch thành công hay thất bại.'},
  {key: 'block', term: 'block', explain: 'Một “trang sổ cái” của blockchain; số block cho biết dữ liệu được đọc tại thời điểm nào.'},
  {key: 'rpc', term: 'RPC', explain: 'Cổng để ứng dụng đọc dữ liệu và gửi giao dịch lên blockchain.'},
  {key: 'sepolia', term: 'Sepolia', explain: 'Mạng thử nghiệm của Ethereum; tiền trên đó không có giá trị thật.'},
  {key: 'musdc', term: 'mUSDC', explain: 'Token thử nghiệm mô phỏng USDC, không có giá trị thật.'},
  {key: 'registry', term: 'Registry', explain: 'Hợp đồng lưu danh sách các dự án và escrow của từng dự án.'},
  {key: 'coordinator', term: 'Coordinator', explain: 'Hợp đồng điều phối việc mời reviewer, thời hạn và thưởng/phạt.'},
  {key: 'allowance', term: 'allowance', explain: 'Hạn mức bạn cho phép một hợp đồng được dùng token của mình.'},
  {key: 'quorum', term: 'quorum', explain: 'Số phiếu tối thiểu cần có để kết quả biểu quyết được tính.'},
  {key: 'timelock', term: 'timelock', explain: 'Thời gian chờ bắt buộc trước khi một quyết định được thực thi.'},
  {key: 'delegate', term: 'delegate', explain: 'Giao quyền biểu quyết của token cho một ví (có thể là chính mình).'},
  // Governance meaning only; a cached-data "snapshot" elsewhere needs its own explanation.
  {key: 'vote-snapshot', term: 'snapshot', explain: 'Thời điểm chốt số dư để tính số phiếu.'},
  {key: 'vesting', term: 'vesting', explain: 'Token được mở khóa dần theo thời gian, không nhận hết một lần.'},
  {key: 'cliff', term: 'cliff', explain: 'Mốc thời gian đầu của vesting; trước mốc cliff thì chưa nhận được token nào.'},
  {key: 'beneficiary', term: 'beneficiary', explain: 'Ví được nhận token, cố định từ lúc tạo.'},
  {key: 'nft', term: 'NFT', explain: 'Token định danh duy nhất, không thay thế được bằng token khác.'},
  {key: 'mint', term: 'mint', explain: 'Tạo ra một token mới.'},
  {key: 'soulbound', term: 'soulbound', explain: 'Token gắn cố định với một ví, không chuyển nhượng được.'},
  {key: 'tx', term: 'tx', explain: 'Viết tắt của transaction, tức giao dịch.'},
  {key: 'event', term: 'event', explain: 'Dòng nhật ký mà contract ghi lại khi có thay đổi.'},
  {key: 'completed', term: 'Completed', explain: 'Trạng thái dự án: đã hoàn thành.'},
  {key: 'creator', term: 'Creator', explain: 'Người tạo dự án; chỉ rút được tiền của milestone đã được duyệt.'},
  {key: 'activation-window', term: 'Hạn kích hoạt', explain: 'Khoảng 7 ngày sau hạn góp vốn để dự án đủ vốn được bắt đầu; quá hạn thì tiền được mở hoàn lại.'},
  {key: 'superseded', term: 'Đã được thay thế', explain: 'Contract cũ vẫn còn trên blockchain và vẫn đọc được, nhưng TrustLaunch đã chuyển sang bản mới sửa lỗi.'},
] as const satisfies readonly GlossaryEntry[];

export type GlossaryKey = (typeof glossary)[number]['key'];

const byKey: ReadonlyMap<string, GlossaryEntry> = new Map(glossary.map(entry => [entry.key, entry]));

export function glossaryEntry(key: GlossaryKey): GlossaryEntry {
  const entry = byKey.get(key);
  if (!entry) throw new Error(`Unknown glossary key: ${key}`);
  return entry;
}
