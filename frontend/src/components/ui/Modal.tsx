import React, { useEffect, useId, useRef } from 'react';
import {createPortal} from 'react-dom';
import { X } from 'lucide-react';
import {messages} from '../../i18n';

const t = () => messages('sepolia').modal;

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Isolate a long-form reader from background scrolling and stacking contexts. */
  portal?: boolean;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
  portal = false,
  maxWidth = 'md'
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Tab' && isOpen && modalRef.current) {
        const controls = Array.from(modalRef.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]')).filter(el => el.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if (!first) {e.preventDefault(); modalRef.current.focus();}
        else if (e.shiftKey && (document.activeElement === first || document.activeElement === modalRef.current)) {e.preventDefault(); last?.focus();}
        else if (!e.shiftKey && document.activeElement === last) {e.preventDefault(); first.focus();}
      }
      if (e.key === 'Escape' && isOpen) {
        closeRef.current();
      }
    };
    if (isOpen) {
      const previouslyFocused = document.activeElement as HTMLElement | null;
      const body = document.body;
      const saved = {overflow: body.style.overflow, position: body.style.position, top: body.style.top, left: body.style.left, width: body.style.width};
      const scrollX = window.scrollX, scrollY = window.scrollY;
      body.style.overflow = 'hidden';
      if (portal) Object.assign(body.style, {position: 'fixed', top: `${-scrollY}px`, left: `${-scrollX}px`, width: '100%'});
      // The portal is a body child, so the rest of the app can be inert while open.
      const dialog = modalRef.current?.parentElement;
      const siblings = (portal ? Array.from(body.children).filter(el => el !== dialog) : []) as HTMLElement[];
      const previousInert = siblings.map(el => el.inert);
      siblings.forEach(el => {el.inert = true;});
      window.addEventListener('keydown', handleKeyDown);
      const frame = requestAnimationFrame(() => modalRef.current?.focus());
      return () => {
        cancelAnimationFrame(frame);
        Object.assign(body.style, saved);
        siblings.forEach((el, index) => {el.inert = previousInert[index];});
        if (portal && (window.scrollX !== scrollX || window.scrollY !== scrollY)) window.scrollTo({left: scrollX, top: scrollY, behavior: 'instant'});
        window.removeEventListener('keydown', handleKeyDown);
        previouslyFocused?.focus({preventScroll:true});
      };
    }
    return undefined;
  }, [isOpen, portal]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl'
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={`fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4 sm:p-6 ${className ?? ''}`}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`tl-modal-surface relative w-full ${maxWidthClasses[maxWidth]} bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden z-10 my-auto flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200`}
      >
        {/* Header */}
        <div data-modal-header className="flex items-start justify-between p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {description}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label={t().close}
            className="tl-action tl-action--utility shrink-0 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div data-modal-body className="min-h-0 p-5 overflow-y-auto flex-1 text-sm text-slate-700 dark:text-slate-300">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div data-modal-footer className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
  return portal ? createPortal(content, document.body) : content;
};
