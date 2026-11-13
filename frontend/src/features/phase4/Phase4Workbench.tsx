import React,{useState} from 'react';
import {formatUnits} from 'viem';
import sample from './local-events.json';
import {projectReputation,unsignedChallenge,type LocalBundle,type Projection} from './reputation';
import './phase4.css';

const initial=projectReputation(sample as LocalBundle);
export function Phase4Workbench() {
  const [projection,setProjection]=useState<Projection|undefined>(initial);
  const [input,setInput]=useState(''),[error,setError]=useState('');
  const [reviewId,setReviewId]=useState<string>(initial.reviews[0]?.id??''),[hash,setHash]=useState(''),[uri,setUri]=useState('');
  const [calldata,setCalldata]=useState(''),[formError,setFormError]=useState('');
  const load=()=>{try{if(input.length>1_000_000)throw new Error('Bundle vượt giới hạn 1 MB.');const p=projectReputation(JSON.parse(input));setProjection(p);setError('');setCalldata('');}
    catch(e){setProjection(undefined);setError(e instanceof Error?e.message:String(e));setCalldata('');}};
  return <div className="p4">
    <header><span className="p4-tag">TRUSTLAUNCH · PHASE 4</span><h1>Challenge và kết quả review</h1>
      <p>DEMO · challenge/reputation từ event fixture</p></header>
    <aside className="p4-notice" role="note">Phase 4: PARTIAL, 1/6 LIVE đã được chấp nhận; năm kịch bản LIVE và advanced recovery được Owner deferred. Trang này là Demo, không mở các mục deferred.
      Dữ liệu mẫu dưới đây là events xuất từ kiểm thử Foundry EVM local, không phải giao dịch Sepolia.
      Trang này không kết nối ví hoặc gửi giao dịch.</aside>
    <section aria-labelledby="workflow"><h2 id="workflow">Từ quyết định tạm thời đến settlement</h2>
      <ol className="p4-steps"><li>Reviewer đưa quyết định provisional; allocation và collateral còn khóa.</li>
        <li>Challenge kèm bond và counter-evidence trong cửa sổ cho phép.</li>
        <li>Primary 2/3 → quá hạn → backup 2/3 → quá hạn → fallback đã cố định.</li>
        <li>Dù quorum resolve sớm, settlement chỉ sau challenge deadline và đúng một lần. Winning challenge hoàn bond; losing bond credit cho reviewer.
          Overturn chủ quan không slash; inactivity đúng predicate mới slash 10/100.</li></ol>
      <p>Điều kiện thời gian lấy từ chain snapshot: challenge đến hết deadline; finalize sau deadline.
        Đồng hồ máy không cấp quyền thao tác. Fixture này không xác minh cấu hình deployment hiện tại; giữ nguyên các giới hạn nghiệm thu lịch sử.</p>
    </section>
    <section aria-labelledby="evidence"><h2 id="evidence">Nguồn và evidence</h2>
      <details><summary>Đối chiếu event bundle khác</summary><label htmlFor="p4-bundle">Event bundle JSON</label>
        <textarea id="p4-bundle" value={input} onChange={e=>setInput(e.target.value)} rows={5}/>
        <button onClick={load}>Đối chiếu bundle</button></details>
      {error&&<p role="alert">{error}</p>}
      {projection&&<><dl className="p4-identity"><dt>Nguồn</dt><dd>{projection.sourceKind==='foundry-recorded-logs'?'Foundry EVM local · không có network provenance':'Events trong finalized RPC bundle đã cung cấp'}</dd>
        <dt>Chain ID của nguồn</dt><dd>{projection.chainId}</dd><dt>Coordinator</dt><dd>{projection.coordinator}</dd>
        <dt>Policy hash</dt><dd>{projection.policyHash}</dd><dt>Events đã đối chiếu</dt><dd>{projection.events}</dd></dl>
        <p>Kiểm tra consistency của bundle không chứng minh RPC independence hoặc completeness của G1.</p></>}
    </section>
    {projection&&<><section aria-labelledby="reviews"><h2 id="reviews">Quyết định và counter-evidence</h2>
      <div className="p4-cards">{projection.reviews.map(r=><article key={r.id}><span className="p4-tag">M{r.milestone} / A{r.attempt}</span>
        <h3>{r.status==='timedOut'?'Timeout objective':r.status==='resolved'?'Đã resolve · chưa settlement':r.status==='finalized'?(r.finalApproval?'Final approval':'Final rejection'):r.status}</h3>
        <dl><dt>Review</dt><dd>{r.id}</dd><dt>Evidence</dt><dd>{r.evidenceHash}</dd>
          <dt>Criteria</dt><dd>{r.criteriaHash}</dd>{r.rationaleHash&&<><dt>Rationale</dt><dd>{r.rationaleHash}</dd></>}
          {r.counterEvidenceHash&&<><dt>Counter-evidence</dt><dd>{r.counterEvidenceHash}</dd><dt>URI</dt><dd>{r.counterEvidenceURI}</dd></>}
          {r.challengeDeadline&&<><dt>Challenge deadline · chain timestamp</dt><dd>{r.challengeDeadline}</dd></>}
          {r.backupDeadline&&<><dt>Backup deadline · chain timestamp</dt><dd>{r.backupDeadline}</dd></>}
          <dt>Reward earned</dt><dd>{formatUnits(BigInt(r.reward),6)} mUSDC</dd>
          <dt>Objective slash</dt><dd>{formatUnits(BigInt(r.slash),6)} mUSDC</dd></dl>
        {r.overturned&&<p>Quyết định đã bị overturn; không suy ra reviewer gian lận.</p>}</article>)}</div>
    </section>
    <section aria-labelledby="reputation"><h2 id="reputation">Reputation có thể dựng lại</h2>
      <p>Thống kê lịch sử theo địa chỉ và deployment, không phải điểm chất lượng, danh tính người thật hay khả năng chống Sybil.
        Chỉ ReviewFinalized ghi nhận kết quả/reward/slash; không cộng lại từ credit claims.</p>
      {projection.reputation.map(r=><article key={r.reviewer}><h3>{r.reviewer}</h3><dl className="p4-metrics">
        <dt>Accepted</dt><dd>{r.accepted}</dd><dt>Finalized</dt><dd>{r.finalized}</dd><dt>Timeout</dt><dd>{r.timedOut}</dd>
        <dt>Challenged</dt><dd>{r.challenged}</dd><dt>Overturned</dt><dd>{r.overturned}</dd>
        <dt>Reward earned</dt><dd>{formatUnits(BigInt(r.earnedReward),6)} mUSDC</dd>
        <dt>Objective slash</dt><dd>{formatUnits(BigInt(r.objectiveSlash),6)} mUSDC</dd></dl></article>)}
    </section></>}
    <section aria-labelledby="prepare"><h2 id="prepare">Chuẩn bị nội dung challenge</h2>
      <p>Xem calldata local để review. Chưa có deployment hoặc fresh chain preflight; không có thao tác ký/gửi.</p>
      <form onSubmit={e=>{e.preventDefault();try{setCalldata(unsignedChallenge(reviewId,hash,uri));setFormError('');}catch(err){setCalldata('');setFormError(String((err as Error).message));}}}>
        <label htmlFor="p4-review">Review ID</label><input id="p4-review" value={reviewId} onChange={e=>{setReviewId(e.target.value);setCalldata('');}}/>
        <label htmlFor="p4-hash">Counter-evidence hash · 32 byte</label><input id="p4-hash" value={hash} onChange={e=>{setHash(e.target.value);setCalldata('');}}/>
        <label htmlFor="p4-uri">Counter-evidence URI</label><input id="p4-uri" value={uri} onChange={e=>{setUri(e.target.value);setCalldata('');}}/>
        <button type="submit">Xem calldata local</button>
      </form>
      {formError&&<p role="alert">{formError}</p>}{calldata&&<output aria-label="Unsigned challenge calldata">{calldata}</output>}
    </section>
  </div>;
}
