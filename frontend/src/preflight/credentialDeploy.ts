/** CredentialNFT one-transaction deploy: pure checks shared by the local server, its page and tests. No signing here. */
import {getAddress, getContractAddress, keccak256, type Address, type Hex} from 'viem';

export const ORIGIN = 'http://127.0.0.1:4338', HOST = '127.0.0.1:4338';
export const CHAIN_ID = 11155111, CHAIN_HEX = '0xaa36a7';
export const DEPLOYER: Address = getAddress('0x778e766f6A761914e1B5363108F4F2a3F732F008');
export const EXPECTED_NONCE = 14;
export const GAS_LIMIT = 14362506n; // ceil(eth_estimateGas 11,968,755 x 1.2); forge/anvil local gas is NOT representative
export const INITCODE_KECCAK: Hex = '0x37dade229a451d8ba6fe7f6f4e035fced81858abd2fe8a2bb9a75623705b3e73';
export const COORDINATOR: Address = getAddress('0x7526bDd1F33f98fb30FA60eaeA404A2023713555');
export const REGISTRY: Address = getAddress('0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547');
export const PREDICTED_ADDRESS: Address = getContractAddress({from: DEPLOYER, nonce: BigInt(EXPECTED_NONCE)});

export type DeployTransaction = {type: '0x2'; chainId: typeof CHAIN_HEX; from: Address; nonce: Hex; gas: Hex; maxFeePerGas: Hex; maxPriorityFeePerGas: Hex; value: '0x0'; data: Hex};
const hex = (n: bigint) => `0x${n.toString(16)}` as Hex;
const same = (a?: string | null, b?: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const sameOrBothEmpty = (a?: string | null, b?: string | null) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase(); // null contractAddress on revert

export function verifyInitcode(raw: string): Hex {
  const data = raw.trim();
  if (!/^0x[0-9a-fA-F]+$/.test(data) || data.length % 2) throw Error('initcode.hex is not even-length 0x hex; STOP');
  const actual = keccak256(data as Hex);
  if (actual !== INITCODE_KECCAK) throw Error(`initcode keccak ${actual} != reviewed ${INITCODE_KECCAK}; STOP`);
  return data as Hex;
}

/** Every RPC must report the reviewed nonce for both latest and pending; otherwise another transaction used this wallet. */
export function requireReviewedNonce(observations: {rpc: string; latest: number; pending: number}[]) {
  for (const o of observations) if (o.latest !== EXPECTED_NONCE || o.pending !== EXPECTED_NONCE)
    throw Error(`${o.rpc}: deployer nonce latest=${o.latest} pending=${o.pending}, expected ${EXPECTED_NONCE}. Something else used this wallet; re-check before proceeding.`);
}

/** Same rule as Phase 5 observeFees: one common block, identical base fee, maxFee = 2 x base + max(priority). */
export function deployFees(observations: {rpc: string; blockHash: string; baseFeeWei: bigint; priorityWei: bigint}[]) {
  if (observations.length < 2 || observations.some(o => o.blockHash !== observations[0].blockHash)) throw Error('RPCs disagree on the observed block; STOP');
  if (observations.some(o => o.baseFeeWei !== observations[0].baseFeeWei)) throw Error('RPCs disagree on base fee; STOP');
  const priority = observations.reduce((m, o) => o.priorityWei > m ? o.priorityWei : m, 0n);
  return {baseFeeWei: observations[0].baseFeeWei, maxPriorityFeePerGas: priority, maxFeePerGas: 2n * observations[0].baseFeeWei + priority};
}

export function buildDeployTransaction(data: Hex, fees: {maxFeePerGas: bigint; maxPriorityFeePerGas: bigint}): DeployTransaction {
  return {type: '0x2', chainId: CHAIN_HEX, from: DEPLOYER, nonce: hex(BigInt(EXPECTED_NONCE)), gas: hex(GAS_LIMIT),
    maxFeePerGas: hex(fees.maxFeePerGas), maxPriorityFeePerGas: hex(fees.maxPriorityFeePerGas), value: '0x0', data};
}

/** Only MetaMask's own EIP-6963 announcement is accepted; window.ethereum and every other wallet (e.g. xyz.tempo) are ignored. */
export function isMetaMaskAnnouncement(detail: unknown): detail is {info: {rdns: 'io.metamask'}; provider: {isMetaMask: true; request: (a: {method: string; params?: unknown[]}) => Promise<unknown>}} {
  const d = detail as {info?: {rdns?: unknown}; provider?: {isMetaMask?: unknown; request?: unknown}} | undefined;
  return d?.info?.rdns === 'io.metamask' && d.provider?.isMetaMask === true && typeof d.provider.request === 'function';
}

/** Loopback-only routes, exact Host/Origin, JSON POSTs only; anything else is refused. */
export function boundary(method: string, host: string | undefined, origin: string | undefined, path: string, contentType?: string) {
  const get = ['/', '/credential-deploy-client.js', '/api/deploy/tx', '/api/deploy/status'], post = ['/api/deploy/hash'];
  if (host !== HOST || origin !== undefined && origin !== ORIGIN) throw Error('Loopback host/origin required');
  if (method === 'GET' ? !get.includes(path) : method !== 'POST' || !post.includes(path) || origin !== ORIGIN || !/^application\/json(?:;.*)?$/.test(contentType ?? ''))
    throw Error('Route/method not allowed');
}

type Receipt = {status?: string; blockHash?: string; blockNumber?: string; contractAddress?: string | null; from?: string; to?: string | null; transactionHash?: string};
type Tx = {from?: string; to?: string | null; nonce?: string; gas?: string; value?: string; input?: string; chainId?: string};
/** Both RPCs must return the identical mined transaction and receipt; the transaction must be exactly the reviewed one. */
export function verifyDeployReceipt(hash: Hex, sent: DeployTransaction, observations: {rpc: string; tx: Tx; receipt: Receipt}[]) {
  const [a] = observations;
  for (const o of observations) {
    const {tx, receipt: r} = o;
    if (!same(r.transactionHash, hash) || r.blockHash !== a.receipt.blockHash || !sameOrBothEmpty(r.contractAddress, a.receipt.contractAddress)) throw Error(`${o.rpc}: receipt disagrees across RPCs; STOP`);
    if (!same(tx.from, DEPLOYER) || tx.to || !same(tx.input, sent.data) || tx.nonce !== a.tx.nonce || BigInt(tx.gas ?? 0) !== GAS_LIMIT
      || BigInt(tx.value ?? -1) !== 0n || BigInt(tx.chainId ?? 0) !== BigInt(CHAIN_ID)) throw Error(`${o.rpc}: mined transaction differs from the reviewed one; STOP`);
  }
  // A wallet-chosen nonce is recorded, not hidden: the contract address then differs from the prediction.
  const nonce = Number(BigInt(a.tx.nonce!)), nonceMatches = nonce === EXPECTED_NONCE;
  if (a.receipt.status !== '0x1') return {status: 'REVERTED' as const, contractAddress: null, nonce, nonceMatches};
  const address = getAddress(a.receipt.contractAddress!);
  return {status: 'SUCCESS' as const, contractAddress: address, matchesPrediction: address === PREDICTED_ADDRESS, nonce, nonceMatches,
    blockNumber: BigInt(a.receipt.blockNumber!), blockHash: a.receipt.blockHash as Hex};
}
