import {defaultRelease, withRelease} from '../release/releaseRoute';
import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {Link} from 'react-router-dom';
import {isHex, type Hash} from 'viem';
import {readRegistryConfig} from '../../blockchain/config';
import {RegistryGateway} from '../../blockchain/registryGateway';
import {readCredentialStatus, type CredentialConfig, type CredentialStatus} from '../../blockchain/credential';
import {credentialIneligibleText, CREDENTIAL_SCOPE_NOTE} from '../credential/credentialText';
import {credentialMetadataAbi, parseCredentialMetadata, readPublishedCredentialConfig, verifyPublishedBindings} from './credentialPublication';

const EXAMPLE = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
export async function lookupPublishedCredential(gateway: RegistryGateway, config: CredentialConfig, projectId: Hash) {
  const client = gateway.publicClient;
  if (await client.getChainId() !== config.chainId) throw new Error('RPC trả sai mạng. Không xác minh credential.');
  const block = await client.getBlock({blockTag: 'finalized'});
  if (!block.hash) throw new Error('RPC chưa trả block finalized có hash.');
  await verifyPublishedBindings(client, block.number);
  const project = await gateway.readProject(projectId, block.number);
  const status = await readCredentialStatus(client, config, projectId, project.escrow, {blockNumber: block.number, creator: project.creator});
  if (status.kind === 'unbound') throw new Error('Bytecode hoặc issuer binding không khớp; không hiển thị như credential đã xác minh.');
  let metadata: Record<string, string> | undefined;
  if (status.kind === 'issued') {
    const at = {address: config.credentialAddress, abi: credentialMetadataAbi, args: [status.tokenId], blockNumber: block.number} as const;
    const [uri, owner, locked] = await Promise.all([client.readContract({...at, functionName: 'tokenURI'}),
      client.readContract({...at, functionName: 'ownerOf'}), client.readContract({...at, functionName: 'locked'})]);
    if (!locked || owner.toLowerCase() !== project.creator.toLowerCase()) throw new Error('Chủ sở hữu hoặc trạng thái soulbound không khớp.');
    metadata = parseCredentialMetadata(uri, status.credential);
  }
  const canonical = await client.getBlock({blockNumber: block.number});
  if (canonical.hash !== block.hash || await client.getChainId() !== config.chainId) throw new Error('Dữ liệu RPC thay đổi khi đang đọc; đọc lại trước khi kết luận.');
  return {block, project, status, metadata};
}

