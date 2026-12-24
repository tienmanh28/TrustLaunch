import {defaultRelease, registrySource, withRelease} from '../../features/release/releaseRoute';
import {resolveIpfs} from '../../utils/ipfs';
import {PORTFOLIO_LEGACY_PATH} from '../../app/portfolioPolicy';
import {journeyProject} from '../DemoJourneyPage/journey';
import {ContextualBack} from '../../features/taskFlow/ContextualBack';
import {RawEvidenceLink} from '../../features/evidence/RawEvidenceLink';
import {Breadcrumbs, ContextLink} from '../../features/taskFlow/TaskContext';
import {taskOrigin, taskOrigins, withTaskOrigin} from '../../features/taskFlow/navigation';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {isAddress} from 'viem';
import {useEffect, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeft, ExternalLink, FileCheck2} from 'lucide-react';
import {chainLabel, explorerAddress} from '../../blockchain/config';
import {resourceLink} from '../../utils/resourceLink';
import {writeClipboard} from '../../utils/clipboard';
import {evidenceBackPath, evidenceCid, EvidenceRetrievalError, type GatewayAttempt, loadEvidencePreview, type EvidencePreview} from '../../features/evidence/evidenceViewer';
import './evidence-viewer.css';
import {Term} from '../../components/ui/Term';

