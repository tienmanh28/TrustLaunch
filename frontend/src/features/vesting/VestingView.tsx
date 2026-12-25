import type {ReactNode} from 'react';
import {Button} from '../../components/ui/Button';
import {formatVestingAmount, progressPercent, vestingState, vestingTime} from './model';
import type {useVesting} from './useVesting';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const text = () => messages('sepolia').vestingView;

const phaseLabels: Record<string, string> = {
  get awaiting_signature() {return text().phaseAwaitingSignature;}, get pending() {return text().phasePending;}, get confirmed() {return text().phaseConfirmed;},
  get user_rejected() {return text().phaseUserRejected;}, get reverted() {return text().phaseReverted;}, get wrong_network() {return text().phaseWrongNetwork;},
  get preparation_failed() {return text().phasePreparationFailed;}, get simulation_failed() {return text().phaseSimulationFailed;},
  get submission_unknown() {return text().phaseSubmissionUnknown;}, get confirmation_unknown() {return text().phaseConfirmationUnknown;},
};
export type VestingViewState = ReturnType<typeof useVesting>;
export function VestingView({state, vault, demo = false}: {state: VestingViewState; vault: string; demo?: boolean}) {
  const s = state.snapshot;
  const amount = (v: bigint) => s ? `${formatVestingAmount(v, s.decimals)} ${s.symbol}` : '';
  const hash = state.tx.hash ?? state.journal?.hash;
  return <section className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
    <header><p className="text-sm text-teal-700">{demo ? text().demoEyebrow : 'Phase 5 · Full DApp development · Anvil 31337'}</p><h1 className="text-2xl font-bold">Token Vesting Dashboard</h1>
      <p>{demo ? text().demoNote : text().localNote}</p>
      <p className="break-all">Vault: {vault}</p></header>
    <div className="flex flex-wrap gap-3"><Button onClick={() => void state.refresh()} disabled={state.busy || state.loading}>{demo ? text().resetDemo : text().readAgain}</Button>
      <Button variant="outline" onClick={() => void state.connect()} disabled={state.busy}>{demo ? text().useDemoWallet : text().connectAnvil}</Button></div>
    <p role="status">{state.wallet?.account ? `${demo ? text().demoWallet : text().sendingWallet}: ${state.wallet.account} · Chain ${state.wallet.detectedChainId}` : text().notConnected}</p>
    {state.wallet?.account && state.wallet.detectedChainId !== 31337 && <p role="alert">{text().wrongNetwork}</p>}
    {state.loading && <p role="status">{text().readingSnapshot}</p>}
    {state.error && <p role="alert" className="break-words text-rose-700">{state.error}</p>}
    {s && <>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900" aria-label="Vesting state">
        <h2 className="text-xl font-semibold">{s.name} ({s.symbol})</h2>
        <p className="break-all">{text().asset(s.asset, s.decimals)}</p>
        <p className="break-all">{text().immutableBeneficiary(x => <Term termKey="beneficiary">{x}</Term>, s.beneficiary)}</p>
        <p>Funding: {s.funded ? text().fundedExactly : text().notFunded} · {vestingState(s)}</p>
        <dl className="grid gap-3 sm:grid-cols-2">
          {([['total-allocation', text().totalAllocation, s.allocation], ['vested', <>{text().vested(x => <Term termKey="vesting">{x}</Term>)}</>, s.vested], ['released', text().released, s.released], ['releasable', text().releasable, s.releasable], ['beneficiary-balance', text().beneficiaryBalance, s.beneficiaryBalance]] satisfies [string, ReactNode, bigint][]).map(([id, label, value]) =>
            <div key={id} className="min-w-0"><dt>{label}</dt><dd className="break-all font-mono" data-testid={id}>{amount(value)}</dd></div>)}
        </dl>
        <div role="progressbar" aria-label="Vesting progress" aria-valuetext={`${progressPercent(s)}%`} className="h-3 overflow-hidden rounded bg-slate-200"><div className="h-full bg-teal-600" style={{width: `${progressPercent(s)}%`}}/></div>
        <p>Vesting progress: {progressPercent(s)}%</p>
        <dl>{([['Start', s.start], ['Cliff', s.cliff], ['End', s.end]] as const).map(([label, t]) => <div key={label}><dt>{label === 'Cliff' ? <Term termKey="cliff">Cliff</Term> : label}</dt><dd>{vestingTime(t)} · Unix {t.toString()}</dd></div>)}</dl>
        <p className="break-all">{demo ? 'Fixture block' : 'Snapshot block'} {s.blockNumber.toString()} · {s.blockHash}</p>
      </section>
      <p>{text().anyoneCanClaim}</p>
      <p>{text().noApproval}</p>
      <Button onClick={() => void state.prepare()} disabled={state.busy || !!state.reason}>{text().prepareClaim}</Button>
      {state.reason && <p>{state.reason}</p>}
    </>}
    {state.preview && <section aria-label="Claim preview" className="space-y-2 rounded-xl border border-teal-600 p-4">
      <h2 className="font-semibold">{text().reviewBeforeConfirm}</h2>
      <p className="break-all">Chain 31337 · Sender: {state.preview.sender}</p><p className="break-all">To vault: {state.preview.vault}</p>
      <p>{text().claimCall}</p><p className="break-all">Calldata: {state.preview.data}</p>
      <p className="break-all">Tokens to beneficiary: {state.preview.snapshot.beneficiary}</p>
      <p>{text().estimate(state.preview.snapshot.blockNumber.toString(), amount(state.preview.snapshot.releasable), demo ? text().estimateDemo : text().estimateLocal)}</p>
      <Button onClick={() => void state.confirm()} disabled={demo || state.busy}>{demo ? text().previewOnly : text().confirmClaim}</Button>
    </section>}
    {(state.tx.phase !== 'idle' || state.journal) && <section aria-label="Claim transaction" aria-live="polite" className="space-y-2 rounded-xl border p-4">
      <h2>{text().claimTransaction}</h2><p>{phaseLabels[state.tx.phase === 'idle' ? state.journal?.phase ?? 'idle' : state.tx.phase]}</p>
      {state.txSender && <p className="break-all">{text().transactionSender(state.txSender)}</p>}
      {state.journal && <p className="break-all">{text().originalSender(state.journal.sender, vault)}</p>}
      {hash && <p className="break-all">Transaction hash: <code>{hash}</code></p>}
      {state.journal?.hash && <Button onClick={() => void state.recheck()} disabled={state.busy}>{text().recheckReceipt}</Button>}
      {state.journal && !state.journal.hash && <p>{text().walletUnknown}</p>}
      {state.tx.phase === 'confirmed' && <p>{text().verifiedLocally}</p>}
    </section>}
  </section>;
}
