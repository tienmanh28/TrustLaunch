import {useEffect, useId, useMemo, useState} from 'react';
import {CheckCircle2, CloudUpload, Download, ExternalLink, FileText, TriangleAlert} from 'lucide-react';
import type {Hash} from 'viem';
import {rawCid} from '../../utils/cid';
import {numberLocale} from '../../utils/format';
import type {Backend} from './types';
import {messages} from '../../i18n';

const t = () => messages('core').publicFileStep;

export interface PublicFile {name: string; bytes: Uint8Array; hash: Hash}
export type FileState = {label: string; uri: string; verified: boolean; busy: boolean; check(): Promise<boolean>; problem: string; setUri(value: string): void;};
const PINATA = 'https://app.pinata.cloud/ipfs/files';

export function downloadFile({name, bytes}: Pick<PublicFile, 'name' | 'bytes'>) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
type Problem = 'noLink' | 'missing' | 'mismatch';
const problemText = (problem: Problem) => problem === 'noLink' ? t().noLink : problem === 'missing'
  ? t().missing
  : t().mismatch;
/**
 * The link is known before the upload: an IPFS address is the fingerprint of the file itself.
 * Nothing may be signed until this site has downloaded the file back and compared every byte.
 */
export function usePublicFile(file: PublicFile | undefined, backend: Backend): FileState {
  const key = file?.hash;
  const automatic = useMemo(() => {const cid = file && rawCid(file.bytes); return cid ? `ipfs://${cid}` : '';}, [key]);
  const [typed, setTyped] = useState<{key?: string; uri: string}>({uri: ''});
  const typedOr = (typed.key === key ? typed.uri : '') || automatic, uri = typedOr;
  const [seen, setSeen] = useState<{key?: string; uri: string; verified: boolean; problem?: Problem}>({uri: '', verified: false});
  const [busy, setBusy] = useState(false);
  const mine = seen.key === key && seen.uri === uri;
  return {uri, busy, verified: mine && seen.verified, problem: mine && seen.problem ? problemText(seen.problem) : '', setUri: value => setTyped({key, uri: value.trim()}),
    label: busy ? t().checking : backend.publish ? t().publishAndCheck : t().check,
    async check() {
      if (!file || busy) return false;
      const uri = backend.publish ? backend.publish(file.bytes) : typedOr;
      if (backend.publish) setTyped({key, uri});
      if (!uri) {setSeen({key, uri, verified: false, problem: 'noLink'}); return false;}
      setBusy(true);
      try {
        const result = await backend.checkFile(uri, file.hash);
        setSeen({key, uri, verified: result.status === 'match', problem: result.status === 'match' ? undefined : result.status === 'missing' ? 'missing' : 'mismatch'});
        return result.status === 'match';
      } finally {setBusy(false);}
    }};
}
export function PublicFileStep({file, state, simulated}: {file: PublicFile; state: FileState; simulated: boolean}) {
  const id = useId(), [other, setOther] = useState(false), needsLink = !rawCid(file.bytes);
  useEffect(() => {setOther(needsLink);}, [needsLink]);
  return <section className="bf-file" aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}><CloudUpload aria-hidden="true"/>{t().title}</h3>
    <p>{t().why}</p>
    <p className="bf-file-name"><FileText aria-hidden="true"/><span><strong>{file.name}</strong> · {t().size(file.bytes.length.toLocaleString(numberLocale()))}</span></p>
    {state.verified ? <p className="bf-ok" role="status"><CheckCircle2 aria-hidden="true"/>{t().verified}</p> : simulated
      ? <p>{t().simulated}</p>
      : <ol className="bf-file-steps">
        <li><span>{t().download}</span><button type="button" className="tl-action tl-action--secondary" onClick={() => downloadFile(file)}><Download aria-hidden="true"/>{t().downloadNamed(file.name)}</button></li>
        <li><span>{t().pinata}</span><a className="tl-action tl-action--secondary" href={PINATA} target="_blank" rel="noreferrer">{t().openPinata(<ExternalLink aria-hidden="true"/>)}</a></li>
        <li><span>{t().comeBack}</span></li>
      </ol>}
    {!simulated && !state.verified && <>
      {state.uri && !other && <p className="bf-uri">{t().filledLink(state.uri)}</p>}
      {other ? <label className="bf-field" htmlFor={`${id}-uri`}><span>{t().fileLink}</span>
        <input id={`${id}-uri`} defaultValue={state.uri} onChange={event => state.setUri(event.target.value)} autoComplete="off" spellCheck={false} placeholder="ipfs://…"/></label>
        : <button type="button" className="tl-action tl-action--utility" onClick={() => setOther(true)}>{t().uploadedElsewhere}</button>}
      <p className="bf-note">{t().otherPlaces}</p>
    </>}
    {state.problem && <p className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{state.problem}</p>}
    <details className="bf-more"><summary>{t().fingerprint}</summary><code>{file.hash}</code></details>
  </section>;
}
export const textBytes = (text: string) => new TextEncoder().encode(text);
