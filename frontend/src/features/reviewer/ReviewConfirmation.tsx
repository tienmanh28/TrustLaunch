import {useEffect} from 'react';
import {Modal, type ModalProps} from '../../components/ui/Modal';
// Confine keyboard focus to this slice's confirmation, retaining the existing
// modal's Escape and focus-return behavior without changing Phase 2 dialogs.
export function ReviewConfirmation(props: ModalProps) {
  useEffect(() => {
    if (!props.isOpen) return;
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const dialog = document.querySelector('[role="dialog"][aria-modal="true"]');
      const controls = [...(dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]') ?? [])];
      if (!controls.length) {event.preventDefault(); return;}
      const first = controls[0], last = controls[controls.length - 1], focused = document.activeElement;
      if (event.shiftKey && (focused === first || !controls.includes(focused as HTMLElement))) {event.preventDefault(); last.focus();}
      else if (!event.shiftKey && (focused === last || !controls.includes(focused as HTMLElement))) {event.preventDefault(); first.focus();}
    };
    window.addEventListener('keydown', trap);
    return () => window.removeEventListener('keydown', trap);
  }, [props.isOpen]);
  return <Modal {...props}/>;
}
