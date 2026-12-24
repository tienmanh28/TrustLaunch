import {useRelease} from '../release/ReleaseContext';
import {chainLabel, readReviewerConfig} from '../../blockchain/config';
import type {ReviewerAction} from '../../blockchain/reviewerModel';
import {ActionExplanation, AdvancedDetails} from '../guided/Guidance';
import {reviewerActionGuide} from '../guided/reviewerGuidance';
import {WrappedCallNote} from '../guided/WrappedCallNote';
import {Modal, type ModalProps} from '../../components/ui/Modal';
import {SendStatus} from '../../components/ui/SendStatus';
import {Term} from '../../components/ui/Term';
// Presentation only: original execute/preflight/session checks remain authoritative.
export function ReviewConfirmation({intent, wallet, blocked, updating, ...props}: ModalProps & {intent?: ReviewerAction; wallet?: string; blocked?: boolean; updating?: boolean}) {
  const config = readReviewerConfig(useRelease());
  const target = intent && config ? intent.kind === 'approve' || intent.kind === 'approveReviewBudget' ? config.mockUSDCAddress
    : ['stake','requestWithdraw','cancelWithdraw','withdraw','claimSlashCredit'].includes(intent.kind) ? config.stakingAddress : config.coordinatorAddress : undefined;
  const method = intent?.kind === 'approveReviewBudget' ? 'approve' : intent?.kind;
  const status = <SendStatus blocked={blocked} updating={updating}/>;
  return <Modal {...props} footer={props.footer && <>{status}{props.footer}</>}>{intent && <ActionExplanation {...reviewerActionGuide(intent)}/>}{props.children}
    {intent && <AdvancedDetails><p className="break-all">Hợp đồng: {target ?? 'Chưa xác minh'} · Ví: {wallet ?? 'Đối chiếu ví đang kết nối ở trên'}</p><p>Hàm: {method} · Chain ID: {config?.chainId}</p>
      <pre>{JSON.stringify(intent, (_, value) => typeof value === 'bigint' ? value.toString() : value, 2)}</pre>
      {(intent.kind === 'approve' || intent.kind === 'approveReviewBudget') && <p className="break-all">Hợp đồng được cấp quyền: {intent.kind === 'approve' ? config?.stakingAddress : config?.coordinatorAddress}</p>}
      <p>Giao dịch này không gửi ETH (value: 0 wei). Ví sẽ hiện phí <Term termKey="gas">gas</Term> và dữ liệu giao dịch (calldata) trước khi bạn ký.</p></AdvancedDetails>}
    <div className="mt-4 border-t pt-3"><p>Mạng: {config ? chainLabel(config.chainId) : 'Chưa xác định'} · 1 giao dịch ở bước này.</p><p>Đối chiếu ví, số tiền và kết quả ở trên trước khi tiếp tục. Ví hiển thị phí gas thực tế. Các bước tiếp theo cần xác nhận riêng.</p><WrappedCallNote/>{!props.footer && status}</div>
  </Modal>;
}
