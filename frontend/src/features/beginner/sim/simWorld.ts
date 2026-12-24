import {bytesToString, keccak256, stringToBytes, zeroHash, type Address, type Hash} from 'viem';
import {buildRegistryCreateInput, prepareProjectMetadata, projectIdFor, type ProjectMetadata} from '../../../blockchain/registry';
import {invitationStatus, sameAddress} from '../../../blockchain/reviewModel';
import {rawCid} from '../../../utils/cid';
import {draftMetadata, draftTerms, slugFor} from '../createTerms';
import {retryOf} from '../steps';
import type {Act, CreateDraft, Examples, Helper, ProjectInfo, ProjectItem, Retry, Role, World} from '../types';
import {pack, restoreFields, unpack} from './save';
import {DAY, SIM, SimChain} from './simChain';

/** One made-up wallet per role. The repeated digits make it plain that none of them is real. */
export const PEOPLE = {
  creator: '0xC0C0C0C0C0C0C0C0C0C0C0C0C0C0C0C0C0C0C0C0', contributor: '0x6060606060606060606060606060606060606060', reviewer: '0x7070707070707070707070707070707070707070',
} as const satisfies Record<Role, Address>;
/** People no visitor plays: one who funds, and one who reviews when the visitor is somebody else. */
export const NEIGHBOUR: Address = '0x9090909090909090909090909090909090909090', OTHER_REVIEWER: Address = '0x8080808080808080808080808080808080808080';
const BOND = 100_000_000n, REWARD = 10_000_000n;

