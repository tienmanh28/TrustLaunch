/**
 * Public, retained Sepolia ERC20 Approval, recorded 2026-09-28; NOT a live read.
 * Exact sources at TrustLaunch checkpoint 4f0a14a7d961120d30be4e2c6409a91162787d57:
 * docs/evidence/phase2-sepolia-b/approve-transaction-2026-09-28.json
 * SHA256 1ce6760846081775eb9486b5aa6b76b8cd17668a4b164ec0aa09160f33936271
 * docs/evidence/phase2-sepolia-b/approve-receipt-2026-09-28.json
 * SHA256 511c873147f7666d7f390cb33d5d77e197259649d80a3c622afe4cadaeae0081
 * https://sepolia.etherscan.io/tx/0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43
 * No fields were filled in; in particular there is NO block base fee or return data.
 * Negative/reverted test variants are deliberately hypothetical, not extra chain records.
 *
 * Independent reproduction, offline 2026-11-12:
 * Python 3.14.4; Foundry cast 1.7.1 (4072e48705af9d93e3c0f6e29e93b5e9a40caed8).
 * Python minimal RLP of the EXISTING signed fields + Rust Keccak/Alloy decode;
 * never signs anything, never imports keys, never uses RPC. Expected values below
 * are fixed literals, not computed by the tested module or at test runtime.
 * ABI sources: https://eips.ethereum.org/EIPS/eip-20
 * https://docs.soliditylang.org/en/latest/abi-spec.html#examples (baz(69,true)).
 * cast calldata 'transfer(address,uint256)' 0x1111111111111111111111111111111111111111 1000000000000000000
 * cast calldata 'approve(address,uint256)' 0x4358d56f29aedb5ddb630669d830594e16d54f51 1000000000
 * cast calldata 'baz(uint32,bool)' 69 true
 * Receipt fee and cap are ordinary independent Python integer multiplication.
 * Fee-vector reproduction (Wei integers, standalone Python; not imported by tests):
 * base, tip_cap, limit, used = 30_000_000_000, 2_000_000_000, 100_000, 42_000
 * for cap in [50_000_000_000, 31_000_000_000]:
 *     tip = min(tip_cap, cap - base)
 *     print(tip, base + tip, used * (base + tip), limit * cap, used * base, used * tip)
 * # (2000000000, 32000000000, 1344000000000000, 5000000000000000, 1260000000000000, 84000000000000)
 * # (1000000000, 31000000000, 1302000000000000, 3100000000000000, 1260000000000000, 42000000000000)
 * # EIP-1559 reference denominator=8, elasticity=2, parent base=1_000_000_000:
 * # gas target=15_000_000; parent usage target/full/empty/target+1 gives
 * # next base fees 1000000000 / 1125000000 / 875000000 / 1000000008.
 * # This is ordinary post-London arithmetic; no fork transition or live base fee.
 * Reproduce raw/hash from repository root with the following reference Python:
 *
 * import json,hashlib,subprocess
 * from pathlib import Path
 * root=Path.cwd()
 * tp=root/'docs/evidence/phase2-sepolia-b/approve-transaction-2026-09-28.json'
 * rp=root/'docs/evidence/phase2-sepolia-b/approve-receipt-2026-09-28.json'
 * tx=json.loads(tp.read_text()); receipt=json.loads(rp.read_text())
 * def blob(n):
 *  n=int(n,0) if isinstance(n,str) else n
 *  return n.to_bytes((n.bit_length()+7)//8,'big')
 * def rlp(x):
 *  if isinstance(x,list):
 *   data=b''.join(rlp(v) for v in x); offset=192
 *  else:
 *   data=x; offset=128
 *   if len(data)==1 and data[0]<128: return data
 *  if len(data)<=55: return bytes([offset+len(data)])+data
 *  size=blob(len(data)); return bytes([offset+55+len(size)])+size+data
 * def run(*args): return subprocess.check_output(args,text=True).strip()
 * fields=[blob(tx[k]) for k in ['chainId','nonce','maxPriorityFeePerGas','maxFeePerGas','gas']]
 * fields += [bytes.fromhex(tx['to'][2:]),blob(tx['value']),bytes.fromhex(tx['input'][2:]),[]]
 * fields += [blob(tx[k]) for k in ['yParity','r','s']]
 * raw='0x02'+rlp(fields).hex()
 * assert run('cast','keccak',raw)==tx['hash']==receipt['transactionHash']
 * decoded=json.loads(run('cast','decode-transaction',raw)); decoded=json.loads(decoded) if isinstance(decoded,str) else decoded
 * assert decoded['hash']==tx['hash'] and decoded['signer'].lower()==tx['from'].lower()
 * print(raw, tx["hash"])
 */
