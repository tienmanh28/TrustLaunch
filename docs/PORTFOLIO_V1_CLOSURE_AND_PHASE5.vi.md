# Portfolio v1.0 — đóng scope và chuyển roadmap sang Phase 5

**Quyết định Owner ngày 05/11/2026:** đóng Phase 3 và Phase 4 **chỉ trong Portfolio v1.0 scope**. Đây là cập nhật trạng thái tài liệu sau release, không phải bằng chứng LIVE mới, waiver FULL criteria hoặc quyền thực thi/giao dịch mới. [Trạng thái máy đọc](./PROJECT_STATUS.json) và [roadmap](./ROADMAP.md) dùng cùng phân loại.

| Hạng mục | Trạng thái hiện hành |
| --- | --- |
| Phase 1 | **PASS** |
| Phase 2 | **PASS** |
| Phase 3 | **PORTFOLIO SCOPE PASS / FULL PARTIAL** |
| Phase 4 | **PORTFOLIO SCOPE PASS / FULL PARTIAL** |
| Portfolio v1.0 | **RELEASED** |
| Phase 5 | **NEXT** — planning, chưa triển khai |
| Phase 6 | PLANNED |

## Acceptance đóng phạm vi nào?

Portfolio Public gồm No-wallet Demo, các trang thông tin/research, Project B Sepolia legacy chỉ đọc và technical evidence với disclosures. Public build `dist` tách khỏi Full DApp `dist-full`; không có wallet controls/financial forms, excluded routes bị chặn trước mount và provider discovery/dispatch fail closed. Scope PASS nghĩa là phạm vi này đã được deploy, hosted-accepted, release và nay được Owner đóng. Nó không nghiệm thu các luồng ví/tài chính, staking/challenge/recovery hoặc toàn bộ original Phase 3/4.

Phase 1/2 giữ PASS theo phạm vi nghiệm thu lịch sử: [Phase 1](./PHASE1_ACCEPTANCE_2026-09-27.vi.md), [Phase 2](./PHASE2_FINAL_SUMMARY_2026-10-05.vi.md). Không nâng acceptance lịch sử thành mainnet readiness hoặc chứng nhận tài chính.

## Release và evidence đã có

