import {ArrowRight, Check} from 'lucide-react';
import './create-project-ux.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').createStepper;
/** Preserve the caller's navigation rules. Earlier live steps are visited, not validated. */
export function CreateStepper({labels, current, onStep, completed}: {
  labels: string[]; current: number; onStep?: (index: number) => void; completed?: (index: number) => boolean;
}) {
  return <nav className="create-connected-stepper" aria-label={t().label}>
    <ol style={{gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))`}}>{labels.map((label, index) => {
      const content = <><span className="create-step-circle">{completed?.(index) ? <Check size={18} aria-hidden="true"/> : `${index + 1}.`}</span>{' '}<span>{label}</span></>;
      return <li key={label} data-reached={index < current || undefined}>
        {onStep ? <button type="button" className="tl-action tl-action--navigation" aria-current={current === index ? 'step' : undefined} onClick={() => onStep(index)}>{content}</button> : <div aria-current={current === index ? 'step' : undefined}>{content}</div>}
        {index < labels.length - 1 && <span className="create-step-connector" aria-hidden="true"><ArrowRight size={18}/></span>}
      </li>;
    })}</ol>
    <div className="create-step-mobile"><p>{t().step(current + 1, labels.length)}</p><strong>{labels[current]}</strong>{onStep && <label>{t().goTo}<select aria-label={t().goToLabel} value={current} onChange={event => onStep(Number(event.target.value))}>{labels.map((label, index) => <option key={label} value={index}>{index + 1}. {label}</option>)}</select></label>}<progress aria-label={t().progress(labels[current])} value={current + 1} max={labels.length}/></div>
  </nav>;
}
