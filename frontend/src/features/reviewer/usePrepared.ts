import {createElement, useCallback, useEffect, useState} from 'react';
import {messages, useLocale} from '../../i18n';

const t = () => messages('sepolia').usePrepared;

/**
 * Holds the action shown in a confirmation dialog. Reading the chain again never drops it;
 * only a change of `terms` (wallet, review, amount, eligibility) does, and `changed` lets the card say so.
 */
export function usePrepared<T>(terms: string) {
  const [prepared, setPrepared] = useState<T>();
  const [changed, setChanged] = useState(false);
  useEffect(() => {if (prepared !== undefined) {setPrepared(undefined); setChanged(true);}}, [terms]);
  const prepare = useCallback((value: T) => {setChanged(false); setPrepared(value);}, []);
  const close = useCallback(() => setPrepared(undefined), []);
  return {prepared, prepare, close, changed};
}
function TermsChanged() {useLocale(); return t().termsChanged;}
/** An element, not a string: it reads the current language when it renders. */
export const TERMS_CHANGED = createElement(TermsChanged);
