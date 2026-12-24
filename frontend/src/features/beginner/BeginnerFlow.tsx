import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, Check, Clock3, ExternalLink, Info, PenLine, RotateCcw, TriangleAlert, Wallet} from 'lucide-react';
import {amountLabel} from '../guided/model';
import {WrappedCallNote} from '../guided/WrappedCallNote';
import {UPDATING_NOTE} from '../../components/ui/SendStatus';
import {sameAddress} from '../../blockchain/reviewModel';
import {amountError, parseAmount} from './amount';
import {Badge, BeKet} from './BeKet';
import {CopyButton, CreateForm, DecideForm, EvidenceForm, FundForm, InviteForm, ProjectFacts, ProjectList, type FooterProps} from './forms';
import {focusHeading} from './scroll';
import {aboutProject, currentTask, doneView, FLOWS, milestoneText, moneyCells, operationText, settled, short, stepOf, stepStates, taskView, type DoneView, type FlowDef, type Position, type StepDef, type TaskView} from './steps';
import type {Backend, FlowTx, ProjectItem, Role} from './types';
import {BEGINNER_PATH} from './policy';
import './beginner.css';

export {BEGINNER_PATH};
const FAUCET = 'https://www.alchemy.com/faucets/ethereum-sepolia';
/** The simulation must never read as if something reached the real chain. */
const speak = (backend: Backend, text: string) => backend.simulated ? text.replace(/blockchain(?! mô phỏng)/g, 'blockchain mô phỏng') : text;
/** Nothing is left to do for this person in this project. */
const ended = (role: Role, {state: s}: ProjectItem) => role === 'creator' ? s.projectState >= 2 && !s.creatorWithdrawable : s.projectState === 3 || s.accountRefundClaimed;
const endLabel = (role: Role, {state: s}: ProjectItem) => s.projectState === 3 ? 'Đã hoàn thành' : role === 'contributor' ? 'Đã nhận lại tiền' : 'Đã dừng, xem tiền công còn lại';
const PHASE_TEXT: Partial<Record<FlowTx['phase'], string>> = {
  preparing: 'Đang kiểm tra lại trên blockchain trước khi mở ví…', awaiting_signature: 'Ví đang mở. Bạn so với khung bên trên rồi xác nhận trong ví.',
  pending: 'Đã gửi. Đang chờ blockchain ghi nhận, thường dưới một phút…', confirmation_unknown: 'Đã gửi nhưng chưa đọc được kết quả. Đừng gửi lại, bấm Kiểm tra lại.',
  submission_unknown: 'Chưa rõ ví đã gửi hay chưa. Đừng gửi lại vội, hãy mở ví xem mục Hoạt động.',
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
  return <section className="bf-money" aria-label="Tiền đang ở đâu?"><h2>Tiền đang ở đâu? <small>(mUSDC{backend.simulated ? ', mô phỏng' : ', đọc từ blockchain'})</small></h2>
    <dl>{cells.map(cell => <div key={cell.id} data-changed={changed.includes(cell.id) || undefined}><dt>{cell.label}</dt><dd>{cell.value === undefined ? <span title="Chưa có dữ liệu">chưa có</span> : amountLabel(cell.value).replace(' mUSDC', '')}</dd>{changed.includes(cell.id) && <small>vừa thay đổi</small>}</div>)}</dl></section>;
}
function Screen({mood, kicker, title, text, badge, badgeTitle, children, focus = true}: DoneView & {kicker?: string; badgeTitle?: string; children?: ReactNode; focus?: boolean}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {if (focus) focusHeading(heading.current);}, []);
  return <article className="bf-card bf-screen" data-mood={mood}><BeKet mood={mood}/>{kicker && <p className="bf-kicker">{kicker}</p>}<h2 ref={heading} tabIndex={-1}>{title}</h2>{badge && <Badge title={badgeTitle}/>}<p>{text}</p>{children}</article>;
}
function Transaction({backend, hash}: {backend: Backend; hash?: FlowTx['hash']}) {
  if (!hash) return null;
  const url = backend.transactionUrl(hash);
  return <p className="bf-tx">{url ? <a className="tl-link tl-link--external" href={url} target="_blank" rel="noreferrer">Xem giao dịch<ExternalLink aria-hidden="true"/><span className="sr-only"> (mở tab mới)</span></a> : <span title={hash}>Giao dịch {backend.simulated ? 'mô phỏng ' : ''}{short(hash)}</span>}</p>;
}

