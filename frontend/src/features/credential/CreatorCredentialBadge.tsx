import {useReleasePath} from '../release/ReleaseContext';
import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import type {Address, Hash} from 'viem';
import {readCredentialStatus, type CredentialConfig, type CredentialReadClient, type CredentialStatus} from '../../blockchain/credential';
import {musdc} from '../../blockchain/reviewerModel';
import {credentialIneligibleText, CREDENTIAL_SCOPE_NOTE} from './credentialText';
import {messages} from '../../i18n';

const t = () => messages('sepolia').creatorCredentialBadge;

type Result = {key: string; client: CredentialReadClient; status?: CredentialStatus; failed?: true};

/**
 * Read-only CredentialNFT badge for a project the connected account created (spec §12 step 5, dashboard bullet).
 * Every read is pinned to the dashboard's portfolio block and to the Registry creator; minting stays on the
 * project page. Renders nothing when CredentialNFT is not configured for this build or is not bound to this
 * Registry/Coordinator. A failed read is reported as unknown, never as a credential state.
 */
export function CreatorCredentialBadge({config, client, projectId, escrow, creator, blockNumber, read = readCredentialStatus}: {
  config: CredentialConfig | null; client?: CredentialReadClient; projectId: Hash; escrow: Address; creator: Address; blockNumber: bigint;
  read?: typeof readCredentialStatus;
}) {
  const key = `${config?.chainId}:${config?.credentialAddress}:${config?.registryAddress}:${config?.coordinatorAddress}:${config?.readOnly}:${config?.runtimeHashes?.map(x => `${x.address}:${x.hash}`).join(',')}:${projectId}:${escrow}:${creator}:${blockNumber}`.toLowerCase();
  const releasePath = useReleasePath();
  const [result, setResult] = useState<Result>();
  useEffect(() => {
    if (!config || !client) return;
    let cancelled = false;
    read(client, config, projectId, escrow, {blockNumber, creator})
      .then(status => {if (!cancelled) setResult({key, client, status});})
      .catch(() => {if (!cancelled) setResult({key, client, failed: true});});
    return () => {cancelled = true;};
  }, [config, client, projectId, escrow, creator, blockNumber, read, key]);

  if (!config || !client) return null;
  // A result for another chain, issuer, RPC client or portfolio snapshot is never shown, even for one frame.
  const current = result?.key === key && result.client === client ? result : undefined;
  // break-normal: the dashboard list item uses break-all for long hex IDs, which would split Vietnamese words.
  const box = 'mt-3 rounded-lg border p-3 text-sm break-normal';
  if (!current) return <p role="status" className="mt-3 text-sm text-slate-600 dark:text-slate-400">{t().loading}</p>;
  if (current.failed || !current.status) return <p className={`${box} border-amber-200 text-amber-800 dark:border-amber-900 dark:text-amber-300`} data-testid="creator-credential-error">
    {t().readFailed}</p>;
  const status = current.status;
  if (status.kind === 'unbound') return config.readOnly ? <p className={box} data-testid="creator-credential-error">{t().unverified}</p> : null;
  if (status.kind === 'issued') {
    const c = status.credential;
    return <div aria-label={t().title} className={`${box} border-emerald-200 dark:border-emerald-900`} data-testid="creator-credential-issued">
      <p className="font-semibold text-emerald-700 dark:text-emerald-300">{t().issued}</p>
      <p>{t().summary(musdc(c.fundingGoal), c.milestoneCount, c.issuedAtBlock.toString())}</p>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{t().scope(CREDENTIAL_SCOPE_NOTE)}</p>
    </div>;
  }
  if (status.kind === 'eligible') return <div aria-label={t().title} className={`${box} border-teal-200 dark:border-teal-900`} data-testid="creator-credential-eligible">
    <p className="font-semibold">{t().eligible}</p>
    {config.readOnly ? <p>{t().readOnly}</p> : <><p className="text-xs text-slate-600 dark:text-slate-400">{t().mintNote}</p>
    <Link className="tl-action tl-action--inline tl-link tl-link--inline" to={releasePath(`/sepolia/projects/${projectId}?from=portfolio`)}>{t().openToMint}</Link></>}
  </div>;
  return <p className={`${box} border-slate-200 dark:border-slate-800`} data-testid="creator-credential-ineligible">
    <span className="font-semibold">{t().ineligible}</span> {credentialIneligibleText(status.reason, status.projectState)}</p>;
}
