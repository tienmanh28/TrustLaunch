import {useEffect, useRef, useState} from 'react';
import {Check, Copy, FileCode2, RotateCcw} from 'lucide-react';
import {formatUnits} from 'viem';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {abiExampleForm, createEvmForm, EVM_FEE_SAMPLE, EVM_JSON_LIMIT, evmJson, receiptExampleJson,
  transactionExampleJson, type EvmExample, type EvmForm, type EvmSection} from './evmTransactionLabForms';
import {PUBLIC_APPROVAL_SIGNED, PUBLIC_APPROVAL_TRANSACTION} from './evmTransactionLab.fixtures';
import type {EvmJob, EvmReply} from './evmTransactionLabUi';
import './signature-lab.css';
import './evm-transaction-lab.css';

const SECTIONS: EvmSection[] = ['transaction', 'abi', 'fees', 'receipt'];
function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [notice, setNotice] = useState(''), active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setNotice(''); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={'Sao chép ' + label}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) setNotice('Đã sao chép');}
      catch {if (active.current && latest.current === captured) setNotice('Chưa sao chép được. Chọn giá trị để sao chép thủ công.');}}}>
    {notice === 'Đã sao chép' ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}Sao chép</button></div>
    <code data-testid={testId}>{value}</code>{notice && <p role="status">{notice}</p>}</div>;
}
function Money({label, value, testId, perGas = false}: {label: string; value: bigint; testId?: string; perGas?: boolean}) {
  return <div className="evm-money"><dt>{label}</dt><dd><code data-testid={testId}>{value.toString()}</code> {perGas ? 'Wei/gas' : 'Wei'}
    <small>{perGas ? formatUnits(value, 9) + ' Gwei/gas' : formatUnits(value, 18) + ' ETH'}</small></dd></div>;
}

