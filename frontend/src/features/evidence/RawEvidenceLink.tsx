import {useEffect, useRef, useState, type ReactNode} from 'react';
import {resolveIpfs, selectedIpfsRawUrl, ipfsRawUrl} from '../../utils/ipfs';
import {EvidenceRetrievalError, loadEvidencePreview} from './evidenceViewer';
/** Native external anchor; cold IPFS clicks probe bounded candidates in a user-opened tab. */
export function RawEvidenceLink({uri, href, className, children}: {uri: string; href: string; className: string; children: ReactNode}) {
  const pending = useRef<AbortController | null>(null), tab = useRef<Window | null>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {setMessage(''); return () => {pending.current?.abort(); tab.current?.close(); pending.current = null; tab.current = null;};}, [uri]);
  return <><a className={className} href={selectedIpfsRawUrl(uri) || href} target="_blank" rel="noopener noreferrer" onClick={event => {
    if (!resolveIpfs(uri) || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || selectedIpfsRawUrl(uri)) return;
    if (pending.current) {event.preventDefault(); return;}
    const opened = window.open('about:blank', '_blank');
    // If popup policy blocks the explicit tab, retain the native anchor behavior.
    if (!opened) return;
    event.preventDefault(); opened.opener = null; opened.document.title = 'IPFS'; opened.document.body.textContent = 'Đang tìm cổng truy cập IPFS…';
    const controller = new AbortController(); pending.current = controller; tab.current = opened; setMessage('Đang tìm cổng truy cập IPFS…');
    void loadEvidencePreview(uri, controller.signal).then(() => ipfsRawUrl(uri)).catch(error => {
      if (error instanceof EvidenceRetrievalError && error.gatewayUrl) return error.gatewayUrl;
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Không tìm được cổng truy cập IPFS.');
      return undefined;
    }).then(url => {
      if (controller.signal.aborted) return;
      if (url && !opened.closed) {opened.location.replace(url); setMessage('');} else opened.close();
    }).finally(() => {if (pending.current === controller) {pending.current = null; tab.current = null;}});
  }}>{children}</a>{message && <span role="status">{message}</span>}</>;
}
