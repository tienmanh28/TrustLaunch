import {useRelease} from '../release/ReleaseContext';
import {chainLabel, readReviewerConfig} from '../../blockchain/config';
import type {ReviewerAction} from '../../blockchain/reviewerModel';
import {ActionExplanation, AdvancedDetails} from '../guided/Guidance';
import {reviewerActionGuide} from '../guided/reviewerGuidance';
import {WrappedCallNote} from '../guided/WrappedCallNote';
import {Modal, type ModalProps} from '../../components/ui/Modal';
import {SendStatus} from '../../components/ui/SendStatus';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewConfirmation;
// Presentation only: original execute/preflight/session checks remain authoritative.
export function ReviewConfirmation({intent, wallet, blocked, updating, ...props}: ModalProps & {intent?: ReviewerAction; wallet?: string; blocked?: boolean; updating?: boolean}) {
  const config = readReviewerConfig(useRelease());
  const target = intent && config ? intent.kind === 'approve' || intent.kind === 'approveReviewBudget' ? config.mockUSDCAddress
    : ['stake','requestWithdraw','cancelWithdraw','withdraw','claimSlashCredit'].includes(intent.kind) ? config.stakingAddress : config.coordinatorAddress : undefined;
  const method = intent?.kind === 'approveReviewBudget' ? 'approve' : intent?.kind;
  const status = <SendStatus blocked={blocked} updating={updating}/>;
  return <Modal {...props} footer={props.footer && <>{status}{props.footer}</>}>{intent && <ActionExplanation {...reviewerActionGuide(intent)}/>}{props.children}
    {intent && <AdvancedDetails><p className="break-all">{t().contractWallet(target ?? t().unverified, wallet ?? t().compareWallet)}</p><p>{t().functionChain(method, config?.chainId)}</p>
      <pre>{JSON.stringify(intent, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2)}</pre>
      {(intent.kind === 'approve' || intent.kind === 'approveReviewBudget') && <p className="break-all">{t().spender(intent.kind === 'approve' ? config?.stakingAddress : config?.coordinatorAddress)}</p>}
      <p>{t().noEth(x => <Term termKey="gas">{x}</Term>)}</p></AdvancedDetails>}
    <div className="mt-4 border-t pt-3"><p>{t().network(config ? chainLabel(config.chainId) : t().unknownNetwork)}</p><p>{t().checkFirst}</p><WrappedCallNote/>{!props.footer && status}</div>
  </Modal>;
}
