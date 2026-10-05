# Phase 3 Sepolia — Gate 2 deployment

Ngày 2026-10-06, Asia/Saigon. **GATE 2 = PASS; STOP sau wiring verification.**

User explicitly approved exactly one ReviewCoordinator deployment on Ethereum Sepolia, chain 11155111, from 0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce, constructor Registry 0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e, value 0 ETH.

Transaction: `0xe183954520614ebcea9a29327cc2c0869e1de4835742fd5c04a61255c36be4dd`. Receipt status 1, block 11850586, gasUsed 5293499, effectiveGasPrice 1055507121 wei. Actual input matches prepared unsigned deployment byte-for-byte. Deployer nonce 26 → 27; exactly one public transaction sent.

Canonical Sepolia MockUSDC: `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`.

ReviewCoordinator: `0x3af777bfc0679574ce946be46b2a2b4464cee2bf`. ReviewerStaking: `0x6308117261a2c2fe9229d5203a186a8dd1f70926`, read from authoritative Coordinator.staking(), not a nonce prediction. Coordinator → Registry, Coordinator → ReviewerStaking, ReviewerStaking → Coordinator, and both token bindings → approved MockUSDC verified. All economic constants, policyHash, runtime bytecode and immutable slots match local artifacts. Initial ledgers and both token custody balances are zero.

Registry project count 3 → 3; existing A/B/C records/reviewers/states unchanged. Wallet token balances, faucet counters and totalSupply unchanged. No Registry/MockUSDC/Coordinator/Staking logs between fresh prebroadcast baseline and postdeployment snapshot; deployment receipt logs empty. No Project D/E creation, faucet, token movement, staking or enrollment occurred in this execution. Frontend config and environment hashes unchanged.

Evidence: [receipt](./evidence/phase3-sepolia/gate2/deployment-receipt.json), [transaction](./evidence/phase3-sepolia/gate2/deployment-transaction.json), [verification](./evidence/phase3-sepolia/gate2/postdeployment-verification.json), [execution status](./evidence/phase3-sepolia/gate2/execution-status.json). Readback pinned at block 11850588. Explorer source verification NOT RUN.

**STOP — Gate 3 NOT STARTED. No additional Sepolia transactions. PHASE 3 SEPOLIA ACCEPTANCE = IN PROGRESS; PHASE 3 = IN PROGRESS.**
