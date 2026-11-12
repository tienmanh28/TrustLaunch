import {useEffect, useMemo, useRef, useState} from 'react';
import {Check, Copy, Pickaxe, RotateCcw} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {POW_DOMAIN, POW_UINT64_MAX, POW_UINT256_MAX, verifyPowProof} from './powModel';
import {createPowForm, createPowTamper, flipPowHash, powInputError, powPreset, preparePowForm, verifyPowTamper, type PowForm, type PowTamperForm} from './powLabUi';
import {usePowSimulation} from './usePowSimulation';
import './signature-lab.css';
import './pow-lab.css';

function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [notice, setNotice] = useState(''), active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setNotice(''); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={'Sao chép ' + label}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) setNotice('Đã sao chép');}
      catch {if (active.current && latest.current === captured) setNotice('Chưa sao chép được. Chọn giá trị để sao chép thủ công.');}}}>
    {notice === 'Đã sao chép' ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}Sao chép</button></div><code data-testid={testId}>{value}</code>
    {notice && <p role="status">{notice}</p>}</div>;
}
const explains = {
  IDLE: 'Chưa chạy search. Preview chỉ tính một candidate tại start nonce.', RUNNING: 'Worker đang thử nonce tăng dần trong budget đã chọn.',
  PAUSED: 'Đã tạm dừng; giữ nguyên cursor và budget trong Worker. Resume tiếp tục nonce chưa thử.', FOUND: 'Nghiệm đã được kiểm lại bằng verifier của model trên input job hiện tại.',
  EXHAUSTED: 'Chưa tìm thấy nghiệm trong phạm vi đã thử. Không kết luận mọi nonce đều vô nghiệm.', CANCELLED: 'Đã dừng tác vụ. Cancel không phải là proof thất bại.',
  'INPUT ERROR': 'Sửa dữ liệu trước khi chạy; không có kết quả search hợp lệ.', 'WORKER ERROR': 'Không hoàn tất được Worker. Hãy thử Start lại trên trình duyệt hỗ trợ module Web Worker.',
};
export function PowLabPage() {
  const [form, setForm] = useState<PowForm>(createPowForm), simulation = usePowSimulation(), {run, pending} = simulation;
  const [tamper, setTamper] = useState<PowTamperForm | null>(null), [tamperResult, setTamperResult] = useState<ReturnType<typeof verifyPowTamper> | null>(null);
  const [tamperError, setTamperError] = useState<{path: string; message: string} | null>(null), [reverified, setReverified] = useState<boolean | null>(null);
  const preview = useMemo(() => {try {return {prepared: preparePowForm(form), error: null};} catch (error) {return {prepared: null, error: powInputError(error)};}}, [form]);
  const prepared = preview.prepared, state = preview.error ? 'INPUT ERROR' : run.state, progress = run.progress;
  const busy = run.state === 'RUNNING' || run.state === 'PAUSED', solution = run.state === 'FOUND' ? progress?.solution : null;
  const original = run.prepared, error = preview.error ?? run.error;
  function forgetProof() {setTamper(null); setTamperResult(null); setTamperError(null); setReverified(null);}
  function edit(change: Partial<PowForm>) {simulation.invalidate(); forgetProof(); setForm(previous => ({...previous, ...change}));}
  function preset(name: Parameters<typeof powPreset>[0]) {simulation.invalidate(); forgetProof(); setForm(powPreset(name));}
  function reset() {simulation.invalidate(); forgetProof(); setForm(createPowForm());}
  function tamperEdit(change: Partial<PowTamperForm>) {
    if (!original || !solution) return;
    setTamper(previous => ({...(previous ?? createPowTamper(original.template, solution)), ...change})); setTamperResult(null); setTamperError(null);
  }
  const tamperForm = original && solution ? tamper ?? createPowTamper(original.template, solution) : null;
  function field(key: Exclude<keyof PowForm, 'payload' | 'difficultyBits'>, label: string, help: string) {
    const invalid = !!error && (error.path === key || error.path === 'header.' + key || error.path === 'search.range' && ['startNonce', 'maxAttempts'].includes(key));
    return <label className="sig-field">{label}<input aria-label={label} value={form[key]} maxLength={key === 'previousHash' ? 67 : 79}
      inputMode={key === 'previousHash' ? undefined : 'numeric'} spellCheck={false} autoComplete="off" aria-invalid={invalid}
      aria-describedby={'pow-help-' + key + (invalid ? ' pow-input-error' : '')} onChange={e => edit({[key]: e.target.value})}/>
      <span className="sig-help pow-help" id={'pow-help-' + key}>{help}</span></label>;
  }
  return <div className="signature-lab pow-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><Pickaxe size={17} aria-hidden="true"/>PHÒNG THÍ NGHIỆM BLOCKCHAIN</span>
      <h1>Proof of Work Lab</h1><p>Thử nonce. Quan sát SHA-256. Tạm dừng quá trình tìm kiếm và kiểm lại lời giải bằng target.</p>
      <div className="sig-badges"><span>Educational simulation</span><span>SHA-256 một lần</span><span>Offline · không cần ví</span></div></header>
    <div className="sig-panel pow-presets"><div><h2>Bắt đầu từ một bài toán có thể tái lập</h2><p>Mẫu abc, height 1, difficulty 8 có nghiệm đầu nonce 376. Đổi dữ liệu tạo bài toán khác; không đảm bảo cùng số attempts.</p></div>
      <div className="pow-actions"><Button variant="outline" size="sm" onClick={() => preset('reference')}>Mẫu tham chiếu</Button>
        <Button variant="outline" size="sm" onClick={() => preset('exhausted')}>Mẫu EXHAUSTED</Button>
        <Button variant="outline" size="sm" onClick={() => preset('controls')}>Mẫu Pause / Cancel</Button>
        <Button variant="outline" size="sm" onClick={reset} leftIcon={<RotateCcw size={15}/>}>Reset mẫu</Button></div></div>
    <div className="pow-workspace">
      <section className="sig-panel" aria-labelledby="pow-header-title"><h2 id="pow-header-title">01 · Block Header Explorer</h2>
        <p className="sig-help">Header là dữ liệu định danh bài toán. Mẫu này dùng encoding riêng 131 bytes, không phải Bitcoin block header chuẩn. Sửa input sẽ dừng job và xóa kết quả cũ.</p>
        <label className="sig-field">Payload UTF-8<textarea aria-label="Payload UTF-8" value={form.payload} rows={3} maxLength={1025} spellCheck={false}
          aria-invalid={error?.path === 'payload'} aria-describedby={'pow-payload-help' + (error?.path === 'payload' ? ' pow-input-error' : '')} onChange={e => edit({payload: e.target.value})}/>
          <span className="sig-help pow-help" id="pow-payload-help">Tối đa 1024 UTF-8 bytes; giữ nguyên khoảng trắng/Unicode. Payload hash không phải Merkle root.</span></label>
        {field('previousHash', 'Previous hash', 'Đúng 32 byte hex. Zero hash ở mẫu là synthetic genesis, không xác nhận một block trên chain.')}
        <div className="sig-fields">{field('height', 'Block height', 'uint64 của header giáo dục; không đọc blockchain.')}
          {field('startNonce', 'Start nonce', 'uint64, từ 0 đến 18446744073709551615. Search thử nonce tăng dần.')}</div>
        <div className="sig-fields"><label className="sig-field">Difficulty bits<select aria-label="Difficulty bits" value={form.difficultyBits} onChange={e => edit({difficultyBits: e.target.value})}>
          {Array.from({length: 20}, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} bits</option>)}</select></label>
          {field('maxAttempts', 'Attempt budget', '1–100000 attempts/job; mỗi batch tối đa 256, không wrap nonce.')}</div>
        {error && <div role="alert" id="pow-input-error" className="sig-state sig-input-error" data-testid="pow-input-error"><strong>INPUT ERROR</strong><p>{error.message}</p><code>{error.path}</code></div>}
        {prepared && <div data-testid="pow-header-preview"><dl className="pow-data-grid"><div><dt>Domain / version · 19 bytes</dt><dd><code>{POW_DOMAIN.slice(0, -1)} + 00</code></dd></div>
          <div><dt>Difficulty hiện tại</dt><dd data-testid="pow-difficulty">{prepared.difficultyBits} bits</dd></div>
          <div><dt>Nonce của preview</dt><dd>{prepared.startNonce.toString()}</dd></div></dl>
          <CopyValue label="Payload hash" value={prepared.template.payloadHash} testId="pow-payload-hash"/>
          <CopyValue label="Target · uint256 hex" value={prepared.targetHex} testId="pow-target"/>
          <p className="sig-help" data-testid="pow-probability">Xác suất mỗi thử: 1 / {prepared.probabilityDenominator.toString()}, giả định SHA-256 phân bố đều. Không bảo đảm tìm được nghiệm trong budget.</p>
          <p className="sig-help">Target = 2^(256 − difficulty bits). Bits tăng → target nhỏ hơn. So sánh strict hash &lt; target bằng bigint; bằng target không đạt.</p>
          <details><summary>Serialization · 131 bytes và SHA-256 tại start nonce</summary><p className="sig-help">Domain[19] → previousHash[32] → payloadHash[32] → target[32] → height[8] → nonce[8]. Integer big-endian. SHA-256 tính trên đúng serialized bytes này một lần.</p>
            <pre data-testid="pow-header-bytes">{prepared.headerHex}</pre><CopyValue label="Hash preview · chưa chạy search" value={prepared.initialHash} testId="pow-preview-hash"/></details></div>}
      </section>
      <section className="sig-panel" aria-labelledby="pow-search-title"><h2 id="pow-search-title">02 · Nonce Search</h2>
        <p className="sig-help">Chỉ Start mới chạy search trong module Worker. Pause giữ cursor/budget; Resume tiếp tục nonce chưa thử. Reset/đổi lab dọn Worker.</p>
        <div className="pow-actions"><Button size="sm" disabled={busy || !prepared} onClick={() => {forgetProof(); simulation.start(form);}}>Start tìm nonce</Button>
          <Button variant="outline" size="sm" disabled={run.state !== 'RUNNING' || !!pending} onClick={simulation.pause}>Pause</Button>
          <Button variant="outline" size="sm" disabled={run.state !== 'PAUSED' || !!pending} onClick={simulation.resume}>Resume</Button>
          <Button variant="outline" size="sm" disabled={!busy || pending === 'cancel'} onClick={simulation.cancel}>Cancel</Button></div>
        <div className={'sig-state pow-state ' + (state === 'FOUND' ? 'sig-good' : state.includes('ERROR') ? 'sig-bad' : 'pow-neutral')}>
          <strong role="status" data-testid="pow-state">{state}</strong><p>{explains[state]}</p>
          {pending && <p data-testid="pow-pending">{pending === 'start' ? 'Đang khởi tạo Worker…' : pending === 'pause' ? 'Đang chờ Pause…' : pending === 'resume' ? 'Đang chờ Resume…' : 'Đang hủy…'}</p>}
          {run.reason === 'time-budget' && <p>Đã chạm giới hạn 5 giây hoạt động. Đây là CANCELLED do time budget, không phải EXHAUSTED toàn bộ nonce.</p>}
          {run.lastReportOnly && <p id="pow-counter-certainty" data-testid="pow-counter-certainty">Worker đã bị terminate do chưa phản hồi Cancel. Các số liệu bên dưới là báo cáo gần nhất; chưa xác nhận tổng attempts cuối cùng.</p>}
          {run.state === 'CANCELLED' && !run.lastReportOnly && <p data-testid="pow-counter-certainty">Worker đã gửi xác nhận dừng; số attempts đã được xác nhận tại thời điểm dừng.</p>}</div>
        {progress ? <div data-testid="pow-progress"><label className="pow-progress-label" htmlFor="pow-progress-bar">{run.lastReportOnly ? 'Attempts báo cáo gần nhất: ' : 'Attempts đã thử: '}<strong data-testid="pow-attempts">{progress.attempts}</strong> / {run.prepared?.maxAttempts}</label>
          <progress id="pow-progress-bar" aria-label={run.lastReportOnly ? 'Tiến độ attempts theo báo cáo gần nhất' : 'Tiến độ attempts'}
            aria-describedby={run.lastReportOnly ? 'pow-counter-certainty' : undefined} max={run.prepared?.maxAttempts} value={progress.attempts}/>
          <dl className="pow-data-grid"><div><dt>{run.lastReportOnly ? 'Budget còn lại theo báo cáo' : 'Budget còn lại'}</dt><dd data-testid="pow-remaining">{progress.remainingAttempts}</dd></div>
            <div><dt>{run.lastReportOnly ? 'Nonce kế tiếp theo báo cáo' : 'Nonce kế tiếp chưa thử'}</dt><dd data-testid="pow-next-nonce">{progress.nextNonce?.toString() ?? 'Hết miền uint64'}</dd></div></dl>
          {progress.lastAttempt ? <><CopyValue label={run.lastReportOnly ? 'Nonce · lần thử cuối đã báo cáo' : 'Current nonce · lần thử cuối'} value={progress.lastAttempt.nonce.toString()} testId="pow-current-nonce"/>
            <CopyValue label={run.lastReportOnly ? 'Hash · lần thử cuối đã báo cáo' : 'Current hash · lần thử cuối'} value={progress.lastAttempt.hash} testId="pow-current-hash"/></> : <p className="sig-help">Chưa có candidate được thử; không dùng preview làm kết quả search.</p>}
          {progress.exhaustionReason === 'nonce-space' && <p className="sig-help">Đã thử tới uint64 max, không wrap về nonce 0.</p>}</div> : <p className="sig-help">Chưa có progress của job hiện tại.</p>}
        {solution && original && <div data-testid="pow-found"><h3>Nghiệm đã đối chiếu</h3><CopyValue label="Solution nonce" value={solution.nonce.toString()} testId="pow-solution-nonce"/>
          <CopyValue label="Solution hash" value={solution.hash} testId="pow-solution-hash"/>
          <p className="sig-help">hash &lt; target · verifier kiểm lại trên template của job; {progress!.attempts} attempts thực tế, gồm attempt tìm được nghiệm.</p>
          <Button variant="outline" size="sm" onClick={() => setReverified(verifyPowProof(original.template, solution))}>Xác minh lại nghiệm gốc</Button>
          {reverified !== null && <p role="status" data-testid="pow-reverified">{reverified ? 'VALID · nghiệm gốc khớp header và target.' : 'INVALID · không xác minh được nghiệm gốc.'}</p>}</div>}
      </section>
    </div>
    {tamperForm && original && solution && <section className="sig-panel pow-tamper" aria-labelledby="pow-tamper-title"><h2 id="pow-tamper-title">03 · Thay dữ liệu, kiểm lại một candidate</h2>
      <p className="sig-help">Giữ hash nghiệm gốc làm claim để đối chiếu. Không tự tìm nonce mới. Hash mới vẫn có thể tình cờ nhỏ hơn target; điều đó không biến hash claim cũ thành hash của header mới.</p>
      <div className="sig-fields">{(['nonce', 'previousHash', 'payloadHash', 'target'] as const).map(key => <label className="sig-field" key={key}>
        {{nonce: 'Nonce thử sửa', previousHash: 'Previous hash thử sửa', payloadHash: 'Payload hash thử sửa', target: 'Target thử sửa'}[key]}
        <input aria-label={{nonce: 'Nonce thử sửa', previousHash: 'Previous hash thử sửa', payloadHash: 'Payload hash thử sửa', target: 'Target thử sửa'}[key]} value={tamperForm[key]} maxLength={key.includes('Hash') ? 67 : 79}
          spellCheck={false} aria-invalid={!!tamperError && (tamperError.path.endsWith(key) || tamperError.path === key || key === 'nonce' && tamperError.path === 'startNonce')}
          aria-describedby={tamperError ? 'pow-tamper-error' : undefined} onChange={e => tamperEdit({[key]: e.target.value})}/></label>)}</div>
      <p className="sig-help">Target thử sửa nhận số nguyên thập phân hoặc canonical hex quantity, không có leading zero. Target hiển thị/copy ở phần 01 là bytes32 có padding; hai cách biểu diễn có quy tắc định dạng khác nhau.</p>
      <div className="sig-tamper"><button type="button" onClick={() => tamperEdit({nonce: (solution.nonce === POW_UINT64_MAX ? solution.nonce - 1n : solution.nonce + 1n).toString()})}>Đổi nonce</button>
        <button type="button" onClick={() => tamperEdit({previousHash: flipPowHash(original.template.previousHash)})}>Đổi previous hash</button>
        <button type="button" onClick={() => tamperEdit({payloadHash: flipPowHash(original.template.payloadHash)})}>Đổi payload hash</button>
        <button type="button" onClick={() => tamperEdit({target: POW_UINT256_MAX.toString()})}>Target uint256 tối đa</button></div>
      <div className="pow-actions"><Button size="sm" onClick={() => {try {setTamperResult(verifyPowTamper(original.template, solution, tamperForm)); setTamperError(null);} catch (error) {setTamperResult(null); setTamperError(powInputError(error));}}}>Xác minh dữ liệu đã sửa</Button>
        <Button variant="outline" size="sm" onClick={() => {setTamper(null); setTamperResult(null); setTamperError(null);}}>Khôi phục proof gốc</Button></div>
      {tamperError && <p role="alert" id="pow-tamper-error" data-testid="pow-tamper-error">INPUT ERROR · {tamperError.message}</p>}
      {tamperResult && <div data-testid="pow-tamper-result"><p className="sig-state pow-neutral" data-testid="pow-original-match">{tamperResult.originalMatches ? 'ORIGINAL PROOF MATCH' : 'ORIGINAL PROOF MISMATCH'} · claim hash gốc so với dữ liệu đang kiểm.</p>
        <p className={'sig-state ' + (tamperResult.valid ? 'sig-good' : 'pow-neutral')} data-testid="pow-recomputed-valid">{tamperResult.valid ? 'RECOMPUTED POW VALID' : 'RECOMPUTED POW INVALID'} · so sánh hash mới &lt; target bằng verifier.</p>
        <CopyValue label="Recomputed hash" value={tamperResult.hash}/><CopyValue label="Target đang kiểm" value={tamperResult.targetHex}/>
        <details><summary>Bytes và integer của candidate kiểm lại</summary><pre>{tamperResult.headerHex}</pre><p className="sig-help">Hash integer: {tamperResult.hashValue.toString()}. Target integer: {tamperResult.target.toString()}.</p></details></div>}
    </section>}
    <section className="pow-learning" aria-labelledby="pow-learning-title"><h2 id="pow-learning-title">Tìm khó, kiểm dễ — trong một mô hình có giới hạn</h2><div>
      {[
        ['Proof of Work là gì?', 'Bài toán tìm nonce để digest của header nhỏ hơn target. Lab chỉ mô phỏng hash search local, không tham gia một mạng consensus.'],
        ['Nonce là gì?', 'Một số nguyên uint64 có thể thay đổi trong header. Mỗi nonce tạo serialized bytes khác; SHA-256 phải được tính lại từ các bytes đó.'],
        ['Target là gì?', 'Ngưỡng số nguyên 256-bit. Digest được đọc big-endian; chỉ hash < target mới đạt, hash bằng target không đạt.'],
        ['Difficulty và attempts', 'Bits tăng làm target nhỏ hơn và xác suất thành công mỗi thử thấp hơn. Vì target cũng ở trong header, một lần chạy cụ thể không nhất thiết cần nhiều attempts hơn. Đây không phải chỉ số difficulty của Bitcoin/Ethereum lịch sử.'],
        ['Vì sao xác minh dễ?', 'Search có thể thử nhiều nonce. Kiểm một candidate chỉ cần serialize, SHA-256 một lần và so target; không cần chạy lại toàn bộ search.'],
        ['Vì sao cần budget?', 'Budget giới hạn CPU và miền nonce. EXHAUSTED chỉ nói về khoảng đã thử; Pause/Cancel giữ quyền điều khiển tài nguyên cho người học.'],
        ['PoW và PoS', 'PoW dùng công việc hash search; PoS dựa trên stake và quy tắc validator/voting. Ethereum mainnet hiện dùng PoS. Lab không mô phỏng đầy đủ một consensus hoặc hệ thống staking.'],
      ].map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
      <aside className="sig-panel"><p>Educational simulation · SHA-256 một lần · custom header 131 bytes. Không đào Bitcoin/Ethereum thật, không tạo phần thưởng hoặc giao dịch blockchain. Không wallet, private key hoặc RPC.</p>
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pos/" target="_blank" rel="noreferrer">Ethereum hiện dùng PoS ↗</a></aside>
    </section>
  </div>;
}
