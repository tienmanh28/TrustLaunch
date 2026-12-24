import { Project } from '../types';

export const MOCK_PROJECTS: Project[] = [
  {
    id: 'opentrace',
    title: 'OpenTrace',
    tagline: 'Giao thức kiểm toán minh bạch và truy xuất nguồn gốc chuỗi cung ứng mã nguồn mở.',
    description: 'Nền tảng mã nguồn mở giúp các hợp tác xã sản xuất ghi nhận và xác thực chứng nhận sinh thái on-chain, ngăn ngừa gian lận nguồn gốc thực phẩm.',
    detailedOverview: `OpenTrace là một bộ công cụ mã nguồn mở hoàn chỉnh cho phép truy xuất nguồn gốc từ nông trại đến kệ hàng. 
Dự án sử dụng cơ chế zero-knowledge proofs để bảo vệ bí mật kinh doanh của nông hộ trong khi vẫn cung cấp bằng chứng bất biến về nguồn gốc canh tác hữu cơ.
Khoản vốn huy động được quản lý trực tiếp bằng smart contract escrow trên mạng Sepolia testnet và giải ngân dựa trên 3 cột mốc kiểm toán cộng đồng khắt khe.`,
    category: 'Mã nguồn mở',
    status: 'VOTING',
    founderAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    founderName: 'Lê Minh Khang & OpenTrace Labs',
    contractAddress: '0x8b32A292e921d7bC2b2E6DbDDe7F573427Edf827',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://opentrace-demo.network',
    githubUrl: 'https://github.com/opentrace-protocol/core',
    
    fundingGoalUSDC: 10000,
    totalRaisedUSDC: 7200,
    totalReleasedUSDC: 2000,
    escrowBalanceUSDC: 5200,
    contributorsCount: 48,
    minContributionUSDC: 50,
    maxContributionUSDC: 2000,
    startDate: '2026-08-01',
    endDate: '2026-10-15',
    daysRemaining: 23,
    userContributionUSDC: 500, // Current simulated user contributed 500
    userRefundableUSDC: 0,
    
    milestones: [
      {
        id: 'ms-1',
        order: 1,
        title: 'Cột mốc 1: Đặc tả kiến trúc core & Smart Contract Escrow Prototype',
        description: 'Phát hành tài liệu đặc tả kỹ thuật RFC-1, hoàn thành prototype smart contract trên Sepolia testnet và kiểm tra unit test độ bao phủ 98%.',
        deadline: '2026-08-25',
        releasePercentage: 20,
        amountUSDC: 2000,
        status: 'RELEASED',
        releasedAt: '2026-08-28',
        releaseTxHash: '0x8f2d9c10427845f778a48ef432612a45d064cf449d0ea2b91866384a51e626e2',
        proof: {
          summary: 'Mã nguồn module core v0.1 đã được đẩy lên GitHub và hợp đồng đã được xác thực mã nguồn trên Sepolia Etherscan.',
          submittedAt: '2026-08-26',
          deliverables: [
            { label: 'GitHub Release v0.1.0', url: 'https://github.com/opentrace-protocol/core/releases/tag/v0.1.0' },
            { label: 'Test Report Codecov (98.4%)', url: 'https://github.com/opentrace-protocol/core/actions' },
            { label: '[Demo] Contract verification placeholder', url: '#demo-mode-no-explorer' }
          ],
          notes: 'Đã hoàn thành đúng hạn 1 ngày trước thời gian dự kiến.'
        },
        voting: {
          votesFor: 6800,
          votesAgainst: 400,
          totalVoters: 44,
          quorumPercentage: 94.4,
          endsAt: '2026-08-28'
        }
      },
      {
        id: 'ms-2',
        order: 2,
        title: 'Cột mốc 2: Giao diện Web3 Client & SDK Truy xuất Nguồn gốc Thực địa',
        description: 'Tích hợp thư viện web3.js và mobile SDK cho phép người quét mã QR xác thực chứng chỉ nông nghiệp không cần trả phí gas.',
        deadline: '2026-09-25',
        releasePercentage: 30,
        amountUSDC: 3000,
        status: 'VOTING',
        proof: {
          summary: 'Đã deploy bản preview Web3 Client tại testnet và release SDK npm package @opentrace/sdk v0.2.0-rc1.',
          submittedAt: '2026-09-18',
          deliverables: [
            { label: 'Bản thử nghiệm Live Web Demo', url: 'https://demo.opentrace.network' },
            { label: 'npm Registry Package @opentrace/sdk', url: 'https://npmjs.com/package/@opentrace/sdk' },
            { label: 'Video Demo quét mã nông sản thực địa', url: 'https://youtube.com' }
          ],
          notes: 'Mời cộng đồng người góp vốn kiểm tra giao diện và bỏ phiếu thông qua hoặc từ chối giải ngân 3,000 Mock USDC.'
        },
        voting: {
          votesFor: 5100,
          votesAgainst: 600,
          totalVoters: 38,
          quorumPercentage: 79.1,
          endsAt: '2026-09-26',
          userVoted: undefined
        }
      },
      {
        id: 'ms-3',
        order: 3,
        title: 'Cột mốc 3: Báo cáo Kiểm toán Bảo mật Độc lập & Triển khai Mainnet',
        description: 'Hoàn thành báo cáo kiểm toán bảo mật smart contract từ đơn vị kiểm toán bên thứ 3 và triển khai hệ thống tài liệu hướng dẫn vận hành.',
        deadline: '2026-11-15',
        releasePercentage: 50,
        amountUSDC: 5000,
        status: 'NOT_STARTED'
      }
    ],
    
    documents: [
      {
        id: 'doc-1',
        title: 'Tài liệu Kỹ thuật RFC-1 OpenTrace Protocol',
        type: 'SPEC',
        fileSize: '2.4 MB PDF',
        updatedAt: '2026-08-15',
        url: '#'
      },
      {
        id: 'doc-2',
        title: 'Whitepaper & Tokenomics Cơ chế Ký quỹ Escrow',
        type: 'WHITEPAPER',
        fileSize: '4.8 MB PDF',
        updatedAt: '2026-08-01',
        url: '#'
      },
      {
        id: 'doc-3',
        title: 'Cam kết Pháp lý Hợp tác xã & Nông hộ Thử nghiệm',
        type: 'LEGAL',
        fileSize: '1.2 MB PDF',
        updatedAt: '2026-07-28',
        url: '#'
      }
    ],

    activities: [
      {
        id: 'act-1',
        type: 'MILESTONE_SUBMITTED',
        titleVi: 'Founder nộp bằng chứng Cột mốc 2',
        description: 'Lê Minh Khang đã nộp bản nghiệm thu Web3 Client & SDK để mở biểu quyết giải ngân 3,000 Mock USDC.',
        timestamp: '18/09/2026 14:20',
        txHash: '0x321a48ff980164c398df903728fce1829da49302194bcf93019da8214fa70392',
        actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
        status: 'CONFIRMED'
      },
      {
        id: 'act-2',
        type: 'FUNDS_RELEASED',
        titleVi: 'Giải ngân 2,000 Mock USDC cho Cột mốc 1',
        description: 'Smart contract đã giải ngân 2,000 Mock USDC sau khi 94.4% phiếu bầu biểu quyết đồng thuận.',
        timestamp: '28/08/2026 09:15',
        txHash: '0x8f2d9c10427845f778a48ef432612a45d064cf449d0ea2b91866384a51e626e2',
        actorAddress: '0x8b32A292e921d7bC2b2E6DbDDe7F573427Edf827',
        amountUSDC: 2000,
        status: 'CONFIRMED'
      },
      {
        id: 'act-3',
        type: 'CONTRIBUTION_RECEIVED',
        titleVi: 'Góp vốn mới: 500 Mock USDC',
        description: 'Ví demo 0x19D4...20A7 đã đóng góp 500 Mock USDC vào quỹ ký quỹ escrow.',
        timestamp: '15/08/2026 16:42',
        txHash: '0x9910ab38472910faecb937402947192840192849102830192840192849102830',
        actorAddress: '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',
        amountUSDC: 500,
        status: 'CONFIRMED'
      },
      {
        id: 'act-4',
        type: 'PROJECT_CREATED',
        titleVi: 'Chiến dịch OpenTrace được tạo',
        description: 'Khởi tạo thành công chiến dịch gọi vốn với mục tiêu 10,000 Mock USDC chia thành 3 cột mốc.',
        timestamp: '01/08/2026 10:00',
        txHash: '0x1840294719284019284910283019284019284910283019284019284910283019',
        actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
        status: 'CONFIRMED'
      }
    ]
  },
  
  {
    id: 'desci-water-grid',
    title: 'DeSci Water Sensor Network',
    tagline: 'Mạng lưới cảm biến đo lường ô nhiễm nguồn nước sông ngòi phi tập trung.',
    description: 'Thiết bị cảm biến IoT mã nguồn mở giá rẻ gắn dọc lưu vực sông, ghi nhận chỉ số TDS, pH, kim loại nặng tự động lên blockchain chống làm sai lệch số liệu quan trắc.',
    detailedOverview: `Dự án cung cấp thiết bị đo lường nước mở dành cho các cộng đồng dân cư sinh sống ven các khu công nghiệp. Dữ liệu chất lượng nước được truyền tải theo chuẩn LoRaWAN và lưu trữ hash dữ liệu trên testnet để đối chiếu độc lập.`,
    category: 'DeSci & Môi trường',
    status: 'IN_PROGRESS',
    founderAddress: '0x4D207A583908F028cA48039E8817283928172901',
    founderName: 'Dr. Hoàng Thùy Linh & EcoSensors',
    contractAddress: '0x7129038291029384019284019284019284019284',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://desci-water.org',
    githubUrl: 'https://github.com/ecosensors/water-grid',
    
    fundingGoalUSDC: 25000,
    totalRaisedUSDC: 25000,
    totalReleasedUSDC: 7500,
    escrowBalanceUSDC: 17500,
    contributorsCount: 112,
    minContributionUSDC: 100,
    maxContributionUSDC: 5000,
    startDate: '2026-07-10',
    endDate: '2026-08-20',
    daysRemaining: 0,
    userContributionUSDC: 1000,
    userRefundableUSDC: 0,
    
    milestones: [
      {
        id: 'water-ms-1',
        order: 1,
        title: 'Cột mốc 1: Sản xuất 50 bộ bo mạch cảm biến mẫu (PCB Rev 1.2)',
        description: 'Gia công và đóng gói 50 thiết bị cảm biến môi trường đo đạt chuẩn IP68 chống nước mặn.',
        deadline: '2026-08-30',
        releasePercentage: 30,
        amountUSDC: 7500,
        status: 'RELEASED',
        releasedAt: '2026-09-02',
        releaseTxHash: '0x4918230918230918230918230918230918230918230918230918230918230918',
        proof: {
          summary: 'Hoàn thành 50 bo mạch thử nghiệm, video test buồng ngâm nước áp lực 3 bar.',
          submittedAt: '2026-08-29',
          deliverables: [
            { label: 'Biên bản kiểm định vật lý IP68', url: 'https://desci-water.org/docs/ip68.pdf' },
            { label: 'GitHub Hardware Schematics Gerber Files', url: 'https://github.com/ecosensors/hardware' }
          ]
        },
        voting: {
          votesFor: 23400,
          votesAgainst: 800,
          totalVoters: 98,
          quorumPercentage: 96.8,
          endsAt: '2026-09-01'
        }
      },
      {
        id: 'water-ms-2',
        order: 2,
        title: 'Cột mốc 2: Thử nghiệm thực địa tại 5 điểm ô nhiễm lưu vực sông Đồng Nai',
        description: 'Lắp đặt các trạm đo và truyền dữ liệu thời gian thực lên bản đồ GIS công cộng liên tục 30 ngày.',
        deadline: '2026-10-30',
        releasePercentage: 40,
        amountUSDC: 10000,
        status: 'IN_PROGRESS'
      },
      {
        id: 'water-ms-3',
        order: 3,
        title: 'Cột mốc 3: Hoàn thiện Dashboard cảnh báo sớm cộng đồng và API mở',
        description: 'Xây dựng website dữ liệu mở và hệ thống bot gửi thông báo qua Telegram khi chỉ số vượt ngưỡng an toàn.',
        deadline: '2026-12-15',
        releasePercentage: 30,
        amountUSDC: 7500,
        status: 'NOT_STARTED'
      }
    ],
    documents: [],
    activities: []
  },

  {
    id: 'zk-id-vault',
    title: 'ZeroKnowledge Identity Vault',
    tagline: 'Ví danh tính tự chủ phân tán (SSI) với Zero-Knowledge Proofs.',
    description: 'Công cụ bảo mật cho phép người dùng chứng minh độ tuổi (>18) hoặc quyền công dân mà không cần để lộ tên, số thẻ căn cước hay địa chỉ cư trú.',
    detailedOverview: `ZK Identity Vault hướng tới việc xóa bỏ nguy cơ lộ lọt dữ liệu cá nhân khi xác minh danh tính số. 
Bằng việc ứng dụng thuật toán zk-SNARKs trên mạch Circom, người dùng toàn quyền kiểm soát dữ liệu của chính mình trong thiết bị local.`,
    category: 'Bảo mật & Quyền riêng tư',
    status: 'FUNDING',
    founderAddress: '0x9918239102830192840192840192840192840192',
    founderName: 'Vũ Quốc Bảo & Cryptography Collective',
    contractAddress: '0x4019284019284019284019284019284019284019',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://zkvault.privacy',
    githubUrl: 'https://github.com/zkvault/circuits',
    
    fundingGoalUSDC: 40000,
    totalRaisedUSDC: 18400,
    totalReleasedUSDC: 0,
    escrowBalanceUSDC: 18400,
    contributorsCount: 65,
    minContributionUSDC: 50,
    maxContributionUSDC: 5000,
    startDate: '2026-09-01',
    endDate: '2026-10-30',
    daysRemaining: 38,
    userContributionUSDC: 0,
    userRefundableUSDC: 0,
    
    milestones: [
      {
        id: 'zk-ms-1',
        order: 1,
        title: 'Cột mốc 1: Biên dịch mạch ZK Proofs (Circom) & Benchmark hiệu năng',
        description: 'Phát triển circuit kiểm tra độ tuổi và hash chứng chỉ định danh dưới 400ms trên trình duyệt web.',
        deadline: '2026-11-20',
        releasePercentage: 35,
        amountUSDC: 14000,
        status: 'NOT_STARTED'
      },
      {
        id: 'zk-ms-2',
        order: 2,
        title: 'Cột mốc 2: Ứng dụng di động iOS/Android mã nguồn mở',
        description: 'Xây dựng ứng dụng lưu trữ khóa cục bộ trong Secure Enclave của điện thoại.',
        deadline: '2027-01-15',
        releasePercentage: 40,
        amountUSDC: 16000,
        status: 'NOT_STARTED'
      },
      {
        id: 'zk-ms-3',
        order: 3,
        title: 'Cột mốc 3: SDK tích hợp cho các sàn giao dịch & dApp Web3',
        description: 'Cung cấp plugin đăng nhập 1-click không lưu trữ cookie theo chuẩn OAuth3.',
        deadline: '2027-03-01',
        releasePercentage: 25,
        amountUSDC: 10000,
        status: 'NOT_STARTED'
      }
    ],
    documents: [],
    activities: []
  },

  {
    id: 'aurora-gas-profiler',
    title: 'Aurora Layer 2 Gas Profiler',
    tagline: 'Phân tích và tối ưu hóa chi phí opcode smart contract chuẩn xác.',
    description: 'Trình biên dịch và plugin VS Code giúp lập trình viên phát hiện các hàm tiêu tốn gas bất thường trong Solidity và Yul theo thời gian thực.',
    detailedOverview: `Công cụ phát hiện chính xác dòng code gây lãng phí bộ nhớ storage trong hợp đồng thông minh. Đã có hơn 300 nhà phát triển testnet sử dụng bản alpha.`,
    category: 'Công cụ lập trình',
    status: 'VOTING',
    founderAddress: '0x1290384019284019284019284019284019284019',
    founderName: 'Trần Đăng Khoa & DevTools Guild',
    contractAddress: '0x5019284019284019284019284019284019284019',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://aurora-profiler.dev',
    githubUrl: 'https://github.com/aurora-devtools/profiler',
    
    fundingGoalUSDC: 12000,
    totalRaisedUSDC: 12000,
    totalReleasedUSDC: 4800,
    escrowBalanceUSDC: 7200,
    contributorsCount: 39,
    minContributionUSDC: 20,
    maxContributionUSDC: 1500,
    startDate: '2026-07-01',
    endDate: '2026-08-15',
    daysRemaining: 0,
    userContributionUSDC: 300,
    userRefundableUSDC: 0,
    
    milestones: [
      {
        id: 'aurora-ms-1',
        order: 1,
        title: 'Cột mốc 1: CLI Gas Estimator hỗ trợ Foundry và Hardhat',
        description: 'Hoàn thành công cụ chạy terminal so sánh mức tiêu hao gas giữa các lần commit git.',
        deadline: '2026-08-30',
        releasePercentage: 40,
        amountUSDC: 4800,
        status: 'RELEASED',
        releasedAt: '2026-09-01',
        releaseTxHash: '0x7182309182309182309182309182309182309182309182309182309182309182',
        proof: {
          summary: 'Đã xuất bản gói npm aurora-gas-cli đạt hơn 1,200 lượt tải demo trên testnet.',
          submittedAt: '2026-08-28',
          deliverables: [
            { label: 'npm package aurora-gas-cli', url: 'https://npmjs.com' },
            { label: 'Foundry Integration Guide', url: 'https://aurora-profiler.dev/docs' }
          ]
        },
        voting: {
          votesFor: 11400,
          votesAgainst: 300,
          totalVoters: 34,
          quorumPercentage: 97.4,
          endsAt: '2026-08-31'
        }
      },
      {
        id: 'aurora-ms-2',
        order: 2,
        title: 'Cột mốc 2: VS Code Extension với Heatmap Gas thời gian thực',
        description: 'Tô màu các dòng mã đỏ/vàng/xanh tương ứng với chi phí gas opcode ngay trong trình soạn thảo mã nguồn.',
        deadline: '2026-09-30',
        releasePercentage: 60,
        amountUSDC: 7200,
        status: 'VOTING',
        proof: {
          summary: 'Đã hoàn thành extension trên Visual Studio Marketplace bản private review.',
          submittedAt: '2026-09-19',
          deliverables: [
            { label: 'VS Code Marketplace Link (Preview)', url: 'https://marketplace.visualstudio.com' },
            { label: 'Hướng dẫn cài đặt file .vsix', url: 'https://aurora-profiler.dev/vsix' }
          ],
          notes: 'Đang mở biểu quyết nghiệm thu để giải ngân 7,200 Mock USDC.'
        },
        voting: {
          votesFor: 8900,
          votesAgainst: 1200,
          totalVoters: 29,
          quorumPercentage: 84.1,
          endsAt: '2026-09-25'
        }
      }
    ],
    documents: [],
    activities: []
  },

  {
    id: 'peer-tutor-guild',
    title: 'Decentralized Peer Tutor Guild',
    tagline: 'Nền tảng kết nối gia sư sinh viên qua hợp đồng thông minh vi mô.',
    description: 'Dự án hướng đến việc hỗ trợ dạy kèm trực tuyến giá rẻ giữa sinh viên các trường đại học với cơ chế đánh giá tín nhiệm on-chain.',
    detailedOverview: `Dự án gặp trở ngại pháp lý về giấy phép giáo dục trực tuyến và đội ngũ sáng lập đã biểu quyết đồng thuận chấm dứt dự án sớm.
Toàn bộ số tiền còn lại trong hợp đồng ký quỹ escrow (4,800 Mock USDC) đã được mở khóa để các nhà tài trợ nhận lại tiền hoàn trả (refund) theo tỷ lệ đóng góp.`,
    category: 'Giáo dục & Xã hội',
    status: 'TERMINATED',
    founderAddress: '0x7718293019284019284019284019284019284019',
    founderName: 'Nguyễn Văn Hùng & EduGuild',
    contractAddress: '0x6019284019284019284019284019284019284019',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://peertutor.network',
    githubUrl: 'https://github.com/eduguild/core',
    
    fundingGoalUSDC: 8000,
    totalRaisedUSDC: 8000,
    totalReleasedUSDC: 3200,
    escrowBalanceUSDC: 4800,
    contributorsCount: 42,
    minContributionUSDC: 20,
    maxContributionUSDC: 1000,
    startDate: '2026-05-01',
    endDate: '2026-06-15',
    daysRemaining: 0,
    userContributionUSDC: 400,
    userRefundableUSDC: 240, // 60% remaining refundable = 240 USDC
    
    milestones: [
      {
        id: 'tutor-ms-1',
        order: 1,
        title: 'Cột mốc 1: Khảo sát 1.000 sinh viên & thiết kế hệ thống xếp hạng uy tín',
        description: 'Báo cáo nghiên cứu nhu cầu học kèm và thuật toán chấm điểm tín nhiệm phi tập trung.',
        deadline: '2026-06-30',
        releasePercentage: 40,
        amountUSDC: 3200,
        status: 'RELEASED',
        releasedAt: '2026-07-05',
        releaseTxHash: '0x3819203918230918230918230918230918230918230918230918230918230918'
      },
      {
        id: 'tutor-ms-2',
        order: 2,
        title: 'Cột mốc 2: Phòng học trực tuyến tích hợp video WebRTC mã hóa',
        description: 'Xây dựng module phòng học âm thanh & bảng vẽ tương tác.',
        deadline: '2026-08-30',
        releasePercentage: 60,
        amountUSDC: 4800,
        status: 'REJECTED'
      }
    ],
    documents: [],
    activities: []
  },

  {
    id: 'ecochain-regenerative',
    title: 'EcoChain Regenerative Agriculture',
    tagline: 'Ghi nhận và giao dịch tín chỉ đa dạng sinh học cho nông nghiệp tái sinh.',
    description: 'Giao thức xác thực phương pháp canh tác giữ carbon trong đất, giúp người nông dân nhận thêm thu nhập từ các quỹ phát triển xanh toàn cầu.',
    detailedOverview: `Chiến dịch đã hoàn thành xuất sắc 100% tất cả 3 cột mốc cam kết. Toàn bộ 15,000 Mock USDC đã được giải ngân minh bạch qua các vòng biểu quyết cộng đồng với tỷ lệ đồng thuận trên 95%.`,
    category: 'DeSci & Môi trường',
    status: 'COMPLETED',
    founderAddress: '0x8819203918230918230918230918230918230919',
    founderName: 'Phạm Minh Trang & GreenEarth Initiative',
    contractAddress: '0x3019284019284019284019284019284019284019',
    network: 'Sepolia',
    bannerUrl: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=1200&q=80',
    logoUrl: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=200&q=80',
    websiteUrl: 'https://ecochain.soil',
    githubUrl: 'https://github.com/ecochain-soil/contracts',
    
    fundingGoalUSDC: 15000,
    totalRaisedUSDC: 15000,
    totalReleasedUSDC: 15000,
    escrowBalanceUSDC: 0,
    contributorsCount: 88,
    minContributionUSDC: 50,
    maxContributionUSDC: 3000,
    startDate: '2026-04-01',
    endDate: '2026-05-15',
    daysRemaining: 0,
    userContributionUSDC: 600,
    userRefundableUSDC: 0,
    
    milestones: [
      {
        id: 'eco-ms-1',
        order: 1,
        title: 'Cột mốc 1: Thu thập 500 mẫu đất và phân tích hàm lượng hữu cơ (SOC)',
        description: 'Kiểm nghiệm tại phòng thí nghiệm Viện Khoa học Nông nghiệp.',
        deadline: '2026-06-01',
        releasePercentage: 30,
        amountUSDC: 4500,
        status: 'RELEASED',
        releasedAt: '2026-06-05',
        releaseTxHash: '0x1928301928301928301928301928301928301928301928301928301928301928'
      },
      {
        id: 'eco-ms-2',
        order: 2,
        title: 'Cột mốc 2: Thuật toán AI tính toán lượng carbon cô lập từ dữ liệu vệ tinh',
        description: 'Kết hợp ảnh vệ tinh Sentinel-2 với dữ liệu đo thực địa.',
        deadline: '2026-07-15',
        releasePercentage: 35,
        amountUSDC: 5250,
        status: 'RELEASED',
        releasedAt: '2026-07-20',
        releaseTxHash: '0x2928301928301928301928301928301928301928301928301928301928301928'
      },
      {
        id: 'eco-ms-3',
        order: 3,
        title: 'Cột mốc 3: Phát hành 10,000 chứng chỉ tín chỉ thử nghiệm (Mock Carbon Credit)',
        description: 'Mint chứng chỉ dạng ERC-1155 và kiểm nghiệm hợp đồng trên Sepolia.',
        deadline: '2026-08-30',
        releasePercentage: 35,
        amountUSDC: 5250,
        status: 'RELEASED',
        releasedAt: '2026-09-05',
        releaseTxHash: '0x3928301928301928301928301928301928301928301928301928301928301928'
      }
    ],
    documents: [],
    activities: []
  }
];
