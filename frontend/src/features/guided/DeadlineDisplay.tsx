import {formatChainTime} from '../../utils/chainTime';
/** Block time in Vietnam time; zero means the contract has not set this deadline yet. */
export function formatDeadline(timestamp: bigint) {return timestamp ? formatChainTime(timestamp) : 'Chưa bắt đầu tính hạn';}

function timeLeft(seconds: bigint) {
  const days = seconds / 86400n, hours = seconds % 86400n / 3600n, minutes = seconds % 3600n / 60n;
  return days ? `${days} ngày ${hours} giờ` : `${hours} giờ ${minutes} phút`;
}
export function DeadlineDisplay({timestamp, now}: {timestamp: bigint; now: bigint}) {
  if (!timestamp) return <span>Chưa bắt đầu tính hạn</span>;
  const remaining = timestamp - now;
  return <span>{formatDeadline(timestamp)} · {remaining > 0n ? `Còn ${timeLeft(remaining)} (tại lần đọc chain)` : 'Đã hết hạn'}</span>;
}