const SAMPLES: CreateDraft[] = [
  {title: 'Vườn rau trên sân thượng', description: 'Biến sân thượng bỏ trống của khu nhà thành vườn rau chung cho 20 gia đình.', fundingDays: 14, milestones: [{criteria: 'Dựng xong 10 luống rau, có ảnh chụp từng luống và danh sách cây đã trồng.', amount: '300', days: 30}]},
  {title: 'Tủ sách trước cổng trường', description: 'Một tủ sách nhỏ, ai cũng mượn được, đặt trước cổng trường tiểu học.', fundingDays: 14, milestones: [{criteria: 'Đặt xong tủ sách với ít nhất 100 cuốn, có ảnh và danh sách sách.', amount: '200', days: 14}]},
  {title: 'Trạm sửa xe đạp miễn phí', description: 'Một trạm nhỏ có đồ nghề để ai cũng tự sửa được xe đạp.', fundingDays: 14, milestones: [
    {criteria: 'Mua đủ bộ đồ nghề theo danh sách, có hoá đơn.', amount: '150', days: 14}, {criteria: 'Mở trạm và ghi lại ít nhất 20 lượt sửa xe.', amount: '100', days: 30}]},
];
/** One story per promise: what the creator hands in, what a reviewer finds missing, and how the creator puts it right. */
interface Story {evidence: string[]; pass: string; short: string; ask: string; fixed: string; stillShort: string}
const STORIES: Record<string, Story> = {
  [SAMPLES[0].milestones[0].criteria]: {
    evidence: ['Đã dựng xong 10 luống rau trên sân thượng.', 'Ảnh từng luống, đánh số 1 đến 10: https://anh.example/vuon-rau', 'Danh sách cây: rau muống, cải ngọt, cà chua, húng quế.'],
    pass: 'Ảnh có đủ 10 luống rau, kèm danh sách cây đã trồng. Đúng với lời hứa.',
    short: 'Danh sách cây đã có, nhưng ảnh mới thấy 8 trên 10 luống rau.', ask: 'Bạn bổ sung ảnh luống 9 và luống 10 nhé.',
    fixed: 'Bổ sung ảnh luống 9 và luống 10: https://anh.example/vuon-rau-bo-sung', stillShort: 'Ảnh bổ sung vẫn thiếu luống 10, nên chưa đủ 10 luống như lời hứa.'},
  [SAMPLES[1].milestones[0].criteria]: {
    evidence: ['Đã đặt tủ sách trước cổng trường với 112 cuốn.', 'Ảnh tủ sách: https://anh.example/tu-sach', 'Danh sách 112 cuốn: https://anh.example/danh-sach-sach'],
    pass: 'Ảnh thấy rõ tủ sách, danh sách có 112 cuốn, nhiều hơn 100 cuốn đã hứa.',
    short: 'Ảnh thấy rõ tủ sách, nhưng danh sách mở ra mới có 86 cuốn, chưa đủ 100.', ask: 'Bạn gửi lại danh sách đầy đủ nhé.',
    fixed: 'Danh sách đầy đủ 112 cuốn: https://anh.example/danh-sach-day-du', stillShort: 'Danh sách gửi lại có nhiều tên trùng nhau, đếm lại vẫn chưa đủ 100 cuốn.'},
  [SAMPLES[2].milestones[0].criteria]: {
    evidence: ['Đã mua đủ 14 món đồ nghề theo danh sách.', 'Ảnh hoá đơn: https://anh.example/hoa-don-do-nghe', 'Ảnh bộ đồ nghề: https://anh.example/do-nghe'],
    pass: 'Hoá đơn có đủ 14 món đồ nghề, khớp với danh sách. Đúng với lời hứa.',
    short: 'Hoá đơn mới có 11 trên 14 món đồ nghề.', ask: 'Bạn bổ sung hoá đơn của 3 món còn lại nhé.',
    fixed: 'Hoá đơn của 3 món còn lại: https://anh.example/hoa-don-bo-sung', stillShort: 'Hoá đơn bổ sung vẫn thiếu 1 món so với danh sách.'},
  [SAMPLES[2].milestones[1].criteria]: {
    evidence: ['Trạm đã mở, sổ ghi lại 23 lượt sửa xe.', 'Ảnh trạm: https://anh.example/tram-sua-xe', 'Ảnh sổ ghi: https://anh.example/so-sua-xe'],
    pass: 'Trạm đã mở, sổ ghi 23 lượt sửa xe, nhiều hơn 20 lượt đã hứa.',
    short: 'Trạm đã mở, nhưng ảnh sổ mới đọc được 15 lượt sửa xe, chưa đủ 20.', ask: 'Bạn chụp lại đủ các trang sổ nhé.',
    fixed: 'Ảnh chụp lại đủ các trang sổ: https://anh.example/so-sua-xe-du-trang', stillShort: 'Ảnh sổ chụp lại vẫn chỉ đếm được 18 lượt, chưa đủ 20.'},
};
/** For a promise that the visitor wrote. */
const ownStory = (criterion: string): Story => ({
  evidence: [`Đã làm xong điều đã hứa: ${criterion}`, 'Ảnh chụp: https://anh.example/ket-qua'], pass: 'Phần mô tả và ảnh chụp khớp với lời hứa.',
  short: 'Bằng chứng chưa đủ để thấy lời hứa đã làm xong.', ask: 'Bạn bổ sung ảnh chụp kết quả nhé.',
  fixed: 'Bổ sung ảnh chụp kết quả: https://anh.example/ket-qua-bo-sung', stillShort: 'Phần bổ sung vẫn chưa cho thấy lời hứa đã làm xong.'});
const storyOf = (criterion: string) => STORIES[criterion] ?? ownStory(criterion);
/** The people of the simulation and the example buttons use the same words, so the three roles always tell one story. */
export const evidenceText: Examples['evidence'] = (criterion, retry) => {
  const {evidence, fixed} = storyOf(criterion), more = retry === 'refused' ? [fixed] : retry === 'unanswered' ? ['Nộp lại vì lần trước chưa có ai thẩm định.'] : [];
  return `Bằng chứng (mô phỏng)\n\n${[...evidence, ...more].map(line => `- ${line}`).join('\n')}\n\nĐây là ví dụ nên các đường dẫn không mở ra ảnh thật.\n`;
};
export const reasonText: Examples['reason'] = (criterion, approved, retry) => {
  const {pass, short, ask, stillShort} = storyOf(criterion);
  // The second refusal stops the project, so it asks for nothing more.
  return approved ? pass : retry === 'refused' ? stillShort : retry ? short : `${short} ${ask}`;
};
const whole = (amount: bigint) => amount - amount % 1_000_000n || amount;

