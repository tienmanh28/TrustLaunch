import type {ReactNode} from 'react';
import {presentationMode} from './presentation';
import {messages} from '../i18n';

const t = () => messages('core').presentationGate;

export function PresentationGate({children}: {children: ReactNode}) {
  const mode = presentationMode();
  if (mode === 'blocked') return <main><h1>{t().title}</h1><p>{t().text}</p></main>;
  return children;
}
