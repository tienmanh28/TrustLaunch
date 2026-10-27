import {useBoundedPopover} from './useBoundedPopover';
import {createContext, useContext, useEffect, useRef, useState, type ReactNode} from 'react';

type PopoverName = 'testnet-tools' | 'wallet-status';
const Context = createContext<{active: PopoverName | null; toggle: (name: PopoverName) => void} | null>(null);

export function HeaderPopoverGroup({children, className, resetKey}: {children: ReactNode; className?: string; resetKey?: string}) {
  const [active, setActive] = useState<PopoverName | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {setActive(null);}, [resetKey]);
  useEffect(() => {
    if (!active) return;
    const panel = root.current?.querySelector<HTMLDetailsElement>(`[data-header-popover="${active}"]`);
    const outside = (event: PointerEvent) => {if (panel && !panel.contains(event.target as Node)) setActive(null);};
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setActive(null);
      panel?.querySelector<HTMLElement>(':scope > summary')?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape);};
  }, [active]);
  return <Context.Provider value={{active, toggle: name => setActive(current => current === name ? null : name)}}>
    <div ref={root} className={className}>{children}</div>
  </Context.Provider>;
}

export function HeaderPopover({name, children, className}: {name: PopoverName; children: ReactNode; className?: string}) {
  const shared = useContext(Context);
  const [localOpen, setLocalOpen] = useState(false);
  const root = useRef<HTMLDetailsElement>(null);
  const open = shared ? shared.active === name : localOpen;
  useBoundedPopover(root, open);
  return <details ref={root} className={className} data-header-popover={name} open={open} onClick={event => {
    // Only intercept this disclosure's own summary; nested details and actions retain native behavior.
    const summary = (event.target as Element).closest('summary');
    if (summary !== event.currentTarget.firstElementChild) return;
    event.preventDefault();
    if (shared) shared.toggle(name); else setLocalOpen(value => !value);
  }}>{children}</details>;
}
