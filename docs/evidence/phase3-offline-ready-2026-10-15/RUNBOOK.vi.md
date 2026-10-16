# Quy trình sẵn sàng G5/G6/G7

## Các điểm vào chỉ đọc

`withdrawal-readonly.mjs` chỉ xuất các hàm; import file không chạy RPC, không tự tạo client, không mở ví hoặc gửi giao dịch. Client phải được cấp từ endpoint đã được owner cho phép, đang hợp lệ và không thuộc danh sách STOP. Sự hiện diện của URL trong env không phải approval. Proxy chỉ cho phép phương thức đọc; `call`/`estimateGas` là simulation, không gửi giao dịch.

1. `prepareWithdrawal(permittedClient)` chạy fresh mature preflight qua helper SEP05 đã nghiệm thu. Kết quả có packet/bounds và vẫn `ownerApproval:null`, `broadcasts:0`; không phải lệnh gửi. ReadyAt1792120680 chỉ là thời điểm dự kiến; chain timestamp mới quyết định maturity. Simulation, code/bindings, nonce/fees và thời hạn packet phải còn hợp lệ khi owner duyệt/ký. Không tái sử dụng packet quá hạn hoặc tự tăng fee cap.
2. Owner phê duyệt giao dịch tài chính riêng và tự ký trên luồng được duyệt. Bộ công cụ này không triển khai signing page hoặc receipt polling tự động.
3. `verifyWithdrawal(hash, exactApprovedProposal, permittedClient)` xác minh canonical receipt, đúng envelope/fee, parent linkage, log provenance, events và toàn bộ accounting delta qua các helper SEP05. Có hai descendants không có nghĩa finalized. Hàm dừng nếu có peer cùng block làm reconciliation không còn đơn giản.
4. `verifyFinalizedWithdrawal(hash, exactApprovedProposal, permittedClient)` làm bước3 và đọc tag `finalized`; không cho phép dán nhãn finalized khi finalized head còn phía trước receipt. Recheck receipt hash sau finality read.
5. `verifyWithdrawalHistoryGap(verified, archivedSnapshot, permittedClient)` kiểm tra archived cutoff canonical, đọc toàn bộ coordinator/staking logs từ cutoff+1 đến withdrawal bằng tối đa32 pages ×2000 blocks, tối đa20.000 logs, không retry. Kiểm tra emitter/range/log provenance, canonical hash mỗi block có log và recheck cả hai biên. Vượt giới hạn => STOP/review scope; không tự đổi endpoint hoặc quét vô hạn. RPC request budget phụ thuộc số block có logs; public-RPC qualification vẫn phải đạt riêng.
6. Từ frontend import `stageWithdrawalHistory` trong `stage-withdrawal-history.ts`, truyền archived JSON bytes, pin và report có `historyFinality` + `historyGap`. Kết quả tạo snapshot/pin đề xuất, đối chiếu receipt-log join, giữ nguyên32 entries cũ, kiểm tra withdrawal90mUSDC và custody20000001raw; replay qua hai SQLite databases độc lập, bao gồm input đảo thứ tự/trùng lặp. Nếu gap có thêm event khác thì STOP yêu cầu full successor review, không lược bỏ event để giữ scope một withdrawal.
7. Chỉ lưu output vào thư mục mới bằng exclusive-create. Kết quả staging có `published:false`; không ghi đè public history/pin, không sửa candidate423. Khi đã có evidence thật, tạo successor được kiểm tra source/build/hash/browser/receipt theo phạm vi đó trước publication. Actual UI/reload/account isolation và final owner acceptance vẫn là các bước riêng.

Test dùng fake clients và log tổng hợp, không phải real canonical/finality evidence. Không chạy các helper cũ có default client hoặc receiptMonitor trực tiếp: dùng adapter mới để buộc explicit client.

## Môi trường và build

Worktree bền vững hiện có node_modules riêng và default `bun run lint` PASS. Symlink dependency UI cũ giữ nguyên tại `frontend/.node_modules-shared-preserved-20261015`; không sửa target của nó. package.json/bun.lock không đổi.

**Release build phải dùng tập source archive đã xác minh.** Tailwind auto-discovery có thể tạo CSS bổ sung nếu build từ worktree chứa docs/evidence; contextual build chỉ khớp55/78 assets, không được dùng để thay artifact đã duyệt. Script `rebuild-exact.py` xác minh source archive hash, mỗi entry/hash, từ chối output đã tồn tại rồi build tập source riêng. Bản kiểm tra hiện có tại `/home/tienm/blockchain/TrustLaunch/.phase3-candidates/rebuild-exact-20261015`; cả78 assets khớp release candidate từng byte. Script là one-shot để giữ nguyên output; nếu cần lần kiểm tra mới, tạo script/output mới có tên khác và giữ nguyên bản cũ.

`frontend/dist` của worktree đã được đưa về đúng78 release assets từ bản rebuild có kiểm chứng. Hai dist trước đó được bảo toàn ở `.dist-preserved-20261015` và `.dist-contextual-preserved-20261015`.

Candidate/proposal gốc không đổi, tại `/home/tienm/blockchain/TrustLaunch/docs/evidence/phase3-autonomous-completion-2026-10-14/`. Không deploy bằng dist vừa build trực tiếp từ worktree; đối chiếu source/archive/package manifest và proposal trước. Fresh hosting gate và approval đúng artifact/destination vẫn còn thiếu; không có deployment trong phiên này.

## Chạy lại kiểm tra cục bộ

Từ worktree bền vững:

```bash
bun test docs/evidence/phase3-offline-ready-2026-10-15/withdrawal-readonly.test.ts
bun run --cwd frontend lint
```

Bun/SQLite tests mới nằm ngoài frontend Vitest root. `vitest list --filesOnly` đã xác minh chúng không bị lệnh Vitest mặc định thu nhầm. Standalone typecheck của bộ tooling cũng PASS; không nới include/exclude của test suite hiện có.
