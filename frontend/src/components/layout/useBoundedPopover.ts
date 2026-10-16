import {useLayoutEffect, type RefObject} from 'react';

// Keep absolute panels in their existing stacking context; measure collision against
// the visual viewport (including zoom/keyboard), rather than assuming anchor position.
export function useBoundedPopover(root: RefObject<HTMLElement | null>, open: boolean) {
  useLayoutEffect(() => {
    if (!open) return;
    const container = root.current;
    const panel = container?.lastElementChild as HTMLElement | null;
    if (!container || !panel) return;
    const update = () => {
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const safe = getComputedStyle(container);
      const marginLeft = Math.max(16, parseFloat(safe.getPropertyValue('--popover-safe-left')) || 0);
      const marginRight = Math.max(16, parseFloat(safe.getPropertyValue('--popover-safe-right')) || 0);
      const marginBottom = Math.max(16, parseFloat(safe.getPropertyValue('--popover-safe-bottom')) || 0);
      panel.style.maxWidth = `${Math.max(0, width - marginLeft - marginRight)}px`;
      panel.style.right = '0px';
      panel.style.top = 'calc(100% + 8px)';
      panel.style.marginTop = '0px';
      const rect = panel.getBoundingClientRect();
      const shift = Math.max(left + marginLeft, Math.min(rect.left, left + width - marginRight - rect.width)) - rect.left;
      panel.style.right = `${-shift}px`;
      const panelTop = Math.max(top + 16, Math.min(rect.top, top + height - 60));
      panel.style.top = `calc(100% + ${8 + panelTop - rect.top}px)`;
      panel.style.maxHeight = `${Math.max(0, top + height - marginBottom - panelTop)}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    window.visualViewport?.addEventListener('resize', update);
    window.visualViewport?.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      window.visualViewport?.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('scroll', update);
    };
  }, [root, open]);
}
