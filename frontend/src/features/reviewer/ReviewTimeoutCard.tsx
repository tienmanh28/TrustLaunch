import {useId} from 'react';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import type {Address} from 'viem';
import {timeoutReasons, retryStatus, reviewStatus, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc, reviewerTime} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
export function ReviewTimeoutCard({snapshot: s, account, blocked, updating = false, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (action: ReviewAction) => Promise<void>}) {
  const reasonId = useId();
  const reasons = timeoutReasons(s), identity = `${s.reviewId}:${s.review.state}:${s.review.snapshot.deadline}`;
  const {prepared, prepare, close, changed} = usePrepared<Extract<ReviewAction, {kind: 'settleTimeout'}>>(`${identity}:${account}:${reasons.length > 0}`);
  const overdue = s.review.state === 1 && s.timestamp > s.review.snapshot.deadline;
  return <section className="min-w-0 space-y-3 rounded-xl border p-4" aria-label="Quá hạn và gửi lại">
    <h3 className="font-semibold">Quá hạn và cơ hội gửi lại bằng chứng</h3>
    {overdue && <p>Quá hạn, chưa xử lý</p>}
    {overdue && s.milestone.rejectionCount >= s.review.snapshot.attempt && <p>Milestone đã chuyển trạng thái; tài sản bảo đảm lần cũ chờ đối soát. Không áp dụng quá hạn cho bằng chứng mới.</p>}
    <ol className="space-y-3">{(s.attempts ?? []).map((a, i) => <li key={`${i}:${a.id}`} className="break-all">
      Lần {i + 1} · {a.review.state === 0 ? 'Chưa bắt đầu' : reviewStatus({...s, review: a.review})}
      <details className="timeout-technical"><summary className="tl-action tl-action--disclosure">Mã đánh giá · Thông tin lần đánh giá</summary><p className="font-mono" title={a.id}>Mã đánh giá: {a.id}</p></details>{a.review.state !== 0 && <p>Reviewer: <span title={a.review.assignedReviewer}>{a.review.assignedReviewer.slice(0, 6)}…{a.review.assignedReviewer.slice(-4)}</span> · Hạn: {reviewerTime(a.review.snapshot.deadline)}</p>}
      {a.review.state === 4 && a.lock[2] === 2 && a.lock[3] && s.inactivitySlash !== undefined && <><p>Bảo đảm bị phạt vì không phản hồi: {musdc(s.inactivitySlash)} · Tài sản bảo đảm đã được xử lý.</p><p>Reviewer đã nhận nhiệm vụ nhưng không đưa ra quyết định trước hạn.</p></>}
    </li>)}</ol>
    {s.creatorSlashCredit !== undefined && <p>Bồi hoàn do đánh giá quá hạn (tổng khoản ghi có của Creator): {musdc(s.creatorSlashCredit)} · Chỉ đọc; chưa nhận token.</p>}
    {retryStatus(s) && <p role="status">{retryStatus(s)}</p>}
    {s.milestone.state === 4 && s.milestone.retryDeadline !== undefined && <p>Hạn gửi lại bằng chứng: {reviewerTime(s.milestone.retryDeadline)}. Gửi bằng chứng mới ở phần milestone trước khi mời reviewer lần 2.</p>}
    {overdue && <><p>Bất kỳ ví nào cũng có thể xử lý đánh giá quá hạn. Đây là bước xử lý khách quan theo thời hạn của hệ thống.</p><div id={reasonId}>{reasons.map(reason => <p key={reason}>{reason}</p>)}{!account && <p>Kết nối ví để xử lý.</p>}<SendStatus blocked={blocked} updating={updating}/>{changed && <p role="alert">{TERMS_CHANGED}</p>}</div>
      <button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" aria-describedby={reasonId} disabled={!account || blocked && !updating || reasons.length > 0} onClick={() => prepare({kind: 'settleTimeout', projectId: s.projectId, reviewId: s.reviewId, snapshot: {...s.review.snapshot}})}>Xử lý đánh giá quá hạn</button></>}
    <ReviewConfirmation intent={prepared} wallet={account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={close} title="Xác nhận xử lý đánh giá quá hạn" footer={<button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={blocked || reasons.length > 0} onClick={() => {const action = prepared; close(); if (action) void execute(action);}}>Xác nhận xử lý quá hạn</button>}>
      {prepared && <div className="space-y-3 break-all"><p>Dự án {s.projectId} · Milestone ID {prepared.snapshot.milestoneId.toString()} · Lần {prepared.snapshot.attempt} · Đánh giá {prepared.reviewId}</p><p>Reviewer: {s.review.assignedReviewer}</p><p>Hạn: {reviewerTime(prepared.snapshot.deadline)}</p><p>Hợp đồng sẽ kiểm tra lại thời hạn và trạng thái. Khoản phạt vì không phản hồi: {s.inactivitySlash === undefined ? 'Chưa đọc được' : musdc(s.inactivitySlash)}. Phần bảo đảm còn lại được giải phóng; Creator được ghi có khoản bồi hoàn. Tiền chưa tự chuyển về ví.</p></div>}
    </ReviewConfirmation>
  </section>;
}
