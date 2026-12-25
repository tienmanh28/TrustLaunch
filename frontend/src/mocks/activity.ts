import { ProjectActivityEvent } from '../types';
import {messages} from '../i18n';

const t = () => messages('core').activity;

export interface GlobalActivityItem extends ProjectActivityEvent {
  projectId: string;
  projectTitle: string;
}

export const MOCK_GLOBAL_ACTIVITIES: GlobalActivityItem[] = [
  {
    id: 'g-act-1',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    type: 'MILESTONE_SUBMITTED',
    get titleVi() {return t().proofSent;},
    get description() {return t().proofSentDescription;},
    get timestamp() {return t().proofSentTime;},
    txHash: '0x321a48ff980164c398df903728fce1829da49302194bcf93019da8214fa70392',
    actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-2',
    projectId: 'zk-id-vault',
    projectTitle: 'ZeroKnowledge Identity Vault',
    type: 'CONTRIBUTION_RECEIVED',
    get titleVi() {return t().backed;},
    get description() {return t().backedDescription;},
    get timestamp() {return t().backedTime;},
    txHash: '0x4910283019284019284910283019284019284910283019284019284910283019',
    actorAddress: '0x7B14028301928401928401928401928401928401',
    amountUSDC: 1200,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-3',
    projectId: 'aurora-gas-profiler',
    projectTitle: 'Aurora Layer 2 Gas Profiler',
    type: 'VOTE_CAST',
    get titleVi() {return t().voted;},
    get description() {return t().votedDescription;},
    get timestamp() {return t().votedTime;},
    txHash: '0x6618293019284019284019284019284019284019284019284019284019284019',
    actorAddress: '0x8a923849102830192840192840192840192831c2',
    amountUSDC: 800,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-4',
    projectId: 'peer-tutor-guild',
    projectTitle: 'Decentralized Peer Tutor Guild',
    type: 'REFUND_CLAIMED',
    get titleVi() {return t().refunded;},
    get description() {return t().refundedDescription;},
    get timestamp() {return t().refundedTime;},
    txHash: '0x8818293019284019284019284019284019284019284019284019284019284019',
    actorAddress: '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',
    amountUSDC: 240,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-5',
    projectId: 'desci-water-grid',
    projectTitle: 'DeSci Water Sensor Network',
    type: 'FUNDS_RELEASED',
    get titleVi() {return t().paid;},
    get description() {return t().paidDescription;},
    get timestamp() {return t().paidTime;},
    txHash: '0x4918230918230918230918230918230918230918230918230918230918230918',
    actorAddress: '0x7129038291029384019284019284019284019284',
    amountUSDC: 7500,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-6',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    type: 'PROJECT_CREATED',
    get titleVi() {return t().created;},
    get description() {return t().createdDescription;},
    get timestamp() {return t().createdTime;},
    txHash: '0x1840294719284019284910283019284019284910283019284019284910283019',
    actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    status: 'CONFIRMED'
  }
];
