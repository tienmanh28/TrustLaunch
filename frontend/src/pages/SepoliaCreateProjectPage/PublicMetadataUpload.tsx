import {ActionIcon} from '../../components/ui/ActionIcon';
import {useState} from 'react';
import {prepareProjectMetadata, type ProjectMetadata} from '../../blockchain/registry';
import {configuredPinningUrl, uploadPublicMetadata, verifyPublicPin, type PublicPin} from '../../blockchain/publicPinning';
import {readableError} from '../../blockchain/transactions';
export function PublicMetadataUpload({metadata, onVerified, disabled}: {metadata: () => ProjectMetadata; onVerified: (uri: string) => void; disabled: boolean}) {
  const [accessToken, setAccessToken] = useState('');
  const [pin, setPin] = useState<PublicPin>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  let endpoint: string | undefined;
  try { endpoint = configuredPinningUrl(); } catch { return <p role="alert">Cấu hình public pinning URL không hợp lệ.</p>; }
  if (!endpoint) return <p className="text-sm text-slate-600">Public upload chưa cấu hình. Có thể tải file metadata và nhập URI đã pin.</p>;
  const upload = async () => {
    setBusy(true); setNotice('');
    try {
      const prepared = prepareProjectMetadata(metadata());
      const result = await uploadPublicMetadata(endpoint!, accessToken, prepared.bytes);
      setPin(result); setAccessToken('');
      await verifyPublicPin(result);
      onVerified(result.uri); setNotice('Đã upload và xác minh byte/hash qua gateway công khai.');
    } catch (cause) { setNotice(readableError(cause)); }
    finally { setBusy(false); }
  };
  const readback = async () => {
    if (!pin) return;
    setBusy(true); setNotice('');
    try {
      if (prepareProjectMetadata(metadata()).hash.toLowerCase() !== pin.hash.toLowerCase())
        throw new Error('Form đã đổi so với metadata đã pin. Khôi phục nội dung hoặc upload bản mới.');
      await verifyPublicPin(pin); onVerified(pin.uri); setNotice('Public readback byte/hash PASS.');
    } catch (cause) { setNotice(readableError(cause)); }
    finally { setBusy(false); }
  };
  return <section className="space-y-3 rounded-xl border p-4">
    <h2 className="font-semibold">Upload metadata công khai · Pinata</h2>
    <p className="text-sm">Mã truy cập do backend cấp, không phải Pinata API key. Nội dung metadata sẽ công khai.</p>
    <label className="block text-sm">Mã truy cập upload<input type="password" autoComplete="off" className="ml-3 rounded border px-3 py-2" value={accessToken} onChange={event => setAccessToken(event.target.value)} /></label>
    <button className="tl-action tl-action--secondary text-teal-700 disabled:opacity-50" disabled={disabled || busy || !accessToken.trim()} onClick={() => void upload()}>{busy ? 'Đang xử lý…' : 'Upload và xác minh public metadata'}</button>
    {pin && <><p className="break-all text-sm">CID đã upload: {pin.uri} · hash {pin.hash}</p><button className="tl-action tl-action--utility tl-action--refresh text-teal-700 disabled:opacity-50" disabled={disabled || busy} onClick={() => void readback()}><ActionIcon kind="refresh"/>Thử lại public readback</button></>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>;
}
