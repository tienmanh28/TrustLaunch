import {useMemo, useState, type ChangeEvent, type ReactNode} from 'react';
import {avalancheDemo, evidenceCommitment, keccak256Hex, KNOWN, sha256Hex, verifyKnownCommitment, type CommitmentCheck} from './hashLab';
import {Term} from '../../components/ui/Term';

const ETHERSCAN = 'https://sepolia.etherscan.io';
const MAX_FILE_BYTES = 5 * 1024 * 1024; // keep hashing instant in the page; evidence itself is limited to 1 MB

function Digest({label, value}: {label: ReactNode; value: string}) {
  return <div className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="break-all font-mono text-sm">{value}</dd></div>;
}

function External({href, children}: {href: string; children: string}) {
  return <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external break-all" href={href} target="_blank" rel="noreferrer">{children}</a>;
}

function Check({title, check, links}: {title: string; check: CommitmentCheck; links: {href: string; label: string}[]}) {
  return <section aria-label={title} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
    <h3 className="font-semibold">{title}</h3>
    <p className="font-mono text-xs">{check.formula}</p>
    <dl className="grid gap-2 text-sm">{Object.entries(check.inputs).map(([k, v]) => <Digest key={k} label={k} value={v}/>)}</dl>
    <dl className="grid gap-2 sm:grid-cols-2"><Digest label="Tính lại trong trình duyệt" value={check.computed}/><Digest label="Giá trị đã ghi on-chain" value={check.expected}/></dl>
    <p role="status" className={check.matches ? 'font-semibold text-emerald-700 dark:text-emerald-300' : 'font-semibold text-rose-700'}>
      {check.matches ? '✓ Khớp chính xác' : '✗ Không khớp'}</p>
    <p className="text-xs">Tự kiểm chứng: {links.map((l, i) => <span key={l.href}>{i ? ' · ' : ''}<External href={l.href}>{l.label}</External></span>)}</p>
  </section>;
}

