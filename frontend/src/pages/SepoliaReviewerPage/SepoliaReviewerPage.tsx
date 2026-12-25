import {ReleaseScope, useRelease, useReleasePath} from '../../features/release/ReleaseContext';
import {ReleaseNotice, ReleaseSwitch} from '../../features/release/ReleaseNotice';
import {releaseInfo} from '../../blockchain/releases';
import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {BeginnerGlossary,BeginnerTooltip, DataStateGuide, recoveryMessage} from '../../features/guided/Guidance';
import {ReviewerHistoryPanel} from '../../features/reviewer/ReviewerHistoryPanel';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {writeClipboard} from '../../utils/clipboard';
import {WalletAvatar} from '../../components/ui/WalletAvatar';
import {ReviewerRewardCard, CompensationCard} from '../../features/reviewer/FinancialClaimCards';
import {TransactionHash} from '../../features/reviewer/ReviewTransaction';
import {financialLabels, isFinancialAction} from '../../blockchain/financialClaims';
import {ReviewerInvitations} from '../../features/reviewer/ReviewerInvitations';
import {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {explorerTransaction, readReviewerConfig} from '../../blockchain/config';
import {ACTION_LABELS, musdc} from '../../blockchain/reviewerModel';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {useReviewerAccount} from '../../features/reviewer/useReviewerAccount';
import {ReviewerCapacityCard, ReviewerStakeForm, ReviewerStakingSummary, ReviewerWithdrawalCard} from '../../features/reviewer/ReviewerStakingCards';
import {messages} from '../../i18n';

const t = () => messages('sepolia').sepoliaReviewerPage;

const phases: Record<string, string> = {idle: '', get preparing() {return t().preparing;}, get awaiting_signature() {return t().awaitingSignature;},
  get pending() {return t().pending;}, get confirmed() {return t().confirmed;},
  get not_executed() {return t().notExecuted;}, get reverted() {return t().reverted;}, get user_rejected() {return t().userRejected;},
  get wrong_network() {return t().wrongNetwork;}, get submission_unknown() {return t().submissionUnknown;}, get simulation_failed() {return t().simulationFailed;}, get preparation_failed() {return t().preparationFailed;}, get confirmation_unknown() {return t().confirmationUnknown;}};
export function SepoliaReviewerPage() {return <ReleaseScope><ReviewerWorkspace/></ReleaseScope>;}

function ReviewerWorkspace() {
  const release = useRelease(), releasePath = useReleasePath();
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readReviewerConfig(release), [release]);
  const gateway = useMemo(() => config ? new ReviewerGateway(config) : undefined, [config]);
  const state = useReviewerAccount(gateway);
  const [copy, setCopy] = useState('');
  const {wallet, snapshot, tx} = state;
  const account = wallet?.account;
  return <div className="tl-page-surface reviewer-workspace mx-auto max-w-6xl space-y-5 px-4 py-8 text-slate-800 dark:text-slate-100">
    <h1 className="text-2xl font-bold">{t().title}</h1><BeginnerGlossary/>
    <ReleaseSwitch path="/sepolia/reviewer" release={release}/>
    {config && releaseInfo(config).superseded && <ReleaseNotice info={releaseInfo(config)}/>}
    <details><summary className="tl-action tl-action--disclosure">{t().guideSummary}</summary><section className="guided-card" aria-label={t().guideLabel}><h2>{t().guideTitle}</h2><p>{t().guideStake}</p><p>{t().guideReward}</p><BeginnerTooltip term="Reviewer"/><BeginnerTooltip term="Collateral"/><BeginnerTooltip term="Slash"/><BeginnerTooltip term="Reward"/></section></details>
    {!advanced && state.loading && !snapshot && <DataStateGuide state="loading"/>}{!advanced && state.stale && !state.loading && !state.updating && snapshot && <DataStateGuide state="stale"/>}{!advanced && state.error && <DataStateGuide state="error" detail={recoveryMessage(state.error)} onRetry={() => void state.refresh()}/>}
    <div className="task-account-context" role="group" aria-label={t().contextLabel}><span>{t().space}</span><span>{t().walletNetwork(wallet?.detectedChainId === config?.chainId ? config?.chainId === 11155111 ? 'Sepolia' : String(config?.chainId) : wallet?.detectedChainId ? t().networkToCheck(wallet.detectedChainId) : t().notVerified)}</span><span title={account}>{account ? t().walletShort(account.slice(0,6), account.slice(-4)) : t().notConnected}</span><span>{state.stale ? t().updating : snapshot ? t().accountRead : t().waitingForAccount}</span>{snapshot && <span>{t().collateral(musdc(snapshot.locked), musdc(snapshot.available))}</span>}</div>
    <ReviewerTrustNotice/>
    {state.notice && <p role="status" className="guided-card">{state.notice}</p>}
    <ReviewerInvitations gateway={gateway} state={state}/>
    <Link className="tl-action tl-action--secondary tl-link tl-link--action self-start" to={releasePath('/sepolia/dashboard')}>{t().myProjects}</Link>
    <section className="reviewer-profile product-card rounded-2xl border p-5"><div className="reviewer-profile-heading"><WalletAvatar address={account}/><div><div className="section-eyebrow">{t().eyebrow}</div><h2 className="text-lg font-semibold">{t().account}</h2></div><span className="profile-connection">{account ? t().connected : t().publicMode}</span></div>
      <p>{t().testToken}</p>
      {!config && <p role="status">{t().notConfigured}</p>}
      {!account && <p>{t().connectToSee}</p>}
      {account && <div className="reviewer-wallet-context"><p>{t().wallet(x => <span title={account}>{x}</span>, account.slice(0, 6), account.slice(-4), wallet?.providerLabel)}</p>
        <button className="tl-action tl-action--utility tl-action--copy min-h-11 text-teal-700" onClick={() => void writeClipboard(account).then(() => setCopy(t().copied)).catch(() => setCopy(t().copyFailed))}><ActionIcon kind="copy"/>{t().copy}</button><p role="status">{copy}</p>
        <p>{t().network(wallet?.detectedChainId === config?.chainId ? config?.chainId === 31337 ? 'Anvil local (dev)' : 'Sepolia' : t().otherNetwork(wallet?.detectedChainId))}</p></div>}
      {!account && <button className="tl-action tl-action--wallet mt-3 min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={!gateway || state.busy} onClick={() => void state.connect()}>{t().connect}</button>}
      {account && <button className="tl-action tl-action--utility tl-action--refresh my-3 min-h-11 text-teal-700 disabled:opacity-50" disabled={!gateway || state.loading || state.busy} onClick={() => void state.refresh()}><ActionIcon kind="refresh"/>{t().refresh}</button>}
      {state.loading && !snapshot && <p role="status">{t().readingStake}</p>}
      {snapshot && advanced && <p>{t().readAtBlock(snapshot.blockNumber.toString())}{state.stale && t().previousData}</p>}
    </section>
    {state.error && <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-800">{state.error}</p>}
    {tx.phase !== 'idle' && <section className="chain-card space-y-3 rounded-2xl border p-5" aria-live="polite"><p>{phases[tx.phase]}</p>
      <p className="break-all">{t().txAction(tx.action && isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action && ACTION_LABELS[tx.action.kind], tx.action && 'amount' in tx.action ? ` ${musdc(tx.action.amount)}` : '', tx.sender, tx.chainId)}</p>
      {tx.action?.kind === 'recordDecision' && <p className="break-all">{t().txDecision(tx.action.approved ? t().approveMilestone : t().rejectMilestone, tx.action.projectId, tx.action.snapshot.milestoneId.toString(), tx.action.snapshot.attempt, tx.action.rationaleHash)}</p>}
      {tx.hash && <><TransactionHash hash={tx.hash}/>
        <button className="tl-action tl-action--utility tl-action--refresh min-h-11 text-teal-700" disabled={state.busy} onClick={() => void state.recheck()}><ActionIcon kind="refresh"/>{t().recheck}</button></>}
      {tx.phase === 'confirmation_unknown' && <p>{t().checkHash}</p>}
    </section>}
    {state.history.length > 1 && <details className="rounded-2xl border p-5"><summary className="tl-action tl-action--disclosure">{t().earlierTransactions}</summary>{state.history.map(item => <p key={item.hash} className="break-all">{isFinancialAction(item.action) ? financialLabels[item.action.kind] : ACTION_LABELS[item.action.kind]}{'amount' in item.action ? ` ${musdc(item.action.amount)}` : ''}{'projectId' in item.action ? t().historyProject(item.action.projectId) : ''} · {item.sender} · <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark" href={explorerTransaction(item.hash)}>{item.hash}</a></p>)}</details>}
    {snapshot && <section className="guided-card" role="status"><h2>{snapshot.active > 0n ? t().activeReviews(snapshot.active) : t().noAccepted}</h2><p>{t().assets(musdc(snapshot.available), musdc(snapshot.rewardAvailable ?? 0n))}</p><p>{snapshot.active > 0n ? t().seeTasks : t().seeInvitations}</p></section>}

    {snapshot && <div id="reviewer-assets" key={snapshot.account} className="reviewer-overview-grid grid gap-5 md:grid-cols-2">
      <ReviewerStakingSummary snapshot={snapshot}/><ReviewerCapacityCard snapshot={snapshot}/>
    </div>}
    {snapshot && <details open={advanced}><summary className="tl-action tl-action--disclosure">{t().manageCollateral}</summary><section className="reviewer-funding-actions"><div className="section-eyebrow">{t().collateralEyebrow}</div><h2>{t().collateralTitle}</h2><p>{t().collateralNote}</p><div key={snapshot.account} className="grid gap-5 md:grid-cols-2">
      <ReviewerStakeForm snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>
      <ReviewerWithdrawalCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>
    </div></section></details>}
    <div id="reviewer-rewards">{snapshot && (!advanced && snapshot.active > 0n ? <details><summary className="tl-action tl-action--disclosure">{t().rewardsSummary}</summary><ReviewerRewardCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/></details> : <ReviewerRewardCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>)}</div>
    {snapshot && <details open={advanced}><summary className="tl-action tl-action--disclosure">{t().compensationSummary}</summary><CompensationCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/></details>}
    <section className="task-history-section" aria-label={t().historyLabel}><ReviewerHistoryPanel account={account} gateway={gateway}/></section>
    <details className="rounded-2xl open:border open:p-5"><summary className="tl-action tl-action--disclosure cursor-pointer">{t().technicalDetails}</summary><dl className="mt-3 space-y-2 break-all">
      {([['ReviewerStaking', config?.stakingAddress], ['ReviewCoordinator', config?.coordinatorAddress],
        [t().techToken, config ? `${config.mockUSDCAddress} / ${config.stakingAddress}` : undefined],
        [t().techWallet, account], ['Chain ID', wallet?.detectedChainId], [t().techBlock, snapshot?.blockNumber],
        [t().techBlockHash, snapshot?.blockHash], [t().techPrincipal, snapshot?.principal], [t().techLocked, snapshot?.locked],
        [t().techPending, snapshot?.pending], [t().techReward, snapshot?.rewardAvailable], [t().techCompensation, snapshot?.compensationAvailable], [t().techTxHash, tx.hash], [t().techError, state.diagnostic]] as [string, {toString(): string} | undefined][]).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value?.toString() || t().none}</dd></div>)}
    </dl></details>
  </div>;
}
