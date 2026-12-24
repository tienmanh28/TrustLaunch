import {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {FlaskConical} from 'lucide-react';
import {bytesToString, keccak256, stringToBytes, type Hash} from 'viem';
import {TransactionFlowError} from '../../../blockchain/transactions';
import {explain} from '../flowErrors';
import {operationText, type WalletLine} from '../steps';
import type {Backend, FlowError, FlowTx, Role} from '../types';
import {evidenceText, PEOPLE, reasonText, SimWorld} from './simWorld';

const SAVED = 'trustlaunch:beginner:sim:v1';
/** Private mode or a full disk only means that a reload starts again, so storage errors are ignored here. */
function keep(sim: SimWorld) {sim.subscribe(() => {try {localStorage.setItem(SAVED, sim.save());} catch {/* stays in memory */}}); return sim;}
function load() {try {return SimWorld.restore(localStorage.getItem(SAVED) ?? '');} catch {return undefined;}}
let world = keep(load() ?? new SimWorld());
const resets = new Set<() => void>();
export const resetSimulation = () => {try {localStorage.removeItem(SAVED);} catch {/* nothing stored */} world = keep(new SimWorld()); for (const reset of resets) reset();};
const subscribeReset = (listener: () => void) => {resets.add(listener); return () => {resets.delete(listener);};};
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export interface SimPrompt extends WalletLine {answer(confirmed: boolean): void}
export function useSimBackend(role: Role): {backend: Backend; prompt?: SimPrompt; now: bigint} {
  const sim = useSyncExternalStore(subscribeReset, () => world), version = useSyncExternalStore(sim.subscribe, sim.getVersion);
  const [tx, setTx] = useState<FlowTx>({phase: 'idle'}), [error, setError] = useState<FlowError>(), [prompt, setPrompt] = useState<SimPrompt>();
  const busy = useRef(false), count = useRef(0), mounted = useRef(true);
  useEffect(() => {mounted.current = true; return () => {mounted.current = false;};}, []);
  useEffect(() => {sim.prepare(role); setTx({phase: 'idle'}); setError(undefined);}, [sim, role]);
  const id = sim.current && sim.belongs(role, sim.current) ? sim.current : undefined;
  const view = useMemo(() => ({world: sim.world(role, id ?? null), mine: sim.mine(role), open: sim.open()}), [sim, version, role, id]);

  const run: Backend['run'] = async (act, wallet) => {
    if (busy.current) return false;
    busy.current = true; setError(undefined); setTx({phase: 'awaiting_signature'});
    try {
      const confirmed = await new Promise<boolean>(answer => setPrompt({...wallet, answer}));
      setPrompt(undefined);
      if (!confirmed) throw new TransactionFlowError('user_rejected', new Error('rejected'));
      const hash = keccak256(stringToBytes(`mo-phong:${Date.now()}:${++count.current}`)) as Hash;
      setTx({phase: 'pending', hash});
      await wait(500);
      try {sim.execute(role, act);} catch (cause) {throw new TransactionFlowError('simulation_failed', cause);}
      setTx({phase: 'confirmed', hash});
      return true;
    } catch (cause) {
      if (mounted.current) {const reason = explain(cause); setError(reason); setTx({phase: reason.phase});}
      return false;
    } finally {busy.current = false;}
  };
  const backend: Backend = {
    simulated: true, chainName: 'Mạng mô phỏng, không phải blockchain thật', account: PEOPLE[role], walletReady: true, correctNetwork: true, connecting: false,
    async connect() {}, async switchNetwork() {}, projectId: id,
    selectProject(next) {sim.change(() => {sim.current = next;}); if (!next) sim.prepare(role); setError(undefined);},
    world: view.world, mine: view.mine, open: view.open, loading: false, updating: false, readError: '', async refresh() {},
    tx, busy: tx.phase === 'awaiting_signature' || tx.phase === 'pending', error, dismissError: () => {setError(undefined); setTx({phase: 'idle'});}, async recheck() {}, run,
    async checkFile(uri, expected) {
      const bytes = sim.file(uri);
      if (!bytes) return {status: 'missing'};
      const found = keccak256(bytes);
      return found === expected ? {status: 'match'} : {status: 'mismatch', found};
    },
    async loadText(uri) {const bytes = sim.file(uri); if (!bytes) throw new Error('Chưa thấy file.'); return {text: bytesToString(bytes), hash: keccak256(bytes)};},
    publish: bytes => sim.publish(bytes), helpers: (as, task) => sim.helpers(as, task), reviewerState: async address => sim.chain.accountSnapshot(address),
    examples: {draft: () => sim.nextSample(), evidence: evidenceText, reason: reasonText, reviewer: PEOPLE.reviewer}, transactionUrl: () => undefined, projectPath: () => undefined,
    note: sim.acted.has(role) ? 'Lúc bạn ở vai khác, bản mô phỏng đã làm thay vài bước cho ví này. Muốn tự làm hết thì bấm nút làm lại từ đầu ở góc trên.' : undefined,
  };
  return {backend, prompt, now: sim.chain.now};
}

/** Stands in for the wallet window. The words are the same as in the box that the visitor has just read. */
export function SimWallet({prompt}: {prompt?: SimPrompt}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {if (prompt && !dialog.current?.open) dialog.current?.showModal?.();}, [prompt]);
  if (!prompt) return null;
  return <dialog ref={dialog} className="bf-dialog" aria-labelledby="sim-wallet-title" onCancel={event => {event.preventDefault(); prompt.answer(false);}}><div>
    <p className="bf-kicker"><FlaskConical aria-hidden="true"/>MÔ PHỎNG</p><h2 id="sim-wallet-title">Ví mô phỏng</h2><p>Ví thật cũng hiện một cửa sổ như thế này. So với trang rồi hãy xác nhận.</p>
    <dl><div><dt>Thao tác</dt><dd>{operationText(prompt.operation)}</dd></div>{prompt.detail && <div><dt>Nội dung</dt><dd><strong>{prompt.detail}</strong></dd></div>}<div><dt>Tiền</dt><dd>{prompt.money}</dd></div><div><dt>Mạng</dt><dd>Mô phỏng</dd></div></dl>
    <div className="bf-actions"><button type="button" className="tl-action tl-action--primary tl-solid bf-main" autoFocus onClick={() => prompt.answer(true)}>Xác nhận</button>
      <button type="button" className="tl-action tl-action--secondary bf-main" onClick={() => prompt.answer(false)}>Huỷ, chưa gửi</button></div></div></dialog>;
}
