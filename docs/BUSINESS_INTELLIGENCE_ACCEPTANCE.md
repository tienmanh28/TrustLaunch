# Acceptance — Business Intelligence & Demo Economics

Ngày: 08/10/2026. **Chức năng đã triển khai; PARTIAL DATA COVERAGE.** Không tuyên bố Full Acceptance của toàn hệ thống production hoặc các PHASE blockchain.

## Những gì đã triển khai

- Sidebar “Nghiên cứu kinh doanh”, landing `/research`, search/filter và routes OpenAI/Golden Gate/Vinhomes; không cần MetaMask.
- Các phần thị trường, mô hình kiếm tiền, chi phí/lợi nhuận, dòng tiền, cấu trúc vốn, quyền lợi, macro/rủi ro và nguồn/phương pháp. Bảng tài chính, biểu đồ doanh thu có nguồn, sơ đồ cơ chế tiền định tính, funding timeline OpenAI và explanations mở rộng.
- Tab “Kinh tế & Tác động” cho đủ 6 demo, entry point trên cards, liên kết bài học hai chiều và 21 thuật ngữ.
- Data model, schema/provenance validation, 20 source references, 30 metric records (17 reported, 8 calculated, 5 unknown). Cập nhật catalog bằng `bun scripts/validate-business-intelligence.ts`.
- Engine cho gross profit/margins/growth/cost ratio/net debt/ROE/ROA/ROI/IRR/XIRR/funding valuation. UI chỉ bật kết quả có đủ dữ liệu; không có số giả để lấp biểu đồ.
- Sáu tài liệu thiết kế, nguồn, demo profiles, engine, acceptance và learning; giữ tài liệu cũ.

## Kết quả kiểm thử

| Kiểm thử | Kết quả | Evidence |
|---|---|---|
| Typecheck/lint (`bun run lint`, script hiện tại là `tsc --noEmit`) | PASS | `evidence/business-intelligence/typecheck-lint.txt` |
| Build (`bun run build`) | PASS | `build.txt` |
| Toàn frontend / regression | 531 tests, 53 files PASS | `frontend-tests.txt` |
| Phân hệ mới | 67 tests: 47 engine/decimal/IRR, 6 data/provenance, 14 UI | `intelligence-tests.txt` |
| SQLite indexer | 7 tests PASS | `indexer-tests.txt` |
| Catalog | 3 cases / 6 demo profiles / 20 sources / 30 metrics; không lỗi | `source-lineage.json` |
| Browser dev | 133 checks PASS | `browser.json` |
| Browser bản build localhost | 133 checks PASS | `browser-preview.json` |
| Bảo toàn blockchain và demo sources | 143 files giữ nguyên hash | `blockchain-preservation.json` |
| Bảo toàn các diff sẵn có của người dùng | Không có thay đổi ngoài 4 integration files cho phép | `user-changes-preservation.json`, `integration.diff` |

Browser chạy Chromium ở 375, 768, 1440 px, không có injected wallet. Kiểm tra sidebar mobile, search, empty state, industry filter, source viewer, formula inputs, deep link/reload của 3 case và cả 6 economic profiles, overflow, keyboard tabs, tab milestones cũ và localStorage không đổi sau đọc/chuyển tab. POST bị chặn; không có POST phát sinh trong lượt kiểm tra. UI lỗi tương phản được sửa CSS cục bộ trước QA cuối. Các lỗi chờ React trong test runner đã sửa; bằng chứng ghi kết quả cuối.

## Checklist

- [x] Sidebar mới, research landing và cả 3 case hoạt động.
- [x] Nguồn, kỳ, đơn vị, phạm vi, verification và công thức/inputs có thể xem.
- [x] Không tạo fake financial metrics; số chưa biết là null.
- [x] Đủ 6 identities demo và Economic Profiles; đủ ý nghĩa kinh tế cho mọi milestone.
- [x] Funding, milestone, reviewer, mock datasets và ProjectContext không bị thay đổi.
- [x] Controls chi tiết cũ còn render; regression lifecycle/action tests hiện có PASS.
- [x] Research đọc không cần MetaMask; browser không có wallet.
- [x] Financial/data/provenance/routing/render tests PASS.
- [x] TypeScript/build PASS; deep link/reload và responsive local PASS.
- [x] Existing frontend/indexer tests PASS.
- [x] Không sửa hợp đồng hoặc transaction logic; không gửi giao dịch Sepolia; không deploy.
- [ ] Xác minh lại rewrite/deep links trên một deployment production mới: chưa deploy theo yêu cầu.
- [ ] Dữ liệu tài chính đầy đủ cho mọi case/cấp cửa hàng/cấp dự án: chưa có, công khai PARTIAL DATA COVERAGE.
- [ ] Xác nhận thao tác thực Sepolia mới: cố ý không thực hiện; kết quả bảo toàn dựa trên hash và regression offline.

