const dateFormat = new Intl.DateTimeFormat('vi-VN', {timeZone:'Asia/Ho_Chi_Minh', day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
/** Block time in Vietnam time; zero means the contract has not set this deadline yet. */
export function formatDeadline(timestamp: bigint) {return timestamp ? dateFormat.format(new Date(Number(timestamp) * 1000)) : 'Chưa bắt đầu tính hạn';}

export function DeadlineDisplay({timestamp, now}: {timestamp: bigint; now: bigint}) {
  if (!timestamp) return <span>Chưa bắt đầu tính hạn</span>;
  const remaining = timestamp - now;
  const hours = remaining > 0n ? remaining / 3600n : 0n;
  const minutes = remaining > 0n ? remaining % 3600n / 60n : 0n;
  return <span>{formatDeadline(timestamp)} · {remaining > 0n ? `Còn ${hours} giờ ${minutes} phút (tại lần đọc chain)` : 'Đã hết hạn'}</span>;
}
