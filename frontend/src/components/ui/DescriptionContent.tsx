import {TechnicalValue} from './TechnicalValue';
import type {ReactNode} from 'react';
import './description-content.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').descriptionContent;
// Display grouping only; prose is never treated as live state or contract configuration.
const reference = /\b(Registry|ReviewCoordinator|ReviewerStaking|Coordinator|Creator|Reviewer|Escrow|Project ID|ProjectId|Chain ID)\s*:?\s*(0x[0-9a-fA-F]{40,64}|\d+)/g;
function technicalText(text: string): ReactNode {
  return text.split(/(0x[0-9a-fA-F]{40,64}|ipfs:\/\/[^\s]+)/).map((part, index) => /^(?:0x|ipfs:\/\/)/.test(part) ? <code key={index}>{part}</code> : part);
}
function isNotice(sentence: string) {
  return /\bhistorical\b.*\bsuperseded\b|\bhistorical evidence\b|\bnot completed results\b|^No (?:research delivery|reviewer decision|production acceptance claim)\b|^This is (?:an? |explicit )*(?:mock-token |test )?acceptance fixture\b/i.test(sentence.trim());
}
function summaryText(paragraph: string) {
  const colon = paragraph.indexOf(':');
  const points = colon >= 0 ? paragraph.slice(colon + 1).trim().split(/,\s+/) : [];
  // A labeled descriptive list stays descriptive; it does not become protocol steps.
  return points.length >= 4 ? <><p>{technicalText(paragraph.slice(0, colon + 1))}{' '}</p><ul className="description-facts">{points.map((point, index) => <li key={index}>{technicalText(point)}{index < points.length - 1 ? ', ' : ''}</li>)}</ul></> : <p>{technicalText(paragraph)}</p>;
}
export function DescriptionContent({text, heading = 'h3'}: {text: string; heading?: 'h3' | 'h5'}) {
  const Heading = heading;
  const overview: string[] = [], notes: string[] = [], contracts: {label: string; value: string}[] = [];
  for (const paragraph of text.split(/\n\s*\n/)) for (const sentence of paragraph.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ỹ])/)) {
    const refs = [...sentence.matchAll(reference)];
    if (refs.length && !sentence.replace(reference, '').replace(/[\s;,.]/g, '')) contracts.push(...refs.map(match => ({label: match[1], value: match[2]})));
    else if (isNotice(sentence)) notes.push(sentence);
    else if (sentence.trim()) overview.push(sentence);
  }
  return <div className="description-content">
    {overview.length > 0 && <section className="description-section"><Heading>{t().summary}</Heading><div className="description-prose">{overview.map((paragraph, index) => <div key={index}>{summaryText(paragraph)}{index < overview.length - 1 ? ' ' : ''}</div>)}</div></section>}
    {contracts.length > 0 && <section className="description-section"><Heading>{t().contracts}</Heading><dl className="description-fields">{contracts.map((field, index) => <div key={index}><dt>{field.label}</dt><dd><TechnicalValue value={field.value} label={field.label}/></dd></div>)}</dl></section>}
    {notes.length > 0 && <aside className="description-notice"><Heading>{t().notes}</Heading><ul>{notes.map((note, index) => <li key={index}>{technicalText(note)}</li>)}</ul></aside>}
  </div>;
}
export function AcceptanceCriteria({items}: {items: {criteria: string}[]}) {
  return <section className="description-section acceptance-section"><h3>{t().goals}</h3><ol className="acceptance-list">{items.map((item, index) => {
    const sentences = item.criteria.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ỹ])/), notices = sentences.filter(isNotice);
    const goal = sentences.filter(sentence => !isNotice(sentence)).join(' ');
    return <li key={index}><span className="acceptance-number" aria-hidden="true">{index + 1}</span><div><h4>{t().milestone(index + 1)}</h4>
      {goal && <ul className="criteria-points">{goal.split(/;\s*/).map((point, i, points) => <li key={i}>{technicalText(point)}{i < points.length - 1 ? '; ' : ''}</li>)}</ul>}
      {notices.length > 0 && <aside className="description-notice acceptance-notice"><h5>{t().notes}</h5><ul>{notices.map((note, i) => <li key={i}>{technicalText(note)}</li>)}</ul></aside>}
    </div></li>;
  })}</ol></section>;
}
