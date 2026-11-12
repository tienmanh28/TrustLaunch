import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDown, Check, Copy, Fingerprint, RotateCcw, ShieldCheck} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {createSignatureForm, MAX_SIGNATURE_JSON_CHARS, SIGNATURE_FIXTURES, signatureFixture,
  type SignatureFixtureId, type SignatureForm} from './signatureFixtures';
import type {SignatureJob, SignatureReply} from './signatureLabUi';
import './signature-lab.css';

type Result = Extract<SignatureReply, {kind: 'result'}>;
const STATUS = {valid: 'VALID', 'signer-mismatch': 'SIGNER MISMATCH', 'invalid-signature': 'INVALID SIGNATURE'};
function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [copied, setCopied] = useState(false), [error, setError] = useState(false);
  const active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setCopied(false); setError(false); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={'Sao chép ' + label}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) {setCopied(true); setError(false);}}
      catch {if (active.current && latest.current === captured) setError(true);}}}>{copied ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}{copied ? 'Đã sao chép' : 'Sao chép'}</button></div>
    <code data-testid={testId}>{value}</code>{error && <p role="alert">Chưa sao chép được; bạn có thể chọn giá trị và sao chép trực tiếp.</p>}</div>;
}

export function SignatureLabPage() {
  const [form, setForm] = useState<SignatureForm>(() => createSignatureForm()), [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false), [systemError, setSystemError] = useState(''), [notice, setNotice] = useState('Chọn mẫu công khai, rồi phân tích để bắt đầu.');
  const worker = useRef<Worker | null>(null), epoch = useRef(0);
  const fixture = signatureFixture(form.fixtureId), errors = result?.errors ?? {};
  function cancel() {epoch.current++; worker.current?.terminate(); worker.current = null;}
  useEffect(() => () => cancel(), []);
  function invalidate() {cancel(); setBusy(false); setResult(null); setSystemError('');}
  function edit(change: Partial<SignatureForm>) {
    invalidate(); setForm(previous => ({...previous, ...change})); setNotice('Đầu vào đã đổi. Chữ ký không được tạo lại; hãy phân tích lần nữa.');
  }
  function reset(id: SignatureFixtureId = form.fixtureId) {
    invalidate(); setForm(createSignatureForm(id)); setNotice('Đã khôi phục fixture, chữ ký và policy mẫu.');
  }
  const message = useMemo(() => {
    if (form.messageJson.length > MAX_SIGNATURE_JSON_CHARS) return null;
    try {const value = JSON.parse(form.messageJson); return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;}
    catch {return null;}
  }, [form.messageJson]);
  function signedField(field: string, value: string) {if (message) edit({messageJson: JSON.stringify({...message, [field]: value}, null, 2)});}
  function run() {
    invalidate(); const id = epoch.current; setBusy(true); setNotice('Đang hash và kiểm tra trong Web Worker…');
    try {
      const instance = new Worker(new URL('./signatureLab.worker.ts', import.meta.url), {type: 'module'}); worker.current = instance;
      function fail() {
        if (worker.current !== instance || epoch.current !== id) return;
        cancel(); setBusy(false); setSystemError('Không hoàn tất được tính toán. Hãy thử lại với trình duyệt hỗ trợ Web Worker.'); setNotice('Tác vụ đã dừng.');
      }
      instance.onerror = event => {event.preventDefault(); fail();}; instance.onmessageerror = fail;
      instance.onmessage = (event: MessageEvent<SignatureReply>) => {
        if (worker.current !== instance || epoch.current !== id || event.data.id !== id) return;
        instance.terminate(); worker.current = null; setBusy(false);
        if (event.data.kind === 'result') {setResult(event.data); setNotice('Đã kiểm tra đầu vào hiện tại. Đọc riêng kết quả mật mã và policy.');}
        else {setSystemError('Có lỗi tính toán. Chưa có kết quả mới; hãy thử lại.'); setNotice('Tác vụ đã dừng.');}
      };
      instance.postMessage({id, form} satisfies SignatureJob);
    } catch {cancel(); setBusy(false); setSystemError('Không khởi tạo được Web Worker. Chưa thực hiện tính toán.'); setNotice('Cần trình duyệt hỗ trợ Worker.');}
  }
  function field(key: keyof SignatureForm, label: string, maxLength = 1025, numeric = false) {
    return <label className="sig-field">{label}<input aria-label={label} value={form[key]} maxLength={maxLength} spellCheck={false}
      autoComplete="off" inputMode={numeric ? 'numeric' : undefined} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? 'sig-error-' + key : undefined}
      onChange={event => edit({[key]: event.target.value})}/>{errors[key] && <span id={'sig-error-' + key} className="sig-error">{errors[key]}</span>}</label>;
  }
  const verification = result?.verification, policy = result?.policy;
  const policyStatus = policy ? [!policy.nonceValid && (policy.reasons.includes('nonce-used') ? 'NONCE USED' : 'UNEXPECTED NONCE'),
    !policy.deadlineValid && 'DEADLINE EXPIRED'].filter(Boolean).join(' · ') || 'ACCEPTED' : '';
  return <div className="signature-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><Fingerprint size={17} aria-hidden="true"/>PHÒNG THÍ NGHIỆM BLOCKCHAIN</span>
      <h1>Signature / EIP-712 Lab</h1><p>Một thông điệp có cấu trúc. Một chữ ký có sẵn. Khám phá điều gì được ký và vì sao chữ ký đúng vẫn có thể bị ứng dụng từ chối.</p>
      <div className="sig-badges"><span>EOA · EIP-712</span><span>Local · không cần ví</span><span>Không ký hoặc gửi giao dịch</span></div></header>
    <section className="sig-panel sig-fixture" aria-labelledby="sig-fixture-title"><div><h2 id="sig-fixture-title">01 · Chọn mẫu công khai</h2>
      <p>Ether Mail là mẫu công khai của EIP-712; Authorization là vector giáo dục được đối chiếu độc lập ở P6-SIG-01. Không cần cung cấp private key.</p></div>
      <label className="sig-field">Fixture<select aria-label="Fixture" value={form.fixtureId} onChange={event => reset(event.target.value as SignatureFixtureId)}>
        {SIGNATURE_FIXTURES.map(sample => <option key={sample.id} value={sample.id}>{sample.title}</option>)}</select></label>
      <button type="button" className="tl-action tl-action--secondary" onClick={() => reset()}><RotateCcw size={15} aria-hidden="true"/>Khôi phục fixture</button>
    </section>
    <div className="sig-grid">
      <section className="sig-panel" aria-labelledby="sig-data-title"><h2 id="sig-data-title">02 · Typed data đang kiểm tra</h2>
        <p className="sig-help">Schema xác định tên và kiểu từng trường. Domain phân biệt ứng dụng/phiên bản/chain/contract; không có chain nào được kết nối.</p>
        <details className="sig-schema"><summary>Schema · {fixture.document.primaryType}</summary><pre>{JSON.stringify(fixture.document.types, null, 2)}</pre></details>
        <h3>EIP-712 domain</h3><div className="sig-fields">{field('name', 'Domain name')}{field('version', 'Domain version')}
          {field('chainId', 'Chain ID', 79, true)}{field('verifyingContract', 'Verifying contract', 100)}</div>
        <label className="sig-field sig-message">Message JSON<textarea aria-label="Message JSON" rows={9} maxLength={MAX_SIGNATURE_JSON_CHARS + 1} spellCheck={false}
          value={form.messageJson} aria-invalid={!!errors.messageJson} aria-describedby={'sig-json-help' + (errors.messageJson ? ' sig-error-messageJson' : '')} onChange={event => edit({messageJson: event.target.value})}/></label>
        <p id="sig-json-help" className="sig-help">Tối đa 16.384 ký tự JSON. Giữ nguyên UTF-8. Với uint256 lớn, nhập chuỗi thập phân trong dấu nháy để tránh mất precision.</p>
        {errors.messageJson && <p id="sig-error-messageJson" className="sig-error">{errors.messageJson}</p>}
        <div className="sig-tamper" aria-label="Thử sửa dữ liệu"><button type="button" disabled={!message} onClick={() => signedField(form.fixtureId === 'mail' ? 'contents' : 'action', 'Nội dung đã sửa')}>Đổi message</button>
          <button type="button" onClick={() => edit({chainId: '2'})}>Sai chain ID</button><button type="button" onClick={() => edit({expectedSigner: '0x1111111111111111111111111111111111111111'})}>Sai signer</button>
          <button type="button" onClick={() => edit({signature: '0x' + '00'.repeat(64) + '1b'})}>Chữ ký không hợp lệ</button></div>
        {field('signature', 'Signature · 65 byte', 512)}{field('expectedSigner', 'Expected signer', 100)}
        <details className="sig-original"><summary>Chữ ký fixture gốc được giữ nguyên</summary>
          <CopyValue label="Signature fixture gốc" value={fixture.signature} testId="sig-original-signature"/>
          <CopyValue label="Expected signer fixture gốc" value={fixture.expectedSigner}/>
          <p>Đổi message/domain không tạo chữ ký mới. Chữ ký ở ô trên chỉ đổi khi bạn sửa trực tiếp hoặc khôi phục/chọn fixture.</p></details>
      </section>
      <section className="sig-panel sig-analysis" aria-labelledby="sig-analysis-title" aria-busy={busy}><h2 id="sig-analysis-title">03 · Hash & kiểm chứng mật mã</h2>
        <div className="sig-formula"><span>0x1901</span><span>domainSeparator</span><span>messageHash</span><ArrowDown size={18} aria-hidden="true"/><strong>Keccak-256 → signingDigest</strong></div>
        <p className="sig-help sig-formula-text">Keccak256(0x1901 || domainSeparator || messageHash)</p>
        <p className="sig-help">Signing digest là dữ liệu băm để ký; khác chữ ký ECDSA và địa chỉ recovered signer.</p>
        <Button size="sm" leftIcon={<ShieldCheck size={16}/>} disabled={busy || form.messageJson.length > MAX_SIGNATURE_JSON_CHARS} onClick={run}>Phân tích và xác minh</Button>
        <div role="status" className="sig-notice" aria-live="polite">{busy && <span className="sig-spinner" aria-hidden="true"/>}{notice}</div>
        {busy && <button type="button" className="tl-action tl-action--secondary" onClick={() => {invalidate(); setNotice('Đã dừng tác vụ; kết quả cũ sẽ bị bỏ qua.');}}>Dừng tính toán</button>}
        {systemError && <p role="alert" className="sig-error">{systemError}</p>}
        {form.messageJson.length > MAX_SIGNATURE_JSON_CHARS && <p role="alert" className="sig-error">Message JSON vượt giới hạn 16.384 ký tự.</p>}
        {!result?.hashes && !busy && <div className="sig-empty"><Fingerprint size={32} aria-hidden="true"/><h3>Khám phá từng lớp của chữ ký</h3><p>Phân tích fixture để xem ba hashes và địa chỉ được khôi phục. Mọi phép tính chạy local.</p></div>}
        {result?.hashes && <div className="sig-hashes"><CopyValue label="Domain separator" value={result.hashes.domainSeparator} testId="sig-domain-hash"/>
          <CopyValue label="Message struct hash" value={result.hashes.messageHash} testId="sig-message-hash"/>
          <CopyValue label="Signing digest" value={result.hashes.signingDigest} testId="sig-digest"/></div>}
        {verification && <div className={'sig-crypto sig-state ' + (verification.cryptographicallyValid ? 'sig-good' : 'sig-bad')} role="status" data-testid="sig-crypto-result">
          <h3>Cryptographic verification</h3><strong>{STATUS[verification.status]}</strong><p>{verification.cryptographicallyValid ? 'Khớp digest và expected signer hiện tại. Chưa đồng nghĩa được ứng dụng chấp thuận.'
            : verification.recoveredSigner ? 'Recovery thành công nhưng signer khác expected signer. Chữ ký không hợp lệ cho danh tính kỳ vọng của thông điệp này.' : 'Chữ ký đúng độ dài nhưng không khôi phục được signer hợp lệ.'}</p>
          <CopyValue label="Expected signer đã kiểm tra" value={verification.expectedSigner}/>
          {verification.recoveredSigner ? <CopyValue label="Recovered signer" value={verification.recoveredSigner} testId="sig-recovered"/> : <p>Recovered signer: không khôi phục được.</p>}</div>}
        {!!Object.keys(errors).length && <div role="alert" className="sig-state sig-input-error" data-testid="sig-input-error"><strong>INPUT ERROR</strong><p>Không có kết luận chấp thuận cho đầu vào lỗi.</p>
          <ul>{Object.entries(errors).map(([key, text]) => <li key={key}>{text}</li>)}</ul></div>}
      </section>
    </div>
    <section className="sig-panel sig-policy" aria-labelledby="sig-policy-title"><h2 id="sig-policy-title">04 · Application policy — một lớp kiểm tra riêng</h2>
      {form.fixtureId === 'mail' ? <p>Mẫu Ether Mail không ký nonce/deadline. Chọn “Authorization · nonce & deadline” để thử policy với các trường đã được ký.</p> : <>
        <p className="sig-help">Để giữ chữ ký hợp lệ và quan sát policy từ chối, chỉ đổi expected nonce hoặc now. Đổi nonce/deadline trong message sẽ đổi signing digest.</p>
        <div className="sig-policy-fields">{field('expectedNonce', 'Expected nonce', 79, true)}{field('now', 'Now · Unix seconds', 79, true)}
          {['nonce', 'deadline'].map(key => {
            const unsafeNumber = typeof message?.[key] === 'number' && !Number.isSafeInteger(message[key]);
            return <label className="sig-field" key={key}>{key === 'nonce' ? 'Message nonce · đã ký' : 'Message deadline · đã ký'}<input
            aria-label={key === 'nonce' ? 'Message nonce · đã ký' : 'Message deadline · đã ký'} inputMode="numeric" maxLength={79} disabled={!message}
            value={unsafeNumber ? '' : message ? String(message[key] ?? '') : ''} aria-invalid={unsafeNumber}
            placeholder={unsafeNumber ? 'Sửa thành chuỗi thập phân' : undefined} onChange={event => signedField(key, event.target.value)}/>
            {unsafeNumber && <span className="sig-error">JSON number vượt precision an toàn. Hãy dùng chuỗi thập phân; chưa có giá trị hợp lệ.</span>}</label>;
          })}</div>
        <p className="sig-help">Sau mỗi thay đổi, nhấn “Phân tích và xác minh”. Now được nhập cố định, không lấy thời gian thực. Deadline bao gồm mốc bằng nhau: now ≤ deadline.</p>
        {policy ? <div className={'sig-state ' + (policy.policyAccepted && policy.cryptographicallyValid ? 'sig-good' : 'sig-bad')} role="status" data-testid="sig-policy-result">
          <h3>Kết luận tổng thể</h3><strong>{policy.policyAccepted && policy.cryptographicallyValid ? 'ACCEPTED' : 'REJECTED'}</strong>
          <dl><div><dt>Cryptographic verification</dt><dd>{policy.cryptographicallyValid ? 'VALID' : 'INVALID'}</dd></div>
            <div><dt>Application policy · nonce/deadline</dt><dd data-testid="sig-application-policy">{policyStatus}</dd></div>
            <div><dt>Nonce policy</dt><dd>{policy.nonceValid ? 'NONCE VALID' : policy.reasons.includes('nonce-used') ? 'NONCE USED' : 'UNEXPECTED NONCE'}</dd></div>
            <div><dt>Deadline policy</dt><dd>{policy.deadlineValid ? 'DEADLINE VALID' : 'DEADLINE EXPIRED'}</dd></div></dl>
          <p>{policy.cryptographicallyValid && !policy.policyAccepted ? 'Chữ ký vẫn đúng về mật mã, nhưng policy ứng dụng từ chối.' : policy.policyAccepted ? 'Cả chữ ký và policy đều đạt cho lần đánh giá local này.' : 'Chữ ký không hợp lệ: không được chấp thuận dù nonce/deadline có thể đạt.'}</p></div>
          : <p className="sig-help">Chưa có kết quả policy cho đầu vào hiện tại.</p>}
      </>}
      <p className="sig-policy-limit">Không lưu hay tiêu thụ nonce thật. Cùng input có thể được chấp nhận lại; EIP-712 không tự cung cấp replay protection. Đây là policy minh họa, không cấp quyền trên TrustLaunch.</p>
    </section>
    <section className="sig-learning" aria-labelledby="sig-learning-title"><h2 id="sig-learning-title">Hiểu chữ ký trước khi tin kết quả</h2><div>
      <article><h3>EIP-712 & typed data</h3><p>EIP-712 là chuẩn băm và ký thông điệp có cấu trúc. Typed data gồm schema, primary type, domain và message; tên, kiểu và giá trị các trường cùng xác định hash.</p></article>
      <article><h3>Domain & signing digest</h3><p>Domain separator là hash của domain, phân biệt ứng dụng, phiên bản, chain ID và verifying contract. Message struct hash gồm type hash và dữ liệu đã mã hóa. Ghép byte 0x1901, domain separator và message hash rồi Keccak-256 để tạo signing digest.</p></article>
      <article><h3>Recovery không phải chấp thuận</h3><p>ECDSA recovery khôi phục địa chỉ từ digest và chữ ký. Phải so sánh với expected signer; sau đó ứng dụng mới đánh giá nonce, deadline và các quyền của riêng mình.</p></article>
      <article><h3>Nonce & deadline</h3><p>Nonce minh họa thứ tự lần dùng; deadline giới hạn thời điểm chấp nhận. Chữ ký đúng vẫn có thể bị từ chối nếu nonce đã dùng hoặc deadline hết hạn. Việc lưu/cập nhật nonce thuộc ứng dụng.</p></article></div>
      <aside><h3>Giới hạn MVP</h3><p>Chỉ EOA, signature 65 byte và schema/domain fields được model duyệt. Không hỗ trợ mọi cấu trúc EIP-712, recursive schemas, domain salt, ERC-1271 hay ERC-4337. Không phải công cụ ký giao dịch; không có RPC, ví hay blockchain write.</p>
        <a href="https://eips.ethereum.org/EIPS/eip-712" target="_blank" rel="noreferrer">Đọc chuẩn EIP-712 ↗</a></aside>
    </section>
  </div>;
}