/** The whole simulated world. It lives in memory; `save` and `restore` carry it over a reload in this browser. */
export class SimWorld {
  readonly chain: SimChain;
  current?: Hash;
  version = 0;
  private files = new Map<string, Uint8Array>();
  private details = new Map<Hash, ProjectMetadata>();
  private refusals = new Map<Hash, string>();
  private samples = 0;
  /** Roles whose wallet the simulation has used for the visitor since they last signed with it. */
  acted = new Set<Role>();
  private listeners = new Set<() => void>();
  constructor(now = BigInt(Math.floor(Date.now() / 1000))) {this.chain = new SimChain(now);}
  subscribe = (listener: () => void) => {this.listeners.add(listener); return () => {this.listeners.delete(listener);};};
  getVersion = () => this.version;
  private changed() {++this.version; for (const listener of this.listeners) listener();}
  change(run: () => void) {run(); this.changed();}
  save(): string {const {chain, current, files, details, refusals, samples, acted} = this; return pack({chain: {...chain}, current: current ?? null, files, details, refusals, samples, acted});}
  /** The saved world, or undefined when the text is not one that this version can continue. */
  static restore(text: string): SimWorld | undefined {
    try {
      const saved = unpack(text) as {chain: unknown; current: Hash | null}, sim = new SimWorld(0n);
      restoreFields(sim.chain, saved.chain);
      const {files, details, refusals, samples, acted} = restoreFields({files: sim.files, details: sim.details, refusals: sim.refusals, samples: sim.samples, acted: sim.acted}, saved);
      Object.assign(sim, {files, details, refusals, samples, acted, current: saved.current ?? undefined});
      for (const role of Object.keys(PEOPLE) as Role[]) {sim.world(role); sim.mine(role);}
      return sim;
    } catch {return undefined;}
  }

  publish(bytes: Uint8Array): string {
    const cid = rawCid(bytes), uri = cid ? `ipfs://${cid}` : `https://mo-phong.example/${keccak256(bytes)}`;
    this.files.set(uri, bytes);
    return uri;
  }
  file(uri: string) {return this.files.get(uri);}
  /** The words behind a hash, if they were ever put online here. */
  private words(hash: Hash) {const bytes = [...this.files.values()].find(item => keccak256(item) === hash); return bytes && bytesToString(bytes);}

  /** Pass null to read the wallet alone. */
  world(role: Role, id: Hash | null | undefined = this.current): World {
    const account = PEOPLE[role], me = this.chain.accountSnapshot(account);
    if (!id) return {me};
    const project = this.chain.projectSnapshot(id, account), refused = this.refusals.get(id), input = this.chain.inputOf(id), details = this.details.get(id);
    const info: ProjectInfo = {id, escrow: this.chain.escrowOf(id), creator: project.creator, title: details?.title, description: details?.description, criteria: details?.milestones.map(item => item.criteria) ?? [], metadataURI: input.metadataURI, metadataHash: input.metadataHash};
    return {me, project, review: this.chain.reviewSnapshot(id, account), info, refusal: refused, badge: this.chain.badgeIssued(id) ? 'issued' : project.projectState === 3 ? 'eligible' : 'none'};
  }
  private items(keep: (item: ProjectItem) => boolean): ProjectItem[] {
    return this.chain.projectIds().map(id => ({id, title: this.details.get(id)?.title ?? 'Dự án', state: this.chain.projectSnapshot(id, PEOPLE.contributor)})).filter(keep).reverse();
  }
  mine(role: Role) {
    return role === 'creator' ? this.items(() => true) : role === 'contributor' ? this.items(({state}) => state.accountContribution > 0n) : [];
  }
  open() {return this.items(({state}) => state.projectState === 0 && state.blockTimestamp <= state.fundingDeadline && state.totalContributed < state.fundingGoal);}
  /** A visitor who comes to fund or to review needs somebody else's project to look at. */
  prepare(role: Role) {
    if (role !== 'contributor' || this.open().length || this.current && this.belongs(role, this.current)) return;
    const id = this.sample(), rest = this.chain.projectSnapshot(id).fundingGoal;
    this.enroll(id); this.fund(id, whole(rest / 3n)); this.changed();
  }
  /** Does the shared project concern this role's wallet? */
  belongs(role: Role, id: Hash) {
    if (role !== 'contributor') return true;
    const state = this.chain.projectSnapshot(id, PEOPLE.contributor);
    return state.accountContribution > 0n || state.projectState === 0;
  }

