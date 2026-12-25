import {defaultRelease, withRelease} from '../release/releaseRoute';
import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {isHex, type Hash} from 'viem';
import {readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readCredentialStatus, type CredentialConfig, type CredentialStatus} from '../../blockchain/credential';
import {credentialIneligibleText, CREDENTIAL_SCOPE_NOTE} from '../credential/credentialText';
import {credentialMetadataAbi, parseCredentialMetadata, readPublishedCredentialConfig, verifyPublishedBindings} from './credentialPublication';
import {messages} from '../../i18n';

const t = () => messages('sepolia').readOnlyCredentialPage;

const EXAMPLE = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
export async function lookupPublishedCredential(gateway: RegistryGateway, config: CredentialConfig, projectId: Hash) {
  const client = gateway.publicClient;
  if (await client.getChainId() !== config.chainId) throw new Error(t().wrongNetwork);
  const block = await client.getBlock({blockTag: 'finalized'});
  if (!block.hash) throw new Error(t().noFinalizedBlock);
  await verifyPublishedBindings(client, block.number);
  const project = await gateway.readProject(projectId, block.number);
  const status = await readCredentialStatus(client, config, projectId, project.escrow, {blockNumber: block.number, creator: project.creator});
  if (status.kind === 'unbound') throw new Error(t().bindingMismatch);
  let metadata: Record<string, string> | undefined;
  if (status.kind === 'issued') {
    const at = {address: config.credentialAddress, abi: credentialMetadataAbi, args: [status.tokenId], blockNumber: block.number} as const;
    const [uri, owner, locked] = await Promise.all([client.readContract({...at, functionName: 'tokenURI'}),
      client.readContract({...at, functionName: 'ownerOf'}), client.readContract({...at, functionName: 'locked'})]);
    if (!locked || owner.toLowerCase() !== project.creator.toLowerCase()) throw new Error(t().ownerMismatch);
    metadata = parseCredentialMetadata(uri, status.credential);
  }
  const canonical = await client.getBlock({blockNumber: block.number});
  if (canonical.hash !== block.hash || await client.getChainId() !== config.chainId) throw new Error(t().changedWhileReading);
  return {block, project, status, metadata};
}

function State({status}: {status: CredentialStatus}) {
  if (status.kind === 'issued') return <p className="font-semibold text-emerald-700" data-testid="credential-issued">{t().issued(status.tokenId.toString())}</p>;
  if (status.kind === 'eligible') return <p>{t().eligible}</p>;
  if (status.kind === 'ineligible') return <p>{t().ineligible(credentialIneligibleText(status.reason, status.projectState))}</p>;
  return null;
}
export function ReadOnlyCredentialPage({read = lookupPublishedCredential}: {read?: typeof lookupPublishedCredential} = {}) {
  const config = useMemo(readPublishedCredentialConfig, []);
  const gateway = useMemo(() => {const registry = readRegistryConfig('v1'); return registry ? new RegistryGateway(registry) : undefined;}, []);
  const [projectId, setProjectId] = useState(EXAMPLE), [result, setResult] = useState<Awaited<ReturnType<typeof lookupPublishedCredential>>>();
  const [loading, setLoading] = useState(false), [error, setError] = useState<'' | 'notConfigured' | 'badProjectId' | 'lookupFailed'>('');
  const epoch = useRef(0);
  useEffect(() => () => {++epoch.current;}, []);
  const invalidate = (value: string) => {++epoch.current; setProjectId(value); setResult(undefined); setLoading(false); setError('');};
  const lookup = async (event: FormEvent) => {
    event.preventDefault(); const version = ++epoch.current; setResult(undefined); setError('');
    if (!config || !gateway) {setError('notConfigured'); return;}
    if (!isHex(projectId, {strict: true}) || projectId.length !== 66) {setError('badProjectId'); return;}
    setLoading(true);
    try {const next = await read(gateway, config, projectId as Hash); if (version === epoch.current) setResult(next);}
    catch {if (version === epoch.current) setError('lookupFailed');}
    finally {if (version === epoch.current) setLoading(false);}
  };
  return <section className="mx-auto max-w-5xl space-y-5 break-words p-4 md:p-6">
    <header className="space-y-2"><p>{t().eyebrow}</p><h1 className="text-2xl font-bold">{t().title}</h1>
      <p>{t().intro}</p></header>
    <p>{t().scope(CREDENTIAL_SCOPE_NOTE)}</p>
    {defaultRelease() === 'v2' && <p role="note">{t().v1Only}</p>}
    <form onSubmit={event => void lookup(event)} className="space-y-3">
      <label className="block">{t().projectId}<input className="mt-1 block w-full rounded border p-3 font-mono text-sm" aria-label="Credential project ID" value={projectId} onChange={event => invalidate(event.target.value)} maxLength={66}/></label>
      <div className="flex flex-wrap gap-3"><button className="tl-action tl-action--primary tl-solid" disabled={loading || !config} type="submit">{loading ? t().verifying : t().verify}</button>
      <button className="tl-action tl-action--secondary" type="button" onClick={() => invalidate(EXAMPLE)}>{t().useExample}</button></div>
    </form>
    <p>{t().checks}</p>
    {loading && <p role="status">{t().reading}</p>}{error && <p role="alert">{t()[error]}</p>}
    {config && <details><summary>{t().issuerDetails}</summary><dl className="space-y-2 break-all">
      <dt>CredentialNFT</dt><dd><a target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/address/${config.credentialAddress}`}>{config.credentialAddress}</a></dd>
      <dt>Registry</dt><dd>{config.registryAddress}</dd><dt>Coordinator</dt><dd>{config.coordinatorAddress}</dd></dl>
      <p>{t().issuerNote}</p></details>}
    {result && <section aria-label={t().result} className="space-y-3 rounded-xl border p-4">
      <State status={result.status}/><p className="break-all">Block finalized #{result.block.number.toString()} · {result.block.hash}</p>
      <p className="break-all">Creator: {result.project.creator} · Escrow: {result.project.escrow}</p>
      <Link className="underline" to={withRelease(`/sepolia/projects/${result.project.projectId}`, 'v1')}>{t().openProject}</Link>
      {result.metadata && <><h2 className="font-semibold">{t().metadata}</h2><pre className="whitespace-pre-wrap break-all rounded bg-slate-100 p-3 text-sm dark:bg-slate-900">{JSON.stringify(result.metadata, null, 2)}</pre></>}
    </section>}
  </section>;
}
