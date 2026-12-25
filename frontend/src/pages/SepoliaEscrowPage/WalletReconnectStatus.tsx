import React from 'react';
import type {WalletReconnectDiagnostic} from '../../blockchain/walletReconnect';
import {messages} from '../../i18n';

const t = () => messages('sepolia').walletReconnectStatus;

const STAGES = {
  get selecting_provider() {return t().stageSelecting;},
  get requesting_accounts() {return t().stageRequesting;},
  get verifying_accounts() {return t().stageVerifying;},
  get complete() {return t().stageComplete;},
  get failed() {return t().stageFailed;},
};

export function WalletReconnectStatus({diagnostic}: {diagnostic?: WalletReconnectDiagnostic}) {
  if (!diagnostic) return null;
  const failed = diagnostic.stage === 'failed';
  return <section aria-label={t().title} className="mt-4 rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-700">
    <p className="font-semibold">{t().title}</p>
    <p role={failed ? 'alert' : 'status'} aria-live="polite" className={failed ? 'mt-1 text-rose-600' : 'mt-1'}>
      {STAGES[diagnostic.stage]}
      {diagnostic.accountUnchanged === true && t().accountUnchanged}
      {diagnostic.accountUnchanged === false && t().accountChanged}
    </p>
    <div className="mt-2 space-y-1 break-all text-xs">
      <p><strong>Site/origin:</strong> {diagnostic.origin ?? t().unknown}</p>
      <p><strong>{t().previousAccount}</strong> {diagnostic.previousAccount ?? t().noPreviousAccount}</p>
      <p><strong>eth_requestAccounts:</strong> {diagnostic.requestStatus}</p>
      <p><strong>{t().requestedAt}</strong> {diagnostic.requestedAt ?? t().notCalled} · <strong>Resolve/reject:</strong> {diagnostic.settledAt ?? t().notRecorded}</p>
      <p><strong>{t().returnedAccounts}</strong> {diagnostic.returnedAccounts === undefined ? t().noReturnedAccounts : JSON.stringify(diagnostic.returnedAccounts)}</p>
      <p><strong>{t().readbackAccounts}</strong> {diagnostic.readbackAccounts === undefined ? t().noReadback : JSON.stringify(diagnostic.readbackAccounts)}</p>
      <p><strong>{t().firstAccount}</strong> {diagnostic.stage === 'complete' ? diagnostic.readbackAccounts?.[0] : t().notVerified}</p>
      <p><strong>{t().chainReadback}</strong> {diagnostic.chainId ?? t().unknown}</p>
      <p><strong>Provider:</strong> {diagnostic.provider
        ? `${diagnostic.provider.label} (${diagnostic.provider.source}) · UUID: ${diagnostic.provider.uuid ?? t().none} · ${diagnostic.provider.candidateCount} candidate(s)`
        : t().noProvider}</p>
      <p><strong>{t().startedAt}</strong> {diagnostic.startedAt} · <strong>{t().elapsed}</strong> {diagnostic.elapsedMs} ms</p>
    </div>
    {diagnostic.error && <div role="alert" className="mt-2 break-words text-rose-600">
      <p>{diagnostic.error.message}</p>
      <p className="text-xs">{t().errorStep(diagnostic.error.stage, diagnostic.error.code ?? t().none, diagnostic.error.timedOut ? ' · timeout' : '')}</p>
      {diagnostic.error.code === 4001 && <p>{t().rejected}</p>}
      {diagnostic.error.code === -32002 && <p>{t().requestPending}</p>}
    </div>}
    <p className="mt-2 text-xs">{t().popupNote}</p>
    <details className="mt-2" open={diagnostic.accountUnchanged === true || failed}>
      <summary className="tl-action tl-action--disclosure cursor-pointer font-medium">{t().changeAccount}</summary>
      <p className="mt-2">{t().changeAccountSteps}</p>
      <p className="mt-2">{t().changeAccountFallback}</p>
      <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external tl-link--external-mark mt-2 inline-block" href="https://support.metamask.io/more-web3/dapps/manage-dapp-permissions/" target="_blank" rel="noreferrer">{t().metamaskGuide}</a>
    </details>
  </section>;
}
