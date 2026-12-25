import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, Check, Clock3, ExternalLink, Info, PenLine, RotateCcw, TriangleAlert, Wallet} from 'lucide-react';
import {amountLabel} from '../guided/model';
import {WrappedCallNote} from '../guided/WrappedCallNote';
import {updatingNote} from '../../components/ui/SendStatus';
import {sameAddress} from '../../blockchain/reviewModel';
import {amountError, parseAmount} from './amount';
import {Badge, BeKet} from './BeKet';
import {CopyButton, CreateForm, DecideForm, EvidenceForm, FundForm, InviteForm, ProjectFacts, ProjectList, type FooterProps} from './forms';
import {focusHeading} from './scroll';
import {aboutProject, currentTask, doneView, FLOWS, milestoneText, moneyCells, operationText, settled, short, stepOf, stepStates, taskView, type DoneView, type FlowDef, type Position, type StepDef, type TaskView} from './steps';
import type {Backend, FlowTx, ProjectItem, Role} from './types';
import {BEGINNER_PATH} from './policy';
import './beginner.css';
import {messages} from '../../i18n';

const words = () => messages('core').beginnerFlow;

export {BEGINNER_PATH};
const FAUCET = 'https://www.alchemy.com/faucets/ethereum-sepolia';
/** The simulation must never read as if something reached the real chain. */
const speak = (backend: Backend, text: string) => backend.simulated ? words().simulated(text) : text;
/** Nothing is left to do for this person in this project. */
const ended = (role: Role, {state: s}: ProjectItem) => role === 'creator' ? s.projectState >= 2 && !s.creatorWithdrawable : s.projectState === 3 || s.accountRefundClaimed;
const endLabel = (role: Role, {state: s}: ProjectItem) => s.projectState === 3 ? words().completed : role === 'contributor' ? words().gotMoneyBack : words().stoppedFeesLeft;
const PHASE_TEXT: Partial<Record<FlowTx['phase'], string>> = {
  get preparing() {return words().preparing;}, get awaiting_signature() {return words().awaitingSignature;},
  get pending() {return words().pending;}, get confirmation_unknown() {return words().confirmationUnknown;},
  get submission_unknown() {return words().submissionUnknown;},
};

function StepList({flow, step, world}: {flow: FlowDef; step: string; world: Position['world']}) {
  const states = stepStates(flow, step, world);
  return <ol className="bf-steps">{flow.steps.map((item, index) => {
    const Icon = item.icon, {state, note} = states[index];
    return <li key={item.id} data-state={state} aria-current={state === 'now' ? 'step' : undefined}><span className="bf-tile">{state === 'done' ? <Check aria-hidden="true"/> : <Icon aria-hidden="true"/>}</span><span>{item.title}{note && <small>{note}</small>}</span></li>;
  })}</ol>;
}
function Money({role, backend, celebrating}: {role: Role; backend: Backend; celebrating: boolean}) {
  const cells = moneyCells(role, backend.world, backend.account), before = useRef<Record<string, bigint | undefined>>({}), [changed, setChanged] = useState<string[]>([]);
  const key = cells.map(cell => `${cell.id}:${cell.value}`).join();
  useEffect(() => {
    const moved = cells.filter(cell => cell.value !== undefined && before.current[cell.id] !== undefined && before.current[cell.id] !== cell.value).map(cell => cell.id);
    for (const cell of cells) if (cell.value !== undefined) before.current[cell.id] = cell.value;
    if (moved.length) setChanged(moved);
  }, [key]);
  useEffect(() => {if (!celebrating) setChanged([]);}, [celebrating]);
  return <section className="bf-money" aria-label={words().whereIsMoney}><h2>{words().whereIsMoneyIn(backend.simulated ? words().unitSimulated : words().unitRead)}</h2>
    <dl>{cells.map(cell => <div key={cell.id} data-changed={changed.includes(cell.id) || undefined}><dt>{cell.label}</dt><dd>{cell.value === undefined ? <span title={words().noData}>{words().notYet}</span> : amountLabel(cell.value).replace(' mUSDC', '')}</dd>{changed.includes(cell.id) && <small>{words().justChanged}</small>}</div>)}</dl></section>;
}
function Screen({mood, kicker, title, text, badge, badgeTitle, children, focus = true}: DoneView & {kicker?: string; badgeTitle?: string; children?: ReactNode; focus?: boolean}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {if (focus) focusHeading(heading.current);}, []);
  return <article className="bf-card bf-screen" data-mood={mood}><BeKet mood={mood}/>{kicker && <p className="bf-kicker">{kicker}</p>}<h2 ref={heading} tabIndex={-1}>{title}</h2>{badge && <Badge title={badgeTitle}/>}<p>{text}</p>{children}</article>;
}
function Transaction({backend, hash}: {backend: Backend; hash?: FlowTx['hash']}) {
  if (!hash) return null;
  const url = backend.transactionUrl(hash);
  return <p className="bf-tx">{url ? <a className="tl-link tl-link--external" href={url} target="_blank" rel="noreferrer">{words().viewTransaction(<ExternalLink aria-hidden="true"/>)}</a> : <span title={hash}>{backend.simulated ? words().simulatedTransaction(short(hash)) : words().transaction(short(hash))}</span>}</p>;
}

