import {TERMS_CHANGED, usePrepared} from './usePrepared';
import type {Address} from 'viem';
import {enrollmentReasons, sameAddress, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {formatPeriod} from '../../utils/duration';
import {musdc} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {Term} from '../../components/ui/Term';
export function ReviewEnrollmentCard({snapshot: s, account, blocked, updating = false, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const budget = s.reviewerBudgetFunded ?? 0n, approve = (s.coordinatorAllowance ?? 0n) < budget;
  const reasons = enrollmentReasons(s, account, approve);
  const {prepared: confirm, prepare, close, changed} = usePrepared<true>(`${account}:${approve}:${budget}:${reasons.length > 0}`);
  if (!s.supported) return null;
  const label = approve ? '1. Cấp quyền ngân sách reviewer' : '2. Đăng ký hệ thống reviewer';
  return <section className="space-y-3 rounded-xl border p-4" aria-label="Đăng ký hệ thống reviewer">
    <h3 className="font-semibold">Thiết lập reviewer</h3>
    <p role="status">{s.project.exists ? 'Đã đăng ký hệ thống reviewer' : 'Chưa đăng ký hệ thống reviewer'}</p>
    <p>Thời gian đánh giá: {formatPeriod(s.reviewPeriod ?? 0n)} · Thời gian nộp lại: {formatPeriod(s.retryPeriod ?? 0n)}</p>
    <p>Ngân sách bắt buộc: {musdc(budget)} · 20 mUSDC / milestone · {String(budget / 20_000_000n)} milestone</p>
    {!s.project.exists && <><p>Số tiền chuyển khi đăng ký: {musdc(budget)} · Hạn mức đã cấp cho Coordinator: {account ? musdc(s.coordinatorAllowance ?? 0n) : 'kết nối ví Creator để đọc'}</p>
      <p>Bạn sẽ ký 4 giao dịch riêng: (1) tạo dự án, (2) <Term termKey="approve">approve</Term> mUSDC, (3) đăng ký vào hệ thống reviewer <span className="whitespace-nowrap">(<Term termKey="coordinator"/>)</span>, (4) kích hoạt. Chỉ kích hoạt sau khi blockchain xác nhận bước đăng ký.</p>
      {sameAddress(account, s.creator) && <><div id="enrollment-reasons">{reasons.map(r => <p key={r}>{r}</p>)}</div><button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={blocked && !updating || !!reasons.length} aria-describedby="enrollment-reasons" onClick={() => prepare(true)}>{label}</button>{changed && <p role="alert">{TERMS_CHANGED}</p>}</>}
    </>}
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind: approve ? 'approveReviewBudget' : 'registerProject', projectId:s.projectId, amount:budget}} isOpen={!!confirm} title={label} onClose={close} footer={<button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={blocked || !!reasons.length} onClick={() => {close(); void execute({kind: approve ? 'approveReviewBudget' : 'registerProject', projectId: s.projectId, amount: budget});}}>{label}</button>}>
      <p className="break-all">Dự án {s.projectId} · Creator {s.creator}</p><p>{approve ? 'Cấp quyền đúng bằng ngân sách; chưa chuyển token và chưa đăng ký.' : 'Đăng ký một lần cho toàn dự án và chuyển ngân sách đến Coordinator.'} {musdc(budget)}</p><p>Đánh giá {formatPeriod(s.reviewPeriod ?? 0n)}, nộp lại {formatPeriod(s.retryPeriod ?? 0n)}. Dữ liệu được đọc lại từ blockchain ngay trước khi ký.</p>
    </ReviewConfirmation>
  </section>;
}
