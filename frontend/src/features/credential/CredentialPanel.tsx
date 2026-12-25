import {useEffect, useRef, useState} from 'react';
import type {Address, Hash, PublicClient} from 'viem';
import {ConfirmationDialog} from '../../components/ui/ConfirmationDialog';
import {explorerAddress, explorerTransaction, SEPOLIA_CHAIN_ID} from '../../blockchain/config';
import {connectCredentialWallet, executeIssue, readCredentialStatus, type CredentialConfig, type CredentialStatus} from '../../blockchain/credential';
import {musdc} from '../../blockchain/reviewerModel';
import {readableError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import type {SelectedWalletProvider} from '../../blockchain/walletProvider';
import {Term} from '../../components/ui/Term';
import {WrappedCallNote} from '../guided/WrappedCallNote';
import {credentialIneligibleText} from './credentialText';
import {messages} from '../../i18n';

const t = () => messages('sepolia').credentialPanel;

type Wallet = {selected: SelectedWalletProvider; account: Address};
type IssueRunner = (wallet: Wallet, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean) => Promise<unknown>;

const phaseText: Partial<Record<TransactionUpdate['phase'] | 'preparing', string>> = {
  get preparing() {return t().preparing;},
  get awaiting_signature() {return t().awaitingSignature;},
  get pending() {return t().pending;},
  get confirmed() {return t().confirmed;},
  get not_executed() {return t().notExecuted;},
  get user_rejected() {return t().userRejected;},
  get reverted() {return t().reverted;},
  get wrong_network() {return t().wrongNetwork;},
  get simulation_failed() {return t().simulationFailed;},
  get preparation_failed() {return t().preparationFailed;},
  get submission_unknown() {return t().submissionUnknown;},
  get confirmation_unknown() {return t().confirmationUnknown;},
};
const unresolvedPhases = new Set(['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown']);

/**
 * Read-only project-completion credential badge plus a permissionless Mint button (spec §12 step 5).
 * States: issued (badge) / eligible, not minted (Mint) / ineligible (reason). Renders nothing when CredentialNFT
 * is not configured for this build, when the configured contract is not bound to this Registry/Coordinator,
 * and when reads fail (no guessed state).
 */
export function CredentialPanel({config, client, projectId, escrow, creator, refreshVersion = 0,
  read = readCredentialStatus, connect = connectCredentialWallet, issue}: {
  config: CredentialConfig | null; client?: PublicClient; projectId: Hash; escrow: Address; creator: Address; refreshVersion?: number;
  read?: typeof readCredentialStatus; connect?: typeof connectCredentialWallet; issue?: IssueRunner;
}) {
  const [status, setStatus] = useState<CredentialStatus>();
  const [readVersion, setReadVersion] = useState(0);
  const [wallet, setWallet] = useState<Wallet>();
  const [confirming, setConfirming] = useState(false);
  const [tx, setTx] = useState<{phase: TransactionUpdate['phase'] | 'preparing' | 'idle'; hash?: Hash}>({phase: 'idle'});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const session = useRef(0);

  useEffect(() => {
    if (!config || !client) return;
    let cancelled = false;
    read(client, config, projectId, escrow, {creator})
      .then(value => {if (!cancelled) setStatus(value);})
      .catch(() => {}); // first read fails: show nothing rather than a guess; later ones keep the last answer (issue() reads the chain again before signing)
    return () => {cancelled = true;};
  }, [config, client, projectId, escrow, creator, refreshVersion, readVersion, read]);
  useEffect(() => () => {++session.current;}, []);

  if (!config || !client || !status || status.kind === 'unbound') return null;
  const onSepolia = config.chainId === SEPOLIA_CHAIN_ID;
  const completionNote = <p className="mt-2 text-xs text-slate-600 dark:text-slate-400" data-testid="credential-completion-note">
    {t().completionNote(x => <a className="tl-action tl-action--inline tl-link tl-link--inline" href="#project-history">{x}</a>)}</p>;

  if (status.kind === 'ineligible') {
    return <section aria-label={t().title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-semibold">{t().title}</h2>
      <p className="mt-2 text-sm" data-testid="credential-ineligible"><strong>{t().ineligible}</strong> {credentialIneligibleText(status.reason, status.projectState)}</p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t().ineligibleNote}</p>
    </section>;
  }

  if (status.kind === 'issued') {
    const c = status.credential;
    return <section aria-label={t().title} className="rounded-2xl border border-emerald-200 bg-white p-5 dark:border-emerald-900 dark:bg-slate-900">
      <p className="font-semibold text-emerald-700 dark:text-emerald-300">{t().issued}</p>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-slate-500">{t().fundingGoal}</dt><dd>{musdc(c.fundingGoal)}</dd></div>
        <div><dt className="text-slate-500">{t().milestones}</dt><dd>{c.milestoneCount}</dd></div>
        <div><dt className="text-slate-500">{t().issuedAtBlock}</dt><dd>{c.issuedAtBlock.toString()}</dd></div>
      </dl>
      {completionNote}
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">{t().badgeNote(x => <Term termKey="nft">{x}</Term>)}</p>
      <details className="mt-3 break-all text-xs"><summary className="tl-action tl-action--disclosure">{t().tokenDetails}</summary>
        <p>Token ID: {status.tokenId.toString()}</p>
        <p>{t().recipient(c.creator)}</p>
        <p>CredentialNFT: {onSepolia
          ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external" href={explorerAddress(config.credentialAddress)} target="_blank" rel="noreferrer">{config.credentialAddress}</a>
          : config.credentialAddress}</p>
        <p>{t().soulbound}</p>
      </details>
    </section>;
  }

  const unresolved = unresolvedPhases.has(tx.phase);
  const start = async () => {
    setError(''); setBusy(true);
    try {
      const connected = await connect(config.chainId, wallet?.selected);
      setWallet(connected); setConfirming(true);
    } catch (cause) {setError(readableError(cause));}
    finally {setBusy(false);}
  };
  const run = async () => {
    if (!wallet) return;
    setConfirming(false); setError(''); setBusy(true); setTx({phase: 'preparing'});
    const mine = ++session.current;
    const runner: IssueRunner = issue ?? ((w, onUpdate, valid) => executeIssue(client, config, w.selected, w.account, projectId, escrow, onUpdate, valid));
    try {
      await runner(wallet, update => {
        if (session.current !== mine && !update.hash) return;
        setTx(previous => ({phase: update.phase, hash: update.hash ?? previous.hash}));
      }, () => session.current === mine);
      setReadVersion(v => v + 1);
    } catch (cause) {setError(readableError(cause));}
    finally {setBusy(false);}
  };

  return <section aria-label={t().title} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
    <h2 className="text-lg font-semibold">{t().title}</h2>
    <p className="mt-2 text-sm">{t().notMinted}</p>
    {completionNote}
    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t().mintNote(x => <Term termKey="mint">{x}</Term>, x => <Term termKey="soulbound">{x}</Term>)}</p>
    <button className="tl-action tl-action--primary mt-3 min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={busy || unresolved} onClick={() => void start()}>Mint credential</button>
    {tx.phase !== 'idle' && phaseText[tx.phase] && <p role="status" className="mt-3 text-sm">{phaseText[tx.phase]}</p>}
    {tx.hash && <p className="mt-1 break-all text-xs">{t().transaction}{onSepolia
      ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    <ConfirmationDialog isOpen={confirming && !!wallet} onClose={() => setConfirming(false)} onConfirm={() => void run()}
      title={t().confirmTitle} confirmLabel="Mint credential" isLoading={busy}
      notice={t().confirmNotice(onSepolia ? t().sepolia : t().local)}
      consequences={[
        t().sender(wallet?.account ?? '—'),
        t().sentTo(creator),
        t().final,
        t().chainChecks,
      ]}><WrappedCallNote/></ConfirmationDialog>
  </section>;
}
