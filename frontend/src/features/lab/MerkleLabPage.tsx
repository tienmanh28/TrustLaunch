import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDown, Check, Copy, GitBranch, Layers, Plus, RotateCcw, ShieldCheck, Trash2, TriangleAlert} from 'lucide-react';
import {MAX_MERKLE_LEAF_BYTES, MAX_MERKLE_LEAVES} from './merkleLab';
import {changedHash, changedLeaf, describeProof, originalTrial, utf8Size,
  type MerkleJob, type MerkleReply, type MerkleSnapshot, type MerkleTrial} from './merkleLabUi';
import {writeClipboard} from '../../utils/clipboard';
import {Button} from '../../components/ui/Button';
import './merkle-lab.css';

const SAMPLE = ['a', 'b', 'c'], PAGE_SIZE = 8;
type Payload = Omit<Extract<MerkleJob, {kind: 'build'}>, 'id'> | Omit<Extract<MerkleJob, {kind: 'verify'}>, 'id'>;

export function MerkleLabPage() {
  const [leaves, setLeaves] = useState<string[]>([...SAMPLE]), [index, setIndex] = useState(0), [page, setPage] = useState(0);
  const [snapshot, setSnapshot] = useState<MerkleSnapshot | null>(null), [trial, setTrial] = useState<MerkleTrial | null>(null);
  const [busy, setBusy] = useState<'build' | 'verify' | null>(null), [valid, setValid] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({}), [systemError, setSystemError] = useState('');
  const [notice, setNotice] = useState('Bắt đầu với mẫu 3 leaves hoặc nhập dữ liệu của bạn.');
  const [copied, setCopied] = useState(false), [copyBusy, setCopyBusy] = useState(false), [focusIndex, setFocusIndex] = useState<number | null>(null);
  const worker = useRef<Worker | null>(null), epoch = useRef(0), mounted = useRef(true), latestSnapshot = useRef(snapshot);
  const leafFields = useRef(new Map<number, HTMLTextAreaElement>());
  latestSnapshot.current = snapshot;

  function dispose() {epoch.current++; worker.current?.terminate(); worker.current = null;}
  useEffect(() => {mounted.current = true; return () => {mounted.current = false; dispose();};}, []);
  useEffect(() => {
    if (focusIndex !== null) {leafFields.current.get(focusIndex)?.focus(); setFocusIndex(null);}
  }, [focusIndex]);

  const sizes = useMemo(() => leaves.map(utf8Size), [leaves]);
  const sourceIssue = !leaves.length ? 'Cần ít nhất một leaf. Một leaf có nội dung rỗng vẫn hợp lệ.'
    : sizes.some(size => size > MAX_MERKLE_LEAF_BYTES) ? 'Có leaf vượt giới hạn 1.024 byte UTF-8. Hãy sửa trước khi tạo cây.' : '';
  const pageCount = Math.max(1, Math.ceil(leaves.length / PAGE_SIZE)), currentPage = Math.min(page, pageCount - 1);
  const path = useMemo(() => snapshot ? describeProof(snapshot.proof) : [], [snapshot]);

  function invalidateTree() {
    dispose(); setBusy(null); setSnapshot(null); setTrial(null); setValid(null);
    setErrors({}); setSystemError(''); setCopied(false);
    setNotice('Đầu vào đã đổi. Nhấn “Tạo cây và proof” để tạo cam kết mới.');
  }
  function editTrial(change: Partial<MerkleTrial>) {
    dispose(); setBusy(null); setValid(null); setErrors({}); setSystemError('');
    setTrial(previous => previous ? {...previous, ...change} : null);
    setNotice('Dữ liệu thử đã đổi; root cam kết gốc được giữ nguyên.');
  }
  function run(payload: Payload) {
    dispose(); const id = epoch.current;
    setValid(null); setErrors({}); setSystemError(''); setBusy(payload.kind);
    setNotice(payload.kind === 'build' ? 'Đang tạo cây và proof trong Web Worker…' : 'Đang xác minh proof trong Web Worker…');
    try {
      const instance = new Worker(new URL('./merkleLab.worker.ts', import.meta.url), {type: 'module'});
      worker.current = instance;
      const fail = () => {
        if (worker.current !== instance || epoch.current !== id) return;
        dispose(); setBusy(null); setSystemError('Không thể hoàn tất tính toán. Hãy thử lại hoặc dùng trình duyệt hỗ trợ Web Worker.');
        setNotice('Tác vụ đã dừng do lỗi Worker. Có thể sửa dữ liệu và thử lại.');
      };
      instance.onerror = event => {event.preventDefault(); fail();};
      instance.onmessageerror = fail;
      instance.onmessage = (event: MessageEvent<MerkleReply>) => {
        if (worker.current !== instance || epoch.current !== id || event.data.id !== id) return;
        instance.terminate(); worker.current = null; setBusy(null);
        const reply = event.data;
        if (reply.kind === 'built') {
          setSnapshot(reply.snapshot); setTrial(originalTrial(reply.snapshot)); setCopied(false);
          setNotice('Đã tạo root và proof. Bạn có thể xác minh hoặc thử sửa dữ liệu.');
        } else if (reply.kind === 'verified') {
          setValid(reply.valid); setNotice(reply.valid ? 'Proof khớp expected root.' : 'Proof không khớp expected root hoặc đường đi theo index.');
        } else if (reply.kind === 'input-error') {
          setErrors(reply.errors); setNotice('Chưa xác minh: cần sửa định dạng đầu vào.');
        } else {
          setSystemError('Không thể hoàn tất tính toán. Hãy thử lại.');
          setNotice('Tác vụ đã dừng do lỗi tính toán.');
        }
      };
      instance.postMessage({...payload, id} satisfies MerkleJob);
    } catch {
      dispose(); setBusy(null); setSystemError('Không thể khởi tạo Web Worker. Tính toán chưa được thực hiện; hãy dùng trình duyệt hỗ trợ Worker.');
      setNotice('Chưa thực hiện tính toán vì Worker chưa sẵn sàng.');
    }
  }
  function reset() {
    invalidateTree(); setLeaves([...SAMPLE]); setIndex(0); setPage(0); setFocusIndex(0);
    setNotice('Đã đặt lại mẫu 3 leaves. Hãy tạo cây để bắt đầu lại.');
  }
  async function copyRoot() {
    if (!snapshot) return;
    const root = snapshot.root;
    setCopyBusy(true); setCopied(false);
    try {
      await writeClipboard(root);
      if (mounted.current && latestSnapshot.current?.root === root) setCopied(true);
    } catch {
      if (mounted.current && latestSnapshot.current?.root === root) setSystemError('Chưa sao chép được. Bạn có thể chọn và sao chép root trực tiếp.');
    } finally {if (mounted.current) setCopyBusy(false);}
  }

  return <div className="merkle-lab">
    <header className="mk-intro">
      <div className="mk-eyebrow"><GitBranch size={17} aria-hidden="true"/>PHÒNG THÍ NGHIỆM BLOCKCHAIN</div>
      <h1>Merkle Tree Lab</h1>
      <p>Một root, một proof, một phần dữ liệu. Tạo cây của bạn rồi thay đổi từng chi tiết để xem điều gì còn được kiểm chứng.</p>
      <div className="mk-badges"><span>Keccak-256</span><span>Chạy local · không cần ví</span><span>Không gửi dữ liệu lên server</span></div>
    </header>

    <div className="mk-workspace" aria-busy={busy !== null}>
      <section className="mk-panel" aria-labelledby="mk-input-title">
        <div className="mk-panel-heading"><span className="mk-step">01</span><div><h2 id="mk-input-title">Dữ liệu của cây</h2><p>Mỗi ô là một leaf; giữ nguyên thứ tự và nội dung UTF-8.</p></div><span className="mk-count">{leaves.length} leaves</span></div>
        <div className="mk-leaves">
          {leaves.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((leaf, offset) => {
            const item = currentPage * PAGE_SIZE + offset, tooLarge = sizes[item] > MAX_MERKLE_LEAF_BYTES;
            return <div className={'mk-leaf' + (item === index ? ' mk-leaf-selected' : '')} key={item}>
              <div className="mk-leaf-heading"><label htmlFor={'mk-leaf-' + item}>Leaf #{item}</label><span>{sizes[item]} / 1.024 byte</span>
                <button type="button" aria-label={'Xóa leaf #' + item} onClick={() => {
                  invalidateTree(); const next = leaves.filter((_, i) => i !== item);
                  const selected = item < index ? index - 1 : Math.min(index, next.length - 1);
                  setLeaves(next); setIndex(Math.max(0, selected)); setPage(Math.floor(Math.max(0, item - 1) / PAGE_SIZE));
                  if (next.length) setFocusIndex(Math.max(0, Math.min(item, next.length - 1)));
                }}><Trash2 size={15} aria-hidden="true"/></button></div>
              <textarea id={'mk-leaf-' + item} ref={node => {if (node) leafFields.current.set(item, node); else leafFields.current.delete(item);}}
                rows={2} value={leaf} maxLength={MAX_MERKLE_LEAF_BYTES + 1} spellCheck={false} aria-invalid={tooLarge}
                aria-describedby={tooLarge ? 'mk-leaf-error-' + item : undefined}
                onChange={event => {invalidateTree(); setLeaves(leaves.map((value, i) => i === item ? event.target.value : value));}}/>
              {tooLarge && <p id={'mk-leaf-error-' + item} className="mk-field-error">Vượt 1.024 byte UTF-8.</p>}
            </div>;
          })}
        </div>
        {pageCount > 1 && <nav className="mk-pagination" aria-label="Phân trang leaves">
          <button type="button" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>Trang trước</button>
          <span>Trang {currentPage + 1}/{pageCount}</span><button type="button" disabled={currentPage + 1 === pageCount} onClick={() => setPage(currentPage + 1)}>Trang sau</button>
        </nav>}
        <button type="button" className="tl-action tl-action--secondary mk-add" disabled={leaves.length >= MAX_MERKLE_LEAVES}
          onClick={() => {invalidateTree(); const next = leaves.length; setLeaves([...leaves, '']); setPage(Math.floor(next / PAGE_SIZE)); setFocusIndex(next);}}>
          <Plus size={16} aria-hidden="true"/>Thêm leaf</button>
        <p className="mk-help">Tối đa 1.024 leaves × 1.024 byte UTF-8. Không trim, sắp xếp hay loại bỏ giá trị trùng. Leaf rỗng được phép.</p>
        <label className="mk-select-label" htmlFor="mk-selected-index">Leaf được chọn (index bắt đầu từ 0)</label>
        <select id="mk-selected-index" value={index} disabled={!leaves.length} onChange={event => {
          invalidateTree(); const next = Number(event.target.value); setIndex(next); setPage(Math.floor(next / PAGE_SIZE));
        }}>{leaves.map((_, i) => <option value={i} key={i}>Leaf #{i}</option>)}</select>
        {(sourceIssue || errors.source) && <p role="alert" className="mk-field-error">{sourceIssue || errors.source}</p>}
        <div className="mk-actions">
          <Button size="sm" leftIcon={<GitBranch size={17}/>} disabled={!!sourceIssue || busy !== null}
            onClick={() => run({kind: 'build', leaves, index})}>Tạo cây và proof</Button>
          <button type="button" className="tl-action tl-action--secondary" onClick={reset}><RotateCcw size={15} aria-hidden="true"/>Đặt lại mẫu</button>
        </div>
      </section>

      <section className="mk-panel mk-output" aria-labelledby="mk-root-title">
        <div className="mk-panel-heading"><span className="mk-step">02</span><div><h2 id="mk-root-title">Root & đường proof</h2><p>Cam kết được giữ cố định cho lần thử bên dưới.</p></div></div>
        {!snapshot ? <div className="mk-empty">
          <div className="mk-empty-tree" aria-hidden="true"><span>a</span><span>b</span><span>c</span><ArrowDown/><strong>Merkle Root</strong></div>
          <h3>{busy === 'build' ? 'Đang tạo cam kết…' : 'Bắt đầu bằng một cam kết'}</h3>
          <p>Nhấn “Tạo cây và proof”. Phép tính chạy trong Worker để giao diện vẫn phản hồi.</p>
        </div> : <>
          <div className="mk-root-box"><div><span className="mk-eyebrow">ROOT CAM KẾT</span><button type="button" className="tl-action tl-action--secondary" disabled={copyBusy} onClick={copyRoot}>
            {copied ? <Check size={15} aria-hidden="true"/> : <Copy size={15} aria-hidden="true"/>}{copied ? 'Đã sao chép' : 'Sao chép root'}</button></div>
            <code data-testid="merkle-committed-root">{snapshot.root}</code>
            <p>{snapshot.proof.leafCount} leaves · proof cho leaf #{snapshot.proof.leafIndex} · {path.length} sibling{path.length === 1 ? '' : 's'}</p>
          </div>
          <div className="mk-path-title"><Layers size={17} aria-hidden="true"/><h3>Đường đi từ leaf tới root</h3></div>
          <div className="mk-path-leaf"><span>Leaf #{snapshot.proof.leafIndex}</span><code>{snapshot.leaf === '' ? '(chuỗi rỗng)' : snapshot.leaf}</code></div>
          {!path.length && <p className="mk-note">Cây một leaf: root là hash của leaf, proof không cần sibling.</p>}
          <ol className="mk-path" data-testid="merkle-proof-path">{path.map(row => <li key={row.level}>
            <div className="mk-path-meta"><span>Tầng {row.level} · {row.width} nodes</span><strong>Sibling {row.position === 'left' ? 'trái' : 'phải'}</strong></div>
            <code>{row.hash}</code>{row.duplicate && <span className="mk-duplicate">Nhân đôi node cuối — duplicate-last</span>}
          </li>)}</ol>
          <p className="mk-note">Mỗi sibling đại diện cho nhánh còn lại. Ghép đúng hướng ở từng tầng sẽ đi tới root mà không cần toàn bộ leaves.</p>
        </>}
      </section>
    </div>

    <div className="mk-live" role="status" aria-live="polite">{busy && <span className="mk-spinner" aria-hidden="true"/>}{notice}
      {busy && <button type="button" className="tl-action tl-action--secondary" onClick={() => {dispose(); setBusy(null); setNotice('Đã dừng tính toán. Không nhận kết quả của tác vụ cũ.');}}>Dừng tính toán</button>}
    </div>
    {systemError && <p role="alert" className="mk-system-error">{systemError}</p>}

    {snapshot && trial && <section className="mk-panel mk-verify" aria-labelledby="mk-verify-title">
      <div className="mk-panel-heading"><span className="mk-step">03</span><div><h2 id="mk-verify-title">Xác minh & thử sửa dữ liệu</h2><p>Proof gốc đã sẵn sàng. Sửa một chi tiết rồi kiểm tra lại với expected root.</p></div><ShieldCheck aria-hidden="true"/></div>
      <div className="mk-tamper" aria-label="Các thử nghiệm tampering">
        <button type="button" onClick={() => editTrial({leaf: changedLeaf(trial.leaf)})}>Sửa leaf mẫu</button>
        <button type="button" disabled={!trial.siblingHashes.length} onClick={() => editTrial({siblingHashes: trial.siblingHashes.map((value, i) => i === 0 ? changedHash(snapshot.proof.siblings[0].hash) : value)})}>Sửa sibling mẫu</button>
        <button type="button" onClick={() => editTrial({root: changedHash(snapshot.root)})}>Dùng root khác</button>
        <button type="button" onClick={() => editTrial({index: String(snapshot.proof.leafCount === 1 ? 1 : (snapshot.proof.leafIndex + 1) % snapshot.proof.leafCount)})}>Dùng index khác</button>
      </div>
      <div className="mk-trial-grid">
        <label>Leaf dùng để xác minh<textarea aria-label="Leaf dùng để xác minh" rows={2} spellCheck={false} maxLength={MAX_MERKLE_LEAF_BYTES + 1} value={trial.leaf}
          aria-invalid={!!errors.leaf} onChange={event => editTrial({leaf: event.target.value})}/></label>
        <label>Expected root<textarea aria-label="Expected root" rows={2} spellCheck={false} maxLength={130} value={trial.root}
          aria-invalid={!!errors.root} onChange={event => editTrial({root: event.target.value})}/></label>
        <label>Index dùng để xác minh<input aria-label="Index dùng để xác minh" inputMode="numeric" maxLength={16} value={trial.index}
          aria-invalid={!!errors.index} onChange={event => editTrial({index: event.target.value})}/></label>
      </div>
      {trial.root !== snapshot.root && <p className="mk-note">Expected root hiện khác root cam kết gốc. Kết quả chỉ áp dụng cho expected root bạn nhập.</p>}
      <details className="mk-proof-editor" open><summary>Sibling hashes có thể sửa ({trial.siblingHashes.length})</summary>
        {!trial.siblingHashes.length && <p>Không có sibling trong proof một leaf.</p>}
        {trial.siblingHashes.map((hash, level) => <label key={level}>Tầng {level} · sibling {snapshot.proof.siblings[level].position === 'left' ? 'trái' : 'phải'}
          <input aria-label={'Sibling tầng ' + level} spellCheck={false} maxLength={130} value={hash} aria-invalid={!!errors['sibling-' + level]}
            onChange={event => editTrial({siblingHashes: trial.siblingHashes.map((value, i) => i === level ? event.target.value : value)})}/></label>)}
      </details>
      <div className="mk-actions"><Button size="sm" leftIcon={<ShieldCheck size={17}/>} disabled={busy !== null} onClick={() => run({kind: 'verify', snapshot, trial})}>
        Xác minh proof</Button>
        <button type="button" className="tl-action tl-action--secondary" onClick={() => {editTrial(originalTrial(snapshot)); setNotice('Đã khôi phục dữ liệu proof gốc; root cam kết không đổi.');}}>Khôi phục proof gốc</button>
      </div>
      {Object.keys(errors).some(key => key !== 'source') && <div role="alert" className="mk-result mk-result-format" data-testid="merkle-result">
        <strong>INPUT ERROR — Kiểm tra định dạng</strong><p>Chưa chạy kiểm chứng membership với đầu vào này.</p><ul>{Object.entries(errors).map(([key, message]) => <li key={key}>{message}</li>)}</ul>
      </div>}
      {valid !== null && <div role="status" className={'mk-result ' + (valid ? 'mk-result-valid' : 'mk-result-invalid')} data-testid="merkle-result">
        {valid ? <Check size={22} aria-hidden="true"/> : <TriangleAlert size={22} aria-hidden="true"/>}
        <div><strong>{valid ? 'VALID' : 'INVALID'}</strong><p>{valid ? 'Proof khớp expected root theo quy ước của lab. Điều này chỉ xác minh membership.'
          : 'Định dạng hợp lệ, nhưng leaf, sibling, index hoặc expected root không khớp proof. Root gốc không được tính lại từ dữ liệu bạn sửa.'}</p></div>
      </div>}
    </section>}

    <section className="mk-learning" aria-labelledby="mk-learn-title">
      <h2 id="mk-learn-title">Hiểu điều vừa được kiểm chứng</h2>
      <div className="mk-learning-grid">
        <article><h3>Cây, root và proof</h3><p>Merkle Tree gom các hash thành từng cặp. Root là hash trên cùng, cam kết với dữ liệu theo quy ước của cây. Proof chỉ cần các sibling trên một đường đi.</p></article>
        <article><h3>Quy ước của lab</h3><p>Leaf = Keccak-256(0x00 ‖ UTF-8). Node = Keccak-256(0x01 ‖ hash trái ‖ hash phải), mỗi hash 32 byte. Giữ thứ tự; không sorted-pair hashing.</p></article>
        <article><h3>Ứng dụng blockchain</h3><p>Các cấu trúc Merkle giúp kiểm tra inclusion trong dữ liệu giao dịch hoặc trạng thái. Từng mạng dùng encoding/cấu trúc riêng; lab minh họa một binary tree có quy ước cụ thể.</p></article>
      </div>
      <div className="mk-caution"><TriangleAlert size={21} aria-hidden="true"/><div><h3>Membership không xác thực toàn bộ cấu trúc tập dữ liệu</h3>
        <p>Duplicate-last được áp dụng ở mỗi tầng lẻ. [A,B,C] và [A,B,C,C] có thể cùng root. Root không tự chứng minh số leaves, tính duy nhất hay vị trí duy nhất của dữ liệu trùng.</p>
        <p>Giá trị trùng vẫn có index riêng; index/count trong proof là metadata phục vụ kiểm tra đường đi. Không dùng kết quả này để suy ra toàn bộ danh sách đã được xác thực.</p>
        <p>Không cam kết tương thích trực tiếp với OpenZeppelin MerkleProof hoặc các airdrop tree khác. Không có dữ liệu, ví hay giao dịch được gửi tới blockchain.</p>
      </div></div>
    </section>
  </div>;
}