function useCelebration(role: Role, backend: Backend, task: string, step?: string) {
  const [shown, setShown] = useState<Position & {key: string; account?: string; project?: string}>();
  const [done, setDone] = useState<{view: DoneView; before: Position; hash?: FlowTx['hash']}>();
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
    setShown(next); setDone(view && {view, before: shown, hash: hash.current}); if (view) {told.current = hash.current ?? told.current; hash.current = undefined;}
  }, [key, task, backend.world, backend.account, backend.projectId]);
  return {done, close: () => setDone(undefined), quietly: () => {chosen.current = true;}};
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
  const kicker = [step === 'refund' ? done ? undefined : 'Bạn cần bấm để nhận lại tiền' : definition?.optional ? 'Bước thêm, không bắt buộc' : position ? `Bước ${position} trên ${required.length}` : undefined, where && aboutProject(role, where) ? milestoneText(where) : undefined].filter(Boolean).join(' · ');
  const pick = (id?: Backend['projectId']) => {quietly(); close(); setFinished(false); onLeaving?.(false); backend.selectProject(id);};

  let main: ReactNode;
  if (done) {
    const nextStep = flow.steps.find(item => item.id === known?.step), afterReward = role === 'reviewer' && done.before.step === 'reward', left = role === 'reviewer' && done.before.step === 'leave';
    const ends = !nextStep || left, optional = afterReward ? flow.steps[5] : nextStep?.optional && nextStep.id !== 'refund' ? nextStep : undefined, next = optional ?? nextStep;
    main = <Screen {...done.view} text={speak(backend, done.view.text)} kicker={kicker} badgeTitle={world.info?.title}><Transaction backend={backend} hash={done.hash}/>
      {!ends && next && <div className="bf-next"><small>{optional ? 'Tiếp theo, không bắt buộc' : 'Bước tiếp theo'}</small><strong>{next.title}</strong></div>}
      <div className="bf-actions">{ends ? <button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => {close(); setFinished(true);}}>Hoàn thành<ArrowRight aria-hidden="true"/></button>
        : <button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => {if (afterReward) onLeaving?.(true); close();}}>Đi tiếp<ArrowRight aria-hidden="true"/></button>}
        {optional && <button type="button" className="tl-action tl-action--utility" onClick={() => {close(); setFinished(true);}}>Bỏ qua, kết thúc</button>}
        {afterReward && <button type="button" className="tl-action tl-action--utility" onClick={() => {close(); backend.selectProject(undefined);}}>Chờ nhận việc tiếp</button>}</div></Screen>;
  } else if (finished || known?.step === 'end') main = <End flow={flow} task={known?.task} backend={backend} exitTo={exitTo} restart={() => pick(undefined)}/>;
  else if (!known) main = backend.readError && !backend.loading ? <ReadError backend={backend}/> : <Screen mood="wait" title={speak(backend, 'Đang đọc blockchain')} text="Chờ một chút, trang đang lấy thông tin mới nhất." focus={false}/>;
  else main = <Task key={`${settled(known)}:${backend.projectId ?? ''}`} {...{role, backend, kicker, definition, amount}} task={known.task} view={taskView(role, known.task, known.world, value)} onAmount={setAmount} pick={pick}/>;

  return <div className="tl-page-surface bf" data-role={role}><div className="bf-top"><Link className="tl-action tl-action--utility" to={exitTo}><ArrowLeft aria-hidden="true"/>Chọn việc khác</Link>
      <h1>{flow.title}</h1>{account && <span className="bf-account">{backend.simulated ? 'Ví mô phỏng' : 'Ví của bạn'}: <span title={account}>{short(account)}</span></span>}</div>
    {banner}
    <div className="bf-layout"><nav className="bf-side" aria-label="Các bước"><StepList flow={flow} step={listStep} world={listWorld}/></nav>
      <div className="bf-center"><progress className="bf-progress" max={flow.steps.length} value={listStep === 'end' ? flow.steps.length : flow.steps.findIndex(item => item.id === listStep)} aria-label="Tiến độ của luồng này"/>{main}
        <Money key={`${backend.account}:${backend.projectId}`} role={role} backend={backend} celebrating={!!done}/>
        <details className="bf-allsteps"><summary>Xem tất cả các bước</summary><StepList flow={flow} step={listStep} world={listWorld}/></details></div></div></div>;
}

