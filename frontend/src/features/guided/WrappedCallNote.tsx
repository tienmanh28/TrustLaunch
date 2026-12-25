import {messages} from '../../i18n';

const t = () => messages('core').wrappedCallNote;
/** MetaMask's delegation framework. Seen on Sepolia on 2026-12-24 in tx 0x4c5775f1…ea545, which carried contribute(). */
export const DELEGATION_MANAGER = '0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3';

/** Shown before every wallet request: the wallet may display another contract than the one that this page names. */
export function WrappedCallNote() {
  return <details className="beginner-tooltip" data-testid="wrapped-call-note"><summary className="tl-action tl-action--disclosure">{t().question}</summary>
    <p>{t().why(DELEGATION_MANAGER)}</p>
    <p>{t().whatToDo}</p></details>;
}
