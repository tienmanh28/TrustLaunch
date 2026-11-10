/** CredentialNFT demo mint for project D2: one issue() call. Pure checks shared by the local server, page and tests. */
import {encodeFunctionData, getAddress, parseAbi, type Address, type Hex} from 'viem';
import {CHAIN_HEX, CHAIN_ID, DEPLOYER} from './credentialDeploy';

export const ISSUE_ORIGIN = 'http://127.0.0.1:4339', ISSUE_HOST = '127.0.0.1:4339';
export const CREDENTIAL_NFT: Address = getAddress('0xF4AC81A27e1112130D11d332b80D065742deC9a5');
export const CREDENTIAL_CODE_KECCAK: Hex = '0x443bda88bc53f4736e10a3272976a33e2b1e604aa2122aae99bb6d67473876a6';
export const D2_PROJECT_ID: Hex = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
export const D2_ESCROW: Address = getAddress('0xbAbc80760486Bd170580Cedb21E36883d338ee43');
export const D2_CREATOR: Address = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce');
export const D2_TOKEN_ID = 73002107174169453473529278073254802841711812705507562918153895292408102874636n;
export const ISSUE_GAS_LIMIT = 873238n; // ceil(eth_estimateGas 727,698 x 1.2)
export const SIGNER: Address = DEPLOYER; // D only pays gas; the credential always goes to D2's creator
export const credentialAbi = parseAbi([
  'function issue(bytes32 projectId) returns (uint256)', 'function isIssued(bytes32 projectId) view returns (bool)',
  'function tokenIdFor(bytes32 projectId) view returns (uint256)', 'function ownerOf(uint256 tokenId) view returns (address)',
  'function locked(uint256 tokenId) view returns (bool)', 'function coordinator() view returns (address)', 'function registry() view returns (address)',
]);
export const ISSUE_CALLDATA: Hex = encodeFunctionData({abi: credentialAbi, functionName: 'issue', args: [D2_PROJECT_ID]});

export type IssueTransaction = {type: '0x2'; chainId: typeof CHAIN_HEX; from: Address; to: Address; nonce: Hex; gas: Hex; maxFeePerGas: Hex; maxPriorityFeePerGas: Hex; value: '0x0'; data: Hex};
const hex = (n: bigint) => `0x${n.toString(16)}` as Hex;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Fresh signer nonce: latest must equal pending on every RPC (nothing in flight), and all RPCs must agree. */
export function freshSignerNonce(observations: {rpc: string; latest: number; pending: number}[]) {
  const n = observations[0]?.latest;
  for (const o of observations) if (o.latest !== o.pending || o.latest !== n)
    throw Error(`${o.rpc}: signer nonce latest=${o.latest} pending=${o.pending} (first RPC ${n}); a transaction may be in flight. STOP and re-check.`);
  return n;
}

export function buildIssueTransaction(nonce: number, fees: {maxFeePerGas: bigint; maxPriorityFeePerGas: bigint}): IssueTransaction {
  return {type: '0x2', chainId: CHAIN_HEX, from: SIGNER, to: CREDENTIAL_NFT, nonce: hex(BigInt(nonce)), gas: hex(ISSUE_GAS_LIMIT),
    maxFeePerGas: hex(fees.maxFeePerGas), maxPriorityFeePerGas: hex(fees.maxPriorityFeePerGas), value: '0x0', data: ISSUE_CALLDATA};
}

export function issueBoundary(method: string, host: string | undefined, origin: string | undefined, path: string, contentType?: string) {
  const get = ['/', '/credential-issue-client.js', '/api/issue/tx', '/api/issue/status'], post = ['/api/issue/hash'];
  if (host !== ISSUE_HOST || origin !== undefined && origin !== ISSUE_ORIGIN) throw Error('Loopback host/origin required');
  if (method === 'GET' ? !get.includes(path) : method !== 'POST' || !post.includes(path) || origin !== ISSUE_ORIGIN || !/^application\/json(?:;.*)?$/.test(contentType ?? ''))
    throw Error('Route/method not allowed');
}

type Receipt = {status?: string; blockHash?: string; blockNumber?: string; transactionHash?: string; to?: string | null};
type Tx = {from?: string; to?: string | null; nonce?: string; gas?: string; value?: string; input?: string; chainId?: string};
/** Both RPCs must return the identical mined transaction, and it must be exactly the reviewed issue() call. */
export function verifyIssueReceipt(hash: Hex, sent: IssueTransaction, observations: {rpc: string; tx: Tx; receipt: Receipt}[]) {
  const [a] = observations;
  for (const o of observations) {
    const {tx, receipt: r} = o;
    if (!same(r.transactionHash, hash) || r.blockHash !== a.receipt.blockHash || r.status !== a.receipt.status) throw Error(`${o.rpc}: receipt disagrees across RPCs; STOP`);
    if (!same(tx.from, SIGNER) || !same(tx.to, CREDENTIAL_NFT) || !same(tx.input, ISSUE_CALLDATA) || tx.nonce !== a.tx.nonce || BigInt(tx.gas ?? 0) !== ISSUE_GAS_LIMIT
      || BigInt(tx.value ?? -1) !== 0n || BigInt(tx.chainId ?? 0) !== BigInt(CHAIN_ID)) throw Error(`${o.rpc}: mined transaction differs from the reviewed issue() call; STOP`);
  }
  const nonce = Number(BigInt(a.tx.nonce!));
  return {status: a.receipt.status === '0x1' ? 'SUCCESS' as const : 'REVERTED' as const, nonce, nonceMatches: nonce === Number(BigInt(sent.nonce)),
    blockNumber: BigInt(a.receipt.blockNumber!), blockHash: a.receipt.blockHash as Hex};
}

/** Post-mint reads on every RPC: the token belongs to D2's creator (not the signer) and is locked. */
export function verifyMinted(reads: {rpc: string; owner: string; locked: boolean; issued: boolean}[]) {
  for (const r of reads) if (!same(r.owner, D2_CREATOR) || r.locked !== true || r.issued !== true)
    throw Error(`${r.rpc}: ownerOf=${r.owner} locked=${r.locked} isIssued=${r.issued}; expected ${D2_CREATOR}, true, true. STOP`);
  return true;
}