  create(draft: CreateDraft, uri: string): Hash {
    let attempt = 1;
    const ids = this.chain.projectIds();
    while (ids.includes(projectIdFor(PEOPLE.creator, slugFor(draft.title, attempt)))) attempt++;
    const metadata = draftMetadata(draft);
    const input = buildRegistryCreateInput(PEOPLE.creator, draftTerms(draft, SIM.coordinator, this.chain.now, slugFor(draft.title, attempt)), metadata, uri, this.chain.now);
    const id = this.chain.createProject(PEOPLE.creator, input);
    this.details.set(id, metadata);
    return id;
  }
  /** A sample that no project here uses yet, so that one name never stands for two projects while there is a choice. */
  nextSample(): CreateDraft {
    const used = new Set([...this.details.values()].map(item => item.title));
    return SAMPLES.find(item => !used.has(item.title)) ?? SAMPLES[this.samples % SAMPLES.length];
  }
  private sample(): Hash {
    this.acted.add('creator');
    const draft = this.nextSample(); this.samples++;
    return this.create(draft, this.publish(prepareProjectMetadata(draftMetadata(draft)).bytes));
  }

  /** What the visitor signs in the simulated wallet. Each call is one contract call. */
  execute(role: Role, act: Act) {
    const from = PEOPLE[role], {chain} = this, id = this.current!;
    this.acted.delete(role);
    if (act.via === 'create') {this.current = this.create(act.draft, act.uri); this.changed(); return;}
    if (act.via === 'badge') {chain.issue(from, id); this.changed(); return;}
    if (act.via === 'escrow') switch (act.action.kind) {
      case 'faucet': chain.faucet(from); break;
      case 'approve': chain.approve(from, chain.escrowOf(id), act.action.amount); break;
      case 'contribute': chain.contribute(from, id, act.action.amount); break;
      case 'activate': chain.activate(from, id); break;
      case 'triggerFundingRefund': chain.triggerFundingRefund(from, id); break;
      case 'submitEvidence': chain.submitEvidence(from, id, act.action.milestoneId, act.action.evidenceHash, act.action.evidenceURI); break;
      case 'processTimeout': chain.processTimeout(from, id, act.action.milestoneId); break;
      case 'finalize': chain.finalize(from, id, act.action.milestoneId); break;
      case 'withdraw': chain.withdrawReleased(from, id); break;
      case 'claimRefund': chain.claimRefund(from, id); break;
    } else switch (act.action.kind) {
      case 'approve': chain.approve(from, SIM.staking, act.action.amount); break;
      case 'stake': chain.stake(from, act.action.amount); break;
      case 'requestWithdraw': chain.requestWithdraw(from, act.action.amount); break;
      case 'cancelWithdraw': chain.cancelWithdraw(from); break;
      case 'withdraw': chain.withdrawStake(from); break;
      case 'approveReviewBudget': chain.approve(from, SIM.coordinator, act.action.amount); break;
      case 'registerProject': chain.registerProject(from, act.action.projectId); break;
      case 'proposeReview': chain.proposeReview(from, act.action.projectId, act.action.milestoneId, act.action.reviewer); break;
      case 'cancelProposal': chain.cancelProposal(from, act.action.projectId); break;
      case 'expireProposal': chain.expireProposal(from, act.action.projectId); break;
      case 'acceptReview': chain.acceptReview(from, act.action.projectId); break;
      case 'recordDecision': chain.recordDecision(from, act.action.projectId, act.action.approved, act.action.rationaleHash); this.refuse(id, act.action.approved ? undefined : this.words(act.action.rationaleHash)); break;
      case 'settleTimeout': chain.settleTimeout(from, act.action.projectId); break;
      case 'claimRewards': chain.claimRewards(from); break;
      case 'claimSlashCredit': chain.claimSlashCredit(from); break;
      case 'closeProjectBudget': chain.closeProjectBudget(from, act.action.projectId); break;
      case 'claimProjectRefund': chain.claimProjectRefund(from, act.action.projectId); break;
      default: throw new Error(`Bản mô phỏng chưa có thao tác ${(act.action as {kind: string}).kind}.`);
    }
    this.changed();
  }