function State({status}: {status: CredentialStatus}) {
  if (status.kind === 'issued') return <p className="font-semibold text-emerald-700" data-testid="credential-issued">✓ Credential đã cấp · Dự án đã hoàn tất · Token {status.tokenId.toString()}</p>;
  if (status.kind === 'eligible') return <p>Đủ điều kiện tại block đang đọc, chưa cấp credential. Mint chưa được mở trên website.</p>;
  if (status.kind === 'ineligible') return <p>Chưa đủ điều kiện. {credentialIneligibleText(status.reason, status.projectState)}</p>;
  return null;
}
export function ReadOnlyCredentialPage({read = lookupPublishedCredential}: {read?: typeof lookupPublishedCredential} = {}) {
  const config = useMemo(readPublishedCredentialConfig, []);
  const gateway = useMemo(() => {const registry = readRegistryConfig('v1'); return registry ? new RegistryGateway(registry) : undefined;}, []);
  const [projectId, setProjectId] = useState(EXAMPLE), [result, setResult] = useState<Awaited<ReturnType<typeof lookupPublishedCredential>>>();
  const [loading, setLoading] = useState(false), [error, setError] = useState('');
  const epoch = useRef(0);
  useEffect(() => () => {++epoch.current;}, []);
  const invalidate = (value: string) => {++epoch.current; setProjectId(value); setResult(undefined); setLoading(false); setError('');};
  const lookup = async (event: FormEvent) => {
    event.preventDefault(); const version = ++epoch.current; setResult(undefined); setError('');
    if (!config || !gateway) {setError('Hồ sơ CredentialNFT chỉ đọc chưa được cấu hình.'); return;}
    if (!isHex(projectId, {strict: true}) || projectId.length !== 66) {setError('Mã dự án phải là bytes32 (0x và 64 ký tự hex).'); return;}
    setLoading(true);
    try {const next = await read(gateway, config, projectId as Hash); if (version === epoch.current) setResult(next);}
    catch {if (version === epoch.current) setError('Không xác minh được credential: RPC không khả dụng, dự án không tồn tại hoặc dữ liệu/binding không hợp lệ. Chưa có kết luận; thử đọc lại.');}
    finally {if (version === epoch.current) setLoading(false);}
  };
  return <section className="mx-auto max-w-5xl space-y-5 break-words p-4 md:p-6">
    <header className="space-y-2"><p>Mạng thử nghiệm Sepolia · Chỉ đọc</p><h1 className="text-2xl font-bold">CredentialNFT · xác minh hoàn tất dự án</h1>
      <p>Không cần ví. Nguồn đọc cố định Sepolia (11155111), độc lập với mạng đang chọn trong ví. Không mint, không ký, không gửi giao dịch.</p></header>
    <p>{CREDENTIAL_SCOPE_NOTE} Soulbound: không chuyển nhượng, không thu hồi trong v1.</p>
    {defaultRelease() === 'v2' && <p role="note">Trang này chỉ xác minh credential của bản v1. Credential của dự án v2 xem tại trang của từng dự án.</p>}
    <form onSubmit={event => void lookup(event)} className="space-y-3">
      <label className="block">Mã dự án (project ID)<input className="mt-1 block w-full rounded border p-3 font-mono text-sm" aria-label="Credential project ID" value={projectId} onChange={event => invalidate(event.target.value)} maxLength={66}/></label>
      <div className="flex flex-wrap gap-3"><button className="tl-action tl-action--primary tl-solid" disabled={loading || !config} type="submit">{loading ? 'Đang xác minh…' : 'Xác minh credential'}</button>
      <button className="tl-action tl-action--secondary" type="button" onClick={() => invalidate(EXAMPLE)}>Dùng dự án D2 đã hoàn tất</button></div>
    </form>
    <p>Kiểm tra bytecode của bốn contract, liên kết với bên cấp credential và Registry/escrow tại cùng một block finalized. Dữ liệu chỉ phản ánh block được ghi rõ dưới đây.</p>
    {loading && <p role="status">Đang đọc và đối chiếu Sepolia…</p>}{error && <p role="alert">{error}</p>}
    {config && <details><summary>Bên cấp và contract</summary><dl className="space-y-2 break-all">
      <dt>CredentialNFT</dt><dd><a target="_blank" rel="noreferrer" href={`https://sepolia.etherscan.io/address/${config.credentialAddress}`}>{config.credentialAddress}</a></dd>
      <dt>Registry</dt><dd>{config.registryAddress}</dd><dt>Coordinator</dt><dd>{config.coordinatorAddress}</dd></dl>
      <p>Ai cũng gọi được issue(); contract kiểm tra dự án đã hoàn tất và cấp về Creator từ Registry. Địa chỉ người gọi mint không phải chứng nhận chất lượng.</p></details>}
    {result && <section aria-label="Kết quả xác minh credential" className="space-y-3 rounded-xl border p-4">
      <State status={result.status}/><p className="break-all">Block finalized #{result.block.number.toString()} · {result.block.hash}</p>
      <p className="break-all">Creator: {result.project.creator} · Escrow: {result.project.escrow}</p>
      <Link className="underline" to={withRelease(`/sepolia/projects/${result.project.projectId}`, 'v1')}>Mở dự án Sepolia chỉ đọc</Link>
      {result.metadata && <><h2 className="font-semibold">Metadata on-chain đã đối chiếu</h2><pre className="whitespace-pre-wrap break-all rounded bg-slate-100 p-3 text-sm dark:bg-slate-900">{JSON.stringify(result.metadata, null, 2)}</pre></>}
    </section>}
  </section>;
}
