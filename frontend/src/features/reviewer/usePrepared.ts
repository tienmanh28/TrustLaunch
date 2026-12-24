import {useCallback, useEffect, useState} from 'react';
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
export const TERMS_CHANGED = 'Dữ liệu trên chain đã đổi nên cửa sổ xác nhận đã đóng. Chưa có gì được gửi đi. Xem lại rồi bấm lần nữa.';