export function EvmTransactionLabPage() {
  const [form, setForm] = useState<EvmForm>(createEvmForm), [results, setResults] = useState<Partial<Record<EvmSection, EvmReply>>>({});
  const [busy, setBusy] = useState<Partial<Record<EvmSection, boolean>>>({}), [notices, setNotices] = useState<Partial<Record<EvmSection, string>>>({});
  const workers = useRef<Partial<Record<EvmSection, {instance: Worker; id: number}>>>({}), sequence = useRef(0), alive = useRef(true);
  function cancel(section: EvmSection) {workers.current[section]?.instance.terminate(); delete workers.current[section];}
  useEffect(() => {alive.current = true; return () => {alive.current = false; SECTIONS.forEach(cancel);};}, []);
  function invalidate(sections: EvmSection[]) {
    sections.forEach(cancel); setBusy(previous => ({...previous, ...Object.fromEntries(sections.map(s => [s, false]))}));
    setResults(previous => {const next = {...previous}; sections.forEach(s => delete next[s]); return next;});
    setNotices(previous => ({...previous, ...Object.fromEntries(sections.map(s => [s, 'Đầu vào đã đổi. Hãy phân tích lại.']))}));
  }
  function edit(section: EvmSection, change: Partial<EvmForm>) {
    invalidate(section === 'transaction' ? ['transaction', 'receipt'] : [section]); setForm(previous => ({...previous, ...change}));
  }
  function resetAll() {invalidate(SECTIONS); setForm(createEvmForm()); setNotices({transaction: 'Đã khôi phục toàn bộ mẫu local.'});}
  function run(section: EvmSection, operation?: 'encode' | 'decode') {
    invalidate([section]); const id = ++sequence.current; setBusy(previous => ({...previous, [section]: true}));
    setNotices(previous => ({...previous, [section]: 'Đang tính toán local…'}));
    try {
      const instance = new Worker(new URL('./evmTransactionLab.worker.ts', import.meta.url), {type: 'module'});
      workers.current[section] = {instance, id};
      const current = () => alive.current && workers.current[section]?.instance === instance && workers.current[section]?.id === id;
      const fail = () => {if (!current()) return; cancel(section); setBusy(previous => ({...previous, [section]: false}));
        setResults(previous => ({...previous, [section]: {id, section, kind: 'system-error'}})); setNotices(previous => ({...previous, [section]: 'Tác vụ đã dừng.'}));};
      instance.onerror = event => {event.preventDefault(); fail();}; instance.onmessageerror = fail;
      instance.onmessage = ({data}: MessageEvent<EvmReply>) => {
        if (!current() || data.id !== id || data.section !== section) return;
        cancel(section); setBusy(previous => ({...previous, [section]: false})); setResults(previous => ({...previous, [section]: data}));
        setNotices(previous => ({...previous, [section]: data.kind === 'system-error' ? 'Tác vụ đã dừng.'
          : data.kind === 'input-error' ? 'Cần sửa đầu vào rồi phân tích lại.' : 'Đã phân tích đầu vào hiện tại; không có giao dịch được gửi.'}));
        if (data.kind === 'abi' && data.operation === 'encode') setForm(previous => ({...previous, calldata: data.calldata}));
      };
      instance.postMessage({id, section, form, operation} satisfies EvmJob);
    } catch {cancel(section); setBusy(previous => ({...previous, [section]: false})); setResults(previous => ({...previous, [section]: {id, section, kind: 'system-error'}}));
      setNotices(previous => ({...previous, [section]: 'Tác vụ đã dừng.'}));}
  }
  function feedback(section: EvmSection) {
    const reply = results[section];
    return <><p role="status" className="sig-notice">{busy[section] && <span className="sig-spinner" aria-hidden="true"/>}{notices[section] ?? 'Chưa phân tích đầu vào hiện tại.'}</p>
      {busy[section] && <button type="button" className="tl-action tl-action--secondary" onClick={() => invalidate([section])}>Dừng {section}</button>}
      {reply?.kind === 'input-error' && <div role="alert" id={'evm-error-' + section} data-testid={'evm-error-' + section} className="sig-state sig-input-error"><strong>{reply.code}</strong><p>{reply.message}</p><code>{reply.path}</code></div>}
      {reply?.kind === 'system-error' && <p role="alert" className="sig-state sig-bad">Không hoàn tất được tính toán. Hãy thử lại bằng trình duyệt hỗ trợ Web Worker.</p>}</>;
  }
  function input(key: keyof EvmForm, label: string, section: EvmSection, help?: string) {
    const reply = results[section], path = reply?.kind === 'input-error' ? reply.path : '';
    const invalid = path === key || key === 'recipient' && path === 'args[0]' || key === 'amount' && path === 'args[1]'
      || key === 'maxFeePerGas' && reply?.kind === 'fees' && !reply.fees.feeEligible;
    const describedBy = [help ? 'evm-help-' + key : '', invalid && reply?.kind === 'input-error' ? 'evm-error-' + section : '',
      invalid && reply?.kind === 'fees' ? 'evm-fees-state' : ''].filter(Boolean).join(' ') || undefined;
    return <label className="sig-field">{label}<input aria-label={label} value={form[key]} maxLength={key === 'recipient' ? 100 : 79}
      inputMode={key === 'recipient' ? undefined : 'numeric'} autoComplete="off" spellCheck={false} aria-invalid={invalid}
      aria-describedby={describedBy} onChange={e => edit(section, {[key]: e.target.value})}/>
      {help && <span id={'evm-help-' + key} className="sig-help evm-field-help">{help}</span>}</label>;
  }
  function jsonEditor(key: 'transactionJson' | 'receiptJson', label: string, section: EvmSection) {
    const reply = results[section], pairError = results.receipt;
    const transactionPairError = pairError?.kind === 'input-error' && (pairError.path === 'transactionJson' || pairError.path.startsWith('transaction.'));
    const error = key === 'transactionJson' ? reply?.kind === 'input-error' || transactionPairError : reply?.kind === 'input-error' && !transactionPairError;
    const errorId = key === 'transactionJson' && transactionPairError && reply?.kind !== 'input-error' ? 'evm-error-receipt' : 'evm-error-' + section;
    return <label className="sig-field">{label}<textarea aria-label={label} rows={8} spellCheck={false} maxLength={EVM_JSON_LIMIT + 1}
      value={form[key]} aria-invalid={error} aria-describedby={'evm-json-help' + (error ? ' ' + errorId : '')}
      onChange={e => edit(section, {[key]: e.target.value})}/></label>;
  }
  const txReply = results.transaction, tx = txReply?.kind === 'transaction' ? txReply : null;
  const abiReply = results.abi, abi = abiReply?.kind === 'abi' ? abiReply : null;
  const feeReply = results.fees, fee = feeReply?.kind === 'fees' ? feeReply : null;
  const receiptReply = results.receipt, receipt = receiptReply?.kind === 'receipt' ? receiptReply : null;
  const t = tx?.transaction;
  const txFields = t ? [
    ['Type', '2 · EIP-1559', 'Envelope loại 2, có hai fee caps.'], ['Chain ID', t.chainId.toString(), 'Ngữ cảnh mạng được ký; không có mạng nào được kết nối.'],
    ['Nonce', t.nonce.toString(), 'Thứ tự transaction của sender; parser không kiểm trạng thái tài khoản.'],
    ['Value', t.value.toString() + ' Wei', 'ETH value riêng, không phải số token trong calldata hoặc gas fee.'],
    ['Gas limit', t.gasLimit.toString(), 'Ceiling cho gas, khác lượng bị tính phí trong receipt.'],
    ['Max fee per gas', t.maxFeePerGas.toString() + ' Wei/gas', 'Cap tổng giá gas mà sender cho phép.'],
    ['Max priority fee per gas', t.maxPriorityFeePerGas.toString() + ' Wei/gas', 'Cap tip; tip thực tế còn bị giới hạn bởi room sau base fee.'],
  ] : [];
  return <div className="signature-lab evm-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><FileCode2 size={17} aria-hidden="true"/>PHÒNG THÍ NGHIỆM BLOCKCHAIN</span>
      <h1>EVM Transaction Lab</h1><p>Đọc từng trường transaction. Giải mã calldata. Tách budget tối đa khỏi phí thực tế trong receipt.</p>
      <div className="sig-badges"><span>Type-2 · Ethereum L1</span><span>Offline · không cần ví</span><span>Không ký hoặc gửi transaction</span></div></header>
    <div className="sig-panel evm-source"><div><h2>Một bản ghi công khai, bốn góc nhìn</h2><p>ERC20 Approval trên Sepolia, lưu ngày 28/09/2026. Đây là fixture lịch sử, không phải dữ liệu live vừa đọc từ blockchain.</p></div>
      <Button variant="outline" size="sm" leftIcon={<RotateCcw size={15}/>} onClick={resetAll}>Khôi phục toàn bộ</Button>
      <details><summary>Signed bytes và hash của fixture gốc</summary><CopyValue label="Hash fixture gốc" value={PUBLIC_APPROVAL_TRANSACTION.hash}/>
        <CopyValue label="Signed bytes fixture gốc" value={PUBLIC_APPROVAL_SIGNED}/><p>Hash được tạo từ serialized signed bytes. Bytes này chỉ tương ứng với fixture gốc; sửa JSON không tạo chữ ký hay hash mới cho bản chỉnh sửa.</p></details></div>
    <p className="sig-help" id="evm-json-help">JSON tối đa 65.536 ký tự. Dùng chuỗi thập phân hoặc canonical hex quantity cho số lớn; không nhập JSON number vượt precision an toàn.</p>
    <div className="evm-workspace">
      <section className="sig-panel" aria-labelledby="evm-tx-title" aria-busy={!!busy.transaction}><h2 id="evm-tx-title">01 · Transaction Explorer</h2>
        <p className="sig-help">Payload được ký khác RPC object: from/hash/block là thông tin được cung cấp trong record, gas used/status thuộc receipt. Parse hợp lệ chưa chứng minh chữ ký, balance hoặc khả năng vào block.</p>
        <label className="sig-field">Mẫu transaction<select aria-label="Mẫu transaction" value={form.transactionExample} onChange={e => {
          const example = e.target.value as EvmExample; edit('transaction', {transactionExample: example, transactionJson: transactionExampleJson(example)});
        }}><option value="recorded">Public Approval · có signed bytes</option><option value="unsigned">Payload chưa ký · bỏ metadata</option></select></label>
        {jsonEditor('transactionJson', 'Transaction JSON', 'transaction')}
        <div className="sig-tamper"><button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, chainId: '0'})})}>Thử Chain ID = 0</button>
          <button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, nonce: '-1'})})}>Thử nonce âm</button>
          <button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, to: 'bad'})})}>Thử address sai</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.transaction} onClick={() => run('transaction')}>Phân tích transaction</Button>
          <Button variant="outline" size="sm" onClick={() => edit('transaction', {transactionExample: 'recorded', transactionJson: transactionExampleJson('recorded')})}>Khôi phục transaction</Button></div>
        {feedback('transaction')}
        {tx && t && <div data-testid="evm-transaction-result"><div className="sig-state sig-good"><strong>DATA PARSED</strong><p>{tx.fixtureBound ? 'Khớp fixture công khai có signed bytes đã đối chiếu.' : 'Bản chỉnh sửa / projection chưa ký. Chỉ xác nhận schema/range, không xác nhận dữ liệu này đã lên chain.'}</p></div>
          <dl className="evm-data-grid">{txFields.map(([label, value, help]) => <div key={label}><dt>{label}</dt><dd>{value}<p>{help}</p></dd></div>)}</dl>
          {t.from ? <><CopyValue label="From" value={t.from}/><p className="sig-help">From là địa chỉ người gửi được RPC record cung cấp; parse object chưa xác thực địa chỉ này từ chữ ký.</p></> : <p>From: chưa cung cấp; không tự tạo sender.</p>}
          {t.to ? <><CopyValue label="To" value={t.to}/><p className="sig-help">To là địa chỉ nhận ETH hoặc contract nhận lời gọi. Null có nghĩa là contract creation.</p></> : <p>To: null · contract creation.</p>}
          <CopyValue label="Input data" value={t.data}/><p className="sig-help">Input data là bytes đầu vào. Với lời gọi theo ABI, bytes chứa selector và arguments; không phải hash định danh transaction.</p>
          <h3>Access list</h3><pre>{evmJson(t.accessList)}</pre>
          <p className="sig-help">Danh sách address/storage keys trong payload; giữ nguyên thứ tự và duplicates.</p>
          {tx.verifiedHash ? <CopyValue label="Transaction hash đã đối chiếu" value={tx.verifiedHash} testId="evm-current-hash"/>
            : <p className="evm-warning" data-testid="evm-no-current-hash">Chưa có hash xác nhận cho bản chỉnh sửa: không có signed bytes tương ứng. Không dùng hash fixture gốc thay thế.</p>}</div>}
      </section>
      <section className="sig-panel" aria-labelledby="evm-abi-title" aria-busy={!!busy.abi}><h2 id="evm-abi-title">02 · ABI Calldata Explorer</h2>
        <p className="sig-help">Selector 4 byte chọn function; các ABI words phía sau mã hóa arguments. Calldata là input, không phải transaction hash.</p>
        <label className="sig-field">Ví dụ ABI<select aria-label="Ví dụ ABI" value={form.abiExample} onChange={e => edit('abi', abiExampleForm(e.target.value as EvmForm['abiExample']))}>
          <option value="transfer">ERC20 transfer(address,uint256)</option><option value="approval">Approval trong public fixture</option></select></label>
        <div className="sig-fields">{input('recipient', 'Địa chỉ nhận / spender', 'abi')}{input('amount', 'Số token · uint256 base units', 'abi')}</div>
        <p className="sig-help">Token base units khác số token hiển thị. Fixture không cung cấp decimals, vì vậy không giả định token có 18 decimals và không tự quy đổi amount.</p>
        <Button size="sm" disabled={!!busy.abi} onClick={() => run('abi', 'encode')}>Encode calldata</Button>
        <label className="sig-field evm-calldata-label">Calldata<textarea aria-label="Calldata" rows={5} spellCheck={false} maxLength={32771} value={form.calldata}
          aria-invalid={abiReply?.kind === 'input-error' && abiReply.code === 'ABI DECODE ERROR'} aria-describedby={abiReply?.kind === 'input-error' && abiReply.code === 'ABI DECODE ERROR' ? 'evm-error-abi' : undefined}
          onChange={e => edit('abi', {calldata: e.target.value})}/></label>
        <div className="sig-tamper"><button type="button" onClick={() => edit('abi', {calldata: '0x12'})}>Calldata malformed</button>
          <button type="button" onClick={() => edit('abi', {calldata: '0xdeadbeef' + form.calldata.slice(10)})}>Selector không khớp</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.abi} onClick={() => run('abi', 'decode')}>Decode calldata</Button>
          <Button variant="outline" size="sm" onClick={() => edit('abi', abiExampleForm(form.abiExample))}>Khôi phục ABI</Button></div>
        {feedback('abi')}
        {abi && <div data-testid="evm-abi-result"><div className="sig-state sig-good"><strong>{abi.operation === 'encode' ? 'ENCODED' : 'DECODED'}</strong><p>{abi.decoded.functionName} · {abi.decoded.matchesExpected ? 'Khớp calldata mẫu.' : 'Calldata khác mẫu. Đây có thể là arguments hợp lệ đã thay đổi; không phải chứng nhận quyền gọi.'}</p></div>
          <CopyValue label="Function selector" value={abi.decoded.selector} testId="evm-selector"/><CopyValue label="Calldata đã phân tích" value={abi.calldata} testId="evm-calldata"/>
          <h3>ABI-encoded arguments · words 32 byte</h3>{abi.words.map((word, i) => <CopyValue key={i} label={'Argument word ' + i} value={word}/>)}
          <h3>Decoded arguments · uint256 giữ nguyên</h3><pre data-testid="evm-decoded-args">{evmJson(abi.decoded.args)}</pre></div>}
      </section>
      <section className="sig-panel" aria-labelledby="evm-fee-title" aria-busy={!!busy.fees}><h2 id="evm-fee-title">03 · EIP-1559 Gas Fee Simulator</h2>
        <p className="sig-help">Nhập số nguyên Wei/gas. 1 Gwei = 10⁹ Wei; 1 ETH = 10¹⁸ Wei. Các phép tính dùng bigint, không dùng floating point.</p>
        <div className="sig-fields">{input('baseFeePerGas', 'Base fee · Wei/gas', 'fees', 'Base fee thuộc block context, không phải một field trong signed payload.')}
          {input('maxFeePerGas', 'Max fee · Wei/gas', 'fees')}{input('maxPriorityFeePerGas', 'Priority cap · Wei/gas', 'fees')}
          {input('gasLimit', 'Gas limit · units', 'fees')}{input('gasUsed', 'Gas used · units', 'fees', 'Có thể bỏ trống nếu chưa biết usage; không lấy gas limit thay cho gas used.')}</div>
        <div className="sig-tamper"><button type="button" onClick={() => edit('fees', {maxPriorityFeePerGas: '0'})}>Priority = 0</button>
          <button type="button" onClick={() => edit('fees', {...EVM_FEE_SAMPLE, maxFeePerGas: '29000000000'})}>Mẫu max fee thấp hơn base</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.fees} onClick={() => run('fees')}>Tính phí mô phỏng</Button>
          <Button variant="outline" size="sm" onClick={() => edit('fees', {...EVM_FEE_SAMPLE})}>Khôi phục phí</Button></div>
        {feedback('fees')}
        {fee && <div data-testid="evm-fees-result"><div className={'sig-state ' + (fee.fees.feeEligible ? 'sig-good' : 'sig-bad')} id="evm-fees-state" data-testid="evm-fees-state" role={fee.fees.feeEligible ? 'status' : 'alert'}>
          <strong>{fee.fees.feeEligible ? 'FEE ELIGIBLE' : 'FEE CONFIGURATION INVALID'}</strong><p>{fee.fees.feeEligible ? 'Caps đáp ứng base fee đã nhập; chưa xác nhận balance, intrinsic gas, nonce/state hay việc vào block.' : 'Max fee thấp hơn base fee. Transaction không đủ mức phí để vào block có base fee này; không có actual fee hợp lệ cho kịch bản đó.'}</p></div>
          <dl className="evm-money-grid"><Money label="Maximum execution gas budget" value={fee.fees.maximumExecutionGasBudget} testId="evm-max-budget"/>
            {fee.fees.feeEligible && <><Money label="Effective priority fee" value={fee.fees.effectivePriorityFeePerGas} testId="evm-effective-tip" perGas/>
              <Money label="Effective gas price" value={fee.fees.effectiveGasPrice} testId="evm-effective-price" perGas/>
              {fee.fees.actualExecutionGasFee !== undefined && <><Money label="Actual execution gas fee · mô phỏng" value={fee.fees.actualExecutionGasFee} testId="evm-actual-fee"/>
                <Money label="Base fee burned" value={fee.fees.baseFeeBurn!} testId="evm-base-burn"/><Money label="Priority fee paid to proposer" value={fee.fees.priorityFeePaid!} testId="evm-priority-paid"/>
                <Money label="Maximum budget − actual fee" value={fee.budgetDifference!} testId="evm-budget-difference"/>
                <div className="evm-money"><dt>Unused gas · phần limit không bị tính phí</dt><dd data-testid="evm-unused-gas">{fee.unusedGas!.toString()} units</dd></div></>}
              </>}</dl>
          {fee.fees.feeEligible && fee.fees.actualExecutionGasFee === undefined && <p className="sig-help" data-testid="evm-unknown-fee">Chưa có gas used: actual fee, burned base, tip paid và unused gas chưa xác định.</p>}
          </div>}
        <details className="evm-formulas"><summary>Công thức execution gas</summary><pre>{'tip = min(priorityCap, maxFee − baseFee)\nprice = baseFee + tip\nbudget = gasLimit × maxFee\nactualFee = gasUsed × price\nburn = gasUsed × baseFee\nproposerTip = gasUsed × tip'}</pre></details>
        <p className="sig-help">Value ETH không nằm trong gas fee. Receipt gas used là lượng bị tính phí sau refund. Chênh lệch budget/actual không phải bằng chứng một refund cụ thể. Đây là mô hình execution gas Ethereum L1, không dự đoán mọi loại phí blockchain.</p>
      </section>
      <section className="sig-panel" aria-labelledby="evm-receipt-title" aria-busy={!!busy.receipt}><h2 id="evm-receipt-title">04 · Transaction Receipt Explorer</h2>
        <p className="sig-help">Ghép receipt với Transaction JSON ở phần 01 qua hash và identifiers. Các mẫu REVERTED/mismatch chỉ là biến thể minh họa, không phải receipt live khác.</p>
        {jsonEditor('receiptJson', 'Receipt JSON', 'receipt')}
        <div className="sig-tamper"><button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('recorded')})}>SUCCESS fixture</button>
          <button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('reverted')})}>REVERTED minh họa</button>
          <button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('mismatch')})}>Receipt mismatch</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.receipt} onClick={() => run('receipt')}>Đối chiếu receipt</Button>
          <Button variant="outline" size="sm" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('recorded')})}>Khôi phục receipt</Button></div>
        {feedback('receipt')}
        {receipt && <div data-testid="evm-receipt-result"><div className={'sig-state ' + (receipt.analysis.receipt.status === 'success' ? 'sig-good' : 'sig-bad')}>
          <strong data-testid="evm-receipt-status">{receipt.analysis.receipt.status === 'success' ? 'SUCCESS' : 'REVERTED'}</strong>
          <p data-testid="evm-receipt-origin">{receipt.recorded ? 'Bản ghi fixture lịch sử khớp nguyên gốc.' : 'Biến thể / dữ liệu nhập minh họa; không xác nhận một transaction này đã được thực hiện.'}</p>
          <p>Identifiers khớp trong dữ liệu nhập. Receipt status không phải Solidity function return value; SUCCESS không tự chứng minh ERC20 trả true.</p></div>
          <CopyValue label="Receipt transaction hash" value={receipt.analysis.receipt.transactionHash}/>
          <dl className="evm-money-grid"><div className="evm-money"><dt>Block number</dt><dd data-testid="evm-receipt-block">{receipt.analysis.receipt.blockNumber.toString()}</dd></div>
            <div className="evm-money"><dt>Gas used · charged usage</dt><dd>{receipt.analysis.receipt.gasUsed.toString()} units</dd></div>
            <Money label="Receipt effective gas price" value={receipt.analysis.receipt.effectiveGasPrice} perGas/>
            <Money label="Execution gas fee từ receipt đang xem" value={receipt.analysis.actualExecutionGasFee} testId="evm-receipt-fee"/></dl>
          <p className="sig-help">Phí này lấy gas used × effective gas price của receipt đang xem, tách khỏi simulator. Revert vẫn có thể mất gas; không tự điền base fee, burn/tip breakdown hay return data khi fixture thiếu.</p>
          {receipt.analysis.receipt.logs ? <details><summary>Logs · {receipt.analysis.receipt.logs.length} entries</summary><pre data-testid="evm-receipt-logs">{evmJson(receipt.analysis.receipt.logs)}</pre></details> : <p>Logs: chưa cung cấp.</p>}</div>}
      </section>
    </div>
    <section className="evm-learning" aria-labelledby="evm-learning-title"><h2 id="evm-learning-title">Hiểu transaction trước khi diễn giải kết quả</h2><div>
      {[
        ['EVM transaction là gì?', 'Một yêu cầu thay đổi trạng thái trên mạng EVM. Lab chỉ đọc/tính trên dữ liệu local; không thực thi EVM hoặc gửi yêu cầu lên chain.'],
        ['Nonce dùng để làm gì?', 'Số thứ tự transaction của sender giúp ràng buộc trình tự sử dụng. Đúng range chưa chứng minh nonce đang khả dụng trên chain.'],
        ['Chain ID có vai trò gì?', 'Ràng buộc chữ ký transaction với ngữ cảnh mạng. Sửa chain ID trong mẫu không tạo chữ ký mới.'],
        ['Calldata & ABI', 'ABI quy định cách mã hóa tên/kiểu arguments. Selector là 4 byte đầu; giải mã hợp lệ không chứng minh người gửi đã cho phép arguments đó.'],
        ['Transaction hash', 'Keccak của serialized signed transaction theo envelope tương ứng. Tập trường chưa ký chưa đủ để khẳng định hash của transaction đã ký.'],
        ['Gas limit khác gas used', 'Limit là giới hạn cho phép. Receipt gas used cho biết lượng gas bị tính phí sau refund, thường khác limit.'],
        ['Base fee & priority fee', 'Base fee thuộc block context và bị burn. Tip trả cho proposer, bị giới hạn bởi priority cap và room còn lại dưới max fee.'],
        ['Receipt chứng minh gì?', 'Receipt ghi outcome/gas/logs của transaction trong một block. Fixture chưa chứng minh live state/finality; status không chứa return value của function.'],
        ['Vì sao revert vẫn mất gas?', 'Công việc EVM đã tiêu tốn tài nguyên. Revert hoàn tác state/logs trong execution, không biến gas đã bị tính phí thành miễn phí.'],
      ].map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
      <aside className="sig-panel"><h3>Giới hạn MVP</h3><p>Type-2 Ethereum L1 execution gas, ABI ERC20 mẫu, input/workload có giới hạn. Không full consensus validator, không arbitrary ABI importer, blob fee, rollup fee hay ERC-4337. Mọi kết quả là phân tích local; không có wallet, private key, RPC hoặc blockchain write.</p>
        <a href="https://eips.ethereum.org/EIPS/eip-1559" target="_blank" rel="noreferrer">Đọc EIP-1559 ↗</a></aside>
    </section>
  </div>;
}