function useCelebration(role: Role, backend: Backend, task: string, step?: string) {
  const [shown, setShown] = useState<Position & {key: string; account?: string; project?: string}>();
  const [done, setDone] = useState<{before: Position; after: Position; hash?: FlowTx['hash']}>();
  const key = step && settled({task, step, world: backend.world}), chosen = useRef(false), hash = useRef<FlowTx['hash']>(undefined), told = useRef<FlowTx['hash']>(undefined);
  // Each transaction is shown once: what other people do later did not come from it.
  if (backend.tx.phase === 'confirmed' && backend.tx.hash && backend.tx.hash !== told.current) hash.current = backend.tx.hash;
  useEffect(() => {
    if (!key || !step) return;
    const next = {task, step, world: backend.world, key, account: backend.account, project: backend.projectId};
    const moved = !!shown && shown.account?.toLowerCase() !== backend.account?.toLowerCase(), otherProject = !!shown?.project && shown.project !== backend.projectId;
    // Connecting, another wallet or another project is a new story, not progress in this one.
    if (!shown || moved || otherProject || chosen.current) {chosen.current = false; setShown(next); setDone(undefined); return;}
    if (shown.key === key) {if (shown.task !== task || shown.world !== backend.world) setShown(next); return;}
    const view = doneView(role, shown, next);
    setShown(next); setDone(view && {before: shown, after: next, hash: hash.current}); if (view) {told.current = hash.current ?? told.current; hash.current = undefined;}
  }, [key, task, backend.world, backend.account, backend.projectId]);
  // The words are read when shown, so they follow the language.
  const view = done && doneView(role, done.before, done.after);
  return {done: done && view && {...done, view}, close: () => setDone(undefined), quietly: () => {chosen.current = true;}};
}

