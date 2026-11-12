import {useMemo, useState} from 'react';
import {Plus, RotateCcw, Scale} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {createPosForm, POS_ALTERNATE_SEED, POS_PUBLIC_SEED, posBarWidth, posFraction, posInputError, posPercent, posPreset,
  preparePosForm, type PosForm, type PosValidatorForm} from './posLabUi';
import {usePosSimulation} from './usePosSimulation';
import './signature-lab.css';
import './pos-lab.css';

const explains = {
  IDLE: 'Chưa chạy selection. Preview chỉ tạo snapshot và tính trọng số, không bốc proposer.',
  RUNNING: 'Worker đang xử lý các rounds trong ngân sách hữu hạn.', PAUSED: 'Đã tạm dừng giữa các steps; Resume giữ nguyên seed, cursor và ngân sách.',
  COMPLETED: 'Đã xử lý hết round budget; xem riêng các rounds sampling exhausted nếu có.',
  CANCELLED: 'Đã dừng job. Snapshot và thống kê thuộc đúng seed/validators của job này.',
  'INPUT ERROR': 'Sửa dữ liệu trước khi chạy; không có selection hợp lệ cho input hiện tại.',
  'WORKER ERROR': 'Không hoàn tất được Worker. Có thể Start lại; không chuyển batch sang main thread.',
  'SAMPLING EXHAUSTED': 'Round đã dùng hết 128 draws mà chưa nhận được ticket. Không có proposer hoặc modulo fallback.',
};
const PAGE_SIZE = 10;
export function PosLabPage() {
  const [form, setForm] = useState<PosForm>(createPosForm), [page, setPage] = useState(0);
  const simulation = usePosSimulation(), {run, pending} = simulation;
  const preview = useMemo(() => {try {return {prepared: preparePosForm(form), error: null};} catch (error) {return {prepared: null, error: posInputError(error)};}}, [form]);
  const prepared = preview.prepared, error = preview.error ?? run.error, progress = run.progress, job = run.prepared;
  const busy = run.state === 'RUNNING' || run.state === 'PAUSED', last = progress?.results.at(-1);
  const state = preview.error ? 'INPUT ERROR' : run.state === 'COMPLETED' && run.mode === 'single' && last?.status === 'sampling-exhausted' ? 'SAMPLING EXHAUSTED' : run.state;
  const reported = !!run.lastReportOnly, label = (text: string) => reported ? text + ' · báo cáo gần nhất' : text;
  const maxPage = Math.max(0, Math.ceil((progress?.results.length ?? 0) / PAGE_SIZE) - 1), safePage = Math.min(page, maxPage);
  const visible = progress?.results.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE) ?? [];
  function mutate(update: (previous: PosForm) => PosForm) {simulation.invalidate(); setPage(0); setForm(update);}
  function edit(change: Partial<PosForm>) {mutate(previous => ({...previous, ...change}));}
  function rowEdit(index: number, change: Partial<PosValidatorForm>) {mutate(previous => ({...previous, validators: previous.validators.map((row, i) => i === index ? {...row, ...change} : row)}));}
  function preset(name: Parameters<typeof posPreset>[0]) {simulation.invalidate(); setPage(0); setForm(posPreset(name));}
  function reset() {simulation.invalidate(); setPage(0); setForm(createPosForm());}
  function add() {
    mutate(previous => {
      if (previous.validators.length >= 128) return previous;
      for (let n = 1; n <= 129; n++) if (!previous.validators.some(v => v.id === 'V' + n)) return {...previous, validators: [...previous.validators, {id: 'V' + n, stake: '10', eligible: true}]};
      return previous;
    });
  }
  function start(mode: 'single' | 'batch') {setPage(0); simulation.start(form, mode);}
  function field(key: 'seed' | 'startRound' | 'roundCount', title: string, help: string) {
    const invalid = error?.path === key || error?.path === 'simulation.range' && key !== 'seed';
    return <label className="sig-field">{title}<input aria-label={title} value={form[key]} maxLength={key === 'seed' ? 67 : key === 'startRound' ? 21 : 5}
      inputMode={key === 'seed' ? 'text' : 'numeric'} spellCheck={false} autoComplete="off" aria-invalid={invalid}
      aria-describedby={'pos-help-' + key + (invalid ? ' pos-input-error' : '')} onChange={e => edit({[key]: e.target.value})}/>
      <span id={'pos-help-' + key} className="sig-help pos-help">{help}</span></label>;
  }
  return <div className="signature-lab pos-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><Scale size={17} aria-hidden="true"/>PHÒNG THÍ NGHIỆM BLOCKCHAIN</span>
      <h1>Proof of Stake Lab</h1><p>Thay stake. Xem khoảng trọng số. Chọn proposer và so sánh xác suất lý thuyết với kết quả qua nhiều rounds.</p>
      <div className="sig-badges"><span>Educational weighted selection</span><span>Bigint chính xác</span><span>Offline · không cần ví</span></div></header>
    <section className="sig-panel pos-presets" aria-labelledby="pos-presets-title"><h2 id="pos-presets-title">Một seed, một snapshot, kết quả tái lập</h2>
      <p className="sig-help">Dữ liệu mẫu hoàn toàn công khai. Không nhập stake thật hoặc kết nối ví. Mở trang không tự chạy simulation.</p>
      <div className="pos-actions"><Button variant="outline" size="sm" onClick={() => preset('reference')}>Mẫu 10 / 30 / 60</Button>
        <Button variant="outline" size="sm" onClick={() => preset('large')}>Mẫu bigint</Button><Button variant="outline" size="sm" onClick={() => preset('rejection')}>Mẫu rejection sampling</Button>
        <Button variant="outline" size="sm" onClick={() => preset('controls')}>Mẫu 1.024 rounds</Button><Button variant="outline" size="sm" onClick={reset} leftIcon={<RotateCcw size={15}/>}>Reset</Button></div></section>
    <div className="pos-workspace">
      <section className="sig-panel" aria-labelledby="pos-validators-title"><h2 id="pos-validators-title">01 · Validators và stake</h2>
        <p id="pos-validator-help" className="sig-help">1–128 validators. ID duy nhất, phân biệt hoa/thường; stake nguyên decimal 0..2²⁵⁶ − 1. Zero/ineligible giữ trong snapshot nhưng có weight 0. Mọi chỉnh sửa dừng job và xóa kết quả cũ.</p>
        <div className="pos-validator-list" data-testid="pos-validators">
          {form.validators.map((row, i) => <fieldset key={i} className="pos-validator" data-testid={'pos-validator-' + i}><legend>Validator {i + 1}</legend>
            <div className="pos-row-fields"><label className="sig-field">ID<input aria-label={`Validator ${i + 1} · ID`} value={row.id} maxLength={65} spellCheck={false} autoComplete="off"
              aria-invalid={error?.path === `validators[${i}].id`} aria-describedby={'pos-validator-help' + (error?.path === `validators[${i}].id` ? ' pos-input-error' : '')} onChange={e => rowEdit(i, {id: e.target.value})}/></label>
              <label className="sig-field">Stake<input aria-label={`Validator ${i + 1} · Stake`} value={row.stake} maxLength={79} inputMode="numeric" spellCheck={false} autoComplete="off"
                aria-invalid={error?.path === `validators[${i}].stake`} aria-describedby={'pos-validator-help' + (error?.path === `validators[${i}].stake` ? ' pos-input-error' : '')} onChange={e => rowEdit(i, {stake: e.target.value})}/></label></div>
            <div className="pos-row-controls"><label className="pos-checkbox"><input type="checkbox" aria-label={`Validator ${i + 1} · Eligible`} checked={row.eligible} onChange={e => rowEdit(i, {eligible: e.target.checked})}/>Eligible · đủ điều kiện</label>
              <Button variant="outline" size="sm" aria-label={'Xóa validator ' + (i + 1)} onClick={() => mutate(previous => ({...previous, validators: previous.validators.filter((_, index) => index !== i)}))}>Xóa</Button></div>
          </fieldset>)}
        </div>
        <div className="pos-actions"><Button variant="outline" size="sm" disabled={form.validators.length >= 128} leftIcon={<Plus size={14}/>} onClick={add}>Thêm validator</Button>
          <Button variant="outline" size="sm" onClick={() => edit({validators: createPosForm().validators})}>Khôi phục validators</Button><span className="sig-help" data-testid="pos-validator-count">{form.validators.length} / 128 validators</span></div>
        {error && <div role="alert" className="sig-state sig-input-error" id="pos-input-error" data-testid="pos-input-error"><strong>INPUT ERROR</strong><p>{error.message}</p><code>{error.path}</code></div>}
      </section>
      <section className="sig-panel" aria-labelledby="pos-seed-title"><h2 id="pos-seed-title">02 · Seed và round budget</h2>
        {field('seed', 'Seed bytes32', '0x + 64 hex digits. Cùng snapshot, seed và round index → cùng kết quả. Seed công khai có thể bị dự đoán hoặc thử lại để chọn kết quả thuận lợi.')}
        <div className="pos-actions"><Button variant="outline" size="sm" onClick={() => edit({seed: POS_ALTERNATE_SEED})}>Seed mẫu khác</Button>
          <Button variant="outline" size="sm" onClick={() => edit({seed: POS_PUBLIC_SEED})}>Reset seed</Button></div>
        <div className="sig-fields pos-round-fields">{field('startRound', 'Start round', 'uint64, bắt đầu từ 0; giữ nguyên bigint index, không wrap.')}
          {field('roundCount', 'Số rounds', '1–1024 rounds/job cho multi-round. Single-round chỉ chạy 1 round tại start index.')}</div>
        {prepared && <div data-testid="pos-snapshot"><dl className="pos-data-grid"><div><dt>Total eligible stake · raw units</dt><dd data-testid="pos-total-stake">{prepared.snapshot.totalEligibleStake.toString()}</dd></div>
          <div><dt>Round budget hiện tại</dt><dd>{prepared.roundCount}</dd></div></dl><div className="sig-value"><strong>Validator snapshot · SHA-256</strong><code data-testid="pos-snapshot-hash">{prepared.snapshot.hash}</code></div>
          <details><summary>Serialization xác định · domain v1 và big-endian</summary><p className="sig-help">Snapshot: TrustLaunch:PoS:validators:v1 + NUL → count uint16 → từng ID length uint8, ASCII ID, eligibility uint8, stake uint256. Giữ input order, kể cả zero/ineligible. Đổi thứ tự có thể đổi chuỗi proposer.</p>
            <pre data-testid="pos-snapshot-bytes">{prepared.snapshot.encoding}</pre><p className="sig-help">Draw 102 bytes: TrustLaunch:PoS:ticket:v1 + NUL → seed[32] → snapshot hash[32] → round[8] → counter[4]. SHA-256 một lần, digest đọc uint256 big-endian; không hash JSON.</p></details></div>}
      </section>
    </div>
    {prepared && <section className="sig-panel pos-section" aria-labelledby="pos-weights-title"><h2 id="pos-weights-title">03 · Stake weight và cumulative intervals</h2>
      <p className="sig-help">Phân số là giá trị toán học exact. Phần trăm và chiều dài thanh chỉ làm tròn để hiển thị; không quyết định proposer.</p>
      <figure aria-labelledby="pos-weights-caption"><figcaption id="pos-weights-caption">Xác suất lý thuyết = eligible weight / total eligible stake</figcaption>
        <div className="pos-weight-list">{prepared.snapshot.validators.map((row, i) => <div className="pos-weight" key={row.id} data-testid={'pos-weight-' + i}>
          <div className="pos-weight-heading"><strong>{row.id}</strong><span>{posPercent(row.theoreticalShare)} · làm tròn</span></div><div className="pos-track" aria-hidden="true"><span style={{width: posBarWidth(row.theoreticalShare)}}/></div>
          <p>Weight <code>{row.weight.toString()}</code> · exact <code>{posFraction(row.theoreticalShare)}</code></p><p>Interval <code data-testid={'pos-interval-' + i}>[{row.lower.toString()}, {row.upper.toString()})</code>{row.weight === 0n && <span> · không tham gia lựa chọn</span>}</p>
        </div>)}</div></figure>
    </section>}
    <section className="sig-panel pos-section" aria-labelledby="pos-run-title"><h2 id="pos-run-title">04 · Chọn proposer và mô phỏng</h2>
      <p className="sig-help">Cả single-round và batch đều chạy trong module Worker. Mỗi step 4 rounds, tối đa 16 theo model; Worker yield giữa steps, progress khoảng 100 ms. Active-time budget 10 giây không tính Pause.</p>
      <div className="pos-actions"><Button size="sm" disabled={busy || !prepared} onClick={() => start('single')}>Chọn proposer · 1 round</Button>
        <Button size="sm" disabled={busy || !prepared} onClick={() => start('batch')}>Start mô phỏng</Button><Button variant="outline" size="sm" disabled={busy || !prepared || !job} onClick={() => start(run.mode ?? 'batch')}>Replay cùng seed</Button>
        <Button variant="outline" size="sm" disabled={run.state !== 'RUNNING' || !!pending} onClick={simulation.pause}>Pause</Button><Button variant="outline" size="sm" disabled={run.state !== 'PAUSED' || !!pending} onClick={simulation.resume}>Resume</Button>
        <Button variant="outline" size="sm" disabled={!busy || pending === 'cancel'} onClick={simulation.cancel}>Cancel</Button></div>
      <div className={'sig-state ' + (state.includes('ERROR') ? 'sig-bad' : state === 'COMPLETED' ? 'sig-good' : 'pos-neutral')}>
        <strong role="status" data-testid="pos-state">{state}</strong><p>{explains[state]}</p>
        {pending && <p data-testid="pos-pending">{pending === 'start' ? 'Đang khởi tạo Worker…' : pending === 'pause' ? 'Đang chờ Pause…' : pending === 'resume' ? 'Đang chờ Resume…' : 'Đang hủy…'}</p>}
        {run.reason === 'time-budget' && <p>Đã chạm giới hạn 10 giây hoạt động; counters được Worker xác nhận tại thời điểm dừng, không suy ra các rounds chưa chạy.</p>}
        {reported && <p id="pos-counter-certainty" data-testid="pos-counter-certainty">Worker đã bị terminate do thiếu ACK Cancel. Tất cả counters, lịch sử và biểu đồ bên dưới là báo cáo gần nhất; chưa xác nhận số rounds cuối cùng.</p>}
        {run.state === 'CANCELLED' && !reported && <p data-testid="pos-counter-certainty">Worker đã gửi snapshot cuối; số rounds được xác nhận tại thời điểm dừng.{progress?.status === 'completed' && ' Job hoàn tất đồng thời với yêu cầu Cancel.'}</p>}</div>
      {progress && job ? <div data-testid="pos-progress"><label htmlFor="pos-progress-bar" className="pos-progress-label">{label('Rounds đã xử lý')}: <strong data-testid="pos-processed">{progress.processedRounds}</strong> / {job.roundCount}</label>
        <progress id="pos-progress-bar" max={job.roundCount} value={progress.processedRounds} aria-label={label('Tiến độ rounds')} aria-describedby={reported ? 'pos-counter-certainty' : undefined}/>
        <dl className="pos-data-grid"><div><dt>{label('Rounds có proposer')}</dt><dd data-testid="pos-selected">{progress.selectedRounds}</dd></div><div><dt>{label('Sampling exhausted rounds')}</dt><dd data-testid="pos-exhausted">{progress.samplingExhaustedRounds}</dd></div>
          <div><dt>{label('Round kế tiếp')}</dt><dd data-testid="pos-next-round">{progress.nextRound?.toString() ?? 'Hết miền uint64'}</dd></div><div><dt>{label('Budget còn lại')}</dt><dd data-testid="pos-remaining">{progress.remainingRounds}</dd></div>
          <div><dt>{label('Tổng draws')}</dt><dd data-testid="pos-total-draws">{progress.totalDraws}</dd></div><div><dt>{label('Round gần nhất')}</dt><dd data-testid="pos-current-round">{last?.round.toString() ?? 'Chưa có round'}</dd></div></dl>
        {progress.samplingExhaustedRounds > 0 && <p className="sig-state sig-input-error" data-testid="pos-exhausted-note">Có {progress.samplingExhaustedRounds} round sampling exhausted. Không tạo proposer giả, không bỏ qua round thất bại hoặc dùng modulo fallback.</p>}
        {last && <section className="pos-current" aria-labelledby="pos-current-title"><h3 id="pos-current-title">{label('Draw và proposer của round gần nhất')}</h3>
          <p>Round <code>{last.round.toString()}</code> · draws <strong data-testid="pos-current-draws">{last.draws}</strong> · counter {last.drawCounter} · {last.draws - 1} draw trước bị model loại.</p>
          <div className="sig-value"><strong>SHA-256 draw</strong><code data-testid="pos-current-hash">{last.hash}</code></div>
          <div className="sig-value"><strong>Candidate uint256 · x</strong><code>{last.hashValue.toString()}</code></div><div className="sig-value"><strong>Cutoff · L = floor(2²⁵⁶ / T) × T</strong><code data-testid="pos-cutoff">{last.limit.toString()}</code></div>
          {last.status === 'selected' ? <><dl className="pos-data-grid"><div><dt>Selected validator</dt><dd data-testid="pos-proposer">{last.proposer.id}</dd></div><div><dt>Stake được chọn</dt><dd data-testid="pos-proposer-stake">{last.proposer.stake.toString()}</dd></div>
            <div><dt>Ticket · x mod T sau khi x &lt; L</dt><dd data-testid="pos-ticket">{last.ticket.toString()}</dd></div><div><dt>Mapped interval</dt><dd data-testid="pos-chosen-interval">[{last.proposer.lower.toString()}, {last.proposer.upper.toString()})</dd></div></dl>
            <p data-testid="pos-chosen-probability">Xác suất exact {posFraction(last.proposer.theoreticalShare)} · total eligible stake {last.totalEligibleStake.toString()} · {posPercent(last.proposer.theoreticalShare)} làm tròn.</p>
            <p className="sig-state sig-good" data-testid="pos-verification">VALID · digest SHA-256, cutoff, ticket và interval khớp snapshot của job. Các draws trước được model xử lý trong Worker.</p></>
            : <p className="sig-state sig-input-error" data-testid="pos-sampling-exhausted">SAMPLING EXHAUSTED · Không có proposer sau 128 draws. Snapshot này không có ticket hợp lệ.</p>}
        </section>}
        <section className="pos-frequency" aria-labelledby="pos-frequency-title"><h3 id="pos-frequency-title">{label('Observed so với theoretical')}</h3>
          <p className="sig-help">Observed = selections / rounds có proposer; mẫu số hiện tại {progress.selectedRounds}. Failed rounds đếm riêng. Khi chưa có selection, tỷ lệ chưa xác định. Số rounds hữu hạn không bảo đảm tỷ lệ trùng stake. Tất cả phần trăm bên dưới làm tròn.</p>
          <div className="pos-frequency-list">{progress.frequencies.map((f, i) => <div className="pos-weight" key={f.id} data-testid={'pos-frequency-' + i}>
            <div className="pos-weight-heading"><strong>{f.id}</strong><span>Selections <strong data-testid={'pos-frequency-count-' + i}>{f.selections}</strong></span></div>
            <p>Theoretical <code>{posFraction(f.theoreticalShare)}</code> · {posPercent(f.theoreticalShare)}</p><div className="pos-track" aria-hidden="true"><span style={{width: posBarWidth(f.theoreticalShare)}}/></div>
            <p>Observed <code data-testid={'pos-observed-' + i}>{posFraction(f.observedShare)}</code> · {posPercent(f.observedShare)}</p><div className="pos-track pos-observed" aria-hidden="true"><span style={{width: posBarWidth(f.observedShare)}}/></div>
            <p>Chênh lệch observed − theoretical <code>{posFraction(f.difference)}</code> · {f.difference ? posPercent(f.difference).replace('%', '') + ' điểm phần trăm' : 'Chưa có selection'}</p>
          </div>)}</div></section>
        <section className="pos-history" aria-labelledby="pos-history-title"><h3 id="pos-history-title">{label('Lịch sử rounds')}</h3>
          <div className="pos-table-wrap"><table><caption>Tối đa 10 rows/trang · {visible.length ? safePage * PAGE_SIZE + 1 : 0}–{Math.min((safePage + 1) * PAGE_SIZE, progress.results.length)} / {progress.processedRounds} rounds đã báo cáo</caption>
            <thead><tr><th scope="col">Round</th><th scope="col">Proposer / trạng thái</th><th scope="col">Draws</th><th scope="col">Ticket</th></tr></thead>
            <tbody>{visible.map(r => <tr key={r.round.toString()} data-testid="pos-history-row"><td>{r.round.toString()}</td><td>{r.proposer?.id ?? 'SAMPLING EXHAUSTED'}</td><td>{r.draws}</td><td><code>{r.ticket?.toString() ?? 'Không có'}</code></td></tr>)}</tbody></table></div>
          <div className="pos-actions"><Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(0)}>Trang đầu</Button><Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>Trang trước</Button><span className="sig-help">Trang {safePage + 1} / {maxPage + 1}</span>
            <Button variant="outline" size="sm" disabled={safePage === maxPage} onClick={() => setPage(safePage + 1)}>Trang sau</Button><Button variant="outline" size="sm" disabled={safePage === maxPage} onClick={() => setPage(maxPage)}>Trang cuối</Button></div></section>
      </div> : <p className="sig-help">Chưa có progress của job hiện tại.</p>}
    </section>
    <section className="sig-learning pos-learning" aria-labelledby="pos-learning-title"><h2 id="pos-learning-title">05 · Hiểu đúng mô hình</h2>
      <div><article><h3>PoS và validator</h3><p>Trong PoS, validator tham gia kiểm tra và đề xuất block theo quy tắc của protocol. Ở lab, validator chỉ là record tự nhập; stake là raw units giả lập, không phải tiền gửi được xác thực.</p></article>
        <article><h3>Stake weighting và proposer</h3><p>Proposer là người được chọn để đề xuất block. Lab bốc ticket trong tổng weight rồi chọn khoảng chứa nó. Eligibility là gate riêng; stake 0/ineligible có khoảng rỗng, không bị “slashing” chỉ vì không được chọn.</p></article>
        <article><h3>Vì sao cần randomness và seed?</h3><p>Randomness giúp cơ chế chọn không luôn ưu tiên một vị trí cố định. Seed công khai ở đây phục vụ replay, có thể dự đoán và thử nhiều seed để tìm kết quả thuận lợi; không đáp ứng yêu cầu chống thao túng production.</p></article>
        <article><h3>Rejection sampling</h3><p>Modulo trực tiếp trên miền 2²⁵⁶ có thể cho một số tickets nhiều tiền ảnh hơn. Chỉ nhận x &lt; L = floor(2²⁵⁶/T) × T rồi mới lấy modulo. x ≥ L bị loại và tăng counter; sau 128 draws, trả sampling exhausted để tránh vòng lặp vô hạn.</p></article>
        <article><h3>Attestation và finality</h3><p>Attestation là biểu quyết của validator. Finality liên quan tới các checkpoint được protocol xác nhận bằng phiếu có trọng số stake. Chọn một proposer không tự tạo attestation hoặc chứng minh block đã final.</p></article>
        <article><h3>Slashing và PoW</h3><p>Slashing xử lý bằng chứng vi phạm quy tắc và có thể làm mất stake. PoW dùng công việc tìm hash; PoS dùng validator/stake theo protocol. Ethereum mainnet hiện dùng PoS, không còn mining PoW.</p></article></div>
      <aside><strong>Phạm vi triển khai: weighted proposer selection giáo dục</strong><p>Không triển khai proposer selection chính xác của Ethereum Beacon Chain, attestation, fork-choice, finality, slashing hoặc consensus security. Không staking contract, economics/APY, Sybil resistance, wallet hoặc RPC. Xác suất lý thuyết không phải cam kết kết quả hữu hạn.</p>
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pos/" target="_blank" rel="noreferrer">Nguồn: Ethereum — Proof of Stake</a>{' · '}
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pow/" target="_blank" rel="noreferrer">Ethereum — Proof of Work và chuyển sang PoS</a></aside>
    </section>
  </div>;
}
