# TrustLaunch

[English](./README.md) | Tiếng Việt

**Verifiable Milestone Funding & Research Launchpad — Nền tảng tài trợ dự án và nghiên cứu theo milestone có thể kiểm chứng**

TrustLaunch là dự án học tập và portfolio nghiên cứu cách milestone escrow có thể làm cho hoạt động tài trợ dự án/nghiên cứu minh bạch hơn. Contributor không nên phải giải ngân toàn bộ ngân sách trước khi công việc đã cam kết được review; creator cần có các giai đoạn bàn giao rõ ràng; và mọi chuyển đổi trạng thái ảnh hưởng đến settlement cuối cùng nên có thể được kiểm tra trên mạng EVM.

> **Trạng thái hiện tại:** Demo Mode vẫn xem được không cần ví. Phase 1 contracts và Sepolia Mode riêng dùng viem đã được triển khai local. Trên Sepolia, nhánh thành công đã đi qua hai milestone với 12 receipt được kiểm tra; escrow riêng cho nhánh hoàn tiền đã nhận 100/1.000 mUSDC, mở refund sau deadline và trả lại đủ 100 mUSDC. Một phép gọi chỉ-đọc từ cùng contributor đã xác nhận claim lần hai bị từ chối. Bằng chứng tải lại trang sau claim và một số kiểm tra trình duyệt khác vẫn thiếu, nên Phase 1 chưa hoàn thành. Registry/factory Phase 2 mới được kiểm thử local và chưa deploy.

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
- `ProjectRegistry` Phase 2 chạy local, tạo escrow độc lập với ID xác định theo creator và slug, kèm Foundry tests.

### Mock hoặc mô phỏng

Catalog đa dự án và dashboard hiện có vẫn thuộc Demo Mode. Trong các trang đó, những phần sau được mô phỏng:

- wallet connection, address, mạng Sepolia, ETH/Mock USDC balance;
- tạo project và deploy contract;
- ERC-20 approval và contribution;
- evidence submission, milestone voting, release, termination và refund;
- contract address, transaction hash, event, explorer link và transaction history.

### Đã triển khai local, chưa kiểm chứng trên Sepolia

- all-or-nothing ERC-20 funding với actual-received accounting;
- creator, designated reviewer, milestone allocation, criteria hash và deadline bất biến;
- evidence submission tuần tự, approve/reject, một lần retry và permissionless timeout processing;
- pull-based creator withdrawal và pro-rata refund của phần escrow chưa release;
- custom error, lifecycle event, safe token call và reentrancy guard.
- xuất deployment manifest/ABI từ Foundry broadcast receipt thật;
- frontend flow cho faucet, approve, contribute, activate, evidence, approve/reject, timeout, finalize, withdraw và refund.
- registry/factory contract của Phase 2; create-project UI, deployment, metadata storage và indexer chưa triển khai.

### Dự kiến

- deploy và verify source `MilestoneEscrow` cùng Mock USDC trên Sepolia;
- live Sepolia end-to-end smoke tests và event indexing ở phase sau;
- reviewer/curator staking, review round, challenge và reputation;
- project-token vesting và governance giới hạn nếu có lý do phù hợp;
- evidence signature/attestation và credential có mục đích rõ ràng;
- account abstraction tùy chọn và công cụ giáo dục PoW/PoS.

Đã có deployment mẫu Phase 1, địa chỉ/giao dịch Sepolia thật và [manifest từ receipt](./contracts/deployments/sepolia/manifest.json). Chưa có browser-to-Sepolia smoke test hoàn chỉnh, backend, database hoặc indexer. Không mô tả sản phẩm end-to-end là đã chạy thật hoặc Phase 1 hoàn thành trước khi browser smoke test thành công.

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

Repository không có `backend/`, `database/`, `scripts/` hoặc infrastructure module vì hiện chưa triển khai những thành phần này. Kiến trúc dự kiến trong tài liệu không được biểu diễn bằng các thư mục source rỗng.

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
| React, TypeScript, Vite | Event indexer và evidence storage |
| Tailwind CSS | Multi-project on-chain discovery |
| React Router | Deployment registry |
| React Context + `localStorage` trong Demo Mode | Indexed on-chain view |
| viem + EIP-1193 | Account abstraction experiment |
| Solidity 0.8.30 và Foundry | Reviewer mechanism ở phase sau |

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
- Sepolia Mode giữ trạng thái chưa cấu hình cho tới khi deployment thật cung cấp `VITE_SEPOLIA_MOCK_USDC_ADDRESS`, `VITE_SEPOLIA_ESCROW_ADDRESS` và `VITE_SEPOLIA_ESCROW_DEPLOYMENT_BLOCK` trong `frontend/.env.local`. Lấy block triển khai escrow từ `contracts/deployments/sepolia/manifest.json`. Lịch sử event được đọc từng trang 2.000 block lùi về block này; nếu truy vấn event lỗi, trạng thái tài chính vẫn xem được. `VITE_SEPOLIA_RPC_URL` là tùy chọn nếu chấp nhận public transport.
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
- [Sepolia smoke test](./docs/SEPOLIA_SMOKE_TEST.md) — các bước nghiệm thu bằng ví trình duyệt và dữ liệu cần ghi lại trước khi hoàn tất Phase 1.
- [Thiết kế registry Phase 2](./docs/PHASE2_REGISTRY_DESIGN.md) — project ID, metadata commitment, discovery event và phần việc còn lại.
- [Mô hình bảo mật](./docs/SECURITY_MODEL.vi.md) — tài sản cần bảo vệ, các đường tấn công, kiểm soát hiện có, bằng chứng test và điều kiện trước tiền thật.

## Tóm tắt Roadmap

1. Minimal milestone escrow.
2. Multi-project registry và event-driven application.
3. Reviewer registry, review và bounded staking.
4. Challenge, objective slashing và reputation.
5. Project-token vesting tùy chọn và governance giới hạn.
6. Credential, account-abstraction experiment và research tools.

## Mô tả CV / Portfolio

### Mô tả đúng với hiện trạng

> Xây dựng prototype responsive bằng React và TypeScript cho nền tảng tài trợ nghiên cứu theo milestone, đồng thời triển khai Solidity escrow core được kiểm thử bằng Foundry với actual-received ERC-20 accounting, milestone rule bất biến, designated-reviewer decision, permissionless timeout exit, pull-based release/refund, fuzz test và stateful accounting invariant.

### Mô tả mục tiêu sau khi hoàn thành roadmap

> Xây dựng và kiểm thử EVM-based milestone funding protocol với ERC-20 escrow, verifiable evidence commitment, event-indexed React workflow, reviewer staking/challenge có trách nhiệm, pull-based release/refund, token vesting và on-chain credential tùy chọn, được bảo vệ bằng fuzz và invariant testing.

Không được sử dụng mô tả mục tiêu trước khi các chức năng đó thực sự được triển khai và có thể demo.

## Phạm vi

TrustLaunch hiện là dự án học tập và portfolio, chưa phải financial software đã được audit. Không sử dụng demo hiện tại với tài sản thật.