export function HashLabPage() {
  const [text, setText] = useState('TrustLaunch milestone evidence');
  const [file, setFile] = useState<{name: string; bytes: Uint8Array} | undefined>();
  const [fileError, setFileError] = useState('');
  const [showAvalanche, setShowAvalanche] = useState(false);
  const input = file?.bytes ?? text;
  const digests = useMemo(() => ({keccak: keccak256Hex(input), sha: sha256Hex(input)}), [input]);
  const avalanche = useMemo(() => avalancheDemo(text), [text]);
  const evidence = useMemo(() => {
    if (!file) return undefined;
    try {return {ok: true as const, value: evidenceCommitment(file.name, file.bytes)};} catch (e) {return {ok: false as const, error: (e as Error).message};}
  }, [file]);
  const checks = useMemo(() => ({projectId: verifyKnownCommitment('projectId'), tokenId: verifyKnownCommitment('credentialTokenId')}), []);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const chosen = event.target.files?.[0];
    if (!chosen) {setFile(undefined); return;}
    if (chosen.size > MAX_FILE_BYTES) {setFile(undefined); setFileError('File lớn hơn 5 MB; chọn file nhỏ hơn.'); return;}
    setFile({name: chosen.name, bytes: new Uint8Array(await chosen.arrayBuffer())});
  };

  return <div className="tl-page-surface mx-auto max-w-4xl space-y-6 px-4 py-10">
    <header className="space-y-2">
      <div className="section-eyebrow">PHASE 6 · CÔNG CỤ HỌC TẬP</div>
      <h1 className="text-2xl font-bold">Hash Lab: dùng hash để “niêm phong” một nội dung</h1>
      <p className="text-sm">Trang học tập, chạy hoàn toàn trong trình duyệt: không cần ví, không gửi giao dịch, không kết nối tới blockchain (không gọi <Term termKey="rpc"/>).</p>
      <p className="text-sm">Ở TrustLaunch, <Term termKey="hash"/> được dùng làm <strong>cam kết (<Term termKey="commitment"/>) và định danh</strong>: bằng chứng milestone, metadata, <Term termKey="project-id"/>, <Term termKey="token-id"/>. Nó <strong>không</strong> được dùng để đào (Proof of Work). Các mô phỏng PoW/PoS chưa được xây và không có trên trang này.</p>
    </header>

    <section aria-label="Tính hash" className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">1. Tính hash</h2>
      <label className="block text-sm font-medium" htmlFor="lab-text">Văn bản</label>
      <textarea id="lab-text" className="w-full rounded-lg border p-2 font-mono text-sm" rows={3} value={text} disabled={!!file} onChange={e => setText(e.target.value)}/>
      <label className="block text-sm font-medium" htmlFor="lab-file">Hoặc chọn một file (chỉ đọc trong trình duyệt, không tải lên đâu)</label>
      <input id="lab-file" type="file" onChange={event => void onFile(event)}/>
      {file && <button type="button" className="tl-action tl-action--utility text-sm" onClick={() => setFile(undefined)}>Bỏ file, dùng lại văn bản</button>}
      {fileError && <p role="alert" className="text-sm text-rose-700">{fileError}</p>}
      <dl className="grid gap-3"><Digest label={<><Term termKey="keccak-256"/> (hàm Ethereum và TrustLaunch dùng)</>} value={digests.keccak}/><Digest label={<><Term explain="Một hàm hash phổ biến khác, hiển thị ở đây để so sánh với Keccak-256.">SHA-256</Term> (để so sánh)</>} value={digests.sha}/></dl>
      {file && evidence && (evidence.ok
        ? <p className="text-xs">Nếu nộp file này làm bằng chứng milestone, DApp sẽ cam kết <span className="font-mono break-all">{evidence.value.hash}</span> ({evidence.value.byteLength} byte), đúng giá trị Keccak-256 ở trên.</p>
        : <p className="text-xs">DApp chỉ nhận file bằng chứng từ 1 byte đến 1 MB, nên file này không thể làm bằng chứng ({evidence.error}).</p>)}
    </section>

    <section aria-label="Hiệu ứng tuyết lở" className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">2. Hiệu ứng tuyết lở</h2>
      <button type="button" className="tl-action tl-action--secondary" aria-expanded={showAvalanche} onClick={() => setShowAvalanche(v => !v)}>
        {showAvalanche ? 'Ẩn so sánh' : 'Đổi 1 bit của văn bản và so sánh hash'}</button>
      {showAvalanche && <div className="space-y-2">
        <dl className="grid gap-3 sm:grid-cols-2"><Digest label="Văn bản gốc" value={avalanche.original}/><Digest label="Đổi 1 bit ở ký tự đầu" value={avalanche.flipped}/>
          <Digest label="Keccak-256 gốc" value={avalanche.hashOriginal}/><Digest label="Keccak-256 sau khi đổi" value={avalanche.hashFlipped}/></dl>
        <p role="status" className="text-sm"><strong>{avalanche.changedBits}/{avalanche.totalBits}</strong> bit của hash đã đổi (thường khoảng một nửa). Vì vậy sửa bằng chứng dù rất nhỏ cũng làm hash khác hẳn.</p>
      </div>}
    </section>

    <section aria-label="Đối chiếu cam kết thật" className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">3. Đối chiếu một cam kết thật trên Sepolia</h2>
      <p className="text-sm">Tính lại hai định danh đã ghi on-chain từ dữ liệu công khai, dùng đúng công thức trong contract. Không đọc chain: giá trị kỳ vọng là bản ghi đã xác minh, kèm link tới giao dịch (<Term termKey="tx"/>) và <Term termKey="event"/> để bạn tự kiểm.</p>
      <Check title="projectId của dự án D2 (ProjectRegistry)" check={checks.projectId} links={[
        {href: `${ETHERSCAN}/address/${KNOWN.registry}`, label: 'ProjectRegistry'}, {href: `${ETHERSCAN}/tx/${KNOWN.d2CreateTx}`, label: 'Giao dịch tạo dự án (tx), sự kiện ProjectCreated'}]}/>
      <Check title="tokenId credential của D2 (CredentialNFT)" check={checks.tokenId} links={[
        {href: `${ETHERSCAN}/address/${KNOWN.credentialNFT}`, label: 'CredentialNFT'}, {href: `${ETHERSCAN}/tx/${KNOWN.credentialMintTx}`, label: 'tx mint credential'}]}/>
    </section>
  </div>;
}