export function BeginnerFlow({role, backend, leaving = false, onLeaving, exitTo = BEGINNER_PATH, banner}: {role: Role; backend: Backend; leaving?: boolean; onLeaving?(value: boolean): void; exitTo?: string; banner?: ReactNode}) {
  const flow = FLOWS[role], {world, account} = backend;
  const live = backend.projectId && !world.project ? 'loading' : currentTask(role, world, account, leaving), liveStep = stepOf(role, live, world);
  // While a new block is being read the last known step stays on screen, so nothing typed is lost.
  const last = useRef<Position & {project?: string; account?: string}>(undefined);
  if (liveStep) last.current = {task: live, step: liveStep, world, project: backend.projectId, account};
  const known = liveStep ? last.current : last.current && last.current.project === backend.projectId && last.current.account === account && world.project ? last.current : undefined;
  const {done, close, quietly} = useCelebration(role, backend, live, liveStep);
  const [finished, setFinished] = useState(false), [amount, setAmount] = useState('');
  useEffect(() => {setFinished(false); setAmount('');}, [role, backend.projectId]);
  const value = amountError(amount) ? 0n : parseAmount(amount);
  const step = done ? done.before.step : known?.step ?? flow.steps[0].id, listStep = finished && !done ? 'end' : step, listWorld = done ? done.before.world : world;
  const definition = flow.steps.find(item => item.id === step), required = flow.steps.filter(item => !item.optional), position = required.findIndex(item => item.id === step) + 1;
  const where = done?.before ?? known;
  const kicker = [step === 'refund' ? done ? undefined : words().pressForRefund : definition?.optional ? words().extraStep : position ? words().stepOf(position, required.length) : undefined, where && aboutProject(role, where) ? milestoneText(where) : undefined].filter(Boolean).join(' · ');
  const pick = (id?: Backend['projectId']) => {quietly(); close(); setFinished(false); onLeaving?.(false); backend.selectProject(id);};

  let main: ReactNode;
  if (done) {
    const nextStep = flow.steps.find(item => item.id === known?.step), afterReward = role === 'reviewer' && done.before.step === 'reward', left = role === 'reviewer' && done.before.step === 'leave';
    const ends = !nextStep || left, optional = afterReward ? flow.steps[5] : nextStep?.optional && nextStep.id !== 'refund' ? nextStep : undefined, next = optional ?? nextStep;
    main = <Screen {...done.view} text={speak(backend, done.view.text)} kicker={kicker} badgeTitle={world.info?.title}><Transaction backend={backend} hash={done.hash}/>
      {!ends && next && <div className="bf-next"><small>{optional ? words().nextOptional : words().nextStep}</small><strong>{next.title}</strong></div>}
      <div className="bf-actions">{ends ? <button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => {close(); setFinished(true);}}>{words().finish}<ArrowRight aria-hidden="true"/></button>
        : <button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => {if (afterReward) onLeaving?.(true); close();}}>{words().goOn}<ArrowRight aria-hidden="true"/></button>}
        {optional && <button type="button" className="tl-action tl-action--utility" onClick={() => {close(); setFinished(true);}}>{words().skip}</button>}
        {afterReward && <button type="button" className="tl-action tl-action--utility" onClick={() => {close(); backend.selectProject(undefined);}}>{words().waitForMore}</button>}</div></Screen>;
  } else if (finished || known?.step === 'end') main = <End flow={flow} task={known?.task} backend={backend} exitTo={exitTo} restart={() => pick(undefined)}/>;
  else if (!known) main = backend.readError && !backend.loading ? <ReadError backend={backend}/> : <Screen mood="wait" title={speak(backend, words().readingTitle)} text={words().readingText} focus={false}/>;
  else main = <Task key={`${settled(known)}:${backend.projectId ?? ''}`} {...{role, backend, kicker, definition, amount}} task={known.task} view={taskView(role, known.task, known.world, value)} onAmount={setAmount} pick={pick}/>;

  return <div className="tl-page-surface bf" data-role={role}><div className="bf-top"><Link className="tl-action tl-action--utility" to={exitTo}><ArrowLeft aria-hidden="true"/>{words().chooseOther}</Link>
      <h1>{flow.title}</h1>{account && <span className="bf-account">{backend.simulated ? words().simulatedWallet : words().yourWallet}: <span title={account}>{short(account)}</span></span>}</div>
    {banner}
    <div className="bf-layout"><nav className="bf-side" aria-label={words().steps}><StepList flow={flow} step={listStep} world={listWorld}/></nav>
      <div className="bf-center"><progress className="bf-progress" max={flow.steps.length} value={listStep === 'end' ? flow.steps.length : flow.steps.findIndex(item => item.id === listStep)} aria-label={words().progress}/>{main}
        <Money key={`${backend.account}:${backend.projectId}`} role={role} backend={backend} celebrating={!!done}/>
        <details className="bf-allsteps"><summary>{words().allSteps}</summary><StepList flow={flow} step={listStep} world={listWorld}/></details></div></div></div>;
}

function ReadError({backend}: {backend: Backend}) {
  return <Screen mood="oops" title={words().unreadTitle} text={words().unreadText} focus={false}><div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => void backend.refresh()}><RotateCcw aria-hidden="true"/>{words().tryAgain}</button></div></Screen>;
}
function End({flow, task, backend, exitTo, restart}: {flow: FlowDef; task?: string; backend: Backend; exitTo: string; restart(): void}) {
  const stopped = task === 'failed', refunded = task === 'refunded', path = backend.projectId && backend.projectPath(backend.projectId);
  return <Screen badge={flow.role === 'creator' && !stopped && backend.world.badge === 'issued' ? true : undefined} badgeTitle={backend.world.info?.title} mood={stopped ? 'oops' : 'yay'} title={stopped ? words().projectStopped : refunded ? words().refunded : flow.endTitle}
    text={stopped ? words().stoppedText : refunded ? words().refundedText : flow.endText}>
    <div className="bf-actions"><Link className="tl-action tl-action--primary tl-solid bf-main" to={exitTo}>{backend.simulated ? words().tryOtherRole : words().backToStart}</Link>
      <button type="button" className="tl-action tl-action--secondary" onClick={restart}>{flow.role === 'creator' ? words().createAnother : flow.role === 'contributor' ? words().backAnother : words().reviewAnother}</button>
      {path && <Link className="tl-action tl-action--utility" to={path}>{words().viewProject}</Link>}</div></Screen>;
}