function CopyMetadata({label, value}: {label: string; value?: string}) {
  const [message, setMessage] = useState('');
  useEffect(() => setMessage(''), [value]);
  return <div className="evidence-viewer-value"><span title={value}>{value ? value.length > 34 ? `${value.slice(0, 18)}…${value.slice(-12)}` : value : 'Chưa có dữ liệu'}</span>{value && <><button type="button" aria-label={`Sao chép ${label}`} onClick={() => void writeClipboard(value).then(() => setMessage(`Đã sao chép ${label}`)).catch(() => setMessage('Chưa sao chép được. Mở giá trị đầy đủ để sao chép.'))} className="tl-action tl-action--utility tl-action--copy"><ActionIcon kind="copy"/>Sao chép</button><details><summary className="tl-action tl-action--disclosure">Giá trị đầy đủ</summary><span>{value}</span></details></>}<span role="status">{message}</span></div>;
}
export function EvidencePage({portfolio = false, publicReadOnly = false}: {portfolio?: boolean; publicReadOnly?: boolean} = {}) {
  const [params] = useSearchParams(), [retry, setRetry] = useState(0);
  const uri = params.get('uri') ?? '', expectedHash = params.get('hash') ?? '';
  const permitted = !publicReadOnly || !!resolveIpfs(uri);
  const defaultHref = permitted ? resourceLink(uri) : undefined, cid = evidenceCid(uri), back = portfolio ? PORTFOLIO_LEGACY_PATH : evidenceBackPath(params.get('back'));
  const [result, setResult] = useState<{key: string; preview?: EvidencePreview; error?: string; attempts?: GatewayAttempt[]; gatewayUrl?: string}>();
  const heading = useRef<HTMLHeadingElement>(null), key = `${uri}:${expectedHash}`;
  const current = result?.key === key ? result : undefined;
  const href = current?.preview?.gatewayUrl || current?.gatewayUrl || defaultHref;
  useEffect(() => {heading.current?.focus();}, []);
  useEffect(() => {
    let active = true; const controller = new AbortController();
    setResult(undefined);
    if (!permitted) {setResult({key, error: 'Trong khu vực công bố, trình xem chỉ tải IPFS qua các gateway được cấu hình. URI khác được giữ dưới dạng văn bản.'}); return () => {active = false; controller.abort();};}
    void loadEvidencePreview(uri, controller.signal).then(preview => {if (active) setResult({key, preview});}).catch(error => {
      if (active && !controller.signal.aborted) setResult({key, error: error instanceof Error ? error.message : 'Không thể tải bằng chứng.',
        attempts: error instanceof EvidenceRetrievalError ? error.attempts : undefined,
        gatewayUrl: error instanceof EvidenceRetrievalError ? error.gatewayUrl : undefined});
    });
    return () => {active = false; controller.abort();};
  }, [uri, key, retry, permitted]);
  const validHash = /^0x[\da-fA-F]{64}$/.test(expectedHash);
  const matches = current?.preview && validHash ? current.preview.hash.toLowerCase() === expectedHash.toLowerCase() : undefined;
  const milestone = params.get('milestone'), chain = params.get('chain');
  const chainText = chain && /^\d+$/.test(chain) ? chainLabel(Number(chain)) : 'Chưa có dữ liệu';
  const escrow = params.get('escrow');
  const explorer = chain === '11155111' && escrow && isAddress(escrow) ? explorerAddress(escrow) : undefined;
  const backQuery = new URLSearchParams(back.split('?')[1]?.split('#')[0]);
  const origin = taskOrigin(params.get('origin')) ?? taskOrigin(backQuery.get('from')) ?? 'projects';
  const registry = registrySource(backQuery), release = registry === 'v1' || registry === 'v2' ? registry : defaultRelease();
  const projectId = params.get('projectId') ?? (portfolio ? journeyProject.id : null);
  const projectPath = portfolio ? PORTFOLIO_LEGACY_PATH : projectId && /^0x[\da-fA-F]{64}$/.test(projectId) ? withRelease(withTaskOrigin(`/sepolia/projects/${projectId}`, origin), release) : undefined;
  return <section className="tl-page-surface evidence-viewer" aria-labelledby="evidence-title">
    <Breadcrumbs items={[{label: portfolio ? 'Hành trình Project B' : taskOrigins[origin].label, to: portfolio ? '/demo/journey' : withRelease(taskOrigins[origin].to, release)}, ...(projectPath ? [{label: params.get('projectTitle') || `Dự án #${projectId!.slice(2, 8)}`, to: projectPath}] : []), ...(milestone && /^\d+$/.test(milestone) ? [{label: `Milestone ${milestone}`}] : []), {label: 'Bằng chứng · chỉ đọc'}]}/>
    <ContextualBack fallback={back} label={back === '/sepolia/projects' ? 'Danh sách dự án' : 'Trang dự án'}/>
    <header className="evidence-viewer-header"><span className="evidence-viewer-eyebrow">TRUSTLAUNCH · EVIDENCE VIEWER</span><h1 ref={heading} tabIndex={-1} id="evidence-title">{params.get('title') || (milestone && /^\d+$/.test(milestone) ? `Bằng chứng cột mốc ${milestone}` : 'Bằng chứng dự án')}</h1>
      <span className={`evidence-viewer-badge ${matches === false ? 'is-mismatch' : ''}`} role="status"><FileCheck2 size={16} aria-hidden="true"/>{matches === true ? 'File khớp với hash trong link' : matches === false ? 'File không khớp với hash trong link' : current?.preview ? 'Đã tải · chưa đối chiếu hash' : 'Chỉ đọc · chưa xác minh nội dung'}</span>
      <p>Hiển thị bởi TrustLaunch. {cid ? 'Dữ liệu gốc lưu trên IPFS.' : 'Dữ liệu gốc từ nguồn bên ngoài.'} Nội dung được hiển thị nguyên văn; TrustLaunch không chỉnh sửa hoặc lưu lại bằng chứng.</p>
      <p>{portfolio ? 'Portfolio Public chỉ hiển thị bằng chứng; không kết nối ví hoặc ghi nhận quyết định.' : 'Sau khi kiểm tra: quay lại ngữ cảnh dự án để xem thao tác hợp lệ. Xem bằng chứng không tự chấp nhận nhiệm vụ hoặc ghi nhận quyết định.'}</p>
      <p className="evidence-viewer-context">Đường dẫn và hash (dấu vân tay của file) lấy từ link bạn vừa bấm. Trang so file với hash đó, nhưng không hỏi lại blockchain ở đây. Muốn chắc chắn, bạn mở trang này từ trang dự án.</p>
      <ContextLink to={back} className="task-primary">{back === '/sepolia/projects' ? 'Danh sách dự án' : 'Mở trang dự án'}</ContextLink>
    </header>
    <details className="evidence-viewer-card"><summary className="tl-action tl-action--disclosure">Thông tin bằng chứng · ngữ cảnh và nguồn gốc</summary><section aria-labelledby="evidence-metadata-title"><h2 id="evidence-metadata-title">Thông tin bằng chứng</h2><p className="evidence-viewer-context">Ngữ cảnh do trang mở bằng chứng cung cấp, không được đọc lại từ chain tại đây. Đối chiếu hash không xác nhận chất lượng nội dung hoặc quyết định của reviewer.</p>
      <dl className="evidence-viewer-metadata">
        <div><dt>Dự án</dt><dd>{params.get('projectTitle') || 'Chưa có tên dự án'}<CopyMetadata label="Project ID" value={params.get('projectId') ?? undefined}/></dd></div>
        <div><dt>Cột mốc</dt><dd>{milestone || 'Chưa có dữ liệu'}</dd></div>
        <div><dt>Chain</dt><dd>{chainText}</dd></div>
        <div><dt>Block snapshot</dt><dd>{params.get('block') || 'Chưa có dữ liệu'}</dd></div>
        <div><dt>CID</dt><dd><CopyMetadata label="CID" value={cid}/></dd></div>
        <div><dt>Hash tham chiếu</dt><dd><CopyMetadata label="hash" value={expectedHash}/></dd></div>
        <div><dt>Thời điểm nộp</dt><dd>{params.get('submittedAt') || 'Chưa có dữ liệu'}</dd></div>
        <div><dt>{params.get('source') === 'chain' ? 'Reviewer theo escrow' : 'Reviewer được phân công'}</dt><dd><CopyMetadata label="reviewer" value={params.get('reviewer') ?? undefined}/></dd></div>
        <div><dt>Trạng thái tại snapshot</dt><dd>{params.get('status') || 'Chưa có dữ liệu'}</dd></div>
        <div><dt>Nguồn dữ liệu</dt><dd>{cid ? 'IPFS' : 'Nguồn bên ngoài'}<CopyMetadata label="URI nguồn" value={uri}/></dd></div>
      </dl>
      {params.get('source') === 'review' && <p className="evidence-viewer-context"><Term termKey="hash">Hash</Term> này thuộc lần review bạn đang xem. Link có thể đã trỏ sang bằng chứng nộp lại sau đó; hãy xem kết quả đối chiếu trước.</p>}
      {params.get('source') === 'proposal' && <p className="evidence-viewer-context">Hash thuộc lời mời được mở; kiểm tra nội dung đúng hash và ngữ cảnh trước khi nhận nhiệm vụ.</p>}
      {params.get('source') === 'file' && <p className="evidence-viewer-context">Bản xem trước từ biểu mẫu; chưa xác nhận đã nộp on-chain.</p>}
      <div className="evidence-viewer-actions">{href && <RawEvidenceLink uri={uri} className="tl-action tl-action--external tl-link tl-link--action tl-link--external" href={href}>{cid ? 'Mở bản gốc trên IPFS' : 'Mở bản gốc bên ngoài'} <ExternalLink size={15} aria-hidden="true"/></RawEvidenceLink>}{explorer && <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external" href={explorer} target="_blank" rel="noopener noreferrer">Mở trên Etherscan <ExternalLink size={15} aria-hidden="true"/></a>}</div>
      {cid && href && <details><summary className="tl-action tl-action--disclosure">Nguồn IPFS và cổng truy cập</summary><p className="break-all">Nguồn gốc: {uri}</p><p className="break-all">Cổng truy cập: {href}</p></details>}
    </section></details>
    <section className="evidence-viewer-card" aria-labelledby="evidence-content-title" aria-busy={!current}><h2 id="evidence-content-title">Nội dung bằng chứng</h2>
      {!current && <p role="status">Đang tải bản gốc…</p>}
      {current?.error && <div className="evidence-viewer-error" role="alert"><p>{current.error}</p><button type="button" onClick={() => setRetry(v => v + 1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Thử lại</button></div>}
      {current?.preview?.attempts && current.preview.attempts.length > 1 && <p role="status">Đã tải qua cổng dự phòng sau khi cổng trước không khả dụng.</p>}
      {import.meta.env.DEV && (current?.attempts || current?.preview?.attempts) && <details><summary className="tl-action tl-action--disclosure">Chi tiết tải bằng chứng</summary><ul>{(current.attempts || current.preview?.attempts)?.map((attempt, index) => <li key={index} className="break-all">{attempt.url} · {attempt.status ?? 'không có HTTP status'} · {attempt.kind} · {attempt.duration} ms</li>)}</ul></details>}
      {current?.preview && <><p className="evidence-viewer-context">{current.preview.mime} · {current.preview.bytes.toLocaleString('vi-VN')} bytes · văn bản UTF-8</p>{matches === false && <p role="alert" className="evidence-viewer-error">Nội dung tải về khác hash tham chiếu. Đây là bản hiển thị chưa xác minh; không dùng kết quả này để xác nhận bằng chứng.</p>}<pre className="evidence-viewer-content">{current.preview.text}</pre></>}
    </section>
  </section>;
}
