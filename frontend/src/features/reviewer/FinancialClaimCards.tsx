import {useCallback, useEffect, useId, useState} from 'react';
import type {Address} from 'viem';
import {budgetCloseReasons, budgetRefundReasons, financialLabels, type FinancialAction} from '../../blockchain/financialClaims';
import {sameAddress, type ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {musdc, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {Term} from '../../components/ui/Term';
const card = 'space-y-3 rounded-2xl border p-5 min-w-0';
const button = 'min-h-11 w-full rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
type Controls = {blocked: boolean; execute: (action: ReviewerAction) => Promise<void>};
function ClaimControl({action, account, blocked, execute, reason = ''}: Controls & {action: FinancialAction; account: Address; reason?: string}) {
  const reasonId = useId();
  const close = useCallback(() => setPrepared(undefined), []);
  const [prepared, setPrepared] = useState<FinancialAction>();
  const projectId = 'projectId' in action ? action.projectId : undefined;
  useEffect(() => {setPrepared(undefined);}, [account, blocked, action.amount, action.kind, projectId, reason]);
  const label = financialLabels[action.kind];
  const description = action.kind === 'claimRewards' ? 'reviewer reward' : action.kind === 'claimSlashCredit' ? 'inactivity compensation' : 'unused reviewer budget';
  return <><button className={`tl-action tl-action--primary ${button}`} aria-describedby={reason ? reasonId : undefined} disabled={blocked || !!reason} onClick={() => setPrepared(action)}>{label}</button>
    {reason && <p id={reasonId}>{reason}</p>}
    <ReviewConfirmation intent={prepared} wallet={account} isOpen={!!prepared} onClose={close} title={label}>
      <div className="space-y-3 break-words">
        <p>{action.kind === 'closeProjectBudget' ? `Bạn đang chốt ${musdc(action.amount)} ngân sách reviewer chưa dùng. Bước này chưa chuyển token; sau receipt và readback, nhận lại bằng giao dịch riêng.` : `Bạn sẽ nhận ${musdc(action.amount)} từ khoản ${description}.`}</p>
        <p className="break-all">Ví nhận: {account}</p>
        {projectId ? <p className="break-all">Dự án: {projectId}</p> : <p>Toàn bộ credit của ví trên các dự án Phase 3, không thuộc riêng dự án đang mở.</p>}
        <p>Không cần ERC20 approval. Số tiền và quyền sẽ được đọc lại ngay trước ký.</p>
        <button className={`tl-action tl-action--primary ${button}`} disabled={blocked || !!reason} onClick={() => {const value = prepared; setPrepared(undefined); if (value) void execute(value);}}>Xác nhận {label}</button>
      </div>
    </ReviewConfirmation></>;
}
export function ReviewerRewardCard({snapshot: s, ...controls}: Controls & {snapshot?: ReviewerSnapshot}) {
  return <section className={card} aria-label="Reviewer reward"><h2 className="text-lg font-semibold">Phần thưởng reviewer có thể nhận</h2>
    <p>Tổng phần thưởng của ví trên các dự án. Khoản này tách biệt với tài sản bảo đảm.</p>
    <p className="break-words text-2xl font-semibold">{s?.rewardAvailable === undefined ? 'Chưa đọc được' : musdc(s.rewardAvailable)}</p>
    {s && <p>Số dư token ví (snapshot chain): {musdc(s.balance)}</p>}
    <p>Reviewer chỉ được thưởng (<Term termKey="reward">reward</Term>) khi kịp đưa ra quyết định hợp lệ (duyệt hoặc từ chối). Quá hạn (<Term termKey="timeout">timeout</Term>) thì không có thưởng.</p>
    {s && <ClaimControl {...controls} account={s.account} action={{kind:'claimRewards', amount:s.rewardAvailable ?? 0n}} reason={s.rewardAvailable === undefined ? 'Chưa đọc được reward.' : s.rewardAvailable === 0n ? 'Chưa có reviewer reward để nhận.' : ''}/>}
    <p className="text-sm">Credit hiện tại không cho biết tổng đã nhận trong quá khứ. Trạng thái claim và hash phiên này hiển thị ở giao dịch; chưa tải lịch sử payout đầy đủ.</p>
  </section>;
}
export function CompensationCard({snapshot: s, ...controls}: Controls & {snapshot: ReviewerSnapshot}) {
  return <section className={card} aria-label="Inactivity compensation"><h2 className="text-lg font-semibold">Bồi thường do reviewer quá hạn</h2>
    <p>Khoản bồi thường Creator có thể nhận trên tất cả dự án.</p>
    <p className="break-words text-2xl font-semibold">{s.compensationAvailable === undefined ? 'Chưa đọc được' : musdc(s.compensationAvailable)}</p>
    <p>Số dư token ví (snapshot chain): {musdc(s.balance)}</p>
    <p>Khoản này được ghi nhận vì reviewer đã nhận nhiệm vụ nhưng không đưa ra quyết định trước hạn.</p>
    <ClaimControl {...controls} account={s.account} action={{kind:'claimSlashCredit', amount:s.compensationAvailable ?? 0n}} reason={s.compensationAvailable === undefined ? 'Chưa đọc được khoản bù.' : s.compensationAvailable === 0n ? 'Chưa có khoản bù inactivity để nhận.' : ''}/>
  </section>;
}
export function ProjectBudgetCard({snapshot: s, account, ...controls}: Controls & {snapshot: ProjectReviewSnapshot; account?: Address}) {
  const closeReasons = budgetCloseReasons(s), refundReasons = budgetRefundReasons(s, account);
  return <section className={card} aria-label="Project reviewer budget"><h2 className="text-lg font-semibold">Ngân sách reviewer của dự án</h2>
    <dl className="space-y-2"><div><dt>Ngân sách reviewer đã cấp ban đầu</dt><dd className="text-xl font-semibold">{s.reviewerBudgetFunded === undefined ? 'Chưa đọc được' : musdc(s.reviewerBudgetFunded)}</dd></div>
      <div><dt>Chưa dùng, còn dành cho review / retry</dt><dd>{musdc(s.project.available)}</dd></div>
      <div><dt>Đang giữ cho lời mời / review</dt><dd>{musdc(s.project.reserved)}</dd></div>
      <div><dt>Ngân sách reviewer chưa dùng có thể hoàn lại</dt><dd className="text-2xl font-semibold">{musdc(s.project.refundable)}</dd></div></dl>
    {s.account && sameAddress(account, s.creator) && sameAddress(account, s.account.account) && <p>Số dư token ví Creator (snapshot chain): {musdc(s.account.balance)}</p>}
    <details className="break-all"><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật ngân sách</summary><p>Block {s.blockNumber.toString()} · {s.blockHash}</p><p>Available raw: {s.project.available.toString()} · Reserved raw: {s.project.reserved.toString()} · Refundable raw: {s.project.refundable.toString()}</p></details>
    <p>Khoản hoàn này thuộc riêng dự án. Tách biệt với reviewer reward, inactivity compensation và tiền contributor trong escrow.</p>
    <p>{s.project.closed ? 'Ngân sách đã chốt; số hoàn lấy từ chain.' : closeReasons.join(' ') || 'Dự án terminal và cleanup đã hoàn tất; cần chốt ngân sách trước khi claim.'}</p>
    {account && sameAddress(account, s.creator) && (s.project.closed ? <ClaimControl {...controls} account={account} action={{kind:'claimProjectRefund', projectId:s.projectId, amount:s.project.refundable}} reason={refundReasons.join(' ')}/> : <ClaimControl {...controls} account={account} action={{kind:'closeProjectBudget', projectId:s.projectId, amount:s.project.available}} reason={closeReasons.join(' ')}/>)}
    {account && sameAddress(account, s.creator) && s.account && sameAddress(account, s.account.account) && <CompensationCard {...controls} snapshot={s.account}/>}
  </section>;
}
