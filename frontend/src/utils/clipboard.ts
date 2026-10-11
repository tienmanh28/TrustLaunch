/** Copy the canonical value; reject on failure so callers can show feedback. */
export async function writeClipboard(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(value); return; } catch { /* Try the local development fallback. */ }
  }
  const previous = document.activeElement as HTMLElement | null;
  const selection = document.getSelection();
  const ranges = selection ? Array.from({length: selection.rangeCount}, (_, i) => selection.getRangeAt(i).cloneRange()) : [];
  const field = document.createElement('textarea');
  field.value = value;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(field);
  try {
    field.select();
    if (!document.execCommand?.('copy')) throw new Error('Clipboard unavailable');
  } finally {
    field.remove();
    previous?.focus({preventScroll: true});
    if (selection) {selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range));}
  }
}
