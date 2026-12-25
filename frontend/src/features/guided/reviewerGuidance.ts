import {musdc, type ReviewerAction} from '../../blockchain/reviewerModel';
import type {ActionGuide} from './Guidance';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewerGuidance;
export function reviewerActionGuide(action: ReviewerAction): ActionGuide {
  const amount = 'amount' in action ? musdc(action.amount) : '';
  switch (action.kind) {
    case 'approve': case 'approveReviewBudget': return {task:t().approveTask(amount),money:t().approveMoney,next:t().approveNext};
    case 'stake': return {task:t().stakeTask(amount),money:t().stakeMoney(amount),next:t().stakeNext};
    case 'requestWithdraw': return {task:t().requestTask(amount),money:t().requestMoney,next:t().requestNext};
    case 'cancelWithdraw': return {task:t().cancelWithdrawTask,money:t().cancelWithdrawMoney,next:t().cancelWithdrawNext};
    case 'withdraw': return {task:t().withdrawTask,money:t().withdrawMoney,next:t().withdrawNext};
    case 'registerProject': return {task:t().registerTask,money:t().registerMoney(amount),next:t().registerNext};
    case 'proposeReview': return {task:t().proposeTask,money:t().proposeMoney,next:t().proposeNext};
    case 'acceptReview': return {task:t().acceptTask,money:t().acceptMoney,next:t().acceptNext,risk:t().acceptRisk};
    case 'recordDecision': return {task:action.approved?t().decisionApproveTask:t().decisionRejectTask,money:t().decisionMoney,next:action.approved?t().decisionApproveNext:t().decisionRejectNext};
    case 'settleTimeout': return {task:t().timeoutTask,money:t().timeoutMoney,next:t().timeoutNext,risk:t().timeoutRisk};
    case 'cancelProposal': case 'expireProposal': return {task:action.kind==='cancelProposal'?t().cancelInvitationTask:t().expireInvitationTask,money:t().invitationMoney,next:t().invitationNext};
    case 'closeProjectBudget': return {task:t().closeTask(amount),money:t().closeMoney,next:t().closeNext};
    case 'claimProjectRefund': return {task:t().refundTask(amount),money:t().refundMoney(amount),next:t().refundNext};
    case 'claimRewards': return {task:t().rewardsTask(amount),money:t().rewardsMoney(amount),next:t().rewardsNext};
    case 'claimSlashCredit': return {task:t().slashTask(amount),money:t().slashMoney(amount),next:t().slashNext};
  }
}