  // What the other people do while the visitor waits. They use the same contract calls.
  private snapshot(id: Hash) {const project = this.chain.projectSnapshot(id), review = this.chain.reviewSnapshot(id); return {project, review, milestone: project.milestones[Number(project.currentMilestoneId)]};}
  private need(account: Address, amount: bigint) {const lacking = amount - this.chain.balance(account); if (lacking > 0n) this.chain.gift(account, lacking);}
  private after(deadline: bigint) {if (this.chain.now <= deadline) this.chain.warp(deadline - this.chain.now + 60n);}
  /** Signs with a visitor's wallet while the visitor is playing somebody else. */
  private as(role: Role) {this.acted.add(role); return PEOPLE[role];}
  private noteReviewer(id: Hash, address: Address) {if (sameAddress(address, PEOPLE.reviewer)) this.acted.add('reviewer'); return id;}
  private enroll(id: Hash) {
    const {review, project} = this.snapshot(id);
    if (review.project.exists) return;
    const budget = 2n * BigInt(project.milestones.length) * REWARD;
    this.need(this.as('creator'), budget); this.chain.approve(PEOPLE.creator, SIM.coordinator, budget); this.chain.registerProject(PEOPLE.creator, id);
  }
  private fund(id: Hash, amount: bigint) {
    if (amount <= 0n) return;
    this.need(NEIGHBOUR, amount); this.chain.approve(NEIGHBOUR, this.chain.escrowOf(id), amount); this.chain.contribute(NEIGHBOUR, id, amount);
  }
  private rest(id: Hash) {const {project} = this.snapshot(id); return project.fundingGoal - project.totalContributed;}
  /** What the current milestone promises, and why it is on its second try. */
  private story(id: Hash): [string, Retry] {
    const {project, milestone} = this.snapshot(id), criterion = this.details.get(id)?.milestones[Number(project.currentMilestoneId)]?.criteria ?? '';
    return [criterion, retryOf(milestone.rejectionCount, this.refusals.get(id))];
  }
  private evidence(id: Hash) {
    const {project} = this.snapshot(id), bytes = stringToBytes(evidenceText(...this.story(id)));
    this.chain.submitEvidence(this.as('creator'), id, project.currentMilestoneId, keccak256(bytes), this.publish(bytes));
  }
  private stakeFor(reviewer: Address) {
    // Four reviews at once is the contract's limit: older work is finished before new work is taken.
    if (this.chain.accountSnapshot(reviewer).active >= 4n) for (const id of this.chain.projectIds()) {
      const {review} = this.snapshot(id);
      if (review.review.state !== 1 || review.project.openReview !== review.reviewId || !sameAddress(review.review.assignedReviewer, reviewer)) continue;
      if (this.chain.now > review.milestone.reviewDeadline) this.chain.settleTimeout(PEOPLE.creator, id); else this.decide(id, true);
    }
    if (this.chain.accountSnapshot(reviewer).eligible) return;
    this.need(reviewer, BOND); this.chain.approve(reviewer, SIM.staking, BOND); this.chain.stake(reviewer, BOND);
  }
  private accept(id: Hash) {const {review} = this.snapshot(id), reviewer = review.proposal.proposedReviewer; this.noteReviewer(id, reviewer); this.stakeFor(reviewer); this.chain.acceptReview(reviewer, id);}
  private decide(id: Hash, approved: boolean) {const reviewer = this.snapshot(id).review.review.assignedReviewer, [criterion, retry] = this.story(id), reason = reasonText(criterion, approved, retry); this.noteReviewer(id, reviewer); this.chain.recordDecision(reviewer, id, approved, keccak256(stringToBytes(reason))); this.refuse(id, approved ? undefined : reason);}
  private refuse(id: Hash, reason?: string) {if (reason) this.refusals.set(id, reason); else this.refusals.delete(id);}

