import {useEffect, useRef, useState} from 'react';
import {Check, Copy} from 'lucide-react';
import {writeClipboard} from '../../utils/clipboard';
export function CopyButton({value, label}: {value: string; label: string}) {
  const [status, setStatus] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await writeClipboard(value);
      setStatus('Copied');
    } catch { setStatus('Copy unavailable. Use the full value in Thông tin kỹ thuật.'); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(''), 2500);
  }
  return <><button className="tl-action tl-action--utility tl-action--copy registry-copy" type="button" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={() => void copy()}>
    {status === 'Copied' ? <Check size={16}/> : <Copy size={16}/>}
  </button><span className="registry-copy-status" role="status">{status}</span></>;
}

/** Presentation only: canonical value is copied and remains available in full. */
export function TechnicalValue({value, label}: {value: string; label: string}) {
  const display = value.length > 25 ? `${value.slice(0, 10)}…${value.slice(-8)}` : value;
  return <div className="technical-value"><div className="technical-value-preview"><code title={value} aria-label={value}>{display}</code><CopyButton value={value} label={label}/></div>
    {display !== value && <details><summary className="tl-action tl-action--disclosure">Giá trị đầy đủ</summary><code>{value}</code></details>}
  </div>;
}
