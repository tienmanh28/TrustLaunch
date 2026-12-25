import {useEffect, useRef, useState} from 'react';
import {Check, Copy, FileCode2, RotateCcw} from 'lucide-react';
import {formatUnits} from 'viem';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {abiExampleForm, createEvmForm, EVM_FEE_SAMPLE, EVM_JSON_LIMIT, evmJson, receiptExampleJson,
  transactionExampleJson, type EvmExample, type EvmForm, type EvmSection} from './evmTransactionLabForms';
import {PUBLIC_APPROVAL_SIGNED, PUBLIC_APPROVAL_TRANSACTION} from './evmTransactionLab.fixtures';
import {labErrorText, type TextKey} from './labErrorText';
import type {EvmJob, EvmReply} from './evmTransactionLabUi';
import './signature-lab.css';
import './evm-transaction-lab.css';
import {messages} from '../../i18n';

const say = () => messages('lab').evmTransactionLabPage;
type Text = TextKey<ReturnType<typeof say>>;

const SECTIONS: EvmSection[] = ['transaction', 'abi', 'fees', 'receipt'];
function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [notice, setNotice] = useState<'' | 'copied' | 'failed'>(''), active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setNotice(''); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={say().copyLabel(label)}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) setNotice('copied');}
      catch {if (active.current && latest.current === captured) setNotice('failed');}}}>
    {notice === 'copied' ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}{say().copy}</button></div>
    <code data-testid={testId}>{value}</code>{notice && <p role="status">{notice === 'copied' ? say().copied : say().copyFailed}</p>}</div>;
}
function Money({label, value, testId, perGas = false}: {label: string; value: bigint; testId?: string; perGas?: boolean}) {
  return <div className="evm-money"><dt>{label}</dt><dd><code data-testid={testId}>{value.toString()}</code> {perGas ? 'Wei/gas' : 'Wei'}
    <small>{perGas ? formatUnits(value, 9) + ' Gwei/gas' : formatUnits(value, 18) + ' ETH'}</small></dd></div>;
}

