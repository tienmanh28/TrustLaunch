# Project B Sepolia — read-only checkpoint

**Trạng thái:** Project A receipt/state và direct-link/F5 functional PASS theo user-reported browser observation; ảnh gốc A chưa đính kèm. Project B **chưa tạo, chưa ký**. Read-only simulation B PASS tại block `11794084`; phải refresh ngay trước bất kỳ bước ký nào.

**Browser confirmation checkpoint:** người dùng gửi bốn ảnh của cùng confirmation dialog trước khi bấm OK. Các phần cuộn của ảnh khớp chain/creator/Registry/token/ID/reviewer/goal/funding deadline/review/retry, hai allocation/deadline/criteria/hash, metadata URI/hash và transaction value 0 trong bảng dưới. Title/description không hiện riêng trong dialog nhưng metadata hash do form dựng từ hai trường và criteria khớp canonical JSON B, đồng thời public IPFS exact bytes/hash PASS. Người dùng xác nhận chưa bấm OK/chưa ký ở thời điểm gửi ảnh.

**Refresh ngay trước human-signing checkpoint:** read-only block `11794157` vẫn có Registry count 1 với A; B UnknownProject, simulation trả cùng ID/escrow dự kiến. Creator balance `50,073,392,826,951,031 wei`; gas estimate `2,131,397`, gas price `1,050,954,077 wei`, conservative max cost `5,824,002,845,541,818 wei`; value 0. Hai public gateway tiếp tục trả B 293 bytes và đúng Keccak. Các số này có thể thay đổi khi người dùng ký; ví và gateway phải kiểm tra lại chain/account/simulation trước write.

**Advanced gas checkpoint mới:** MetaMask Market báo gas limit `2,279,440`, max fee `2.925546315 gwei`, priority `1.5 gwei`. Refresh B ở block `11794299` vẫn PASS với estimate `2,131,397`, balance `0.050073392826951031 ETH`, nonce pending 18; base fee block sau đó `1.059383247 gwei`. Fee caps đủ cho base+priority hiện tại và max reserve `0.0066686072922636 ETH` nằm dưới balance. Tuy nhiên gas limit chỉ hơn direct estimate 6,95%; A qua cùng ví dùng thêm 72.508 gas so với direct estimate A, khiến biên dự phóng B còn khoảng 3,43%. **Signing gate với preset nguyên trạng: FAIL theo buffer 30% của preflight.** Đề xuất giữ fee caps và tăng gas limit thành `2,770,817` (130% estimate), max reserve `0.008106153463889355 ETH`; kiểm tra lại màn ví trước khi ký. Không broadcast tự động.

**Final wallet gas recheck:** người dùng gửi ảnh Advanced sau chỉnh: limit `2,770,817`, max fee `2.925546315 gwei`, priority `1.5 gwei`. MetaMask Sepolia/creator/Registry; quote tổng dao động `18,48–18,95 USD`, gồm `4,39–4,49 USD` cho tùy chọn bảo vệ. Tooltip ví ghi nếu execution khác preview thì giao dịch không thực hiện và chỉ trả phí mạng; đây là thông tin UI của ví, không phải bảo đảm bởi protocol. Read-only refresh block `11794347` vẫn count 1/B chưa tồn tại, simulation đúng ID/escrow, gas estimate `2,131,397`, balance `0.050073392826951031 ETH`, pending nonce 18, base fee `1.092361259 gwei`. Max fee cao hơn base+priority (`2.592361259 gwei`); max gas reserve `0.008106153463889355 ETH` dưới balance. **Human-signing checkpoint PASS tại snapshot này**, chỉ user ký một create B; sau hash phải xác minh receipt/event/Registry/escrow/metadata/state trước bước khác.

| Trường | Giá trị đề xuất/đã mô phỏng |
| --- | --- |
| Chain / Registry | Sepolia `11155111` / `0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e` |
| Creator / reviewer | `0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce` / `0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69` |
| Funding token | MockUSDC `0xB6e887c91aEE5bF543545ccdF2Df717844ECd609`, 6 decimals |
| Slug / ID | `phase2-sepolia-b` / `0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435` |
| Goal / deadline | 1.000 mUSDC (`1,000,000,000` raw) / `1791244800` (2026-10-06 00:00 UTC) |
| Review / retry | `172800` / `259200` seconds |
| Milestone 1 | 300 mUSDC; deadline `1792454400` (2026-10-20 00:00 UTC); criteria `Publish the Phase 2 project B milestone 1 report`; hash `0xff1884b7b042f3e9483abe9068683ad2924a50825a246101b13f20fa226fee4b` |
| Milestone 2 | 700 mUSDC; deadline `1793664000` (2026-11-03 00:00 UTC); criteria `Publish the Phase 2 project B milestone 2 report`; hash `0x6692ea6b779d23f79c6fea6304f9345a8bbef4de308260f5cbc8f3d08532e9d2` |
| Metadata | Canonical `project-b-v1.json`, 293 bytes; URI `ipfs://bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri`; Keccak `0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd` |
| Transaction | Một `createProject` qua ví creator; value `0 ETH`; simulated escrow `0x4358D56F29aEDb5Ddb630669D830594E16d54F51` |

Preflight xác nhận Registry count 1 và `projectIdAt(0)` là A, token/code/decimals đúng, ID B khác A và `getProject(B)` trả UnknownProject. Metadata B exact bytes/hash qua public gateway PASS. `eth_call` simulation trả đúng ID và escrow; gas estimate `2,131,397`, gas price `1,077,476,043 wei`, creator balance `50,073,392,826,951,031 wei`, conservative max cost `5,970,977,874,074,262 wei` ở snapshot trên. Các số gas, balance, count và deadline là snapshot, không phải bảo đảm ở thời điểm ký.

Frontend confirmation hiện có chain/account/Registry/token/ID, reviewer, goal, deadlines, review/retry, từng allocation/criteria/hash, URI/hash và value 0. Form điền tay, nên trước chữ ký phải so đúng canonical metadata B; app fetch exact bytes/hash, simulate lại và đọc lại chain/account trên **cùng selected provider** ngay trước write. Dừng nếu khác một trường, nếu B đã tồn tại, hoặc nếu chưa rõ trạng thái transaction. Không broadcast tự động.
