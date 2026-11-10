import {useEffect, useId, useRef, useState, type ReactNode} from 'react';
import {useBoundedPopover} from '../layout/useBoundedPopover';
import {glossaryEntry, type GlossaryKey} from './glossary';
import './term.css';

type TermProps =
  | {termKey: GlossaryKey; children?: ReactNode; explain?: never}
  | {explain: string; children: ReactNode; termKey?: never};

/**
 * Inline technical term with a one-sentence explanation.
 * Opens on tap, click or keyboard focus. Closes on Escape, a second click, a tap outside or blur.
 * The explanation is always exposed through aria-describedby, even while the popover is hidden.
 * Do not place inside another interactive element (link or button).
 */
export function Term(props: TermProps) {
  const entry = props.termKey ? glossaryEntry(props.termKey) : null;
  const explain = entry ? entry.explain : props.explain;
  const label = props.children ?? entry?.term;
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  // Focus that comes from a pointer is left to onClick, so one click does not open and then close.
  const pointerFocus = useRef(false);
  useBoundedPopover(root, open);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {if (!root.current?.contains(event.target as Node)) setOpen(false);};
    // Capture phase so an open term handles Escape before an enclosing Modal or menu closes itself.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);
  return <span ref={root} className="term">
    <button type="button" className="term-trigger" aria-expanded={open} aria-describedby={id}
      onPointerDown={() => {pointerFocus.current = true;}}
      onFocus={() => {if (!pointerFocus.current) setOpen(true);}}
      onBlur={event => {pointerFocus.current = false; if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false);}}
      onClick={() => {pointerFocus.current = false; setOpen(value => !value);}}>
      {label}
    </button>
    <span id={id} role="tooltip" className="term-popover" hidden={!open}><span className="term-popover-text">{explain}</span></span>
  </span>;
}
