import {ActionIcon} from './ActionIcon';
import {writeClipboard} from '../../utils/clipboard';
import {useState} from 'react';
export function HashDisplay({value}: {value: string}) {
  const [status, setStatus] = useState('');
  return <div className="hash-display"><code title={value}>{value.length > 28 ? `${value.slice(0, 16)}…${value.slice(-12)}` : value}</code><button type="button" aria-label={`Sao chép ${value}`} onClick={() => void writeClipboard(value).then(() => setStatus('Đã sao chép')).catch(() => setStatus('Chưa sao chép được; mở giá trị đầy đủ.'))} className="tl-action tl-action--utility tl-action--copy"><ActionIcon kind="copy"/>Sao chép</button><details><summary className="tl-action tl-action--disclosure">Giá trị đầy đủ</summary><code>{value}</code></details><span role="status">{status}</span></div>;
}
