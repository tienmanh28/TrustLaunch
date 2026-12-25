import {useMemo, useState} from 'react';
import {Plus, RotateCcw, Scale} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {createPosForm, POS_ALTERNATE_SEED, POS_PUBLIC_SEED, posBarWidth, posFraction, posInputError, posPercent, posPreset,
  preparePosForm, type PosForm, type PosValidatorForm} from './posLabUi';
import {labErrorText} from './labErrorText';
import {usePosSimulation} from './usePosSimulation';
import './signature-lab.css';
import './pos-lab.css';
import {messages} from '../../i18n';

const t = () => messages('lab').posLabPage;

const fraction = (r: Parameters<typeof posFraction>[0]) => posFraction(r, t().noSelection);
const percent = (r: Parameters<typeof posPercent>[0]) => posPercent(r, t().noSelection);
const explains = {
  get IDLE() {return t().idle;},
  get RUNNING() {return t().running;}, get PAUSED() {return t().paused;},
  get COMPLETED() {return t().completed;},
  get CANCELLED() {return t().cancelled;},
  get 'INPUT ERROR'() {return t().inputError;},
  get 'WORKER ERROR'() {return t().workerError;},
  get 'SAMPLING EXHAUSTED'() {return t().samplingExhausted;},
};
const PAGE_SIZE = 10;
export function PosLabPage() {
  const [form, setForm] = useState<PosForm>(createPosForm), [page, setPage] = useState(0);
  const simulation = usePosSimulation(), {run, pending} = simulation;
  const preview = useMemo(() => {try {return {prepared: preparePosForm(form), error: null};} catch (error) {return {prepared: null, error: posInputError(error)};}}, [form]);
  const prepared = preview.prepared, error = preview.error ?? run.error, progress = run.progress, job = run.prepared;
  const busy = run.state === 'RUNNING' || run.state === 'PAUSED', last = progress?.results.at(-1);
  const state = preview.error ? 'INPUT ERROR' : run.state === 'COMPLETED' && run.mode === 'single' && last?.status === 'sampling-exhausted' ? 'SAMPLING EXHAUSTED' : run.state;
  const reported = !!run.lastReportOnly, label = (text: string) => reported ? t().latestReport(text) : text;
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
    <header className="sig-intro"><span className="sig-eyebrow"><Scale size={17} aria-hidden="true"/>{t().eyebrow}</span>
      <h1>Proof of Stake Lab</h1><p>{t().intro}</p>
      <div className="sig-badges"><span>Educational weighted selection</span><span>{t().badgeBigint}</span><span>{t().badgeOffline}</span></div></header>
    <section className="sig-panel pos-presets" aria-labelledby="pos-presets-title"><h2 id="pos-presets-title">{t().presetsTitle}</h2>
      <p className="sig-help">{t().presetsHint}</p>
      <div className="pos-actions"><Button variant="outline" size="sm" onClick={() => preset('reference')}>{t().presetReference}</Button>
        <Button variant="outline" size="sm" onClick={() => preset('large')}>{t().presetLarge}</Button><Button variant="outline" size="sm" onClick={() => preset('rejection')}>{t().presetRejection}</Button>
        <Button variant="outline" size="sm" onClick={() => preset('controls')}>{t().presetControls}</Button><Button variant="outline" size="sm" onClick={reset} leftIcon={<RotateCcw size={15}/>}>Reset</Button></div></section>
    <div className="pos-workspace">
      <section className="sig-panel" aria-labelledby="pos-validators-title"><h2 id="pos-validators-title">{t().validatorsTitle}</h2>
        <p id="pos-validator-help" className="sig-help">{t().validatorsHelp}</p>
        <div className="pos-validator-list" data-testid="pos-validators">
          {form.validators.map((row, i) => <fieldset key={i} className="pos-validator" data-testid={'pos-validator-' + i}><legend>Validator {i + 1}</legend>
            <div className="pos-row-fields"><label className="sig-field">ID<input aria-label={`Validator ${i + 1} · ID`} value={row.id} maxLength={65} spellCheck={false} autoComplete="off"
              aria-invalid={error?.path === `validators[${i}].id`} aria-describedby={'pos-validator-help' + (error?.path === `validators[${i}].id` ? ' pos-input-error' : '')} onChange={e => rowEdit(i, {id: e.target.value})}/></label>
              <label className="sig-field">Stake<input aria-label={`Validator ${i + 1} · Stake`} value={row.stake} maxLength={79} inputMode="numeric" spellCheck={false} autoComplete="off"
                aria-invalid={error?.path === `validators[${i}].stake`} aria-describedby={'pos-validator-help' + (error?.path === `validators[${i}].stake` ? ' pos-input-error' : '')} onChange={e => rowEdit(i, {stake: e.target.value})}/></label></div>
            <div className="pos-row-controls"><label className="pos-checkbox"><input type="checkbox" aria-label={`Validator ${i + 1} · Eligible`} checked={row.eligible} onChange={e => rowEdit(i, {eligible: e.target.checked})}/>{t().eligible}</label>
              <Button variant="outline" size="sm" aria-label={t().removeValidator((i + 1))} onClick={() => mutate(previous => ({...previous, validators: previous.validators.filter((_, index) => index !== i)}))}>{t().remove}</Button></div>
          </fieldset>)}
        </div>
        <div className="pos-actions"><Button variant="outline" size="sm" disabled={form.validators.length >= 128} leftIcon={<Plus size={14}/>} onClick={add}>{t().addValidator}</Button>
          <Button variant="outline" size="sm" onClick={() => edit({validators: createPosForm().validators})}>{t().restoreValidators}</Button><span className="sig-help" data-testid="pos-validator-count">{form.validators.length} / 128 validators</span></div>
        {error && <div role="alert" className="sig-state sig-input-error" id="pos-input-error" data-testid="pos-input-error"><strong>INPUT ERROR</strong><p>{labErrorText('posLabUi', error.message)}</p><code>{error.path}</code></div>}
      </section>
      <section className="sig-panel" aria-labelledby="pos-seed-title"><h2 id="pos-seed-title">{t().seedTitle}</h2>
        {field('seed', 'Seed bytes32', t().seedHelp)}
        <div className="pos-actions"><Button variant="outline" size="sm" onClick={() => edit({seed: POS_ALTERNATE_SEED})}>{t().otherSeed}</Button>
          <Button variant="outline" size="sm" onClick={() => edit({seed: POS_PUBLIC_SEED})}>Reset seed</Button></div>
        <div className="sig-fields pos-round-fields">{field('startRound', 'Start round', t().startRoundHelp)}
          {field('roundCount', t().roundCount, t().roundCountHelp)}</div>
        {prepared && <div data-testid="pos-snapshot"><dl className="pos-data-grid"><div><dt>Total eligible stake · raw units</dt><dd data-testid="pos-total-stake">{prepared.snapshot.totalEligibleStake.toString()}</dd></div>
          <div><dt>{t().currentBudget}</dt><dd>{prepared.roundCount}</dd></div></dl><div className="sig-value"><strong>Validator snapshot · SHA-256</strong><code data-testid="pos-snapshot-hash">{prepared.snapshot.hash}</code></div>
          <details><summary>{t().serialization}</summary><p className="sig-help">{t().snapshotEncoding}</p>
            <pre data-testid="pos-snapshot-bytes">{prepared.snapshot.encoding}</pre><p className="sig-help">{t().drawEncoding}</p></details></div>}
      </section>
    </div>
    {prepared && <section className="sig-panel pos-section" aria-labelledby="pos-weights-title"><h2 id="pos-weights-title">{t().weightsTitle}</h2>
      <p className="sig-help">{t().weightsHint}</p>
      <figure aria-labelledby="pos-weights-caption"><figcaption id="pos-weights-caption">{t().weightsCaption}</figcaption>
        <div className="pos-weight-list">{prepared.snapshot.validators.map((row, i) => <div className="pos-weight" key={row.id} data-testid={'pos-weight-' + i}>
          <div className="pos-weight-heading"><strong>{row.id}</strong><span>{t().rounded(posPercent(row.theoreticalShare))}</span></div><div className="pos-track" aria-hidden="true"><span style={{width: posBarWidth(row.theoreticalShare)}}/></div>
          <p>Weight <code>{row.weight.toString()}</code> · exact <code>{fraction(row.theoreticalShare)}</code></p><p>Interval <code data-testid={'pos-interval-' + i}>[{row.lower.toString()}, {row.upper.toString()})</code>{row.weight === 0n && <span>{t().notSelectable}</span>}</p>
        </div>)}</div></figure>
    </section>}
    <section className="sig-panel pos-section" aria-labelledby="pos-run-title"><h2 id="pos-run-title">{t().runTitle}</h2>
      <p className="sig-help">{t().runHint}</p>
      <div className="pos-actions"><Button size="sm" disabled={busy || !prepared} onClick={() => start('single')}>{t().startSingle}</Button>
        <Button size="sm" disabled={busy || !prepared} onClick={() => start('batch')}>{t().startBatch}</Button><Button variant="outline" size="sm" disabled={busy || !prepared || !job} onClick={() => start(run.mode ?? 'batch')}>{t().replay}</Button>
        <Button variant="outline" size="sm" disabled={run.state !== 'RUNNING' || !!pending} onClick={simulation.pause}>Pause</Button><Button variant="outline" size="sm" disabled={run.state !== 'PAUSED' || !!pending} onClick={simulation.resume}>Resume</Button>
        <Button variant="outline" size="sm" disabled={!busy || pending === 'cancel'} onClick={simulation.cancel}>Cancel</Button></div>
      <div className={'sig-state ' + (state.includes('ERROR') ? 'sig-bad' : state === 'COMPLETED' ? 'sig-good' : 'pos-neutral')}>
        <strong role="status" data-testid="pos-state">{state}</strong><p>{explains[state]}</p>
        {pending && <p data-testid="pos-pending">{pending === 'start' ? t().pendingStart : pending === 'pause' ? t().pendingPause : pending === 'resume' ? t().pendingResume : t().pendingCancel}</p>}
        {run.reason === 'time-budget' && <p>{t().timeBudget}</p>}
        {reported && <p id="pos-counter-certainty" data-testid="pos-counter-certainty">{t().lastReportOnly}</p>}
        {run.state === 'CANCELLED' && !reported && <p data-testid="pos-counter-certainty">{t().stopConfirmed(progress?.status === 'completed' && t().completedWithCancel)}</p>}</div>
      {progress && job ? <div data-testid="pos-progress"><label htmlFor="pos-progress-bar" className="pos-progress-label">{label(t().roundsProcessed)}: <strong data-testid="pos-processed">{progress.processedRounds}</strong> / {job.roundCount}</label>
        <progress id="pos-progress-bar" max={job.roundCount} value={progress.processedRounds} aria-label={label(t().roundsProgress)} aria-describedby={reported ? 'pos-counter-certainty' : undefined}/>
        <dl className="pos-data-grid"><div><dt>{label(t().roundsSelected)}</dt><dd data-testid="pos-selected">{progress.selectedRounds}</dd></div><div><dt>{label('Sampling exhausted rounds')}</dt><dd data-testid="pos-exhausted">{progress.samplingExhaustedRounds}</dd></div>
          <div><dt>{label(t().nextRound)}</dt><dd data-testid="pos-next-round">{progress.nextRound?.toString() ?? t().roundSpaceEnd}</dd></div><div><dt>{label(t().budgetLeft)}</dt><dd data-testid="pos-remaining">{progress.remainingRounds}</dd></div>
          <div><dt>{label(t().totalDraws)}</dt><dd data-testid="pos-total-draws">{progress.totalDraws}</dd></div><div><dt>{label(t().latestRound)}</dt><dd data-testid="pos-current-round">{last?.round.toString() ?? t().noRound}</dd></div></dl>
        {progress.samplingExhaustedRounds > 0 && <p className="sig-state sig-input-error" data-testid="pos-exhausted-note">{t().exhaustedNote(progress.samplingExhaustedRounds)}</p>}
        {last && <section className="pos-current" aria-labelledby="pos-current-title"><h3 id="pos-current-title">{label(t().latestDraw)}</h3>
          <p>{t().drawSummary(last.round.toString(), last.draws, last.drawCounter, last.draws - 1)}</p>
          <div className="sig-value"><strong>SHA-256 draw</strong><code data-testid="pos-current-hash">{last.hash}</code></div>
          <div className="sig-value"><strong>Candidate uint256 · x</strong><code>{last.hashValue.toString()}</code></div><div className="sig-value"><strong>Cutoff · L = floor(2²⁵⁶ / T) × T</strong><code data-testid="pos-cutoff">{last.limit.toString()}</code></div>
          {last.status === 'selected' ? <><dl className="pos-data-grid"><div><dt>Selected validator</dt><dd data-testid="pos-proposer">{last.proposer.id}</dd></div><div><dt>{t().selectedStake}</dt><dd data-testid="pos-proposer-stake">{last.proposer.stake.toString()}</dd></div>
            <div><dt>{t().ticket}</dt><dd data-testid="pos-ticket">{last.ticket.toString()}</dd></div><div><dt>Mapped interval</dt><dd data-testid="pos-chosen-interval">[{last.proposer.lower.toString()}, {last.proposer.upper.toString()})</dd></div></dl>
            <p data-testid="pos-chosen-probability">{t().exactProbability(fraction(last.proposer.theoreticalShare), last.totalEligibleStake.toString(), posPercent(last.proposer.theoreticalShare))}</p>
            <p className="sig-state sig-good" data-testid="pos-verification">{t().verified}</p></>
            : <p className="sig-state sig-input-error" data-testid="pos-sampling-exhausted">{t().exhaustedRound}</p>}
        </section>}
        <section className="pos-frequency" aria-labelledby="pos-frequency-title"><h3 id="pos-frequency-title">{label(t().frequencyTitle)}</h3>
          <p className="sig-help">{t().frequencyHint(progress.selectedRounds)}</p>
          <div className="pos-frequency-list">{progress.frequencies.map((f, i) => <div className="pos-weight" key={f.id} data-testid={'pos-frequency-' + i}>
            <div className="pos-weight-heading"><strong>{f.id}</strong><span>Selections <strong data-testid={'pos-frequency-count-' + i}>{f.selections}</strong></span></div>
            <p>Theoretical <code>{fraction(f.theoreticalShare)}</code> · {percent(f.theoreticalShare)}</p><div className="pos-track" aria-hidden="true"><span style={{width: posBarWidth(f.theoreticalShare)}}/></div>
            <p>Observed <code data-testid={'pos-observed-' + i}>{fraction(f.observedShare)}</code> · {percent(f.observedShare)}</p><div className="pos-track pos-observed" aria-hidden="true"><span style={{width: posBarWidth(f.observedShare)}}/></div>
            <p>{t().difference(fraction(f.difference), f.difference ? t().percentagePoints(posPercent(f.difference).replace('%', '')) : t().noSelection)}</p>
          </div>)}</div></section>
        <section className="pos-history" aria-labelledby="pos-history-title"><h3 id="pos-history-title">{label(t().historyTitle)}</h3>
          <div className="pos-table-wrap"><table><caption>{t().historyCaption(visible.length ? safePage * PAGE_SIZE + 1 : 0, Math.min((safePage + 1) * PAGE_SIZE, progress.results.length), progress.processedRounds)}</caption>
            <thead><tr><th scope="col">Round</th><th scope="col">{t().proposerOrStatus}</th><th scope="col">Draws</th><th scope="col">Ticket</th></tr></thead>
            <tbody>{visible.map(r => <tr key={r.round.toString()} data-testid="pos-history-row"><td>{r.round.toString()}</td><td>{r.proposer?.id ?? 'SAMPLING EXHAUSTED'}</td><td>{r.draws}</td><td><code>{r.ticket?.toString() ?? t().noTicket}</code></td></tr>)}</tbody></table></div>
          <div className="pos-actions"><Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(0)}>{t().firstPage}</Button><Button variant="outline" size="sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>{t().previousPage}</Button><span className="sig-help">{t().pageOf(safePage + 1, maxPage + 1)}</span>
            <Button variant="outline" size="sm" disabled={safePage === maxPage} onClick={() => setPage(safePage + 1)}>{t().nextPage}</Button><Button variant="outline" size="sm" disabled={safePage === maxPage} onClick={() => setPage(maxPage)}>{t().lastPage}</Button></div></section>
      </div> : <p className="sig-help">{t().noProgress}</p>}
    </section>
    <section className="sig-learning pos-learning" aria-labelledby="pos-learning-title"><h2 id="pos-learning-title">{t().learnTitle}</h2>
      <div><article><h3>{t().learnValidator}</h3><p>{t().learnValidatorText}</p></article>
        <article><h3>{t().learnWeight}</h3><p>{t().learnWeightText}</p></article>
        <article><h3>{t().learnSeed}</h3><p>{t().learnSeedText}</p></article>
        <article><h3>Rejection sampling</h3><p>{t().learnRejectionText}</p></article>
        <article><h3>{t().learnFinality}</h3><p>{t().learnFinalityText}</p></article>
        <article><h3>{t().learnSlashing}</h3><p>{t().learnSlashingText}</p></article></div>
      <aside><strong>{t().scopeTitle}</strong><p>{t().scopeText}</p>
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pos/" target="_blank" rel="noreferrer">{t().sourcePos}</a>{' · '}
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pow/" target="_blank" rel="noreferrer">{t().sourcePow}</a></aside>
    </section>
  </div>;
}
