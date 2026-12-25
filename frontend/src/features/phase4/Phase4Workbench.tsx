import React,{useState} from 'react';
import {formatUnits} from 'viem';
import sample from './local-events.json';
import {projectReputation,unsignedChallenge,type LocalBundle,type Projection} from './reputation';
import './phase4.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').phase4Workbench;

const initial=projectReputation(sample as LocalBundle);
export function Phase4Workbench() {
  const [projection,setProjection]=useState<Projection|undefined>(initial);
  const [input,setInput]=useState(''),[error,setError]=useState('');
  const [reviewId,setReviewId]=useState<string>(initial.reviews[0]?.id??''),[hash,setHash]=useState(''),[uri,setUri]=useState('');
  const [calldata,setCalldata]=useState(''),[formError,setFormError]=useState('');
  const load=()=>{try{if(input.length>1_000_000)throw new Error(t().tooLarge);const p=projectReputation(JSON.parse(input));setProjection(p);setError('');setCalldata('');}
    catch(e){setProjection(undefined);setError(e instanceof Error?e.message:String(e));setCalldata('');}};
  return <div className="p4">
    <header><span className="p4-tag">TRUSTLAUNCH · PHASE 4</span><h1>{t().title}</h1>
      <p>{t().eyebrow}</p></header>
    <aside className="p4-notice" role="note">{t().intro}</aside>
    <section aria-labelledby="workflow"><h2 id="workflow">{t().flowTitle}</h2>
      <ol className="p4-steps"><li>{t().flowProvisional}</li>
        <li>{t().flowChallenge}</li>
        <li>{t().flowQuorum}</li>
        <li>{t().flowSettlement}</li></ol>
      <p>{t().timing}</p>
    </section>
    <section aria-labelledby="evidence"><h2 id="evidence">{t().sourceTitle}</h2>
      <details><summary>{t().otherBundle}</summary><label htmlFor="p4-bundle">Event bundle JSON</label>
        <textarea id="p4-bundle" value={input} onChange={e=>setInput(e.target.value)} rows={5}/>
        <button onClick={load}>{t().check}</button></details>
      {error&&<p role="alert">{error}</p>}
      {projection&&<><dl className="p4-identity"><dt>{t().source}</dt><dd>{projection.sourceKind==='foundry-recorded-logs'?t().sourceLocal:t().sourceRpc}</dd>
        <dt>{t().sourceChain}</dt><dd>{projection.chainId}</dd><dt>Coordinator</dt><dd>{projection.coordinator}</dd>
        <dt>Policy hash</dt><dd>{projection.policyHash}</dd><dt>{t().eventCount}</dt><dd>{projection.events}</dd></dl>
        <p>{t().consistencyNote}</p></>}
    </section>
    {projection&&<><section aria-labelledby="reviews"><h2 id="reviews">{t().decisions}</h2>
      <div className="p4-cards">{projection.reviews.map(r=><article key={r.id}><span className="p4-tag">M{r.milestone} / A{r.attempt}</span>
        <h3>{r.status==='timedOut'?'Timeout objective':r.status==='resolved'?t().resolved:r.status==='finalized'?(r.finalApproval?'Final approval':'Final rejection'):r.status}</h3>
        <dl><dt>Review</dt><dd>{r.id}</dd><dt>Evidence</dt><dd>{r.evidenceHash}</dd>
          <dt>Criteria</dt><dd>{r.criteriaHash}</dd>{r.rationaleHash&&<><dt>Rationale</dt><dd>{r.rationaleHash}</dd></>}
          {r.counterEvidenceHash&&<><dt>Counter-evidence</dt><dd>{r.counterEvidenceHash}</dd><dt>URI</dt><dd>{r.counterEvidenceURI}</dd></>}
          {r.challengeDeadline&&<><dt>Challenge deadline · chain timestamp</dt><dd>{r.challengeDeadline}</dd></>}
          {r.backupDeadline&&<><dt>Backup deadline · chain timestamp</dt><dd>{r.backupDeadline}</dd></>}
          <dt>Reward earned</dt><dd>{formatUnits(BigInt(r.reward),6)} mUSDC</dd>
          <dt>Objective slash</dt><dd>{formatUnits(BigInt(r.slash),6)} mUSDC</dd></dl>
        {r.overturned&&<p>{t().overturned}</p>}</article>)}</div>
    </section>
    <section aria-labelledby="reputation"><h2 id="reputation">{t().reputationTitle}</h2>
      <p>{t().reputationNote}</p>
      {projection.reputation.map(r=><article key={r.reviewer}><h3>{r.reviewer}</h3><dl className="p4-metrics">
        <dt>Accepted</dt><dd>{r.accepted}</dd><dt>Finalized</dt><dd>{r.finalized}</dd><dt>Timeout</dt><dd>{r.timedOut}</dd>
        <dt>Challenged</dt><dd>{r.challenged}</dd><dt>Overturned</dt><dd>{r.overturned}</dd>
        <dt>Reward earned</dt><dd>{formatUnits(BigInt(r.earnedReward),6)} mUSDC</dd>
        <dt>Objective slash</dt><dd>{formatUnits(BigInt(r.objectiveSlash),6)} mUSDC</dd></dl></article>)}
    </section></>}
    <section aria-labelledby="prepare"><h2 id="prepare">{t().prepareTitle}</h2>
      <p>{t().prepareNote}</p>
      <form onSubmit={e=>{e.preventDefault();try{setCalldata(unsignedChallenge(reviewId,hash,uri));setFormError('');}catch(err){setCalldata('');setFormError(String((err as Error).message));}}}>
        <label htmlFor="p4-review">Review ID</label><input id="p4-review" value={reviewId} onChange={e=>{setReviewId(e.target.value);setCalldata('');}}/>
        <label htmlFor="p4-hash">Counter-evidence hash · 32 byte</label><input id="p4-hash" value={hash} onChange={e=>{setHash(e.target.value);setCalldata('');}}/>
        <label htmlFor="p4-uri">Counter-evidence URI</label><input id="p4-uri" value={uri} onChange={e=>{setUri(e.target.value);setCalldata('');}}/>
        <button type="submit">{t().viewCalldata}</button>
      </form>
      {formError&&<p role="alert">{formError}</p>}{calldata&&<output aria-label="Unsigned challenge calldata">{calldata}</output>}
    </section>
  </div>;
}
