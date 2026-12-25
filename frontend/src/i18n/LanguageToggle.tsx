import {useState} from 'react';
import {useToast} from '../components/feedback/ToastContext';
import {messages, setLocale, useLocale} from './index';

/** Names the other language in that language, so a visitor who cannot read this page still finds it. */
export function LanguageToggle() {
  const next = useLocale() === 'vi' ? 'en' : 'vi', [busy, setBusy] = useState(false), {addToast} = useToast();
  const name = next === 'en' ? 'English' : 'Tiếng Việt';
  const change = async () => {
    setBusy(true);
    try {await setLocale(next);}
    catch {const t = messages('core').language; addToast({type: 'error', title: t.switchFailed, message: t.switchFailedMessage});}
    finally {setBusy(false);}
  };
  return <button type="button" className="language-toggle" lang={next} aria-label={name} title={name} aria-busy={busy} onClick={() => void change()}>
    <span className="language-name" aria-hidden="true">{name}</span><span className="language-code" aria-hidden="true">{next.toUpperCase()}</span>
  </button>;
}
