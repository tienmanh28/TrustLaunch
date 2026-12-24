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

type Wallet = {selected: SelectedWalletProvider; account: Address};
type IssueRunner = (wallet: Wallet, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean) => Promise<unknown>;

const phaseText: Partial<Record<TransactionUpdate['phase'] | 'preparing', string>> = {
  preparing: 'Đang kiểm tra lại điều kiện trên chain…',
  awaiting_signature: 'Xác nhận giao dịch trong ví.',
  pending: 'Đã gửi, đang chờ xác nhận.',
  confirmed: 'Đã xác nhận. Đang đọc lại credential từ chain.',
  not_executed: 'Giao dịch của ví thành công nhưng thao tác chưa được thực hiện; đọc lại trạng thái trước khi thử lại.',
  user_rejected: 'Bạn đã từ chối yêu cầu trong ví.',
  reverted: 'Receipt cho thấy giao dịch đã bị hoàn tác.',
  wrong_network: 'Ví đang ở mạng khác.',
  simulation_failed: 'Chạy thử giao dịch thất bại; chưa gửi giao dịch.',
  preparation_failed: 'Kiểm tra trước khi gửi thất bại; chưa gửi giao dịch.',
  submission_unknown: 'Chưa rõ giao dịch đã được gửi hay chưa; kiểm tra ví, không gửi lại.',
  confirmation_unknown: 'Chưa xác định được trạng thái xác nhận; kiểm tra hash trước khi gửi lại.',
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
    Block hoàn tất thật đến từ event <code>MilestoneFinalized</code> của milestone cuối: xem <a className="tl-action tl-action--inline tl-link tl-link--inline" href="#project-history">lịch sử tài chính dự án</a> trên trang này. Contract chỉ lưu block lúc cấp, tức dự án đã hoàn tất chậm nhất tại block đó.</p>;

  if (status.kind === 'ineligible') {
    return <section aria-label="Credential hoàn tất dự án" className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-lg font-semibold">Credential hoàn tất dự án</h2>
      <p className="mt-2 text-sm" data-testid="credential-ineligible"><strong>Không đủ điều kiện.</strong> {credentialIneligibleText(status.reason, status.projectState)}</p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Credential chỉ cấp cho dự án đã hoàn tất và được đánh giá qua ReviewCoordinator; hợp đồng kiểm lại mọi điều kiện khi mint.</p>
    </section>;
  }

  if (status.kind === 'issued') {
    const c = status.credential;
    return <section aria-label="Credential hoàn tất dự án" className="rounded-2xl border border-emerald-200 bg-white p-5 dark:border-emerald-900 dark:bg-slate-900">
      <p className="font-semibold text-emerald-700 dark:text-emerald-300">✓ Dự án đã hoàn tất · Credential đã cấp</p>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div><dt className="text-slate-500">Mục tiêu gọi vốn</dt><dd>{musdc(c.fundingGoal)}</dd></div>
        <div><dt className="text-slate-500">Số milestone</dt><dd>{c.milestoneCount}</dd></div>
        <div><dt className="text-slate-500">Cấp tại block</dt><dd>{c.issuedAtBlock.toString()}</dd></div>
      </dl>
      {completionNote}
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">Credential là huy hiệu <Term termKey="nft">NFT</Term>, xác nhận dự án đã đi hết các bước trên blockchain qua ReviewCoordinator. Nó không chứng minh chất lượng dự án. Hãy xem mục tiêu gọi vốn và số milestone để tự đánh giá quy mô.</p>
      <details className="mt-3 break-all text-xs"><summary className="tl-action tl-action--disclosure">Token · thông tin kỹ thuật</summary>
        <p>Token ID: {status.tokenId.toString()}</p>
        <p>Người nhận (Creator): {c.creator}</p>
        <p>CredentialNFT: {onSepolia
          ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external" href={explorerAddress(config.credentialAddress)} target="_blank" rel="noreferrer">{config.credentialAddress}</a>
          : config.credentialAddress}</p>
        <p>Không chuyển nhượng được (ERC-5192), không thu hồi.</p>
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

  return <section aria-label="Credential hoàn tất dự án" className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
    <h2 className="text-lg font-semibold">Credential hoàn tất dự án</h2>
    <p className="mt-2 text-sm">Dự án đã hoàn tất qua ReviewCoordinator. Credential chưa được mint.</p>
    {completionNote}
    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Ai cũng có thể bấm <Term termKey="mint">mint</Term> và trả phí gas, nhưng huy hiệu luôn về ví Creator của dự án và không chuyển được cho người khác <span className="whitespace-nowrap">(<Term termKey="soulbound">soulbound</Term>)</span>.</p>
    <button className="tl-action tl-action--primary mt-3 min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={busy || unresolved} onClick={() => void start()}>Mint credential</button>
    {tx.phase !== 'idle' && phaseText[tx.phase] && <p role="status" className="mt-3 text-sm">{phaseText[tx.phase]}</p>}
    {tx.hash && <p className="mt-1 break-all text-xs">Giao dịch: {onSepolia
      ? <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external" href={explorerTransaction(tx.hash)} target="_blank" rel="noreferrer">{tx.hash}</a>
      : tx.hash}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    <ConfirmationDialog isOpen={confirming && !!wallet} onClose={() => setConfirming(false)} onConfirm={() => void run()}
      title="Xác nhận mint credential" confirmLabel="Mint credential" isLoading={busy}
      notice={`Bước này gửi một giao dịch thật lên ${onSepolia ? 'Sepolia (mạng thử nghiệm)' : 'mạng local'} qua ví của bạn. Giao dịch đã xác nhận không thể hoàn tác. Hãy đọc trước khi ký:`}
      consequences={[
        `Ví gửi giao dịch (trả phí gas): ${wallet?.account ?? '—'}.`,
        `Credential được gửi tới Creator ${creator}, không phải ví của bạn.`,
        'Credential không chuyển nhượng được và không thu hồi được.',
        'Chain sẽ kiểm tra lại: dự án đã hoàn tất, reviewer là ReviewCoordinator, chưa từng được cấp.',
      ]}><WrappedCallNote/></ConfirmationDialog>
  </section>;
}
