import {useEffect, useState} from 'react';
import type {Address} from 'viem';
import {enrollmentReasons, sameAddress, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {Term} from '../../components/ui/Term';
export function ReviewEnrollmentCard({snapshot: s, account, blocked, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {if (blocked) setConfirm(false);}, [blocked, account]);
  if (!s.supported) return null;
  const budget = s.reviewerBudgetFunded ?? 0n, approve = (s.coordinatorAllowance ?? 0n) < budget;
  const reasons = enrollmentReasons(s, account, approve);
  const label = approve ? '1. Approve ngân sách reviewer' : '2. Đăng ký hệ thống reviewer';
  return <section className="space-y-3 rounded-xl border p-4" aria-label="Đăng ký Phase 3">
    <h3 className="font-semibold">Thiết lập reviewer · Phase 3</h3>
    <p role="status">{s.project.exists ? 'Đã đăng ký hệ thống reviewer' : 'Chưa đăng ký hệ thống reviewer'}</p>
    <p>Review: {String((s.reviewPeriod ?? 0n) / 3600n)} giờ · Retry: {String((s.retryPeriod ?? 0n) / 3600n)} giờ</p>
    <p>Ngân sách bắt buộc: {musdc(budget)} · 20 mUSDC / milestone · {String(budget / 20_000_000n)} milestones</p>
    {!s.project.exists && <><p>Số tiền chuyển khi đăng ký: {musdc(budget)} · Allowance Coordinator hiện tại: {account ? musdc(s.coordinatorAllowance ?? 0n) : 'Kết nối ví Creator để đọc allowance'}</p>
      <p>Bạn sẽ ký 4 giao dịch riêng: (1) tạo dự án, (2) <Term termKey="approve">approve</Term> mUSDC, (3) đăng ký vào hệ thống reviewer (<Term termKey="coordinator"/>), (4) kích hoạt. Chỉ kích hoạt sau khi blockchain xác nhận bước đăng ký.</p>
      {sameAddress(account, s.creator) && <><div id="enrollment-reasons">{reasons.map(r => <p key={r}>{r}</p>)}</div><button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={blocked || !!reasons.length} aria-describedby="enrollment-reasons" onClick={() => setConfirm(true)}>{label}</button></>}
    </>}
    <ReviewConfirmation wallet={account} intent={{kind: approve ? 'approveReviewBudget' : 'registerProject', projectId:s.projectId, amount:budget}} isOpen={confirm} title={label} onClose={() => setConfirm(false)} footer={<button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={blocked || !!reasons.length} onClick={() => {setConfirm(false); void execute({kind: approve ? 'approveReviewBudget' : 'registerProject', projectId: s.projectId, amount: budget});}}>{label}</button>}>
      <p className="break-all">Dự án {s.projectId} · Creator {s.creator}</p><p>{approve ? 'Approve đúng ngân sách; chưa chuyển token hoặc đăng ký.' : 'Đăng ký một lần cho toàn dự án và chuyển ngân sách đến Coordinator.'} {musdc(budget)}</p><p>Review và retry: 48 giờ mỗi kỳ. Đọc lại chain ngay trước ký.</p>
    </ReviewConfirmation>
  </section>;
}
