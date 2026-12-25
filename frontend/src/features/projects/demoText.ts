import type {Milestone, Project, ProjectActivityEvent, ProjectCategory, UserRefundRecord, UserVoteRecord} from '../../types';
import {getLocale, messages} from '../../i18n';
import {MOCK_PROJECTS} from '../../mocks/projects';
import {MOCK_USER_REFUNDS} from '../../mocks/user';
import {MOCK_GLOBAL_ACTIVITIES, type GlobalActivityItem} from '../../mocks/activity';

/**
 * Demo records keep the language they were saved in. These functions give the same records with the texts the app
 * itself wrote in the language in use. They never change what is stored, a number, a date, a hash or typed text.
 */
const t = () => messages('core').projectContext;

const CATEGORY_KEYS = {
  'Mã nguồn mở': 'openSource',
  'DeSci & Môi trường': 'desci',
  'Bảo mật & Quyền riêng tư': 'privacy',
  'Công cụ lập trình': 'devTools',
  'Giáo dục & Xã hội': 'education',
  'Cơ sở hạ tầng Web3': 'infrastructure',
} as const satisfies Record<ProjectCategory, string>;
/** The stored category is a code used for filtering and validation. This is what a visitor reads. */
export const categoryLabel = (category: ProjectCategory): string => messages('core').demoLabels[CATEGORY_KEYS[category]];

/** The address too: a project created with the same title gets the same id. */
const builtIn = (project: Project | undefined) => project
  && MOCK_PROJECTS.find(mock => mock.id === project.id && mock.contractAddress === project.contractAddress);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "18/09/2026 14:20" and "14:20:05 18/9/2026" are stored day first. English reads "18 Sep 2026, 14:20". */
function demoTime(stored: string): string {
  if (getLocale() === 'vi') return stored;
  const [date] = stored.match(/\d{1,2}\/\d{1,2}\/\d{4}/) ?? [], [time] = stored.match(/\d{1,2}:\d{2}/) ?? [];
  if (!date || !time) return stored;
  const [day, month, year] = date.split('/').map(Number);
  return MONTHS[month - 1] ? `${day} ${MONTHS[month - 1]} ${year}, ${time}` : stored;
}

/** Records the app made carry the time in milliseconds as their number; built-in ones count 1, 2, 3. */
const madeByApp = (id: string) => /^(act|g)-\d{10,}$/.test(id);

function projectActivity(item: ProjectActivityEvent, project: Project, mock?: Project): ProjectActivityEvent {
  if (madeByApp(item.id) && item.type === 'CONTRIBUTION_RECEIVED') return {...item, titleVi: t().contributed(item.amountUSDC),
    description: t().contributedDescription(item.actorAddress.slice(0, 6), item.actorAddress.slice(-4), item.amountUSDC), timestamp: t().justNow};
  if (madeByApp(item.id) && item.type === 'PROJECT_CREATED') return {...item, titleVi: t().created,
    description: t().createdDescription(project.fundingGoalUSDC), timestamp: t().justNow};
  const own = mock?.activities.find(entry => entry.id === item.id && entry.txHash === item.txHash);
  return own ? {...item, titleVi: own.titleVi, description: own.description, timestamp: demoTime(own.timestamp)} : item;
}

function milestoneText(milestone: Milestone, mock?: Milestone): Milestone {
  if (!mock) return milestone;
  const {proof} = milestone, own = mock.proof;
  // Evidence that was sent in again is typed text and stays as typed.
  const sameProof = proof && own && proof.submittedAt === own.submittedAt && proof.deliverables.length === own.deliverables.length
    && proof.deliverables.every((item, index) => item.url === own.deliverables[index].url);
  return {...milestone, title: mock.title, description: mock.description,
    ...(sameProof ? {proof: {...proof, summary: own.summary, ...(own.notes === undefined ? {} : {notes: own.notes}),
      deliverables: proof.deliverables.map((item, index) => ({...item, label: own.deliverables[index].label}))}} : {})};
}

export const localizedProjects = (projects: Project[]): Project[] => projects.map(project => {
  const mock = builtIn(project);
  const activities = project.activities.map(item => projectActivity(item, project, mock));
  if (!mock) return {...project, activities};
  return {...project, activities, tagline: mock.tagline, description: mock.description, detailedOverview: mock.detailedOverview, founderName: mock.founderName,
    milestones: project.milestones.map(item => milestoneText(item, mock.milestones.find(entry => entry.id === item.id))),
    documents: project.documents.map(item => ({...item, title: mock.documents.find(entry => entry.id === item.id)?.title ?? item.title}))};
});

const milestoneOf = (projects: Project[], projectId: string, milestoneId: string) =>
  builtIn(projects.find(project => project.id === projectId))?.milestones.find(milestone => milestone.id === milestoneId);

export const localizedVotes = (votes: UserVoteRecord[], projects: Project[]): UserVoteRecord[] => votes.map(vote => ({...vote,
  milestoneTitle: milestoneOf(projects, vote.projectId, vote.milestoneId)?.title ?? vote.milestoneTitle, timestamp: demoTime(vote.timestamp)}));

/** New refunds go in front, so the built-in one is the last of its contract. The reason of the others holds typed text. */
export const localizedRefunds = (refunds: UserRefundRecord[]): UserRefundRecord[] => refunds.map((refund, index) => {
  const own = MOCK_USER_REFUNDS.find(mock => mock.projectId === refund.projectId && mock.contractAddress === refund.contractAddress
    && mock.eligibleRefundUSDC === refund.eligibleRefundUSDC);
  return own && !refunds.slice(index + 1).some(later => later.contractAddress === refund.contractAddress) ? {...refund, reason: own.reason} : refund;
});

export const localizedActivities = (items: GlobalActivityItem[], projects: Project[], votes: UserVoteRecord[]): GlobalActivityItem[] => items.map(item => {
  if (!madeByApp(item.id)) {
    const own = MOCK_GLOBAL_ACTIVITIES.find(mock => mock.id === item.id && mock.txHash === item.txHash);
    return own ? {...item, titleVi: own.titleVi, description: own.description, timestamp: own.timestamp} : item;
  }
  const timestamp = t().justNow;
  switch (item.type) {
    case 'CONTRIBUTION_RECEIVED': return {...item, timestamp, titleVi: t().contributedGlobal, description: t().contributedGlobalDescription(item.amountUSDC)};
    case 'FUNDS_RELEASED': return {...item, timestamp, titleVi: t().paidOut, description: t().paidOutDescription};
    case 'REFUND_CLAIMED': return {...item, timestamp, projectTitle: t().project, titleVi: t().refunded, description: t().refundedDescription(item.amountUSDC)};
    case 'PROJECT_CREATED': return {...item, timestamp, titleVi: t().createdGlobal, description: t().createdGlobalDescription(item.projectTitle)};
    case 'VOTE_CAST': {
      // Only the vote itself says which way it went. One replaced by a later vote keeps the text it was saved with.
      const vote = votes.find(entry => entry.txHash === item.txHash);
      if (!vote) return {...item, timestamp};
      const title = milestoneOf(projects, vote.projectId, vote.milestoneId)?.title ?? vote.milestoneTitle;
      return {...item, timestamp, titleVi: vote.choice === 'APPROVE' ? t().votedApprove : t().votedReject,
        description: t().votedDescription(item.amountUSDC, title.slice(0, 30))};
    }
    default: return item;
  }
});
