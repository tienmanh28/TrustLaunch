import {useEffect, useId, useMemo, useState} from 'react';
import {CheckCircle2, CloudUpload, Download, ExternalLink, FileText, TriangleAlert} from 'lucide-react';
import type {Hash} from 'viem';
import {rawCid} from '../../utils/cid';
import type {Backend} from './types';

export interface PublicFile {name: string; bytes: Uint8Array; hash: Hash}
export type FileState = {label: string; uri: string; verified: boolean; busy: boolean; check(): Promise<boolean>; problem: string; setUri(value: string): void;};
const PINATA = 'https://app.pinata.cloud/ipfs/files';

export function downloadFile({name, bytes}: Pick<PublicFile, 'name' | 'bytes'>) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart]));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/**
 * The link is known before the upload: an IPFS address is the fingerprint of the file itself.
 * Nothing may be signed until this site has downloaded the file back and compared every byte.
 */
export function usePublicFile(file: PublicFile | undefined, backend: Backend): FileState {
  const key = file?.hash;
  const automatic = useMemo(() => {const cid = file && rawCid(file.bytes); return cid ? `ipfs://${cid}` : '';}, [key]);
  const [typed, setTyped] = useState<{key?: string; uri: string}>({uri: ''});
  const typedOr = (typed.key === key ? typed.uri : '') || automatic, uri = typedOr;
  const [seen, setSeen] = useState<{key?: string; uri: string; verified: boolean; problem: string}>({uri: '', verified: false, problem: ''});
  const [busy, setBusy] = useState(false);
  const mine = seen.key === key && seen.uri === uri;
  return {uri, busy, verified: mine && seen.verified, problem: mine ? seen.problem : '', setUri: value => setTyped({key, uri: value.trim()}),
    label: busy ? 'Đang kiểm tra file…' : backend.publish ? 'Đưa file lên và kiểm tra' : 'Kiểm tra file',
    async check() {
      if (!file || busy) return false;
      const uri = backend.publish ? backend.publish(file.bytes) : typedOr;
      if (backend.publish) setTyped({key, uri});
      if (!uri) {setSeen({key, uri, verified: false, problem: 'Bạn dán đường dẫn của file vào ô bên trên nhé.'}); return false;}
      setBusy(true);
      try {
        const result = await backend.checkFile(uri, file.hash);
        setSeen({key, uri, verified: result.status === 'match', problem: result.status === 'match' ? '' : result.status === 'missing'
          ? 'Chưa thấy file ở đường dẫn này. Nếu bạn vừa đưa lên, đợi khoảng một phút rồi kiểm tra lại.'
          : 'File ở đường dẫn này khác với file của bạn. Bạn tải lại file ở bước 1 rồi đưa đúng file đó lên nhé.'});
        return result.status === 'match';
      } finally {setBusy(false);}
    }};
}
export function PublicFileStep({file, state, simulated}: {file: PublicFile; state: FileState; simulated: boolean}) {
  const id = useId(), [other, setOther] = useState(false), needsLink = !rawCid(file.bytes);
  useEffect(() => {setOther(needsLink);}, [needsLink]);
  return <section className="bf-file" aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}><CloudUpload aria-hidden="true"/>Đưa file lên nơi ai cũng xem được</h3>
    <p>Blockchain chỉ giữ dấu vân tay của file. File phải nằm ở nơi công khai thì người khác mới đọc được. Trang sẽ tải file về, so từng chữ với file của bạn rồi mới cho ký.</p>
    <p className="bf-file-name"><FileText aria-hidden="true"/><span><strong>{file.name}</strong> · {file.bytes.length.toLocaleString('vi-VN')} byte</span></p>
    {state.verified ? <p className="bf-ok" role="status"><CheckCircle2 aria-hidden="true"/>Đã thấy file và nội dung khớp hoàn toàn. Bạn ký được rồi.</p> : simulated
      ? <p>Trang đã tạo file này từ những gì bạn vừa viết. Ở bản thật, bạn tải nó về rồi đưa lên một trang cất file công khai miễn phí, có hướng dẫn từng bước. Ở đây chỉ cần bấm nút bên dưới.</p>
      : <ol className="bf-file-steps">
        <li><span>Tải file về máy. Trang đã tạo nó từ những gì bạn vừa viết, nên đừng sửa gì trong file.</span><button type="button" className="tl-action tl-action--secondary" onClick={() => downloadFile(file)}><Download aria-hidden="true"/>Tải {file.name}</button></li>
        <li><span>Mở Pinata, một trang cất file công khai. Lần đầu bạn tạo tài khoản miễn phí. Sau đó chọn Add, File Upload, để chế độ Public và chọn đúng file vừa tải.</span><a className="tl-action tl-action--secondary" href={PINATA} target="_blank" rel="noreferrer">Mở Pinata<ExternalLink aria-hidden="true"/><span className="sr-only"> (mở tab mới)</span></a></li>
        <li><span>Quay lại đây và bấm nút <strong>Kiểm tra file</strong> ở cuối thẻ.</span></li>
      </ol>}
    {!simulated && !state.verified && <>
      {state.uri && !other && <p className="bf-uri">Đường dẫn trang đã điền sẵn: <code>{state.uri}</code></p>}
      {other ? <label className="bf-field" htmlFor={`${id}-uri`}><span>Đường dẫn file (ipfs://… hoặc https://…)</span>
        <input id={`${id}-uri`} defaultValue={state.uri} onChange={event => state.setUri(event.target.value)} autoComplete="off" spellCheck={false} placeholder="ipfs://…"/></label>
        : <button type="button" className="tl-action tl-action--utility" onClick={() => setOther(true)}>Mình đã đưa file lên chỗ khác</button>}
      <p className="bf-note">Không thích Pinata? Chỗ nào cho đường dẫn https:// mở ra đúng file này cũng được.</p>
    </>}
    {state.problem && <p className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{state.problem}</p>}
    <details className="bf-more"><summary>Dấu vân tay của file</summary><code>{file.hash}</code></details>
  </section>;
}
export const textBytes = (text: string) => new TextEncoder().encode(text);