function ReadError({backend}: {backend: Backend}) {
  return <Screen mood="oops" title="Chưa đọc được blockchain" text="Có thể mạng đang chậm. Tiền của bạn không bị ảnh hưởng." focus={false}><div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" onClick={() => void backend.refresh()}><RotateCcw aria-hidden="true"/>Thử lại</button></div></Screen>;
}
function End({flow, task, backend, exitTo, restart}: {flow: FlowDef; task?: string; backend: Backend; exitTo: string; restart(): void}) {
  const stopped = task === 'failed', refunded = task === 'refunded', path = backend.projectId && backend.projectPath(backend.projectId);
  return <Screen badge={flow.role === 'creator' && !stopped && backend.world.badge === 'issued' ? true : undefined} badgeTitle={backend.world.info?.title} mood={stopped ? 'oops' : 'yay'} title={stopped ? 'Dự án đã dừng' : refunded ? 'Bạn đã nhận lại tiền' : flow.endTitle}
    text={stopped ? 'Dự án không hoàn thành nên tiền còn trong két được trả lại cho người góp. Bạn không còn việc gì phải làm.' : refunded ? 'Dự án không hoàn thành, nên phần tiền còn trong két đã về ví bạn.' : flow.endText}>
    <div className="bf-actions"><Link className="tl-action tl-action--primary tl-solid bf-main" to={exitTo}>{backend.simulated ? 'Thử vai khác' : 'Về màn hình đầu'}</Link>
      <button type="button" className="tl-action tl-action--secondary" onClick={restart}>{flow.role === 'creator' ? 'Tạo dự án mới' : flow.role === 'contributor' ? 'Góp dự án khác' : 'Nhận việc khác'}</button>
      {path && <Link className="tl-action tl-action--utility" to={path}>Xem trang dự án</Link>}</div></Screen>;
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
  if (wrong) return <article className="bf-card"><BeKet mood="oops"/><p className="bf-kicker">Chưa đúng ví</p><h2 ref={heading} tabIndex={-1}>Bước này cần ví {view.signer!.name} {short(view.signer!.address)}</h2>
    <p>Chưa có gì được gửi đi. Bạn mở ví, chọn đúng tài khoản, trang sẽ tự nhận ra.</p>
    <dl className="bf-wallet"><div><dt>Đang dùng</dt><dd title={account}>{short(account)}</dd></div><div><dt>Cần dùng</dt><dd title={view.signer!.address}>{short(view.signer!.address)}</dd></div></dl>
    <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.connect()}><Wallet aria-hidden="true"/>Mình đã đổi ví</button>
      {role === 'creator' && <button type="button" className="tl-action tl-action--utility" onClick={() => pick(undefined)}>Dùng ví này cho dự án khác</button>}</div></article>;

  const say = (text: string) => speak(backend, text), project = backend.world.project;
  const stranger = role === 'creator' && view.wait && !!account && !!project && !sameAddress(project.creator, account);
  const walletBox = (detail = view.wallet?.detail) => view.wallet && view.sign && <section className="bf-walletbox" aria-label="Trong ví bạn sẽ thấy"><h3><Wallet aria-hidden="true"/>Trong ví bạn sẽ thấy{view.sign.total > 1 && ` (lần ${view.sign.index} trên ${view.sign.total})`}</h3>
    <dl><div><dt>Thao tác</dt><dd>{operationText(view.wallet.operation)}</dd></div>{detail && <div><dt>Nội dung</dt><dd>{detail}</dd></div>}<div><dt>Tiền</dt><dd>{view.wallet.money}</dd></div><div><dt>Mạng</dt><dd>{backend.chainName}</dd></div>{!backend.simulated && <div><dt>Phí mạng</dt><dd>Một ít ETH thử nghiệm. <a className="tl-link tl-link--inline" href={FAUCET} target="_blank" rel="noreferrer">Nhận miễn phí<span className="sr-only"> (mở tab mới)</span></a> nếu ví chưa có.</dd></div>}</dl>{!backend.simulated && <WrappedCallNote/>}</section>;
  const footer = ({label, detail, prepare, onDone, plain}: FooterProps = {}) => {
    if (plain) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={plain.busy} onClick={plain.run}>{plain.label}</button></div>;
    if (!account) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.connect()}><Wallet aria-hidden="true"/>{backend.connecting ? 'Đang chờ ví…' : 'Kết nối ví để làm bước này'}</button><p className="bf-note">Kết nối chỉ cho trang biết địa chỉ ví. Chưa ký và chưa gửi gì.</p></div>;
    if (!backend.correctNetwork) return <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" disabled={backend.connecting} onClick={() => void backend.switchNetwork()}>Chuyển ví sang mạng {backend.chainName}</button><p className="bf-note">Ví đang ở mạng khác, nên trang chưa cho ký.</p></div>;
    const submit = async () => {const act = prepare ? await prepare() : view.act; if (act && view.wallet && await backend.run(act, detail ? {...view.wallet, detail} : view.wallet)) onDone?.();};
    return <>{walletBox(detail)}<div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" ref={send} onFocus={() => {sendFocused.current = true;}} onBlur={event => {if (event.relatedTarget && !event.relatedTarget.closest('dialog,[role=dialog]')) sendFocused.current = false;}} disabled={busy || unresolved || backend.updating} aria-describedby="bf-send-note" onClick={() => void submit()}>
        {busy ? 'Đang xử lý…' : <>{label ?? view.button}{view.sign && view.sign.total > 1 && <small>Lần {view.sign.index} trên {view.sign.total}</small>}</>}</button>
      <p id="bf-send-note" className="bf-note" role="status">{(PHASE_TEXT[tx.phase] && say(PHASE_TEXT[tx.phase]!)) ?? (backend.updating ? UPDATING_NOTE : view.sign && view.sign.index > 1 ? 'Lần ký trước đã xong. Còn một lần nữa.' : '')}</p></div>
      {tx.hash && (busy || unresolved) && <Transaction backend={backend} hash={tx.hash}/>}</>;
  };
  const props = {backend, footer, locked: busy || unresolved}, helpers = backend.helpers?.(role, task) ?? [];
  const open = backend.mine?.filter(item => !ended(role, item)) ?? [], over = backend.mine?.filter(item => ended(role, item)) ?? [];
  const past = over.length > 0 && <details className="bf-more"><summary>{role === 'creator' && over.some(item => item.state.projectState === 2) ? `Dự án đã xong hoặc đã dừng (${over.length}), có thể còn tiền công lấy lại` : `Dự án đã xong (${over.length})`}</summary><ProjectList items={over} action={item => endLabel(role, item)} onPick={pick} empty=""/></details>;
  const copy = (value: string, label: string, whom: string) => backend.simulated ? <p className="bf-note">Ở bản thật, chỗ này có nút chép {whom}.</p> : <CopyButton value={value} label={label}/>;
  const form = view.form === 'create' ? <>{account && !backend.simulated && !backend.mine && !backend.readError && <p className="bf-note" role="status">Đang tìm dự án dở dang của bạn…</p>}{open.length > 0 && <section className="bf-resume"><h3>Bạn đang có dự án dở dang</h3><ProjectList items={open} action="Làm tiếp" onPick={pick} empty=""/></section>}<CreateForm {...props} unfinished={open.length > 0}/>{past}</>
    : view.form === 'evidence' ? <EvidenceForm {...props}/> : view.form === 'invite' ? <InviteForm {...props}/> : view.form === 'fund' ? <FundForm {...props} amount={amount} onAmount={onAmount}/>
    : view.form === 'choose' ? <>{open.length > 0 && <section className="bf-resume"><h3>Dự án bạn đã góp</h3><ProjectList items={open} action={item => item.state.projectState === 2 ? 'Nhận lại tiền' : 'Theo dõi'} onPick={pick} empty=""/></section>}<ProjectList items={backend.open} action="Xem và góp" onPick={pick} empty="Hiện chưa có dự án nào đang nhận góp vốn. Bạn quay lại sau, hoặc tự tạo một dự án nhé."/>{past}</>
    : view.form === 'decide' ? <DecideForm {...props}/> : view.form === 'invitation' && task === 'accept' ? <><ProjectFacts backend={backend}/>{footer()}</>
    : view.form === 'invitation' ? account && copy(account, 'Chép địa chỉ ví của bạn', 'địa chỉ ví để bạn gửi cho chủ dự án')
    : view.form === 'share' ? backend.projectId && copy(`${location.origin}${BEGINNER_PATH}/${FLOWS[task === 'waitFunding' ? 'contributor' : 'reviewer'].path}?du-an=${backend.projectId}`, task === 'waitFunding' ? 'Chép đường dẫn mời góp vốn' : 'Chép đường dẫn cho người thẩm định', task === 'waitFunding' ? 'đường dẫn để mời người góp vốn' : 'đường dẫn để gửi cho người thẩm định')
    : view.button && footer();
  const helpBox = helpers.length > 0 && (view.wait ? <section className="bf-helpers" data-lead="true"><h3>Mô phỏng: chuyện gì xảy ra tiếp?</h3><p>Ở bản thật bạn chỉ cần chờ. Ở đây, bấm để xem chuyện gì xảy ra tiếp.</p>
      <div>{helpers.map((helper, index) => <button type="button" key={helper.id} className={index ? 'tl-action tl-action--secondary' : 'tl-action tl-action--primary tl-solid bf-main'} disabled={busy} onClick={helper.run}>{helper.label}</button>)}</div></section>
    : <details className="bf-helpers"><summary>Mô phỏng: thử tình huống khác</summary><div>{helpers.map(helper => <button type="button" key={helper.id} className="tl-action tl-action--secondary" disabled={busy} onClick={helper.run}>{helper.label}</button>)}</div></details>);
  const cancel = view.cancel, mayCancel = !!cancel && !!account && !!project && sameAddress(project.creator, account) && backend.correctNetwork;
  return <article className="bf-card" data-wait={view.wait || undefined}><header><BeKet mood={backend.error ? 'oops' : view.mood}/><div><p className="bf-kicker">{Icon && <Icon aria-hidden="true"/>}{kicker}</p><h2 ref={heading} tabIndex={-1}>{say(view.title)}</h2><p className="bf-why">{say(view.why)}</p></div></header>
    {project && backend.world.info?.title && definition && aboutProject(role, {task, step: definition.id, world: backend.world}) && task !== 'accept' && task !== 'fund' && <p className="bf-project">Dự án: <strong>{backend.world.info.title}</strong></p>}
    <ul className="bf-facts">{!view.wait && (view.button || view.form) && view.form !== 'choose' && <li><PenLine aria-hidden="true"/>{view.sign ? `Ký ${view.sign.total} lần trong ví` : 'Không cần ký'}</li>}{view.wait && <li><Clock3 aria-hidden="true"/>Không cần ký, chỉ cần chờ</li>}
      {view.facts.map(fact => <li key={fact.text} data-kind={fact.kind}>{fact.kind === 'due' ? <Clock3 aria-hidden="true"/> : fact.kind === 'risk' ? <TriangleAlert aria-hidden="true"/> : <Info aria-hidden="true"/>}<span>{fact.kind === 'risk' && <span className="sr-only">Lưu ý: </span>}{say(fact.text)}</span></li>)}</ul>
    {view.box && <p className="bf-box"><strong>{view.box.strong}</strong><span>{say(view.box.text)}</span></p>}
    {stranger && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>Ví đang mở {short(account!)} không phải ví chủ dự án. Bạn vẫn xem được, nhưng các bước ký sau cần ví {short(project!.creator)}.</p>}
    {view.wait && helpBox}
    {form}
    {cancel && mayCancel && <details className="bf-more"><summary>Muốn mời người khác?</summary><dl className="bf-wallet"><div><dt>Trong ví</dt><dd>{operationText(cancel.wallet.operation)}</dd></div><div><dt>Tiền</dt><dd>{cancel.wallet.money}</dd></div></dl>
      <div className="bf-actions"><button type="button" className="tl-action tl-action--secondary" disabled={busy || unresolved || backend.updating} onClick={() => void backend.run(cancel.act, cancel.wallet)}>{busy ? 'Đang xử lý…' : cancel.label}</button>
        <p className="bf-note" role="status">{(PHASE_TEXT[tx.phase] && say(PHASE_TEXT[tx.phase]!)) ?? (backend.updating ? UPDATING_NOTE : '')}</p></div></details>}
    {backend.error && <section ref={problem} className="bf-error" role="alert"><h3><TriangleAlert aria-hidden="true"/>{backend.error.title}</h3><p>{backend.error.phase === 'user_rejected' && view.sign && view.sign.index > 1 ? 'Bạn đã từ chối lần ký này. Lần ký trước vẫn có hiệu lực, tiền chưa chuyển. Bấm lại khi bạn sẵn sàng.' : backend.error.text}</p>{unresolved ? <div className="bf-inline">{tx.hash ? <button type="button" className="tl-action tl-action--secondary" onClick={() => void backend.recheck()}>Kiểm tra lại</button>
      : <button type="button" className="tl-action tl-action--secondary" disabled={busy} onClick={() => void backend.dismissError()}>Mình đã xem ví, kiểm tra giúp mình</button>}</div> : <button type="button" className="tl-action tl-action--utility" onClick={backend.dismissError}>Đã hiểu</button>}</section>}
    {!view.wait && helpBox}
    {(task === 'fund' || task === 'closed' || task === 'waitOpening' || task === 'ownProject') && <button type="button" className="tl-action tl-action--utility" disabled={busy} onClick={() => pick(undefined)}>Chọn dự án khác</button>}
    {backend.readError && !backend.loading && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>Chưa cập nhật được số liệu mới. Trang đang hiện số liệu đọc lần trước. <button type="button" className="tl-action tl-action--inline" onClick={() => void backend.refresh()}>Thử lại</button></p>}
  </article>;
}
