import {SendStatus} from '../../components/ui/SendStatus';
import {ActionExplanation, AdvancedDetails} from './Guidance';
import type {ContractAction} from '../../blockchain/gateway';
import type {OnchainSnapshot} from '../../blockchain/types';
import {amountLabel, projectRole} from './model';
import {WrappedCallNote} from './WrappedCallNote';
import {Modal} from '../../components/ui/Modal';
import {Button} from '../../components/ui/Button';
import {messages} from '../../i18n';

const t = () => messages('sepolia').transactionPreview;
export function actionPreview(action: ContractAction, s: OnchainSnapshot) {
  const labels: Record<ContractAction['kind'], string> = {faucet:t().faucet, approve:t().approve, contribute:t().contribute, activate:t().activate, triggerFundingRefund:t().triggerFundingRefund, submitEvidence:t().submitEvidence, approveMilestone:t().approveMilestone, rejectMilestone:t().rejectMilestone, processTimeout:t().processTimeout, finalize:t().finalize, withdraw:t().withdraw, claimRefund:t().claimRefund};
  const movement = action.kind === 'contribute' ? t().contributeMovement(amountLabel(action.amount)) : action.kind === 'withdraw' ? t().withdrawMovement(amountLabel(s.creatorWithdrawable)) : action.kind === 'claimRefund' ? t().refundMovement : action.kind === 'faucet' ? t().faucetMovement : t().noMovement;
  const effect = action.kind === 'finalize' ? t().finalizeEffect(amountLabel(s.milestones[Number(s.currentMilestoneId)]?.allocation ?? 0n)) : action.kind === 'approve' ? t().approveEffect(amountLabel(action.amount)) : action.kind === 'submitEvidence' ? t().submitEffect : action.kind === 'processTimeout' ? t().timeoutEffect : action.kind === 'activate' ? t().activateEffect : action.kind === 'triggerFundingRefund' ? t().refundEffect : action.kind === 'approveMilestone' ? t().approveMilestoneEffect : action.kind === 'rejectMilestone' ? t().rejectMilestoneEffect : t().otherEffect;
  return {title: labels[action.kind], movement, effect};
}
const escrowMethods: Record<ContractAction['kind'], string> = {faucet:'faucet',approve:'approve',contribute:'contribute',activate:'activateProject',triggerFundingRefund:'triggerFundingRefund',submitEvidence:'submitEvidence',approveMilestone:'approveMilestone',rejectMilestone:'rejectMilestone',processTimeout:'processMilestoneTimeout',finalize:'finalizeMilestone',withdraw:'withdrawReleasedFunds',claimRefund:'claimRefund'};
export function TransactionPreviewDialog({action, snapshot, wallet, network, target, spender, disabled, updating = false, onCancel, onContinue}: {action?: ContractAction; snapshot?: OnchainSnapshot; wallet?: string; network: string; target: string; spender?: string; disabled: boolean; updating?: boolean; onCancel: () => void; onContinue: (action: ContractAction) => void}) {
  const preview = action && snapshot ? actionPreview(action, snapshot) : undefined;
  return <Modal isOpen={!!preview} onClose={onCancel} title={preview?.title ?? t().title} footer={<><Button variant="outline" onClick={onCancel} className="tl-action tl-action--secondary">{t().cancel}</Button><Button disabled={disabled} onClick={() => action && onContinue(action)} className="tl-action tl-action--primary">{t().continue}</Button></>}>
    {preview && snapshot && <div className="space-y-3"><ActionExplanation task={preview.title} money={preview.movement} next={preview.effect}/><p>{preview.effect}</p><dl><dt>{t().roleWallet}</dt><dd>{projectRole(snapshot, wallet)} · {wallet?.slice(0,6)}…{wallet?.slice(-4)}</dd><dt>{t().network}</dt><dd>{network}</dd><dt>{t().transactionCount}</dt><dd>1</dd><dt>{t().tokensNow}</dt><dd>{preview.movement}</dd>{action?.kind === 'withdraw' && <><dt>{t().creatorAfter}</dt><dd>{amountLabel(snapshot.creatorWithdrawable)} → 0 mUSDC</dd><dt>{t().creatorBalance}</dt><dd>+{amountLabel(snapshot.creatorWithdrawable)}</dd></>}<dt>{t().tokenApproval}</dt><dd>{action?.kind === 'approve' ? t().approvalStep : t().noApproval}</dd></dl><AdvancedDetails><p className="break-all font-mono">{t().target(target)}</p><p>Method: {action ? escrowMethods[action.kind] : ''}</p><pre>{JSON.stringify(action, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2)}</pre>{action?.kind === 'approve' && spender && <p className="break-all font-mono">{t().spender(spender)}</p>}</AdvancedDetails><p>{t().unknownContract}</p><WrappedCallNote/>{updating ? <SendStatus blocked updating/> : disabled && <p role="status">{t().notVerified}</p>}</div>}
  </Modal>;
}