  /** The next thing anyone but the visitor would do for this project. */
  nextByOthers(id: Hash, reviewer: Address = OTHER_REVIEWER): {label: string; run(): void} | undefined {
    const {project, review, milestone} = this.snapshot(id), t = this.chain.now, {chain} = this;
    if (project.projectState === 0) {
      if (t > project.fundingDeadline && project.totalContributed < project.fundingGoal || t > (project.activationDeadline ?? t)) return;
      if (!review.project.exists) return {label: 'Chủ dự án nạp tiền công thẩm định', run: () => this.enroll(id)};
      if (project.totalContributed < project.fundingGoal) return {label: 'Mọi người góp đủ phần còn lại', run: () => this.fund(id, this.rest(id))};
      return {label: 'Chủ dự án khởi động dự án', run: () => {chain.activate(this.as('creator'), id);}};
    }
    if (project.projectState !== 1) return;
    if (milestone.state === 1 || milestone.state === 4) return t > (milestone.state === 4 ? review.milestone.retryDeadline ?? milestone.submissionDeadline : milestone.submissionDeadline) ? undefined : {label: milestone.state === 4 ? 'Chủ dự án nộp lại bằng chứng' : 'Chủ dự án nộp bằng chứng', run: () => this.evidence(id)};
    if (milestone.state === 3) return {label: 'Chủ dự án nhận tiền của cột mốc này', run: () => {chain.finalize(this.as('creator'), id, project.currentMilestoneId); chain.withdrawReleased(PEOPLE.creator, id);}};
    const open = review.review.state === 1 && review.reviewId === review.project.openReview, deadline = review.milestone.reviewDeadline;
    if (open && t <= deadline) return {label: 'Người thẩm định quyết định: Đạt', run: () => this.decide(id, true)};
    const status = invitationStatus(review);
    if (status !== 'pending' && review.project.openProposal !== zeroHash) return {label: 'Chủ dự án thu lại lời mời hết hạn', run: () => {chain.expireProposal(this.as('creator'), id);}};
    // The contract accepts an invitation only while at least 24 hours of the review window are left.
    if (open || t > deadline || status !== 'pending' && t + DAY >= deadline) return {label: 'Hết hạn thẩm định mà không có kết quả', run: () => {this.after(deadline); if (open) chain.settleTimeout(PEOPLE.creator, id); else chain.processTimeout(PEOPLE.creator, id, project.currentMilestoneId);}};
    if (status === 'pending') return {label: 'Người thẩm định nhận việc', run: () => this.accept(id)};
    return {label: 'Chủ dự án mời người thẩm định', run: () => {chain.proposeReview(this.as('creator'), id, project.currentMilestoneId, reviewer);}};
  }
  private invite() {
    const fresh = () => this.current = this.sample();
    let id = this.current;
    const now = id && this.snapshot(id), status = now && invitationStatus(now.review);
    // Another reviewer's invitation or review is theirs to finish.
    if (!id || !now || now.project.projectState >= 2 || now.review.review.state === 1 && now.review.reviewId === now.review.project.openReview || status === 'pending' && !sameAddress(now.review.proposal.proposedReviewer, PEOPLE.reviewer)) id = fresh();
    for (let turn = 0; turn < 40; turn++) {
      const {review} = this.snapshot(id);
      if (invitationStatus(review) === 'pending' && sameAddress(review.proposal.proposedReviewer, PEOPLE.reviewer)) return;
      const next = this.nextByOthers(id, PEOPLE.reviewer);
      if (next) next.run(); else id = fresh();
    }
  }
  private finish(id: Hash) {for (let turn = 0; turn < 60; turn++) {const next = this.nextByOthers(id); if (!next) return; next.run();}}

