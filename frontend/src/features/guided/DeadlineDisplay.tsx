import {formatChainTime} from '../../utils/chainTime';
import {messages} from '../../i18n';

const t = () => messages('sepolia').deadlineDisplay;
/** Block time in Vietnam time; zero means the contract has not set this deadline yet. */
export function formatDeadline(timestamp: bigint) {return timestamp ? formatChainTime(timestamp) : t().notStarted;}

function timeLeft(seconds: bigint) {
  const days = seconds / 86400n, hours = seconds % 86400n / 3600n, minutes = seconds % 3600n / 60n;
  return days ? t().daysHours(days, hours) : t().hoursMinutes(hours, minutes);
}
export function DeadlineDisplay({timestamp, now}: {timestamp: bigint; now: bigint}) {
  if (!timestamp) return <span>{t().notStarted}</span>;
  const remaining = timestamp - now;
  return <span>{formatDeadline(timestamp)} · {remaining > 0n ? t().left(timeLeft(remaining)) : t().expired}</span>;
}
