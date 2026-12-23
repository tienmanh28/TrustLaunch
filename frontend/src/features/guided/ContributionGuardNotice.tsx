import {Term} from '../../components/ui/Term';
import type {ContributionGuard} from '../../blockchain/contributionGuard';

const hours = (seconds: bigint) => `${Number(seconds) / 3600} giờ`;

/** Why contributing is closed for now (known issue G2-H1). Renders nothing when contributing is allowed. */
export function ContributionGuardNotice({guard}: {guard: ContributionGuard}) {
  if (guard.status === 'allowed') return null;
  if (guard.status === 'checking') return <p role="status" data-contribution-guard="checking">Đang kiểm tra dự án đã đăng ký với <Term termKey="coordinator"/> chưa. Chưa thể góp vốn.</p>;
  const body = guard.reason === 'superseded'
    ? <>Bản v1 đã được thay thế bằng bản v2 nên không nhận thêm tiền góp. Tiền đã góp vẫn hoàn hoặc rút được như trước.</>
    : guard.reason === 'untrusted-reviewer'
    ? <><Term termKey="reviewer">Người duyệt</Term> không phải <Term termKey="coordinator"/> của TrustLaunch: không có <Term termKey="stake">stake</Term>, không có bước đăng ký. TrustLaunch chỉ mở góp vốn cho dự án dùng Coordinator của mình.</>
    : guard.reason === 'not-enrolled'
    ? <>Dự án chưa đăng ký với <Term termKey="coordinator"/>. Nếu góp đủ vốn trước khi đăng ký, tiền sẽ bị giữ trong <Term termKey="escrow">escrow</Term> và không hoàn lại được cho tới khi <Term termKey="creator"/> đăng ký. Góp vốn sẽ mở khi đăng ký hoàn tất.</>
    : guard.reason === 'terms-mismatch'
      ? <>Thời hạn đánh giá / gửi lại của dự án ({hours(guard.reviewPeriod)} / {hours(guard.retryPeriod)}) khác quy định của <Term termKey="coordinator"/> ({hours(guard.policyReviewPeriod)} / {hours(guard.policyRetryPeriod)}). Dự án này không đăng ký được, nên tiền góp đủ sẽ bị khóa trong <Term termKey="escrow">escrow</Term>.</>
      : <>Chưa đọc được trạng thái đăng ký với <Term termKey="coordinator"/> từ Sepolia. Hãy đọc lại từ chain.</>;
  return <div role="status" data-contribution-guard={guard.reason} className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
    <p className="font-semibold">Chưa thể góp vốn</p><p>{body}</p>
  </div>;
}