  helpers(role: Role, task: string): Helper[] {
    const id = this.current, helper = (name: string, label: string, run: () => void): Helper => ({id: name, label, run: () => this.change(run)});
    if (task === 'token') return this.chain.balance(PEOPLE[role]) > 0n ? [helper('day', 'Tua nhanh 24 giờ để nhận token thử lần nữa', () => this.chain.warp(DAY))] : [];
    if (role === 'reviewer' && task === 'waitInvitation') return [helper('invite', 'Có chủ dự án mời bạn', () => this.invite())];
    if (task === 'waitStake') return [helper('unstake', 'Tua nhanh 48 giờ', () => this.after(this.chain.accountSnapshot(PEOPLE.reviewer).readyAt))];
    if (!id) return [];
    const {project, review, milestone} = this.snapshot(id);
    const next = this.nextByOthers(id), others = next ? [helper('next', next.label, next.run)] : [];
    const noFunding = helper('underfunded', 'Hết hạn mà chưa gom đủ tiền', () => this.after(project.fundingDeadline));
    const lateWork = helper('late', 'Chủ dự án trễ hạn nộp bằng chứng', () => this.after(milestone.state === 4 ? review.milestone.retryDeadline ?? milestone.submissionDeadline : milestone.submissionDeadline));
    const reject = helper('reject', 'Người thẩm định quyết định: Chưa đạt', () => this.decide(id, false));
    const silent = helper('silent', 'Người thẩm định không trả lời kịp hạn', () => this.after(review.milestone.reviewDeadline));
    switch (task) {
      case 'waitFunding': return [...others, helper('half', 'Mới góp thêm được một nửa', () => this.fund(id, whole(this.rest(id) / 2n))), noFunding];
      case 'activate': return [helper('unstarted', 'Quên khởi động tới khi quá hạn', () => this.after(project.activationDeadline ?? project.fundingDeadline))];
      case 'evidence': return [{...lateWork, label: 'Để trễ hạn nộp bằng chứng'}];
      case 'invite': return [helper('uninvited', 'Không mời ai tới khi hết hạn thẩm định', () => this.after(review.milestone.reviewDeadline))];
      case 'waitReviewDeadline': return [helper('review-end', 'Tua tới hết hạn thẩm định', () => this.after(review.milestone.reviewDeadline))];
      case 'waitAcceptance': return [...others, helper('ignored', 'Không ai trả lời lời mời', () => this.after(review.proposal.acceptBy))];
      case 'waitDecision': return [...others, reject, silent];
      case 'waitOpening': return others;
      case 'accept': return [helper('ignored', 'Để lời mời hết hạn', () => this.after(review.proposal.acceptBy))];
      case 'decide': return [helper('silent', 'Để quá hạn trả lời', () => this.after(review.milestone.reviewDeadline))];
      case 'track': {
        const all = [...others, helper('finish', 'Đi nhanh tới khi dự án hoàn thành', () => this.finish(id))];
        if (project.projectState === 0) return project.totalContributed < project.fundingGoal ? [...all, noFunding] : all;
        return review.review.state === 1 && milestone.state === 2 ? [...all, reject] : milestone.state === 1 || milestone.state === 4 ? [...all, lateWork] : all;
      }
      default: return [];
    }
  }
}
