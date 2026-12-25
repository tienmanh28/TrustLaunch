import {useState} from 'react';
import {Input, type InputProps} from '../../components/ui/Input';
import {amountError, amountText, parseAmount} from '../beginner/amount';

type Props = Omit<InputProps, 'value' | 'onChange' | 'type' | 'inputMode'> & {value: number; onAmount: (value: number) => void};
/**
 * A demo amount typed under the same rule as real ones. A number field would let the browser turn "1.000" into 1.
 * Text without one clear meaning counts as 0, which every form here refuses.
 */
export function DemoAmountInput({value, onAmount, errorMessage, ...props}: Props) {
  const [text, setText] = useState(() => amountText(BigInt(Math.round(value * 1e6))));
  return <Input {...props} type="text" inputMode="decimal" value={text} errorMessage={amountError(text) ?? errorMessage}
    onChange={event => {const next = event.target.value; setText(next); onAmount(amountError(next) ? 0 : Number(parseAmount(next)) / 1e6);}}/>;
}
