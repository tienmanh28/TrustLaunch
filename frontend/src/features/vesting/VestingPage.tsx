import {useMemo, type ReactNode} from 'react';
import {Button} from '../../components/ui/Button';
import {isPortfolioPublic} from '../../app/presentation';
import {readVestingConfig} from './config';
import {VestingGateway} from './gateway';
import {formatVestingAmount, progressPercent, vestingState, vestingTime} from './model';
import {useVesting} from './useVesting';
import {Term} from '../../components/ui/Term';

export function VestingPage() {
  const gateway = useMemo(() => {const config = readVestingConfig(); return config ? new VestingGateway(config) : undefined;}, []);
  if (isPortfolioPublic() || !import.meta.env.DEV || !gateway) return <section className="mx-auto max-w-6xl p-4"><h1>Vesting development chưa được cấu hình</h1>
    <p>Chỉ hỗ trợ Full DApp development, Anvil loopback chain 31337 và vault đã triển khai local. Không có claim trên Portfolio Public hoặc Sepolia trong task này.</p></section>;
  return <VestingDashboard gateway={gateway}/>;
}
const phaseLabels: Record<string, string> = {
  awaiting_signature: 'Đang chờ xác nhận trong ví', pending: 'Đã gửi · đang chờ receipt', confirmed: 'Receipt, Claimed event và state đã xác minh',
  user_rejected: 'Bạn đã từ chối giao dịch trong ví', reverted: 'Receipt xác nhận giao dịch đã hoàn tác', wrong_network: 'Ví đang sai mạng',
  preparation_failed: 'Kiểm tra trước gửi thất bại · chưa gửi claim', simulation_failed: 'Simulation thất bại · chưa gửi claim',
  submission_unknown: 'Chưa rõ giao dịch đã được gửi hay chưa · không gửi lại', confirmation_unknown: 'Chưa xác minh đủ receipt/event/state · không gửi lại',
};
export function VestingDashboard({gateway}: {gateway: VestingGateway}) {
  const state = useVesting(gateway), s = state.snapshot;
  const amount = (v: bigint) => s ? `${formatVestingAmount(v, s.decimals)} ${s.symbol}` : '';
  const hash = state.tx.hash ?? state.journal?.hash;
  return <section className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
    <header><p className="text-sm text-teal-700">Phase 5 · Full DApp development · Anvil 31337</p><h1 className="text-2xl font-bold">Token Vesting Dashboard</h1>
      <p>Chỉ thử nghiệm local. PROD-REPUTATION-001 OPEN; không dùng production domain để kết nối ví.</p>
      <p className="break-all">Vault: {gateway.config.vault}</p></header>
    <div className="flex flex-wrap gap-3"><Button onClick={() => void state.refresh()} disabled={state.busy || state.loading}>Đọc lại từ chain</Button>
      <Button variant="outline" onClick={() => void state.connect()} disabled={state.busy}>Kết nối ví Anvil</Button></div>
    <p role="status">{state.wallet?.account ? `Ví gửi: ${state.wallet.account} · Chain ${state.wallet.detectedChainId}` : 'Ví chưa kết nối. Vẫn có thể đọc dữ liệu vesting.'}</p>
    {state.wallet?.account && state.wallet.detectedChainId !== 31337 && <p role="alert">Sai mạng ví. Chuyển sang Anvil local (31337); không gửi giao dịch trên Sepolia.</p>}
    {state.loading && <p role="status">Đang đọc snapshot từ chain…</p>}
    {state.error && <p role="alert" className="break-words text-rose-700">{state.error}</p>}
    {s && <>
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900" aria-label="Vesting state">
        <h2 className="text-xl font-semibold">{s.name} ({s.symbol})</h2>
        <p className="break-all">Asset: {s.asset} · Decimals đã đọc: {s.decimals}</p>
        <p className="break-all"><Term termKey="beneficiary">Beneficiary</Term> bất biến: <strong>{s.beneficiary}</strong></p>
        <p>Funding: {s.funded ? 'Đã fund đúng allocation' : 'Chưa fund'} · {vestingState(s)}</p>
        <dl className="grid gap-3 sm:grid-cols-2">
          {([['total-allocation', 'Tổng phân bổ', s.allocation], ['vested', <>Đã mở khóa (<Term termKey="vesting">vested</Term>)</>, s.vested], ['released', 'Đã nhận (released)', s.released], ['releasable', 'Có thể nhận (releasable)', s.releasable], ['beneficiary-balance', 'Số dư của beneficiary', s.beneficiaryBalance]] satisfies [string, ReactNode, bigint][]).map(([id, label, value]) =>
            <div key={id} className="min-w-0"><dt>{label}</dt><dd className="break-all font-mono" data-testid={id}>{amount(value)}</dd></div>)}
        </dl>
        <div role="progressbar" aria-label="Vesting progress" aria-valuetext={`${progressPercent(s)}%`} className="h-3 overflow-hidden rounded bg-slate-200"><div className="h-full bg-teal-600" style={{width: `${progressPercent(s)}%`}}/></div>
        <p>Vesting progress: {progressPercent(s)}%</p>
        <dl>{([['Start', s.start], ['Cliff', s.cliff], ['End', s.end]] as const).map(([label, t]) => <div key={label}><dt>{label === 'Cliff' ? <Term termKey="cliff">Cliff</Term> : label}</dt><dd>{vestingTime(t)} · Unix {t.toString()}</dd></div>)}</dl>
        <p className="break-all">Snapshot block {s.blockNumber.toString()} · {s.blockHash}</p>
      </section>
      <p>Ai cũng bấm claim được trên Anvil, nhưng token luôn về đúng ví người thụ hưởng (beneficiary), không về người bấm nếu họ là người khác. Người bấm trả phí gas local.</p>
      <p>Claim không cần approve. Funding approval là thao tác riêng; dashboard này không fund hoặc cấp allowance.</p>
      <Button onClick={() => void state.prepare()} disabled={state.busy || !!state.reason}>Chuẩn bị claim</Button>
      {state.reason && <p>{state.reason}</p>}
    </>}
    {state.preview && <section aria-label="Claim preview" className="space-y-2 rounded-xl border border-teal-600 p-4">
      <h2 className="font-semibold">Kiểm tra trước xác nhận</h2>
      <p className="break-all">Chain 31337 · Sender: {state.preview.sender}</p><p className="break-all">To vault: {state.preview.vault}</p>
      <p>Function: claim() · Value: 0 ETH · Không approve</p><p className="break-all">Calldata: {state.preview.data}</p>
      <p className="break-all">Tokens to beneficiary: {state.preview.snapshot.beneficiary}</p>
      <p>Ước tính tại block {state.preview.snapshot.blockNumber.toString()}: {amount(state.preview.snapshot.releasable)}. Số thực tế tính tại block mined; nếu có claim khác, phải chuẩn bị lại.</p>
      <Button onClick={() => void state.confirm()} disabled={state.busy}>Xác nhận gửi claim</Button>
    </section>}
    {(state.tx.phase !== 'idle' || state.journal) && <section aria-label="Claim transaction" aria-live="polite" className="space-y-2 rounded-xl border p-4">
      <h2>Giao dịch claim</h2><p>{phaseLabels[state.tx.phase === 'idle' ? state.journal?.phase ?? 'idle' : state.tx.phase]}</p>
      {state.txSender && <p className="break-all">Sender giao dịch: {state.txSender} · Chain 31337</p>}
      {state.journal && <p className="break-all">Sender gốc: {state.journal.sender} · Vault {gateway.config.vault} · Chain 31337</p>}
      {hash && <p className="break-all">Transaction hash: <code>{hash}</code></p>}
      {state.journal?.hash && <Button onClick={() => void state.recheck()} disabled={state.busy}>Đối chiếu receipt đã gửi</Button>}
      {state.journal && !state.journal.hash && <p>Yêu cầu ví chưa rõ kết quả. Kiểm tra lịch sử ví trước khi rời trang; không chuẩn bị/gửi thêm claim.</p>}
      {state.tx.phase === 'confirmed' && <p>Đã đọc lại released accounting và beneficiary balance từ chain. Đây là xác minh local, không phải Sepolia acceptance.</p>}
    </section>}
  </section>;
}
