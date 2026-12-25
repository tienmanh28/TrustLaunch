import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {isOwnerReview, isPortfolioPublic} from '../../app/presentation';
import {messages} from '../../i18n';

const t = () => messages('core').guidedMode;
const Context = createContext({advanced: true, toggle: () => {}});
export function GuidedModeProvider({children}: {children: ReactNode}) {
  const [advanced, setAdvanced] = useState(() => {try {return localStorage.getItem('trustlaunch.presentation') === 'advanced';} catch {return false;}});
  return <Context.Provider value={{advanced, toggle: () => setAdvanced(value => {try {localStorage.setItem('trustlaunch.presentation', value ? 'guided' : 'advanced');} catch {} return !value;})}}>{children}</Context.Provider>;
}
export const useGuidedMode = () => useContext(Context);
export function ModeToggle({onExpert, onBeginner}: {onExpert?(): void; onBeginner?(): void} = {}) {
  const {advanced, toggle} = useGuidedMode();
  return <div className="display-preference"><div role="group" aria-label={t().displayMode} className="display-options">
    <button aria-pressed={!advanced} onClick={() => {if (advanced) {toggle(); onBeginner?.();}}}>{t().beginner}</button>
    <button aria-pressed={advanced} onClick={() => {if (!advanced) toggle(); onExpert?.();}}>{t().expert}</button>
  </div></div>;
}
export function Onboarding({portalTarget}: {portalTarget?: string} = {}) {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!portalTarget) return;
    const findTarget = () => {
      const element = document.getElementById(portalTarget);
      if (element) {setTarget(element); observer.disconnect();}
    };
    const observer = new MutationObserver(findTarget);
    observer.observe(document.body, {childList: true, subtree: true});
    findTarget();
    return () => observer.disconnect();
  }, [portalTarget]);
  const [reopened, setReopened] = useState(false);
  const [open, setOpen] = useState(() => {try {return !localStorage.getItem('trustlaunch.onboarding');} catch {return false;}});
  const content = !open && !reopened ? <button className="tl-action tl-action--secondary onboarding-reopen min-h-11" onClick={() => setReopened(true)}>{t().showGuide}</button>
    : <aside className="guided-card" aria-label={t().welcome}><h2>{t().welcomeTitle}</h2><p>{t().flow}</p><p>{isOwnerReview() ? t().ownerIntro : isPortfolioPublic() ? t().unconfigured : t().publicIntro}</p><button className="tl-action tl-action--secondary min-h-11" onClick={() => {setOpen(false); setReopened(false); try {localStorage.setItem('trustlaunch.onboarding', 'seen');} catch {}}}>{t().keepExploring}</button></aside>;
  // Wait for the intended slot instead of painting here and moving the page later.
  if (portalTarget && !target) return null;
  return target ? createPortal(content, target) : content;
}
