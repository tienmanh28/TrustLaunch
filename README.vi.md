# TrustLaunch

[English](./README.md) | Tiếng Việt

**Verifiable Milestone Funding & Research Launchpad — Nền tảng tài trợ dự án và nghiên cứu theo milestone có thể kiểm chứng**

TrustLaunch là dự án học tập và portfolio nghiên cứu cách milestone escrow có thể làm cho hoạt động tài trợ dự án/nghiên cứu minh bạch hơn. Contributor không nên phải giải ngân toàn bộ ngân sách trước khi công việc đã cam kết được review; creator cần có các giai đoạn bàn giao rõ ràng; và mọi chuyển đổi trạng thái ảnh hưởng đến settlement cuối cùng nên có thể được kiểm tra trên mạng EVM.

> **Cập nhật 24/12/2026 (v2):** contract v2 đã chạy trên Sepolia và dự án demo đã đi hết vòng đời tới Completed, bằng chữ ký MetaMask thật; ba ví demo thuộc về cùng một người. Muốn thử ngay, không cần ví: mở [trang bắt đầu](https://trustlaunch.pages.dev/) (dữ liệu mô phỏng). Địa chỉ, cách tự kiểm chứng và số test mới nằm ở [README tiếng Anh](./README.md) và [PROJECT_STATUS](./PROJECT_STATUS.md). Testnet, token thử, chưa audit. Phần dưới đây viết trước v2, giữ làm lịch sử.

> **Trạng thái 12/11/2026:** Phase 3 revised scope **DONE / PASS WITH DOCUMENTED DEVIATION**; original scope **PARTIAL**, G1/G7 vẫn **BLOCKED** và ngoài portfolio scope. Phase 4 **PARTIAL**, seal 94/33 finalized records, Primary-overturn đã SubmitEvidence thành công nhưng scenario chưa hoàn tất; bốn policy deviations giữ nguyên. Phase 5 sandbox được Owner nhận với **17 VERIFIED transactions + 1 OWNER-APPROVED SKIP**. Phase 6 **IN PROGRESS**: CredentialNFT v1 contract/deploy/mint và Hash Lab engineering/merge đã hoàn thành phần kỹ thuật; năm lab còn lại (cập nhật 13/11/2026) đã triển khai, kiểm chứng local và **GitHub CI** trên branch chưa merge `feature/phase6-labs`, chưa publish, chờ Owner nghiệm thu ([gói nghiệm thu](./docs/phase6-owner-review-2026-11-13/P6_FINAL_ACCEPTANCE_PACKAGE.vi.md)). Xem [trạng thái](./PROJECT_STATUS.md), [đối chiếu evidence](./docs/STATUS_RECONCILIATION_2026-11-12.vi.md) và [ma trận Phase 6](./docs/PHASE6_ACCEPTANCE_MATRIX.vi.md), với tiêu chí MVP mới vẫn **PROPOSED**. Các đoạn có ngày và mô tả kế hoạch bên dưới được giữ nguyên như bối cảnh lịch sử; không dùng chúng thay cho trạng thái hiện hành.

> **Trạng thái 02/11/2026:** Phase 3 gốc **PARTIAL**; G1 provenance độc lập và G7 gốc **BLOCKED**; G2–G6 **PASS trong scope đã nhận**. Exact Preview V2 và các ngoại lệ được bind đã có **approval Owner cho phạm vi điều chỉnh**, không phải original full PASS. Xem [closure](./docs/PHASE3_CLOSURE_2026-11-02.vi.md), [evidence index](./docs/PHASE3_EVIDENCE_INDEX.json) và [portfolio scope](./docs/PORTFOLIO_RELEASE_V1_0_READINESS.vi.md). Phase 4 vẫn **PARTIAL**, checkpoint vận hành seal 90 có 32 giao dịch finalized; Primary-overturn SubmitEvidence còn chờ ở lần kiểm tra ghi nhận. [Candidate verifier offline](./docs/PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md) đã qua kiểm tra cô lập; không kích hoạt luồng ví Phase 4 hoặc thay LIVE acceptance. Không có production hoặc original full-acceptance claim.

> **Checkpoint lịch sử (2026-09-28):** Phase 1 **PASS / đã nghiệm thu** theo [báo cáo 11 tiêu chí](./docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md). Phase 2 **đang triển khai, chưa nghiệm thu**: Registry Sepolia và hai Project [A](./docs/PHASE2_PROJECT_A_SEPOLIA_RECEIPT_2026-09-27.vi.md)/[B](./docs/PHASE2_PROJECT_B_SEPOLIA_RECEIPT_2026-09-27.vi.md) có receipt/state PASS; browser Reload A/B functional PASS, hai metadata và hai report B public exact bytes/hash PASS. [Account mismatch](./docs/PHASE2_WALLET_ACCOUNT_MISMATCH_2026-09-28.vi.md) đã sửa/browser recheck PASS. [Faucet receipt](./docs/PHASE2_PROJECT_B_FAUCET_RECEIPT_2026-09-28.vi.md) on-chain/indexer PASS: reviewer nhận 1.000 mUSDC, escrow/allowance không đổi; browser Reload A/B sau faucet và [read-only Approve gate](./docs/PHASE2_PROJECT_B_APPROVE_SIGNING_GATE_2026-09-28.vi.md) nay PASS. [Approve receipt](./docs/PHASE2_PROJECT_B_APPROVE_RECEIPT_2026-09-28.vi.md) nay PASS cho đúng escrow B/1.000 mUSDC, token và accounting chưa chuyển. [Contribution B](./docs/PHASE2_PROJECT_B_CONTRIBUTE_UNPLANNED_RECEIPT_2026-09-28.vi.md) đã mined trước checkpoint ký dự kiến: escrow B nhận đúng 1.000 mUSDC, vẫn Funding; A on-chain không đổi, B browser và local indexer khớp. A browser Reload sau contribution đã khớp RPC; user đã xác nhận tự ký Contribute; [Activate read-only preflight](./docs/PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) PASS nhưng [Creator browser/final RPC gate](./docs/PHASE2_PROJECT_B_ACTIVATE_READ_ONLY_GATE_2026-09-28.vi.md) PASS, một Activate do user ký là bước kế; receipt/post-state còn chờ; financial E2E chưa hoàn tất. Hosted indexer và public financial E2E còn thiếu. Demo Mode vẫn xem được không cần ví. Phase 3–6 chưa triển khai.

## Vì sao có TrustLaunch?

Crowdfunding truyền thống có thể yêu cầu contributor tin rằng khoản thanh toán trước sẽ được sử dụng đúng cam kết. TrustLaunch đề xuất thu nhỏ phạm vi cần tin tưởng:

1. contributor cấp vốn cho escrow;
2. creator hoàn thành milestone đã thống nhất;
3. evidence được ghi nhận bằng commitment và review;
4. quyết định hợp lệ giải ngân phần vốn của milestone hoặc chuyển sang luồng refund/failure.

Blockchain được dự kiến sử dụng cho custody, accounting, authorization, hash và state transition. Mô tả dự án, hình ảnh, evidence file, search, notification và analytics vẫn nằm off-chain. Blockchain có thể chứng minh một key đã ký dữ liệu và contract đã thực thi; blockchain không thể chứng minh nghiên cứu là đúng hoặc công việc có chất lượng cao.

## Trạng thái repository

### Đã triển khai

- Frontend React 19, TypeScript, Vite 8 và Tailwind CSS 4;
- các trang responsive gồm home, explore, project detail, create, contributor dashboard, founder dashboard, activity và 404;
- UI component tái sử dụng, modal, toast, tab, filter, validation, loading, empty và error state;
- project và milestone workflow demo được lưu trong trình duyệt;
- code splitting theo route.
- Foundry workspace tự chứa với `MockUSDC` sáu decimals và `MilestoneEscrow`;
- unit, fuzz và stateful invariant tests cho accounting và liveness exit của Phase 1.
- Foundry deployment/export tooling đã được kiểm chứng bằng Anvil broadcast thật;
- Sepolia Mode riêng với injected wallet, kiểm tra mạng, contract reads, transaction simulation, receipt tracking, explorer link và toàn bộ Phase 1 write action;
- frontend risk tests cho sai mạng, từ chối ký, receipt reverted, thứ tự approve và fresh read sau reload.
- deployment preflight/smoke automation local và GitHub Actions CI cho frontend cùng contracts.
- `ProjectRegistry` Phase 2 đã deploy lên Sepolia, tạo escrow độc lập với ID xác định theo creator và slug, kèm Foundry tests; Project A và B đã tạo và xác minh on-chain.
- Phase 1 đã qua nghiệm thu Sepolia cho success/refund, kiểm tra runtime bytecode và trạng thái sau Reload; các ảnh UI trung gian lịch sử và source verification trên explorer vẫn là giới hạn của bằng chứng.
- Phase 2 có route `/sepolia/projects`, `/sepolia/projects/:projectId` và `/sepolia/create`, form tạo dự án, kiểm tra metadata hash, read model SQLite/API cùng RPC fallback; luồng hai dự án và replay đã kiểm chứng trên Anvil.

### Mock hoặc mô phỏng

Catalog đa dự án và dashboard hiện có vẫn thuộc Demo Mode. Trong các trang đó, những phần sau được mô phỏng:

- wallet connection, address, mạng Sepolia, ETH/Mock USDC balance;
- tạo project và deploy contract;
- ERC-20 approval và contribution;
- evidence submission, milestone voting, release, termination và refund;
- contract address, transaction hash, event, explorer link và transaction history.

### Phase 2 đã triển khai local, chưa nghiệm thu trên Sepolia

- `ProjectRegistry` deploy escrow độc lập; builder, ABI, form, receipt verification, danh sách và direct link đã được kiểm tra trên Anvil;
- metadata JSON có hash theo byte, local upload/readback cho Anvil và kiểm tra nội dung từ HTTPS/IPFS; hai file canonical Sepolia đã xác minh exact bytes/hash qua Pinata và Filebase với mapping A/B được xác nhận;
- indexer Bun/SQLite cho Registry và escrow events, replay, watch, API chỉ đọc và fallback sang Registry RPC; chưa có hosted Sepolia service;
- automated Anvil full-flow đã tạo hai dự án, hoàn tất project A và giữ project B độc lập; browser đã xác minh create/direct link/Reload cho một dự án local.

### Dự kiến

- xác minh browser direct link/Reload cho Project A, sau đó tạo Project B từ metadata đã xác minh, chạy hosted indexer và nghiệm thu public end-to-end;
- source verification trên explorer cho các contract Sepolia (runtime bytecode của Phase 1 đã được đối chiếu với artifact);
- reviewer/curator staking, review round, challenge và reputation;
- project-token vesting và governance giới hạn nếu có lý do phù hợp;
- evidence signature/attestation và credential có mục đích rõ ràng;
- account abstraction tùy chọn và công cụ giáo dục PoW/PoS.

Phase 1 có địa chỉ/giao dịch Sepolia thật và [manifest từ receipt](./contracts/deployments/sepolia/manifest.json). Phase 1 đã PASS theo phạm vi nghiệm thu của roadmap; điều đó không đồng nghĩa Phase 2 hay sản phẩm nhiều dự án đã chạy public. Xem [audit Phase 2](./docs/PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md) để phân biệt bằng chứng Anvil với các gate Sepolia còn mở.

## Cấu trúc repository

```text
TrustLaunch/
├── frontend/     # React/Vite browser demo cùng package và config riêng
├── contracts/    # Foundry workspace độc lập, Solidity source và tests
├── docs/         # Product specification, protocol design và roadmap
├── README.md     # Điểm bắt đầu chính của dự án
├── README.vi.md  # Điểm bắt đầu bằng tiếng Việt
└── .gitignore    # Quy tắc generated file dùng chung toàn repository
```

Indexer/API và script Phase 2 hiện nằm trong `frontend/src/indexer/` và `frontend/scripts/`; SQLite database là dữ liệu chạy local, không phải thư mục source riêng. Repository chưa có dịch vụ indexer được host công khai.

## Kiến trúc đề xuất

```mermaid
flowchart LR
    W[Wallet] --> UI[React application]
    UI --> RPC[EVM RPC]
    RPC --> ESC[MilestoneEscrow]
    ESC -- events --> IDX[Indexer]
    IDX --> UI
    UI --> STORE[Off-chain evidence storage]
    STORE -- URI/content --> UI
    UI -- evidence hash --> ESC
```

On-chain implementation đầu tiên sẽ cố ý giữ phạm vi nhỏ. Reviewer staking, governance, vesting, NFT và ERC-4337 là các phase sau, không phải điều kiện để bắt đầu.

## Khái niệm Milestone Escrow

```mermaid
stateDiagram-v2
    [*] --> Funding
    Funding --> Active
    Funding --> Refundable
    Active --> EvidenceSubmitted
    EvidenceSubmitted --> Approved
    EvidenceSubmitted --> Rejected
    Rejected --> Active: cho phép thử lại
    Rejected --> Refundable: thất bại cuối cùng
    Approved --> Released
    Released --> Completed: milestone cuối
```

Phase 1 dùng một designated reviewer bất biến và khác creator. Reviewer im lặng có đường timeout permissionless; contract transition—not UI controls—thực thi permission và accounting.

## Đề xuất Reviewer Staking

Reviewer staking là **application-level staking** trong tương lai, không phải Ethereum validator staking. Reviewer gửi principal, một phần principal bị lock trong khi review, và sự tham gia hợp lệ có thể nhận reward được hạch toán riêng. Reward nên đến từ milestone review fee rõ ràng, pre-funded pool, protocol fee hoặc phần stake đã bị slash sau finalization—not uncontrolled minting.

Ví dụ: stake 100 token và kiếm được 10 token nghĩa là 100 principal và 10 reward. Protocol không được âm thầm dùng principal của reviewer để trả reward liability.

## Mô hình Trust và Security

Contract Phase 1 dùng authorization rõ ràng, checks-effects-interactions, pull payment, accounting invariant, input triển khai có giới hạn và deadline cụ thể. Phase 1 không có administrator hoặc quyền emergency withdrawal.

Người dùng vẫn phải tin vào khả năng truy cập evidence, năng lực và tính độc lập của reviewer, supported token contract và wallet/RPC software. Staking, reputation và challenge có thể giảm một số rủi ro; chúng không loại bỏ human judgment hoặc rủi ro Sybil/collusion.

## Công nghệ

| Hiện tại | Dự kiến |
|---|---|
| React, TypeScript, Vite, Tailwind CSS | Public metadata pinning và hosted indexer |
| React Router; multi-project route trên Anvil | Hai dự án Registry trên Sepolia |
| React Context + `localStorage` trong Demo Mode | Public end-to-end Phase 2 |
| viem + EIP-1193; Bun/SQLite indexer local | Account abstraction experiment (Phase 6) |
| Solidity 0.8.30, Foundry, `ProjectRegistry` local | Reviewer mechanism (Phase 3–4) |

Solidity core hiện dùng Solidity 0.8.30 và Foundry. Workspace tự chứa và không yêu cầu Solidity library dependency bên ngoài.

Một số package được kế thừa từ template ban đầu nhưng không được application code sử dụng, gồm `@google/genai`, `express`, `dotenv` và `motion`.

## Chạy local

Yêu cầu: [Bun](https://bun.sh/) và trình duyệt hiện đại.

```bash
cd frontend
bun install
bun run dev
```

Mở `http://localhost:3000`.

Build và type-check:

```bash
bun run lint
bun run test
bun run build
bun run preview
```

`bun run lint` hiện chạy `tsc --noEmit`; ESLint chưa được cấu hình.

## Demo Mode và Sepolia Mode

- Toàn bộ catalog, dashboard và project page hiện có được gắn nhãn **Demo Mode** và dùng browser mock state.
- `/sepolia` được gắn nhãn **Sepolia Mode**. Trang này không tạo contract address hoặc transaction hash giả và dựng lại financial state từ RPC sau reload.
- Mỗi lần đọc trạng thái Sepolia dùng cùng một block. Nếu hết thời gian chờ receipt sau khi đã gửi giao dịch, UI giữ lại hash thật và báo chưa xác định kết quả; hãy kiểm tra explorer trước khi gửi lại.
- Phase 1 đã có deployment Sepolia trong `contracts/deployments/sepolia/manifest.json`. Để chạy frontend với deployment đó, đặt `VITE_SEPOLIA_MOCK_USDC_ADDRESS`, `VITE_SEPOLIA_ESCROW_ADDRESS` và `VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK` trong `frontend/.env.local`; `VITE_SEPOLIA_RPC_URL` là tùy chọn nếu chấp nhận public transport. Lịch sử event được đọc từng trang 2.000 block lùi về block triển khai; nếu truy vấn event lỗi, trạng thái tài chính vẫn xem được. Các route Registry Phase 2 cần manifest và cấu hình Registry riêng sau khi deploy thật.
- Không bao giờ đặt deployer private key trong biến `VITE_` hoặc file frontend.

Các role là bất biến: creator submit evidence và rút release đã credit; designated reviewer approve/reject; contributor fund và claim refund hợp lệ; activation, finalization và timeout processing là permissionless.

## Tests

Cài Foundry nếu máy chưa có:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

Chạy contract test suite:

```bash
cd contracts
forge build
forge test
```

Test suite gồm unit tests, fuzz case chạy 512 lần và stateful invariant tests. Xem [`contracts/README.md`](./contracts/README.md) để đọc luật Phase 1 đã chốt và lệnh kiểm thử.

Trước mọi Sepolia broadcast, `bun script/preflight-sepolia.ts` phải báo `ready`. Mọi thay đổi deployment cũng phải pass automated Anvil runner được mô tả trong contracts README.

## Tài liệu

- [Documentation index](./docs/README.md) — bản đồ các tài liệu thiết kế đang được duy trì.
- [Product specification](./docs/PRODUCT_SPEC.md) — user, problem, trạng thái module, phạm vi demo và lựa chọn thương mại.
- [Protocol design](./docs/PROTOCOL_DESIGN.md) — boundary, state machine, role, event, invariant, threat và trust assumption.
- [Roadmap](./docs/ROADMAP.md) — sáu phase triển khai với acceptance criteria.
- [Nghiệm thu Phase 1](./docs/PHASE1_ACCEPTANCE_2026-09-27.vi.md) — bằng chứng PASS theo từng tiêu chí; [Sepolia smoke test](./docs/SEPOLIA_SMOKE_TEST.md) ghi quy trình và giới hạn bằng chứng.
- [Audit Phase 2](./docs/PHASE2_ACCEPTANCE_AUDIT_2026-09-27.vi.md) — kết quả local và các gate public còn mở.
- [Thiết kế registry Phase 2](./docs/PHASE2_REGISTRY_DESIGN.md) — project ID, metadata commitment, discovery event và phần việc còn lại.
- [Mô hình bảo mật](./docs/SECURITY_MODEL.vi.md) — tài sản cần bảo vệ, các đường tấn công, kiểm soát hiện có, bằng chứng test và điều kiện trước tiền thật.

## Tóm tắt Roadmap

1. Minimal milestone escrow — **PASS / đã nghiệm thu**.
2. Multi-project registry và event-driven application — **đang triển khai, chưa nghiệm thu**.
3. Reviewer registry, review và bounded staking — **chưa triển khai**.
4. Challenge, objective slashing và reputation — **chưa triển khai**.
5. Project-token vesting tùy chọn và governance giới hạn — **chưa triển khai**.
6. Credential, account-abstraction experiment và research tools — **chưa triển khai**.

## Mô tả CV / Portfolio

### Mô tả đúng với hiện trạng

> Xây dựng prototype responsive bằng React và TypeScript cho nền tảng tài trợ nghiên cứu theo milestone, đồng thời triển khai Solidity escrow core được kiểm thử bằng Foundry với actual-received ERC-20 accounting, milestone rule bất biến, designated-reviewer decision, permissionless timeout exit, pull-based release/refund, fuzz test và stateful accounting invariant.

### Mô tả mục tiêu sau khi hoàn thành roadmap

> Xây dựng và kiểm thử EVM-based milestone funding protocol với ERC-20 escrow, verifiable evidence commitment, event-indexed React workflow, reviewer staking/challenge có trách nhiệm, pull-based release/refund, token vesting và on-chain credential tùy chọn, được bảo vệ bằng fuzz và invariant testing.

Không được sử dụng mô tả mục tiêu trước khi các chức năng đó thực sự được triển khai và có thể demo.

## Phạm vi

TrustLaunch hiện là dự án học tập và portfolio, chưa phải financial software đã được audit. Không sử dụng demo hiện tại với tài sản thật.
