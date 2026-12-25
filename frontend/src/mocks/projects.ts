import { Project } from '../types';
import {messages} from '../i18n';

const t = () => messages('core').projects;

export const MOCK_PROJECTS: Project[] = [
  {
    id: 'opentrace',
    title: 'OpenTrace',
    get tagline() {return t().opentraceTagline;},
    get description() {return t().opentraceDescription;},
    get detailedOverview() {return t().opentraceOverview;},
    category: 'Mã nguồn mở',
    status: 'VOTING',
    founderAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    get founderName() {return t().opentraceFounder;},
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
        get title() {return t().opentraceStep1;},
        get description() {return t().opentraceStep1Description;},
        deadline: '2026-08-25',
        releasePercentage: 20,
        amountUSDC: 2000,
        status: 'RELEASED',
        releasedAt: '2026-08-28',
        releaseTxHash: '0x8f2d9c10427845f778a48ef432612a45d064cf449d0ea2b91866384a51e626e2',
        proof: {
          get summary() {return t().opentraceStep1Proof;},
          submittedAt: '2026-08-26',
          deliverables: [
            { label: 'GitHub Release v0.1.0', url: 'https://github.com/opentrace-protocol/core/releases/tag/v0.1.0' },
            { label: 'Test Report Codecov (98.4%)', url: 'https://github.com/opentrace-protocol/core/actions' },
            { label: '[Demo] Contract verification placeholder', url: '#demo-mode-no-explorer' }
          ],
          get notes() {return t().opentraceStep1Notes;}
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
        get title() {return t().opentraceStep2;},
        get description() {return t().opentraceStep2Description;},
        deadline: '2026-09-25',
        releasePercentage: 30,
        amountUSDC: 3000,
        status: 'VOTING',
        proof: {
          get summary() {return t().opentraceStep2Proof;},
          submittedAt: '2026-09-18',
          deliverables: [
            { get label() {return t().opentraceLiveDemo;}, url: 'https://demo.opentrace.network' },
            { label: 'npm Registry Package @opentrace/sdk', url: 'https://npmjs.com/package/@opentrace/sdk' },
            { get label() {return t().opentraceVideo;}, url: 'https://youtube.com' }
          ],
          get notes() {return t().opentraceStep2Notes;}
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
        get title() {return t().opentraceStep3;},
        get description() {return t().opentraceStep3Description;},
        deadline: '2026-11-15',
        releasePercentage: 50,
        amountUSDC: 5000,
        status: 'NOT_STARTED'
      }
    ],
    
    documents: [
      {
        id: 'doc-1',
        get title() {return t().opentraceSpec;},
        type: 'SPEC',
        fileSize: '2.4 MB PDF',
        updatedAt: '2026-08-15',
        url: '#'
      },
      {
        id: 'doc-2',
        get title() {return t().opentraceWhitepaper;},
        type: 'WHITEPAPER',
        fileSize: '4.8 MB PDF',
        updatedAt: '2026-08-01',
        url: '#'
      },
      {
        id: 'doc-3',
        get title() {return t().opentraceLegal;},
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
        get titleVi() {return t().opentraceProofSent;},
        get description() {return t().opentraceProofSentDescription;},
        timestamp: '18/09/2026 14:20',
        txHash: '0x321a48ff980164c398df903728fce1829da49302194bcf93019da8214fa70392',
        actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
        status: 'CONFIRMED'
      },
      {
        id: 'act-2',
        type: 'FUNDS_RELEASED',
        get titleVi() {return t().opentracePaid;},
        get description() {return t().opentracePaidDescription;},
        timestamp: '28/08/2026 09:15',
        txHash: '0x8f2d9c10427845f778a48ef432612a45d064cf449d0ea2b91866384a51e626e2',
        actorAddress: '0x8b32A292e921d7bC2b2E6DbDDe7F573427Edf827',
        amountUSDC: 2000,
        status: 'CONFIRMED'
      },
      {
        id: 'act-3',
        type: 'CONTRIBUTION_RECEIVED',
        get titleVi() {return t().opentraceBacked;},
        get description() {return t().opentraceBackedDescription;},
        timestamp: '15/08/2026 16:42',
        txHash: '0x9910ab38472910faecb937402947192840192849102830192840192849102830',
        actorAddress: '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',
        amountUSDC: 500,
        status: 'CONFIRMED'
      },
      {
        id: 'act-4',
        type: 'PROJECT_CREATED',
        get titleVi() {return t().opentraceCreated;},
        get description() {return t().opentraceCreatedDescription;},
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
    get tagline() {return t().waterTagline;},
    get description() {return t().waterDescription;},
    get detailedOverview() {return t().waterOverview;},
    category: 'DeSci & Môi trường',
    status: 'IN_PROGRESS',
    founderAddress: '0x4D207A583908F028cA48039E8817283928172901',
    get founderName() {return t().waterFounder;},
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
        get title() {return t().waterStep1;},
        get description() {return t().waterStep1Description;},
        deadline: '2026-08-30',
        releasePercentage: 30,
        amountUSDC: 7500,
        status: 'RELEASED',
        releasedAt: '2026-09-02',
        releaseTxHash: '0x4918230918230918230918230918230918230918230918230918230918230918',
        proof: {
          get summary() {return t().waterStep1Proof;},
          submittedAt: '2026-08-29',
          deliverables: [
            { get label() {return t().waterIp68;}, url: 'https://desci-water.org/docs/ip68.pdf' },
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
        get title() {return t().waterStep2;},
        get description() {return t().waterStep2Description;},
        deadline: '2026-10-30',
        releasePercentage: 40,
        amountUSDC: 10000,
        status: 'IN_PROGRESS'
      },
      {
        id: 'water-ms-3',
        order: 3,
        get title() {return t().waterStep3;},
        get description() {return t().waterStep3Description;},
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
    get tagline() {return t().zkTagline;},
    get description() {return t().zkDescription;},
    get detailedOverview() {return t().zkOverview;},
    category: 'Bảo mật & Quyền riêng tư',
    status: 'FUNDING',
    founderAddress: '0x9918239102830192840192840192840192840192',
    get founderName() {return t().zkFounder;},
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
        get title() {return t().zkStep1;},
        get description() {return t().zkStep1Description;},
        deadline: '2026-11-20',
        releasePercentage: 35,
        amountUSDC: 14000,
        status: 'NOT_STARTED'
      },
      {
        id: 'zk-ms-2',
        order: 2,
        get title() {return t().zkStep2;},
        get description() {return t().zkStep2Description;},
        deadline: '2027-01-15',
        releasePercentage: 40,
        amountUSDC: 16000,
        status: 'NOT_STARTED'
      },
      {
        id: 'zk-ms-3',
        order: 3,
        get title() {return t().zkStep3;},
        get description() {return t().zkStep3Description;},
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
    get tagline() {return t().auroraTagline;},
    get description() {return t().auroraDescription;},
    get detailedOverview() {return t().auroraOverview;},
    category: 'Công cụ lập trình',
    status: 'VOTING',
    founderAddress: '0x1290384019284019284019284019284019284019',
    get founderName() {return t().auroraFounder;},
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
        get title() {return t().auroraStep1;},
        get description() {return t().auroraStep1Description;},
        deadline: '2026-08-30',
        releasePercentage: 40,
        amountUSDC: 4800,
        status: 'RELEASED',
        releasedAt: '2026-09-01',
        releaseTxHash: '0x7182309182309182309182309182309182309182309182309182309182309182',
        proof: {
          get summary() {return t().auroraStep1Proof;},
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
        get title() {return t().auroraStep2;},
        get description() {return t().auroraStep2Description;},
        deadline: '2026-09-30',
        releasePercentage: 60,
        amountUSDC: 7200,
        status: 'VOTING',
        proof: {
          get summary() {return t().auroraStep2Proof;},
          submittedAt: '2026-09-19',
          deliverables: [
            { label: 'VS Code Marketplace Link (Preview)', url: 'https://marketplace.visualstudio.com' },
            { get label() {return t().auroraGuide;}, url: 'https://aurora-profiler.dev/vsix' }
          ],
          get notes() {return t().auroraStep2Notes;}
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
    get tagline() {return t().tutorTagline;},
    get description() {return t().tutorDescription;},
    get detailedOverview() {return t().tutorOverview;},
    category: 'Giáo dục & Xã hội',
    status: 'TERMINATED',
    founderAddress: '0x7718293019284019284019284019284019284019',
    get founderName() {return t().tutorFounder;},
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
        get title() {return t().tutorStep1;},
        get description() {return t().tutorStep1Description;},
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
        get title() {return t().tutorStep2;},
        get description() {return t().tutorStep2Description;},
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
    get tagline() {return t().ecoTagline;},
    get description() {return t().ecoDescription;},
    get detailedOverview() {return t().ecoOverview;},
    category: 'DeSci & Môi trường',
    status: 'COMPLETED',
    founderAddress: '0x8819203918230918230918230918230918230919',
    get founderName() {return t().ecoFounder;},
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
        get title() {return t().ecoStep1;},
        get description() {return t().ecoStep1Description;},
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
        get title() {return t().ecoStep2;},
        get description() {return t().ecoStep2Description;},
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
        get title() {return t().ecoStep3;},
        get description() {return t().ecoStep3Description;},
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
