import {humanCreateError} from './createCopy';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useState} from 'react';
import {prepareProjectMetadata, type ProjectMetadata} from '../../blockchain/registry';
import {configuredPinningUrl, uploadPublicMetadata, verifyPublicPin, type PublicPin} from '../../blockchain/publicPinning';
import {readableError} from '../../blockchain/transactions';
export function PublicMetadataUpload({metadata, onVerified, disabled, onManualFallback}: {metadata: () => ProjectMetadata; onVerified: (uri: string) => void; disabled: boolean; onManualFallback?: () => void}) {
  const [accessToken, setAccessToken] = useState('');
  const [pin, setPin] = useState<PublicPin>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [technicalError, setTechnicalError] = useState('');
  let endpoint: string | undefined;
  try { endpoint = configuredPinningUrl(); } catch { return <section className="create-storage-note"><p role="alert">TrustLaunch chưa thể lưu thông tin dự án. Hãy dùng cách thủ công trong tùy chọn nâng cao.</p>{onManualFallback && <button type="button" className="tl-action tl-action--secondary" onClick={onManualFallback}>Mở tùy chọn nâng cao</button>}</section>; }
  if (!endpoint) return <section className="create-storage-note"><p>TrustLaunch chưa thể tự động lưu thông tin dự án.</p><p>Bạn có thể dùng cách thủ công trong phần Tùy chọn nâng cao.</p>{onManualFallback && <button type="button" className="tl-action tl-action--secondary" onClick={onManualFallback}>Mở tùy chọn nâng cao</button>}</section>;
  const upload = async () => {
    setBusy(true); setNotice(''); setTechnicalError('');
    try {
      const prepared = prepareProjectMetadata(metadata());
      const result = await uploadPublicMetadata(endpoint!, accessToken, prepared.bytes);
      setPin(result); setAccessToken('');
      await verifyPublicPin(result);
      onVerified(result.uri); setNotice('Đã lưu và kiểm tra thông tin dự án. Bạn có thể tiếp tục tạo.');
    } catch (cause) { const raw = readableError(cause); setTechnicalError(raw); setNotice(humanCreateError(raw)); }
    finally { setBusy(false); }
  };
  const readback = async () => {
    if (!pin) return;
    setBusy(true); setNotice(''); setTechnicalError('');
    try {
      if (prepareProjectMetadata(metadata()).hash.toLowerCase() !== pin.hash.toLowerCase())
        throw new Error('Form đã đổi so với metadata đã pin. Khôi phục nội dung hoặc upload bản mới.');
      await verifyPublicPin(pin); onVerified(pin.uri); setNotice('Đã kiểm tra lại thông tin đã lưu. Nội dung khớp bản nháp.');
    } catch (cause) { const raw = readableError(cause); setTechnicalError(raw); setNotice(humanCreateError(raw)); }
    finally { setBusy(false); }
  };
  return <section className="space-y-3 rounded-xl border p-4">
    <h2 className="font-semibold">Lưu thông tin dự án</h2>
    <p className="text-sm">Dùng mã lưu thông tin do TrustLaunch cấp. Thông tin dự án sẽ được công khai; không nhập khóa bí mật của ví.</p>
    <label className="block text-sm">Mã lưu thông tin<input type="password" autoComplete="off" className="ml-3 rounded border px-3 py-2" value={accessToken} onChange={event => setAccessToken(event.target.value)} /></label>
    <button className="tl-action tl-action--secondary text-teal-700 disabled:opacity-50" disabled={disabled || busy || !accessToken.trim()} onClick={() => void upload()}>{busy ? 'Đang xử lý…' : 'Lưu và kiểm tra thông tin'}</button>
    {pin && <><details><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật</summary><p className="break-all text-sm">CID đã upload: {pin.uri} · hash {pin.hash}</p></details><button className="tl-action tl-action--utility tl-action--refresh text-teal-700 disabled:opacity-50" disabled={disabled || busy} onClick={() => void readback()}><ActionIcon kind="refresh"/>Kiểm tra lại thông tin đã lưu</button></>}
    {notice && <p role="status" className="text-sm">{notice}</p>}{technicalError && <details><summary className="tl-action tl-action--disclosure">Chi tiết kỹ thuật</summary><p className="break-all">{technicalError}</p></details>}
  </section>;
}
