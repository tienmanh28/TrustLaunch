// Static editorial summaries, checked 2026-10-12. These sources describe historical
// allegations/analysis, not current case outcomes. No runtime fetch or chain reads.
export const homepageCases = [
  {
    id: 'evolved-apes', name: 'Evolved Apes', category: 'NFT · Game', context: '2021 · Cáo trạng công bố năm 2024',
    title: 'Lời hứa làm game, nhưng không có sản phẩm',
    story: 'Evolved Apes được quảng bá là bộ sưu tập NFT, với lời hứa dùng tiền bán NFT để phát triển một trò chơi. Theo cáo trạng được DOJ công bố năm 2024, sau khi thu tiền, nhóm phát triển đã đóng website và giữ số tiền đó mà không làm trò chơi đã hứa.',
    lesson: 'Tiền đã được thu trước khi sản phẩm được chứng minh.',
    source: 'U.S. DOJ · Southern District of New York', sourceDate: '06/06/2024',
    sourceTitle: 'Three United Kingdom Nationals Charged In Connection With “Evolved Apes” NFT Scam',
    evidenceSummary: 'DOJ cho biết một cáo trạng đã được công bố, cáo buộc ba bị can quảng bá Evolved Apes bằng lời hứa phát triển trò chơi, sau đó đóng website và giữ số tiền thu được mà không phát triển trò chơi đã hứa.',
    legalContext: 'Đây là nội dung cáo buộc trong cáo trạng. DOJ nêu rõ các bị can được suy đoán vô tội trừ khi và cho đến khi được chứng minh có tội.',
    href: 'https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam',
    alternatives: [{
      source: 'U.S. DOJ · Bản cáo trạng PDF',
      title: 'U.S. v. Atcha et al. — Indictment',
      href: 'https://www.justice.gov/usao-sdny/media/1354696/dl',
    }],
  },
  {
    id: 'baller-ape-club', name: 'Baller Ape Club', category: 'NFT · Gọi vốn', context: 'Cáo trạng công bố năm 2022',
    title: 'Dự án biến mất sau đợt bán NFT',
    story: 'Baller Ape Club được giới thiệu là một dự án đầu tư NFT. Theo cáo trạng mà DOJ công bố, ngay sau ngày mở bán đầu tiên, nhóm bị cáo buộc đã chấm dứt dự án, xóa website và chiếm đoạt tiền của nhà đầu tư. DOJ cho biết số tiền thu được từ nhà đầu tư vào khoảng 2,6 triệu USD.',
    lesson: 'Người mua đã bỏ tiền, nhưng dự án không tiếp tục như kỳ vọng.',
    source: 'U.S. DOJ · Criminal Division', sourceDate: 'Công bố 30/06/2022',
    sourceTitle: 'United States v. Le Anh Tuan',
    evidenceSummary: 'Theo cáo trạng được DOJ tóm tắt, sau ngày bán NFT đầu tiên, Baller Ape Club bị cáo buộc đã kết thúc dự án, xóa website và lấy tiền của nhà đầu tư. DOJ cho biết khoảng 2,6 triệu USD đã được thu từ nhà đầu tư.',
    legalContext: 'Các nội dung này là cáo buộc trong cáo trạng, không phải kết luận kết tội. Trang DOJ nhắc lại nguyên tắc suy đoán vô tội.',
    href: 'https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan',
    alternatives: [{
      source: 'U.S. DOJ · Office of Public Affairs',
      title: 'Justice Department Announces Enforcement Action Charging Six Individuals with Cryptocurrency Fraud Offenses',
      href: 'https://www.justice.gov/archives/opa/pr/justice-department-announces-enforcement-action-charging-six-individuals-cryptocurrency-fraud',
    }],
  },
  {
    id: 'anubisdao', name: 'AnubisDAO', category: 'DeFi · Thanh khoản', context: '2021 · Phân tích blockchain',
    title: 'Gần 60 triệu USD, chỉ khoảng 20 giờ',
    story: 'Theo Chainalysis, AnubisDAO huy động gần 60 triệu USD gần như chỉ sau một đêm khi ra mắt tháng 10/2021. Khoảng 20 giờ sau, toàn bộ số vốn huy động rời khỏi quỹ thanh khoản, chuyển tới các địa chỉ mới.',
    lesson: 'Một lượng vốn lớn được cam kết khi thông tin kiểm chứng còn ít.',
    source: 'Chainalysis', sourceDate: '16/12/2021',
    sourceTitle: 'Crypto Scams: 2021 Rug Pulls Put Revenues Near All-Time High',
    evidenceSummary: 'Chainalysis mô tả AnubisDAO ra mắt ngày 28/10/2021, huy động gần 60 triệu USD gần như chỉ sau một đêm; khoảng 20 giờ sau, số vốn chủ yếu bằng wrapped Ether rời khỏi quỹ thanh khoản và được chuyển tới các địa chỉ khác.',
    legalContext: 'Đây là phân tích blockchain của Chainalysis. Nội dung này không tự xác định danh tính người chịu trách nhiệm và không phải phán quyết của tòa án.',
    href: 'https://www.chainalysis.com/blog/2021-crypto-scam-revenues/',
    alternatives: [],
  },
] as const;