export const PUBLIC_APPROVAL_TRANSACTION = {
  "type": "0x2",
  "chainId": "0xaa36a7",
  "nonce": "0x8",
  "gas": "0x110b0",
  "maxFeePerGas": "0xaf67ad60",
  "maxPriorityFeePerGas": "0x59682f00",
  "to": "0xb6e887c91aee5bf543545ccdf2df717844ecd609",
  "value": "0x0",
  "accessList": [],
  "input": "0x095ea7b30000000000000000000000004358d56f29aedb5ddb630669d830594e16d54f51000000000000000000000000000000000000000000000000000000003b9aca00",
  "r": "0x796c0840f7fa992ac10fe769acad8bff36045841312b4567345ee0a78e710c23",
  "s": "0x4aeab573bc7eac6257c62c415beabcbd3b5dbbcc64b7e6b79d01980c4bff6e4b",
  "yParity": "0x1",
  "v": "0x1",
  "hash": "0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43",
  "blockHash": "0x6e1a5def64a4a39a2d60f75830de4267e89befa684ac7fe7d35a71396daa0863",
  "blockNumber": "0xb3fc98",
  "transactionIndex": "0x8",
  "from": "0xa52992d10d8e9a6bb0689109e953f0bab98cbf69",
  "gasPrice": "0x91eed0eb",
  "blockTimestamp": "0x6ab976ec"
} as const;

export const PUBLIC_APPROVAL_RECEIPT = {
  "status": "0x1",
  "cumulativeGasUsed": "0x131bd0",
  "logs": [
    {
      "address": "0xb6e887c91aee5bf543545ccdf2df717844ecd609",
      "topics": [
        "0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925",
        "0x000000000000000000000000a52992d10d8e9a6bb0689109e953f0bab98cbf69",
        "0x0000000000000000000000004358d56f29aedb5ddb630669d830594e16d54f51"
      ],
      "data": "0x000000000000000000000000000000000000000000000000000000003b9aca00",
      "blockHash": "0x6e1a5def64a4a39a2d60f75830de4267e89befa684ac7fe7d35a71396daa0863",
      "blockNumber": "0xb3fc98",
      "blockTimestamp": "0x6ab976ec",
      "transactionHash": "0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43",
      "transactionIndex": "0x8",
      "logIndex": "0x29",
      "removed": false
    }
  ],
  "logsBloom": "0x00000000000000000000000000020000000000000000000000000000000000000000000002000000000000000000000000000000000000000000000000200000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000080000000000000000000000000000000000008000000000000000000000000000020000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000800000000000000010000000000000000000000000000000000000200000000000000000000000",
  "type": "0x2",
  "transactionHash": "0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43",
  "transactionIndex": "0x8",
  "blockHash": "0x6e1a5def64a4a39a2d60f75830de4267e89befa684ac7fe7d35a71396daa0863",
  "blockNumber": "0xb3fc98",
  "gasUsed": "0xb44d",
  "effectiveGasPrice": "0x91eed0eb",
  "from": "0xa52992d10d8e9a6bb0689109e953f0bab98cbf69",
  "to": "0xb6e887c91aee5bf543545ccdf2df717844ecd609",
  "contractAddress": null
} as const;

export const PUBLIC_APPROVAL_SIGNED = "0x02f8b383aa36a7088459682f0084af67ad60830110b094b6e887c91aee5bf543545ccdf2df717844ecd60980b844095ea7b30000000000000000000000004358d56f29aedb5ddb630669d830594e16d54f51000000000000000000000000000000000000000000000000000000003b9aca00c001a0796c0840f7fa992ac10fe769acad8bff36045841312b4567345ee0a78e710c23a04aeab573bc7eac6257c62c415beabcbd3b5dbbcc64b7e6b79d01980c4bff6e4b";
export const APPROVAL_REFERENCE = {hash: "0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43", nonce: 8n, chainId: 11155111n, gasLimit: 69808n,
  gasUsed: 46157n, effectiveGasPrice: 2448347371n, actualExecutionGasFee: 113008369603247n, maximumExecutionGasBudget: 205431498420736n} as const;
export const TRANSFER_CALLDATA = "0xa9059cbb00000000000000000000000011111111111111111111111111111111111111110000000000000000000000000000000000000000000000000de0b6b3a7640000";
export const BAZ_CALLDATA = "0xcdcd77c000000000000000000000000000000000000000000000000000000000000000450000000000000000000000000000000000000000000000000000000000000001";
