# Project C post-transaction acceptance — 2026-10-05

**PHASE 2 = PASS. PROJECT C ACCEPTANCE = PASS. Transaction đã được user tự ký/gửi qua MetaMask và xác minh success on-chain. Phase 3 chưa bắt đầu.**

Gate composite Project C là gate cuối theo architecture reconciliation 04/10 và final acceptance checkpoint hiện hành. Không yêu cầu contribute/activate/submit/review/finalize/withdraw Project C để đóng Phase 2; không thực hiện các lifecycle actions đó.

## Transaction và authoritative identity

Full hash user cung cấp: `0x1be17b46b98350244d704f1976744e234ea1d1218b4068201e2d9173205a5dd8`. Tìm độc lập bằng Registry `ProjectCreated` với exact expected projectId/creator, khớp full hash và fragment `0x1be17...a5dd8`. Không đoán hash từ ảnh. Sepolia chain `11155111`, receipt `success`, block `11845451`, gas used `2204052`, effective gas price `2554864725` wei; actual fee `0.005631054706865700 ETH`. Sender `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`, value `0 wei`.

**Outer target discrepancy được điều tra và user chấp nhận rõ ràng:** outer transaction/receipt `to` là MetaMask DelegationManager `0xdb9b1e94b5b69df7e401ddbede43491141047db3`, không phải Registry. Decode `redeemDelegations(bytes[],bytes32[],bytes[])`: một single-call default mode, Creator self-delegation, packed inner target đúng Registry `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e`, inner value `0`, inner selector/function `createProject(input)` với toàn bộ canonical terms. Creator code tại receipt là `0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b` (delegation designation). [MetaMask official deployment addresses](https://github.com/MetaMask/delegation-framework/blob/main/documents/Deployments.md) và [DelegationManager v1.3.0 source](https://github.com/MetaMask/delegation-framework/blob/v1.3.0/src/DelegationManager.sol) hỗ trợ nhận diện wrapper. Event/readback chứng minh Registry thực thi call và lưu Creator đúng. Case B trước đây cũng có outer target này. Không đánh dấu literal `tx.to == Registry` PASS; user đã trả lời **“Chấp nhận inner Registry call đã xác minh”**, giải quyết acceptance semantics cho transaction này.

`ProjectCreated` phát từ Registry, log index `59`, cùng transaction/receipt/block:

- projectId `0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4` khớp deterministic Creator + slug `phase2-sepolia-c`.
- creator `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce`.
- **Actual escrow** `0xD586d3eE4DeC178798f142A7f902121E3a6A933e`, lấy từ mined event rồi đối chiếu Registry; tình cờ khớp simulation prediction nhưng không dùng prediction làm authority.
- slugHash `0x6761764bd022683f25ec6d8b4a2a2b1d70130465ab3b61a20cc3a2af0f5fcc0b`; event không emit plaintext slug/title, plaintext slug lấy từ decoded inner input, title từ canonical verified metadata.
- metadataHash `0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487`.
- metadataURI `ipfs://bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu`.

## Direct Registry/escrow và metadata

Readback ở receipt block `11845451` và fresh snapshot block `11845483` PASS: Registry record, reverse mapping, actual deployed escrow code, Creator/reviewer/token, goal raw `1000000`, funding deadline `1791763200`, review `172800`, retry `259200`. Milestone allocations `400000`/`600000`, deadlines `1792368000`/`1792972800`, criteria hashes đúng canonical.

Initial/current state `Funding=0`, milestone `Pending=0`, currentMilestoneId `0`, milestoneCount `2`; contributed/release/withdraw/refund accounting và escrow token balance đều `0`. Chưa có milestone evidence/review/retry/rejection. Registry discovery có 3 project A/B/C, gồm exact C ID.

Fresh public retrieval `https://gateway.pinata.cloud/ipfs/bafkreiesjmodcchopidpmpvnyljszzczmljilj7ioptjgo5d5lux4qt2qu` HTTP 200, **403 bytes**, exact byte-for-byte equality với `docs/metadata/phase2-sepolia/project-c-v1.json`, không newline, Keccak đúng canonical. Không repin hoặc sửa metadata.

## Actual production browser và user wallet

Independent Chromium tải assets từ **https://trustlaunch.pages.dev**, không local SPA, không injected/mock provider. PASS:

1. List `/sepolia/projects`, bấm `Refresh live Registry`, fresh RPC, 3 project, C xuất hiện và `Live from Sepolia`.
2. Click exact C ID từ live list: `Live from Sepolia · Registry verified`, đúng ID/Creator/actual escrow/metadata URI/hash; live Funding, `0 / 1 mUSDC`, review/retry đúng, title/criteria canonical và metadata hash verification UI PASS. Reviewer UI rút gọn address; kiểm tra full explorer href đúng reviewer.
3. Tab mới mở trực tiếp `/sepolia/projects/0x5ead486c337716875454c01ea54a38001972f35f3804636ea260ccb4c9e964d4`, HTTP 200 và live detail PASS.
4. Reload tương đương F5 trên direct route, HTTP 200, fresh Registry/escrow RPC và identity/state/metadata PASS.

48 read-only RPC requests; không page errors/failed requests/disallowed writes, transaction requests `0`. Browser guard chặn POST ngoài read-only RPC allowlist. Lần kiểm tra đầu thất bại do audit đòi full reviewer trong visible text, trong khi UI rút gọn; sửa assertion đọc full explorer href rồi toàn bộ run PASS. Không sửa/deploy product để vượt check.

Wallet evidence **user-reported**, không phải agent nhìn thấy MetaMask: user xác nhận **“Đã reload: đúng Creator và Sepolia 11155111”** sau câu hỏi chỉ rõ direct-link/reload/account. Independent Chromium không wallet; hai evidence sources được ghi riêng. Không claim provider state từ browser headless.

## Evidence và validation

- [Preparation/checkpoint cập nhật](./evidence/phase2-project-c/preparation-2026-10-05.json).
- [Receipt, event, full calldata decode, exact-block/current readback, public metadata, wallet và acceptance resolution](./evidence/phase2-project-c/post-transaction-2026-10-05.json).
- [Actual production browser evidence](./evidence/phase2-project-c/browser-production-2026-10-05.json).
- Screenshots: [live list](./evidence/phase2-project-c/production-list-2026-10-05.png), [detail](./evidence/phase2-project-c/production-detail-2026-10-05.png), [direct-route reload](./evidence/phase2-project-c/production-reload-2026-10-05.png).
- Read-only verifier `frontend/scripts/verify-project-c-sepolia.ts`; production browser audit `frontend/scripts/browser-project-c-acceptance.cjs`. Targeted TypeScript, browser syntax và diff whitespace checks PASS. Đây là evidence/tooling/docs update; không thay contract/frontend runtime.

Dates dùng 05/10/2026 Asia/Saigon; execution timestamps UTC lưu riêng, host/chain clocks có offset đã ghi từ preflight. `missingEvidence=[]`; toàn bộ Project C gate đủ. Các evidence lịch sử không bị viết lại thành PASS hồi tố. Không claim hosted continuous indexer hoặc tự bắt đầu Phase 3.