## Những gì chưa triển khai hoặc chưa có dữ liệu

Không có doanh thu/net profit/operating cash flow/tiền đầu tư thực nhận OpenAI được xác minh trong bộ nguồn, không live-sync; không có số Vuvuzela/cửa hàng, hoặc cash flows từng dự án/người mua Vinhomes để tính ROI/IRR. Chưa đối chiếu các kỳ 2026 gần nhất của Golden Gate/Vinhomes. Không thêm Khang Điền (optional). Không xác minh cổ tức Golden Gate. Không triển khai phân chia lợi nhuận hoặc quyền cổ phần/debt/token cho người góp demo. Không thêm backend trả phí.

Quy định pháp luật chỉ được dẫn trong phạm vi nguồn có kiểm chứng và có mốc quốc gia/thời gian; không phải audit tuân thủ từng dự án. IRR dùng nghiệm số với giới hạn đã ghi trong FINANCIAL_ENGINE.md, không đưa kết quả IRR demo lên UI.

## Files của nhiệm vụ này

File hiện có được tích hợp: `frontend/src/app/router.tsx`, `frontend/src/components/layout/Sidebar.tsx`, `frontend/src/features/projects/ProjectCard.tsx`, `frontend/src/pages/ProjectDetailPage/ProjectDetailPage.tsx`. Riêng Sidebar và các component detail/card đã có thay đổi của người dùng trước nhiệm vụ; không ghi đè.

File mới trong `frontend/src/features/intelligence/`: `model.ts`, `decimal.ts`, `engine.ts`, `sources.ts`, `cases.ts`, `profiles.ts`, `knowledge.ts`, `validation.ts`, `ResearchUI.tsx`, `ResearchPages.tsx`, `DemoEconomics.tsx`, `intelligence.css`, `engine.test.ts`, `data.test.ts`, `ui.test.tsx`.

Scripts mới: `frontend/scripts/validate-business-intelligence.ts`, `frontend/scripts/business-intelligence-browser.cjs`.

Docs mới: BUSINESS_INTELLIGENCE_DESIGN.md, BUSINESS_INTELLIGENCE_DATA_SOURCES.md, DEMO_ECONOMIC_PROFILES.md, FINANCIAL_ENGINE.md, BUSINESS_INTELLIGENCE_ACCEPTANCE.md, BUSINESS_INTELLIGENCE_LEARNING.vi.md. Evidence và ảnh ở `docs/evidence/business-intelligence/`.

## Mở localhost và kiểm tra

```bash
cd ~/blockchain/TrustLaunch/frontend
bun run dev
# http://localhost:3000/research
```

Mở `/research/openai`, `/research/golden-gate`, `/research/vinhomes`. Kiểm tra nguồn và kỳ, mở “Cách tính chỉ số này”, xem inputs. OpenAI hiển thị dữ liệu thiếu thay vì số 0. Golden Gate và Vinhomes có bảng và biểu đồ dùng số hợp nhất có nguồn, không phải một cửa hàng/dự án.

Mở `/explore`, bấm “Phân tích mô hình kinh doanh” trên từng card. Hoặc mở trực tiếp sáu routes trong DEMO_ECONOMIC_PROFILES.md. Chuyển qua lại tab kinh tế/milestones; reload giữ tab theo query. Không dùng nút góp/rút/approve để kiểm tra nội dung nghiên cứu.

```bash
bun scripts/validate-business-intelligence.ts
bunx vitest run src/features/intelligence
bun run test
bun run test:indexer
bun run lint
bun run build
bunx vite preview --host 127.0.0.1 --port 3023
```

Browser runner dùng Playwright/Chromium local. Nếu ở môi trường khác, cung cấp BI_PLAYWRIGHT_MODULE, BI_CHROMIUM_PATH và thư viện hệ thống thích hợp. BI_BASE_URL chọn server local; BI_REPORT_NAME chọn tên evidence. Runner chặn POST và không inject wallet. Không cần Playwright để chạy frontend unit tests/build.

## Có an toàn để production không?

Phân hệ mới đã qua kiểm tra local và không đổi blockchain core. **Chưa kết luận toàn working tree sẵn sàng deploy production**: có nhiều thay đổi trước đó ngoài nhiệm vụ, cần review release tổng thể và xác nhận cấu hình hosting/rewrite. Có thể xem và đánh giá bản local; không deploy tự động. Công khai dữ liệu thiếu là một phần thiết kế, không thay bằng số liệu đoán.

## Học từ implementation

Đọc BUSINESS_INTELLIGENCE_LEARNING.vi.md với các file thật: hai lớp data, provenance, data tách UI, engine thuần, khác biệt blockchain/kinh doanh, giới hạn evidence, doanh thu/dòng tiền, vốn/lợi nhuận, thất bại sau gọi vốn và quản trị ngoài smart contract. Nội dung này không thay yêu cầu học/checkpoint mỗi PHASE blockchain.
