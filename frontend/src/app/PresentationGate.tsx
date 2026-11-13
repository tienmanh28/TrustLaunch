import type {ReactNode} from 'react';
import {presentationMode} from './presentation';

export function PresentationGate({children}: {children: ReactNode}) {
  const mode = presentationMode();
  if (mode === 'blocked') return <main><h1>Cấu hình presentation không hợp lệ</h1><p>Ứng dụng đã dừng; không truy cập ví hoặc giao dịch.</p></main>;
  return children;
}