export function EvmTransactionLabPage() {
  const [form, setForm] = useState<EvmForm>(createEvmForm), [results, setResults] = useState<Partial<Record<EvmSection, EvmReply>>>({});
  const [busy, setBusy] = useState<Partial<Record<EvmSection, boolean>>>({}), [notices, setNotices] = useState<Partial<Record<EvmSection, Text>>>({});
  const workers = useRef<Partial<Record<EvmSection, {instance: Worker; id: number}>>>({}), sequence = useRef(0), alive = useRef(true);
  function cancel(section: EvmSection) {workers.current[section]?.instance.terminate(); delete workers.current[section];}
  useEffect(() => {alive.current = true; return () => {alive.current = false; SECTIONS.forEach(cancel);};}, []);
  function invalidate(sections: EvmSection[]) {
    sections.forEach(cancel); setBusy(previous => ({...previous, ...Object.fromEntries(sections.map(s => [s, false]))}));
    setResults(previous => {const next = {...previous}; sections.forEach(s => delete next[s]); return next;});
    setNotices(previous => ({...previous, ...Object.fromEntries(sections.map(s => [s, 'noticeChanged' as const]))}));
  }
  function edit(section: EvmSection, change: Partial<EvmForm>) {
    invalidate(section === 'transaction' ? ['transaction', 'receipt'] : [section]); setForm(previous => ({...previous, ...change}));
  }
  function resetAll() {invalidate(SECTIONS); setForm(createEvmForm()); setNotices({transaction: 'noticeRestored'});}
  function run(section: EvmSection, operation?: 'encode' | 'decode') {
    invalidate([section]); const id = ++sequence.current; setBusy(previous => ({...previous, [section]: true}));
    setNotices(previous => ({...previous, [section]: 'noticeRunning'}));
    try {
      const instance = new Worker(new URL('./evmTransactionLab.worker.ts', import.meta.url), {type: 'module'});
      workers.current[section] = {instance, id};
      const current = () => alive.current && workers.current[section]?.instance === instance && workers.current[section]?.id === id;
      const fail = () => {if (!current()) return; cancel(section); setBusy(previous => ({...previous, [section]: false}));
        setResults(previous => ({...previous, [section]: {id, section, kind: 'system-error'}})); setNotices(previous => ({...previous, [section]: 'noticeStopped'}));};
      instance.onerror = event => {event.preventDefault(); fail();}; instance.onmessageerror = fail;
      instance.onmessage = ({data}: MessageEvent<EvmReply>) => {
        if (!current() || data.id !== id || data.section !== section) return;
        cancel(section); setBusy(previous => ({...previous, [section]: false})); setResults(previous => ({...previous, [section]: data}));
        setNotices(previous => ({...previous, [section]: data.kind === 'system-error' ? 'noticeStopped'
          : data.kind === 'input-error' ? 'noticeFix' : 'noticeDone'}));
        if (data.kind === 'abi' && data.operation === 'encode') setForm(previous => ({...previous, calldata: data.calldata}));
      };
      instance.postMessage({id, section, form, operation} satisfies EvmJob);
    } catch {cancel(section); setBusy(previous => ({...previous, [section]: false})); setResults(previous => ({...previous, [section]: {id, section, kind: 'system-error'}}));
      setNotices(previous => ({...previous, [section]: 'noticeStopped'}));}
  }
  function feedback(section: EvmSection) {
    const reply = results[section];
    return <><p role="status" className="sig-notice">{busy[section] && <span className="sig-spinner" aria-hidden="true"/>}{say()[notices[section] ?? 'noticeIdle']}</p>
      {busy[section] && <button type="button" className="tl-action tl-action--secondary" onClick={() => invalidate([section])}>{say().stop(section)}</button>}
      {reply?.kind === 'input-error' && <div role="alert" id={'evm-error-' + section} data-testid={'evm-error-' + section} className="sig-state sig-input-error"><strong>{reply.code}</strong><p>{labErrorText('evmTransactionLabUi', reply.message)}</p><code>{reply.path}</code></div>}
      {reply?.kind === 'system-error' && <p role="alert" className="sig-state sig-bad">{say().systemError}</p>}</>;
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
    ['Type', '2 · EIP-1559', say().typeHelp], ['Chain ID', t.chainId.toString(), say().chainIdHelp],
    ['Nonce', t.nonce.toString(), say().nonceHelp],
    ['Value', t.value.toString() + ' Wei', say().valueHelp],
    ['Gas limit', t.gasLimit.toString(), say().gasLimitHelp],
    ['Max fee per gas', t.maxFeePerGas.toString() + ' Wei/gas', say().maxFeeHelp],
    ['Max priority fee per gas', t.maxPriorityFeePerGas.toString() + ' Wei/gas', say().priorityFeeHelp],
  ] : [];
  return <div className="signature-lab evm-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><FileCode2 size={17} aria-hidden="true"/>{say().eyebrow}</span>
      <h1>EVM Transaction Lab</h1><p>{say().intro}</p>
      <div className="sig-badges"><span>Type-2 · Ethereum L1</span><span>{say().badgeOffline}</span><span>{say().badgeNoSigning}</span></div></header>
    <div className="sig-panel evm-source"><div><h2>{say().sourceTitle}</h2><p>{say().sourceText}</p></div>
      <Button variant="outline" size="sm" leftIcon={<RotateCcw size={15}/>} onClick={resetAll}>{say().restoreAll}</Button>
      <details><summary>{say().originalBytes}</summary><CopyValue label={say().originalHash} value={PUBLIC_APPROVAL_TRANSACTION.hash}/>
        <CopyValue label={say().originalSigned} value={PUBLIC_APPROVAL_SIGNED}/><p>{say().originalNote}</p></details></div>
    <p className="sig-help" id="evm-json-help">{say().jsonHelp}</p>
    <div className="evm-workspace">
      <section className="sig-panel" aria-labelledby="evm-tx-title" aria-busy={!!busy.transaction}><h2 id="evm-tx-title">01 · Transaction Explorer</h2>
        <p className="sig-help">{say().transactionHint}</p>
        <label className="sig-field">{say().transactionSample}<select aria-label={say().transactionSample} value={form.transactionExample} onChange={e => {
          const example = e.target.value as EvmExample; edit('transaction', {transactionExample: example, transactionJson: transactionExampleJson(example)});
        }}><option value="recorded">{say().sampleRecorded}</option><option value="unsigned">{say().sampleUnsigned}</option></select></label>
        {jsonEditor('transactionJson', 'Transaction JSON', 'transaction')}
        <div className="sig-tamper"><button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, chainId: '0'})})}>{say().tryChainId}</button>
          <button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, nonce: '-1'})})}>{say().tryNonce}</button>
          <button type="button" onClick={() => edit('transaction', {transactionJson: evmJson({...PUBLIC_APPROVAL_TRANSACTION, to: 'bad'})})}>{say().tryAddress}</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.transaction} onClick={() => run('transaction')}>{say().analyzeTransaction}</Button>
          <Button variant="outline" size="sm" onClick={() => edit('transaction', {transactionExample: 'recorded', transactionJson: transactionExampleJson('recorded')})}>{say().restoreTransaction}</Button></div>
        {feedback('transaction')}
        {tx && t && <div data-testid="evm-transaction-result"><div className="sig-state sig-good"><strong>DATA PARSED</strong><p>{tx.fixtureBound ? say().matchesFixture : say().editedTransaction}</p></div>
          <dl className="evm-data-grid">{txFields.map(([label, value, help]) => <div key={label}><dt>{label}</dt><dd>{value}<p>{help}</p></dd></div>)}</dl>
          {t.from ? <><CopyValue label="From" value={t.from}/><p className="sig-help">{say().fromHelp}</p></> : <p>{say().fromMissing}</p>}
          {t.to ? <><CopyValue label="To" value={t.to}/><p className="sig-help">{say().toHelp}</p></> : <p>{say().toNull}</p>}
          <CopyValue label="Input data" value={t.data}/><p className="sig-help">{say().inputHelp}</p>
          <h3>Access list</h3><pre>{evmJson(t.accessList)}</pre>
          <p className="sig-help">{say().accessListHelp}</p>
          {tx.verifiedHash ? <CopyValue label={say().verifiedHash} value={tx.verifiedHash} testId="evm-current-hash"/>
            : <p className="evm-warning" data-testid="evm-no-current-hash">{say().noHash}</p>}</div>}
      </section>
      <section className="sig-panel" aria-labelledby="evm-abi-title" aria-busy={!!busy.abi}><h2 id="evm-abi-title">02 · ABI Calldata Explorer</h2>
        <p className="sig-help">{say().abiHint}</p>
        <label className="sig-field">{say().abiExample}<select aria-label={say().abiExample} value={form.abiExample} onChange={e => edit('abi', abiExampleForm(e.target.value as EvmForm['abiExample']))}>
          <option value="transfer">ERC20 transfer(address,uint256)</option><option value="approval">{say().approvalExample}</option></select></label>
        <div className="sig-fields">{input('recipient', say().recipient, 'abi')}{input('amount', say().amount, 'abi')}</div>
        <p className="sig-help">{say().baseUnitsHelp}</p>
        <Button size="sm" disabled={!!busy.abi} onClick={() => run('abi', 'encode')}>Encode calldata</Button>
        <label className="sig-field evm-calldata-label">Calldata<textarea aria-label="Calldata" rows={5} spellCheck={false} maxLength={32771} value={form.calldata}
          aria-invalid={abiReply?.kind === 'input-error' && abiReply.code === 'ABI DECODE ERROR'} aria-describedby={abiReply?.kind === 'input-error' && abiReply.code === 'ABI DECODE ERROR' ? 'evm-error-abi' : undefined}
          onChange={e => edit('abi', {calldata: e.target.value})}/></label>
        <div className="sig-tamper"><button type="button" onClick={() => edit('abi', {calldata: '0x12'})}>{say().malformedCalldata}</button>
          <button type="button" onClick={() => edit('abi', {calldata: '0xdeadbeef' + form.calldata.slice(10)})}>{say().wrongSelector}</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.abi} onClick={() => run('abi', 'decode')}>Decode calldata</Button>
          <Button variant="outline" size="sm" onClick={() => edit('abi', abiExampleForm(form.abiExample))}>{say().restoreAbi}</Button></div>
        {feedback('abi')}
        {abi && <div data-testid="evm-abi-result"><div className="sig-state sig-good"><strong>{abi.operation === 'encode' ? 'ENCODED' : 'DECODED'}</strong><p>{abi.decoded.functionName} · {abi.decoded.matchesExpected ? say().matchesCalldata : say().differentCalldata}</p></div>
          <CopyValue label="Function selector" value={abi.decoded.selector} testId="evm-selector"/><CopyValue label={say().analyzedCalldata} value={abi.calldata} testId="evm-calldata"/>
          <h3>{say().encodedArguments}</h3>{abi.words.map((word, i) => <CopyValue key={i} label={'Argument word ' + i} value={word}/>)}
          <h3>{say().decodedArguments}</h3><pre data-testid="evm-decoded-args">{evmJson(abi.decoded.args)}</pre></div>}
      </section>
      <section className="sig-panel" aria-labelledby="evm-fee-title" aria-busy={!!busy.fees}><h2 id="evm-fee-title">03 · EIP-1559 Gas Fee Simulator</h2>
        <p className="sig-help">{say().feesHint}</p>
        <div className="sig-fields">{input('baseFeePerGas', 'Base fee · Wei/gas', 'fees', say().baseFeeHelp)}
          {input('maxFeePerGas', 'Max fee · Wei/gas', 'fees')}{input('maxPriorityFeePerGas', 'Priority cap · Wei/gas', 'fees')}
          {input('gasLimit', 'Gas limit · units', 'fees')}{input('gasUsed', 'Gas used · units', 'fees', say().gasUsedHelp)}</div>
        <div className="sig-tamper"><button type="button" onClick={() => edit('fees', {maxPriorityFeePerGas: '0'})}>Priority = 0</button>
          <button type="button" onClick={() => edit('fees', {...EVM_FEE_SAMPLE, maxFeePerGas: '29000000000'})}>{say().lowMaxFee}</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.fees} onClick={() => run('fees')}>{say().computeFees}</Button>
          <Button variant="outline" size="sm" onClick={() => edit('fees', {...EVM_FEE_SAMPLE})}>{say().restoreFees}</Button></div>
        {feedback('fees')}
        {fee && <div data-testid="evm-fees-result"><div className={'sig-state ' + (fee.fees.feeEligible ? 'sig-good' : 'sig-bad')} id="evm-fees-state" data-testid="evm-fees-state" role={fee.fees.feeEligible ? 'status' : 'alert'}>
          <strong>{fee.fees.feeEligible ? 'FEE ELIGIBLE' : 'FEE CONFIGURATION INVALID'}</strong><p>{fee.fees.feeEligible ? say().feesEligible : say().feesInvalid}</p></div>
          <dl className="evm-money-grid"><Money label="Maximum execution gas budget" value={fee.fees.maximumExecutionGasBudget} testId="evm-max-budget"/>
            {fee.fees.feeEligible && <><Money label="Effective priority fee" value={fee.fees.effectivePriorityFeePerGas} testId="evm-effective-tip" perGas/>
              <Money label="Effective gas price" value={fee.fees.effectiveGasPrice} testId="evm-effective-price" perGas/>
              {fee.fees.actualExecutionGasFee !== undefined && <><Money label={say().actualFee} value={fee.fees.actualExecutionGasFee} testId="evm-actual-fee"/>
                <Money label="Base fee burned" value={fee.fees.baseFeeBurn!} testId="evm-base-burn"/><Money label={say().priorityPaid} value={fee.fees.priorityFeePaid!} testId="evm-priority-paid"/>
                <Money label="Maximum budget − actual fee" value={fee.budgetDifference!} testId="evm-budget-difference"/>
                <div className="evm-money"><dt>{say().unusedGas}</dt><dd data-testid="evm-unused-gas">{fee.unusedGas!.toString()} units</dd></div></>}
              </>}</dl>
          {fee.fees.feeEligible && fee.fees.actualExecutionGasFee === undefined && <p className="sig-help" data-testid="evm-unknown-fee">{say().unknownFee}</p>}
          </div>}
        <details className="evm-formulas"><summary>{say().formulas}</summary><pre>{'tip = min(priorityCap, maxFee − baseFee)\nprice = baseFee + tip\nbudget = gasLimit × maxFee\nactualFee = gasUsed × price\nburn = gasUsed × baseFee\nproposerTip = gasUsed × tip'}</pre></details>
        <p className="sig-help">{say().feesNote}</p>
      </section>
      <section className="sig-panel" aria-labelledby="evm-receipt-title" aria-busy={!!busy.receipt}><h2 id="evm-receipt-title">04 · Transaction Receipt Explorer</h2>
        <p className="sig-help">{say().receiptHint}</p>
        {jsonEditor('receiptJson', 'Receipt JSON', 'receipt')}
        <div className="sig-tamper"><button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('recorded')})}>SUCCESS fixture</button>
          <button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('reverted')})}>{say().revertedExample}</button>
          <button type="button" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('mismatch')})}>Receipt mismatch</button></div>
        <div className="evm-actions"><Button size="sm" disabled={!!busy.receipt} onClick={() => run('receipt')}>{say().checkReceipt}</Button>
          <Button variant="outline" size="sm" onClick={() => edit('receipt', {receiptJson: receiptExampleJson('recorded')})}>{say().restoreReceipt}</Button></div>
        {feedback('receipt')}
        {receipt && <div data-testid="evm-receipt-result"><div className={'sig-state ' + (receipt.analysis.receipt.status === 'success' ? 'sig-good' : 'sig-bad')}>
          <strong data-testid="evm-receipt-status">{receipt.analysis.receipt.status === 'success' ? 'SUCCESS' : 'REVERTED'}</strong>
          <p data-testid="evm-receipt-origin">{receipt.recorded ? say().receiptRecorded : say().receiptVariant}</p>
          <p>{say().receiptIdentifiers}</p></div>
          <CopyValue label="Receipt transaction hash" value={receipt.analysis.receipt.transactionHash}/>
          <dl className="evm-money-grid"><div className="evm-money"><dt>Block number</dt><dd data-testid="evm-receipt-block">{receipt.analysis.receipt.blockNumber.toString()}</dd></div>
            <div className="evm-money"><dt>Gas used · charged usage</dt><dd>{receipt.analysis.receipt.gasUsed.toString()} units</dd></div>
            <Money label="Receipt effective gas price" value={receipt.analysis.receipt.effectiveGasPrice} perGas/>
            <Money label={say().receiptFee} value={receipt.analysis.actualExecutionGasFee} testId="evm-receipt-fee"/></dl>
          <p className="sig-help">{say().receiptFeeNote}</p>
          {receipt.analysis.receipt.logs ? <details><summary>Logs · {receipt.analysis.receipt.logs.length} entries</summary><pre data-testid="evm-receipt-logs">{evmJson(receipt.analysis.receipt.logs)}</pre></details> : <p>{say().noLogs}</p>}</div>}
      </section>
    </div>
    <section className="evm-learning" aria-labelledby="evm-learning-title"><h2 id="evm-learning-title">{say().learnTitle}</h2><div>
      {[
        [say().learnTransaction, say().learnTransactionText],
        [say().learnNonce, say().learnNonceText],
        [say().learnChainId, say().learnChainIdText],
        ['Calldata & ABI', say().learnCalldataText],
        ['Transaction hash', say().learnHashText],
        [say().learnGas, say().learnGasText],
        ['Base fee & priority fee', say().learnFeesText],
        [say().learnReceipt, say().learnReceiptText],
        [say().learnRevert, say().learnRevertText],
      ].map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
      <aside className="sig-panel"><h3>{say().limitsTitle}</h3><p>{say().limits}</p>
        <a href="https://eips.ethereum.org/EIPS/eip-1559" target="_blank" rel="noreferrer">{say().readStandard}</a></aside>
    </section>
  </div>;
}
