# Phase 2 — audit acceptance theo ROADMAP

**Trạng thái:** Phase 2 đang mở. Pinata đang lỗi xác minh tài khoản; hai file IPFS **chưa có CID/pin/public readback**. ProjectRegistry **chưa deploy Sepolia**; không có Phase 2 Sepolia transaction. Báo cáo này giữ riêng các mức bằng chứng, không nâng local PASS thành public PASS.

| Tiêu chí ROADMAP | Bằng chứng đã có | Trạng thái còn thiếu |
| --- | --- | --- |
| Tạo hai project độc lập và khám phá từ Registry events | Foundry `ProjectRegistry.t.sol`; Anvil RPC smoke tạo hai ID/escrow/event; browser Anvil trước đó xem hai project riêng, và browser create checkpoint sau đó ký một project mới trên môi trường Anvil khác | **LOCAL PASS; SEPOLIA PENDING**: Registry Sepolia, hai create receipt/event, danh sách public indexer/Registry chưa có. Không cộng các project ở hai môi trường Anvil thành một flow. |
| Duplicate ID hoặc tham số sai bị từ chối xác định | Foundry kiểm tra duplicate creator+slug, slug/metadata/escrow config sai; Anvil simulation duplicate revert; frontend builder kiểm tra giới hạn trước ví | **PASS ở contract/local**. Public E2E sẽ xác nhận cùng source/ABI sau deploy, không cần gửi transaction lỗi chỉ để lấy ảnh. |
| Accounting của project A không tác động project B | Foundry independent escrow tests; Anvil smoke góp 100 mUSDC vào A, B vẫn 0; Anvil full-flow A Completed 1.000 mUSDC, B Funding/0 | **LOCAL PASS; public E2E PENDING**. Tài chính luôn đọc escrow, không lấy số dư từ SQLite. |
| Xóa database và replay dựng cùng projection | Hai SQLite database Anvil độc lập cho cùng logs cho bảng giống nhau; replay lặp không duplicate. Sau hardening, Anvil full-flow thực tại port 18546 cũng cho 2 project/12 activity giống nhau; watch bắt kịp block 17→18 không duplicate. Bun tests kiểm tra cursor/identity/conflict/poll/reorg | **LOCAL PASS; hosted Sepolia replay PENDING**. Watch mode chưa chạy liên tục trên Sepolia. |
| Direct link tải đúng project sau Reload | Browser Anvil direct link/Reload PASS: ID, escrow, metadata hash, milestone và Funding/0 vẫn đúng | **BROWSER ANVIL PASS; SEPOLIA PENDING** sau Registry/public metadata. |
| Demo data tách khỏi On-chain Mode | Route `/sepolia/*` dùng config, Registry/escrow RPC riêng; Demo Mode và Sepolia/Anvil label khác nhau; browser evidence trước đó quan sát hai mode | **LOCAL/BROWSER PASS**; production configuration vẫn phải được kiểm tra sau deploy. |

## Các gate ngoài sáu dòng acceptance nhưng bắt buộc để đóng Phase 2

- **E2E create → fund → submit → settle:** automated full-flow Anvil PASS; public Sepolia E2E và browser receipt/state/reload PENDING.
- **Metadata:** hai fixture byte/hash local PASS; frontend reject localhost/private host trong Sepolia Mode và hash mismatch, IPFS gateway fallback đã test bằng mock. Pin status/CID, public fetch byte equality/hash và khả năng đọc trên browser **BLOCKED bởi dịch vụ pinning**.
- **Deployment/config:** read-only Sepolia preflight PASS tại block 11789188; signer guard và exporter đối chiếu deployer Phase 1. Foundry signer dry-run, receipt Registry, deployed bytecode, manifest/ABI export, frontend/indexer config thực tế **PENDING, không broadcast**.
- **Indexer/read model:** code polling, replay, API/RPC fallback và fail-closed cho identity/metadata hash đã test. Anvil watch/replay thật PASS; Sepolia API/reindex từ chối thiếu manifest, API từ chối bật local upload trên Sepolia. API hiện bind `127.0.0.1`, hosted/continuous Sepolia process và public availability **PENDING**. Indexer là bản sao event để tìm kiếm; Registry/escrow/RPC là authoritative cho identity, metadata commitment và tiền. Xem `PHASE2_INDEXER_HARDENING_2026-09-27.vi.md`.

## Thứ tự dependency còn lại

1. Nhận hai CID file với trạng thái pin `Pinned`; agent tải lại từ public gateways, so exact bytes/Keccak-256. Không đổi sang host khác để né gate.
2. Re-run Sepolia preflight/gas, signer Foundry dry-run với đúng deployer Phase 1; người dùng ký **một** Registry deploy transaction khi checkpoint riêng đạt. Agent đối chiếu receipt, runtime bytecode, token, count rồi export manifest.
3. Bật frontend/indexer từ manifest thật, tạo hai project với metadata `ipfs://CID`, xác minh receipt/event/escrow/Reload/discovery; chạy public E2E và replay. Browser/wallet checkpoints chỉ yêu cầu nơi CLI/RPC không thể thay thế.
4. Đối chiếu lại từng dòng ở bảng này và các gate bổ sung. Chỉ khi bằng chứng public bắt buộc đạt mới đổi Phase 2 thành PASS; Phase 3 vẫn đóng.

Chi tiết source và test: `PHASE2_BROWSER_CREATE_ONCHAIN_2026-09-27.vi.md`, `PHASE2_ANVIL_FULL_FLOW_2026-09-27.vi.md`, `PHASE2_REGISTRY_DEPLOY_LOCAL_2026-09-27.vi.md`, `PHASE2_SEPOLIA_PREFLIGHT_AND_IPFS_2026-09-27.vi.md`, `PHASE2_INDEXER_CHECKPOINT_2026-09-27.vi.md`.