function Task({role, backend, task, view, kicker, definition, amount, onAmount, pick}: {role: Role; backend: Backend; task: string; view: TaskView; kicker: string; definition?: StepDef; amount: string; onAmount(value: string): void; pick(id?: Backend['projectId']): void}) {
  const {account, tx, busy} = backend, heading = useRef<HTMLHeadingElement>(null), Icon = definition?.icon;
  useEffect(() => {focusHeading(heading.current);}, []);
  // A disabled button loses the keyboard focus. Give it back when the wallet closes or a re-read ends without moving to another step.
  const send = useRef<HTMLButtonElement>(null), sendFocused = useRef(false), sendWaiting = busy || backend.updating;
  useEffect(() => {if (!sendWaiting && sendFocused.current && (!document.activeElement || document.activeElement === document.body)) send.current?.focus({preventScroll: true});}, [sendWaiting]);
  // On a phone the message about a refused signature can start below the screen.
  const problem = useRef<HTMLElement>(null);
  useEffect(() => {if (backend.error) problem.current?.scrollIntoView?.({block: 'nearest'});}, [backend.error]);
  const wrong = !!view.signer && !!account && !sameAddress(view.signer.address, account) && !view.wait && (view.button || view.form);
  const unresolved = tx.phase === 'submission_unknown' || tx.phase === 'confirmation_unknown';
  if (wrong) return <article className="bf-card"><BeKet mood="oops"/><p className="bf-kicker">{words().wrongWallet}</p><h2 ref={heading} tabIndex={-1}>{words().needsWallet(view.signer!.name, short(view.signer!.address))}</h2>
    <p>{words().wrongWalletText}</p>
    <dl className="bf-wallet"><div><dt>{words().inUse}</dt><dd title={account}>{short(account)}</dd></div><div><dt>{words().needed}</dt><dd title={view.signer!.address}>{short(view.signer!.address)}</dd></div></dl>
    <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.connect()}><Wallet aria-hidden="true"/>{words().walletChanged}</button>
      {role === 'creator' && <button type="button" className="tl-action tl-action--utility" onClick={() => pick(undefined)}>{words().useForAnother}</button>}</div></article>;

  const say = (text: string) => speak(backend, text), project = backend.world.project;
  const stranger = role === 'creator' && view.wait && !!account && !!project && !sameAddress(project.creator, account);
  const walletBox = (detail = view.wallet?.detail) => view.wallet && view.sign && <section className="bf-walletbox" aria-label={words().walletShows}><h3><Wallet aria-hidden="true"/>{view.sign.total > 1 ? words().walletShowsTurn(view.sign.index, view.sign.total) : words().walletShows}</h3>
    <dl><div><dt>{words().action}</dt><dd>{operationText(view.wallet.operation)}</dd></div>{detail && <div><dt>{words().details}</dt><dd>{detail}</dd></div>}<div><dt>{words().money}</dt><dd>{view.wallet.money}</dd></div><div><dt>{words().network}</dt><dd>{backend.chainName}</dd></div>{!backend.simulated && <div><dt>{words().networkFee}</dt><dd>{words().networkFeeText(x => <a className="tl-link tl-link--inline" href={FAUCET} target="_blank" rel="noreferrer">{x}</a>)}</dd></div>}</dl>{!backend.simulated && <WrappedCallNote/>}</section>;
  const footer = ({label, detail, prepare, onDone, plain}: FooterProps = {}) => {
    if (plain) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={plain.busy} onClick={plain.run}>{plain.label}</button></div>;
    if (!account) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.connect()}><Wallet aria-hidden="true"/>{backend.connecting ? words().waitingWallet : words().connect}</button><p className="bf-note">{words().connectNote}</p></div>;
    if (!backend.correctNetwork) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.switchNetwork()}>{words().switchNetwork(backend.chainName)}</button><p className="bf-note">{words().otherNetwork}</p></div>;
    const submit = async () => {const act = prepare ? await prepare() : view.act; if (act && view.wallet && await backend.run(act, detail ? {...view.wallet, detail} : view.wallet)) onDone?.();};
    return <>{walletBox(detail)}<div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" ref={send} onFocus={() => {sendFocused.current = true;}} onBlur={event => {if (event.relatedTarget && !event.relatedTarget.closest('dialog,[role=dialog]')) sendFocused.current = false;}} disabled={busy || unresolved || backend.updating} aria-describedby="bf-send-note" onClick={() => void submit()}>
        {busy ? words().working : <>{label ?? view.button}{view.sign && view.sign.total > 1 && <small>{words().signatureOf(view.sign.index, view.sign.total)}</small>}</>}</button>
      <p id="bf-send-note" className="bf-note" role="status">{(PHASE_TEXT[tx.phase] && say(PHASE_TEXT[tx.phase]!)) ?? (backend.updating ? updatingNote() : view.sign && view.sign.index > 1 ? words().oneMoreSignature : '')}</p></div>
      {tx.hash && (busy || unresolved) && <Transaction backend={backend} hash={tx.hash}/>}</>;
  };
  const props = {backend, footer, locked: busy || unresolved}, helpers = backend.helpers?.(role, task) ?? [];
  const open = backend.mine?.filter(item => !ended(role, item)) ?? [], over = backend.mine?.filter(item => ended(role, item)) ?? [];
  const past = over.length > 0 && <details className="bf-more"><summary>{role === 'creator' && over.some(item => item.state.projectState === 2) ? words().overOrStopped(over.length) : words().over(over.length)}</summary><ProjectList items={over} action={item => endLabel(role, item)} onPick={pick} empty=""/></details>;
  const copy = (value: string, label: string, whom: string) => backend.simulated ? <p className="bf-note">{words().copyInReal(whom)}</p> : <CopyButton value={value} label={label}/>;
  const form = view.form === 'create' ? <>{account && !backend.simulated && !backend.mine && !backend.readError && <p className="bf-note" role="status">{words().findingYours}</p>}{open.length > 0 && <section className="bf-resume"><h3>{words().unfinished}</h3><ProjectList items={open} action={words().carryOn} onPick={pick} empty=""/></section>}<CreateForm {...props} unfinished={open.length > 0}/>{past}</>
    : view.form === 'evidence' ? <EvidenceForm {...props}/> : view.form === 'invite' ? <InviteForm {...props}/> : view.form === 'fund' ? <FundForm {...props} amount={amount} onAmount={onAmount}/>
    : view.form === 'choose' ? <>{open.length > 0 && <section className="bf-resume"><h3>{words().yourBacked}</h3><ProjectList items={open} action={item => item.state.projectState === 2 ? words().getMoneyBack : words().follow} onPick={pick} empty=""/></section>}<ProjectList items={backend.open} action={words().viewAndBack} onPick={pick} empty={words().noOpenProjects}/>{past}</>
    : view.form === 'decide' ? <DecideForm {...props}/> : view.form === 'invitation' && task === 'accept' ? <><ProjectFacts backend={backend}/>{footer()}</>
    : view.form === 'invitation' ? account && copy(account, words().copyAddress, words().addressForCreator)
    : view.form === 'share' ? backend.projectId && copy(`${location.origin}${BEGINNER_PATH}/${FLOWS[task === 'waitFunding' ? 'contributor' : 'reviewer'].path}?du-an=${backend.projectId}`, task === 'waitFunding' ? words().copyBackerLink : words().copyReviewerLink, task === 'waitFunding' ? words().linkForBackers : words().linkForReviewer)
    : view.button && footer();
  const helpBox = helpers.length > 0 && (view.wait ? <section className="bf-helpers" data-lead="true"><h3>{words().whatNext}</h3><p>{words().whatNextText}</p>
      <div>{helpers.map((helper, index) => <button type="button" key={helper.id} className={index ? 'tl-action tl-action--secondary' : 'tl-action tl-action--primary tl-solid bf-main'} disabled={busy} onClick={helper.run}>{helper.label}</button>)}</div></section>
    : <details className="bf-helpers"><summary>{words().otherSituations}</summary><div>{helpers.map(helper => <button type="button" key={helper.id} className="tl-action tl-action--secondary" disabled={busy} onClick={helper.run}>{helper.label}</button>)}</div></details>);
  const cancel = view.cancel, mayCancel = !!cancel && !!account && !!project && sameAddress(project.creator, account) && backend.correctNetwork;
  return <article className="bf-card" data-wait={view.wait || undefined}><header><BeKet mood={backend.error ? 'oops' : view.mood}/><div><p className="bf-kicker">{Icon && <Icon aria-hidden="true"/>}{kicker}</p><h2 ref={heading} tabIndex={-1}>{say(view.title)}</h2><p className="bf-why">{say(view.why)}</p></div></header>
    {project && backend.world.info?.title && definition && aboutProject(role, {task, step: definition.id, world: backend.world}) && task !== 'accept' && task !== 'fund' && <p className="bf-project">{words().project(backend.world.info.title)}</p>}
    <ul className="bf-facts">{!view.wait && (view.button || view.form) && view.form !== 'choose' && <li><PenLine aria-hidden="true"/>{view.sign ? view.sign.later ? words().signNowAndLater : words().signTimes(view.sign.total - view.sign.index + 1) : words().noSignature}</li>}{view.wait && <li><Clock3 aria-hidden="true"/>{words().onlyWait}</li>}
      {view.facts.map(fact => <li key={fact.text} data-kind={fact.kind}>{fact.kind === 'due' ? <Clock3 aria-hidden="true"/> : fact.kind === 'risk' ? <TriangleAlert aria-hidden="true"/> : <Info aria-hidden="true"/>}<span>{fact.kind === 'risk' && <span className="sr-only">{words().note}</span>}{say(fact.text)}</span></li>)}</ul>
    {view.box && <p className="bf-box"><strong>{view.box.strong}</strong><span>{say(view.box.text)}</span></p>}
    {stranger && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>{words().strangerWallet(short(account!), short(project!.creator))}</p>}
    {view.wait && helpBox}
    {form}
    {cancel && mayCancel && <details className="bf-more"><summary>{words().inviteOther}</summary><dl className="bf-wallet"><div><dt>{words().inWallet}</dt><dd>{operationText(cancel.wallet.operation)}</dd></div><div><dt>{words().money}</dt><dd>{cancel.wallet.money}</dd></div></dl>
      <div className="bf-actions"><button type="button" className="tl-action tl-action--secondary" disabled={busy || unresolved || backend.updating} onClick={() => void backend.run(cancel.act, cancel.wallet)}>{busy ? words().working : cancel.label}</button>
        <p className="bf-note" role="status">{(PHASE_TEXT[tx.phase] && say(PHASE_TEXT[tx.phase]!)) ?? (backend.updating ? updatingNote() : '')}</p></div></details>}
    {backend.error && <section ref={problem} className="bf-error" role="alert"><h3><TriangleAlert aria-hidden="true"/>{backend.error.title}</h3><p>{backend.error.phase === 'user_rejected' && view.sign && view.sign.index > 1 ? words().declinedSecond : backend.error.text}</p>{unresolved ? <div className="bf-inline">{tx.hash ? <button type="button" className="tl-action tl-action--secondary" onClick={() => void backend.recheck()}>{words().checkAgain}</button>
      : <button type="button" className="tl-action tl-action--secondary" disabled={busy} onClick={() => void backend.dismissError()}>{words().walletChecked}</button>}</div> : <button type="button" className="tl-action tl-action--utility" onClick={backend.dismissError}>{words().understood}</button>}</section>}
    {!view.wait && helpBox}
    {(task === 'fund' || task === 'closed' || task === 'waitOpening' || task === 'ownProject') && <button type="button" className="tl-action tl-action--utility" disabled={busy} onClick={() => pick(undefined)}>{words().chooseOtherProject}</button>}
    {backend.readError && !backend.loading && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>{words().staleNumbers(x => <button type="button" className="tl-action tl-action--inline" onClick={() => void backend.refresh()}>{x}</button>)}</p>}
  </article>;
}
