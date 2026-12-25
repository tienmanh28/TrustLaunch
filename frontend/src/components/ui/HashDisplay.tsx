import {ActionIcon} from './ActionIcon';
import {writeClipboard} from '../../utils/clipboard';
import {useState} from 'react';
import {messages} from '../../i18n';

const t = () => messages('sepolia').hashDisplay;
export function HashDisplay({value}: {value: string}) {
  const [status, setStatus] = useState('');
  return <div className="hash-display"><code title={value}>{value.length > 28 ? `${value.slice(0, 16)}…${value.slice(-12)}` : value}</code><button type="button" aria-label={t().copyValue(value)} onClick={() => void writeClipboard(value).then(() => setStatus(t().copied)).catch(() => setStatus(t().copyFailed))} className="tl-action tl-action--utility tl-action--copy"><ActionIcon kind="copy"/>{t().copy}</button><details><summary className="tl-action tl-action--disclosure">{t().fullValue}</summary><code>{value}</code></details><span role="status">{status}</span></div>;
}