- [Release v1.0.0](https://github.com/tienmanh28/TrustLaunch/releases/tag/v1.0.0), published **05/11/2026 02:12:52 ICT**; source/tag giữ nguyên `4f451b64569ed055a878a10e2124e6a27ae70d0c`.
- [Production](https://trustlaunch.pages.dev): deployment `71f47af5-e415-4e9f-b462-6e9cc30e59d3`; 31 files, SHA256 approved file-hash manifest `88cc6f70eab6acab469e0a56f56885965f9de2569f69bd5024aa8b5c58f8f472`.
- [Main CI](https://github.com/tienmanh28/TrustLaunch/actions/runs/41883263280) **3/3 PASS**; [CI tự động của tag](https://github.com/tienmanh28/TrustLaunch/actions/runs/41894532671) **3/3 PASS**. Các kết quả exact-commit đã có được tái dùng, không chạy lại suites để cập nhật roadmap.
- Hosted acceptance **92 PASS** trên desktop/mobile, absent/authorized mock provider, navigation/deep links/refresh; 0 wallet calls/write attempts, 0 page/console errors/critical asset failures. Toàn bộ 31 hosted file hashes khớp manifest. Không dùng HTTP 200 đơn thuần để kết luận PASS.
- Hosted Sepolia check hoàn tất **05/11/2026 01:53:14 ICT**: UI/Publicnode/Tenderly đồng thuận tại block **12064323**, hash `0xa043155823ca94e64cae329bfd65c752a689e020d1e4f31ecdb53114e89d9449`; Project B Completed, contributed/Creator withdrawn 1.000/1.000 mUSDC, escrow0. Đây là observation có thời điểm, không phải fresh RPC probe của lần cập nhật tài liệu này hoặc acceptance recovery mới.

Release/CI links cần quyền repository private; website Portfolio Public là public. Raw Owner/operator/recovery evidence không đưa vào tài liệu công khai. Tag/release và artifact production đã phát hành không bị thay đổi bởi bản cập nhật tài liệu này.

## Backlog FULL Phase 3/4 — không bị đóng hoặc xóa

| ID | Trạng thái giữ nguyên | Điều còn cần trước khi claim FULL |
| --- | --- | --- |
| P3-G1 | **BLOCKED / OPEN_NOT_WAIVED** | Authenticated acquisition-bound independent execution/backend/fallback/cache/index provenance theo frozen criteria; receipt/data parity, nhiều RPC hoặc UI tests không thay thế independence. |
| P3-G7 | **BLOCKED** | Original §8.7/final acceptance còn phụ thuộc original G1. Technical §8.1–§8.6 PASS và G2–G6 lịch sử được giữ đúng scope. |
| P4-FULL-LIVE | **PARTIAL** | Đủ original LIVE criteria/scenarios trên build/deployment được duyệt và actual verified evidence. Offline/fixture checks không thay thế các gate này. |
| P4-ADVANCED-RECOVERY | **INCOMPLETE / STOPPED** | Recovery chưa hoàn tất. Giữ seal94, 33 finalized records, A/B/C-r2 và toàn bộ recovery records; cập nhật roadmap không renew authority/deadlines, tạo permit/reservation hoặc mở signing. |
| SEC-PROD-REPUTATION-001 | **OPEN** | Chưa có xác minh xử lý MetaMask domain warning; không bypass wallet protections hoặc mời public wallet transactions. |
| ENG-CI-WARNINGS | **DEFERRED** | Pinned Actions Node20→24 và `punycode`/`url.parse()` warnings cần đánh giá riêng; không hạ security checks để ép PASS. |

Nguồn lịch sử giữ nguyên byte/nội dung: [Phase 3 status](./PHASE3_ACCEPTANCE_STATUS.json), [closure 02/11](./PHASE3_CLOSURE_2026-11-02.vi.md), [matrix](./PHASE3_ACCEPTANCE_MATRIX.vi.md), [frozen evidence index](./PHASE3_EVIDENCE_INDEX.json), [Phase 4 offline limits](./PHASE4_OFFLINE_RELEASE_CANDIDATE_2026-11-02.vi.md). `portfolioReleaseV1Overall=PARTIAL` và checkpoint cũ trong snapshot 02/11 mô tả thời điểm đó; trạng thái current dùng PROJECT_STATUS.json, không rewrite snapshot để tạo lịch sử PASS.

Revised Phase 3 acceptance lịch sử **PASS WITH DOCUMENTED DEVIATION** chỉ áp dụng exact archived V2 và ngoại lệ đã bind. Portfolio closure mới không mở rộng approval đó thành original G1/G7 FULL PASS. Không claim production financial security certification, external audit, external-wallet/mainnet readiness hoặc whole-project completion. Final learning Markdown/PDF của toàn roadmap vẫn theo [specification riêng](./FINAL_LEARNING_DELIVERABLE_SPEC.vi.md), chưa được đóng bởi release portfolio.

## Chuyển sang Phase 5 — NEXT

Giữ mục tiêu Phase 5 đã có trong roadmap: **Project Token Vesting and Limited Protocol Governance**. NEXT chỉ chọn giai đoạn kế để lập kế hoạch; không claim đã có token/vesting/governance triển khai hoặc tự cấp quyền deploy/transaction.

Các đầu việc chuẩn bị cho Owner review:

1. Chốt use case có thật cho optional project token; supply, funded allocations, beneficiaries, start/cliff/end và trust assumptions. Không giả định giá token, listing hoặc lợi nhuận.
2. Thiết kế vesting/accounting invariants và beneficiary-only settlement; governance/timelock chỉ trên shared protocol parameters/treasury, không sửa individual escrow balances hoặc milestone results.
3. Lập dependency/threat review: chỉ rõ phần nào dựa trên acceptance Phase1/2 và phần nào còn phụ thuộc FULL backlog Phase3/4. Scoped PASS không thay thế proof hoặc financial-safety prerequisite có liên quan.
4. Lập acceptance/test plan cho vesting boundary math, allocation conservation, quorum/snapshot/timelock và unauthorized/malicious proposals; phân biệt Demo/fixture với actual on-chain acceptance cần được duyệt riêng.
5. Trình scope/spec và implementation plan để Owner duyệt trước khi triển khai Phase5. Giữ Portfolio Public v1.0 boundary và tag bất biến; không tự publish Full DApp, merge, deploy, sign, broadcast hoặc tiếp tục recovery.

FULL backlog tiếp tục được theo dõi song song; nó không hủy Portfolio v1.0 scope PASS hoặc biến thành yêu cầu phải hoàn thành recovery để duy trì release đã được Owner chấp nhận.
