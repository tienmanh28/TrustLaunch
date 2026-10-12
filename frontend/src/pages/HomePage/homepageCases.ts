// Static editorial summaries, checked 2026-10-12. These sources describe historical
// allegations/analysis, not current case outcomes. No runtime fetch or chain reads.
export const homepageCases = [
  {
    id: 'evolved-apes', name: 'Evolved Apes', category: 'NFT · Game', context: '2021 · Cáo trạng công bố năm 2024',
    title: 'Lời hứa làm game, nhưng không có sản phẩm',
    story: 'Evolved Apes được quảng bá là bộ sưu tập NFT, với lời hứa dùng tiền bán NFT để phát triển một trò chơi. Theo cáo trạng được DOJ công bố năm 2024, sau khi thu tiền, nhóm phát triển đã đóng website và giữ số tiền đó mà không làm trò chơi đã hứa.',
    lesson: 'Tiền đã được thu trước khi sản phẩm được chứng minh.',
    source: 'U.S. DOJ', sourceDate: '06/06/2024',
    href: 'https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam',
  },
  {
    id: 'baller-ape-club', name: 'Baller Ape Club', category: 'NFT · Gọi vốn', context: 'Cáo trạng công bố năm 2022',
    title: 'Dự án biến mất sau đợt bán NFT',
    story: 'Baller Ape Club được giới thiệu là một dự án đầu tư NFT. Theo cáo trạng mà DOJ công bố, ngay sau ngày mở bán đầu tiên, nhóm bị cáo buộc đã chấm dứt dự án, xóa website và chiếm đoạt tiền của nhà đầu tư. DOJ cho biết số tiền thu được từ nhà đầu tư vào khoảng 2,6 triệu USD.',
    lesson: 'Người mua đã bỏ tiền, nhưng dự án không tiếp tục như kỳ vọng.',
    source: 'U.S. DOJ', sourceDate: 'Hồ sơ vụ án',
    href: 'https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan',
  },
  {
    id: 'anubisdao', name: 'AnubisDAO', category: 'DeFi · Thanh khoản', context: '2021 · Phân tích blockchain',
    title: 'Gần 60 triệu USD, chỉ khoảng 20 giờ',
    story: 'Theo Chainalysis, AnubisDAO huy động gần 60 triệu USD gần như chỉ sau một đêm khi ra mắt tháng 10/2021. Khoảng 20 giờ sau, toàn bộ số vốn huy động rời khỏi quỹ thanh khoản, chuyển tới các địa chỉ mới.',
    lesson: 'Một lượng vốn lớn được cam kết khi thông tin kiểm chứng còn ít.',
    source: 'Chainalysis', sourceDate: '16/12/2021',
    href: 'https://www.chainalysis.com/blog/2021-crypto-scam-revenues/',
  },
] as const;
