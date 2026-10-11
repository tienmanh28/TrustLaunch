# Thiết kế Business Intelligence — 08/10/2026

## Mục tiêu và kết quả

Hai lớp nghiên cứu chạy ở frontend: doanh nghiệp thật `/research`, và giả thuyết kinh tế của sáu demo `/projects/:projectId?tab=economics`. Cả hai đọc được khi không có MetaMask. Liên kết chỉ ở tầng kiến thức, không có liên kết thương mại được ngầm xác nhận.

## Audit và ranh giới

Git HEAD lúc bắt đầu: `a5e7f7c` (enrollment Phase 3); các commit trước có gate 1–3. Working tree có nhiều thay đổi của người dùng, bao gồm deployment Phase 3 và UX mới. Trạng thái checkpoint không được suy ra chỉ từ Git HEAD. Bản diff và hash baseline được lưu tại `/tmp/trustlaunch-bi-baseline` trước chỉnh sửa; không commit, push, gửi giao dịch hoặc deploy.

Nguồn demo: `src/mocks/projects.ts` → `ProjectContext.tsx` → localStorage → `ProjectDetailPage.tsx`. Địa chỉ và hash trong nguồn này là mô phỏng, không được chứng thực Sepolia chỉ vì metadata ghi tên mạng. Các trang `/sepolia/...` dùng gateway/indexer hiện có và không được sửa trong nhiệm vụ này.

## Kiến trúc

```mermaid
flowchart TD
  S["sources.ts: nguồn đã đối chiếu"] --> C["cases.ts: doanh nghiệp thật"]
  M["model.ts: phân loại và provenance"] --> C
  D["decimal.ts"] --> E["engine.ts: phép tính độc lập UI"]
  E --> C
  C --> R["ResearchPages.tsx / ResearchUI.tsx"]
  P["profiles.ts: giả thuyết từng demo"] --> U["DemoEconomics.tsx"]
  X["ProjectContext hiện có: chỉ đọc đối tượng project"] --> U
  K["knowledge.ts: từ điển"] --> R
  K --> U
  R <-. "liên kết bài học" .-> U
```

Không có đường dữ liệu từ curated financial dataset sang gateway, ABI, escrow, stake hay transaction submission. Kinh tế đọc `project` từ page hiện có, không tạo bản sao funding/milestone state. `validation.ts` đối chiếu catalog và source references trong tests.

## Components và routes

- `ResearchPages.tsx`: tìm kiếm có bỏ dấu tiếng Việt, lọc lĩnh vực, landing và detail, xử lý ID không tồn tại.
- `ResearchUI.tsx`: classification, source viewer, KPI với đầu vào/công thức, bảng tài chính, biểu đồ doanh thu có nguồn, sơ đồ dòng tiền định tính, từ điển.
- `DemoEconomics.tsx`: giá trị, khách hàng, cơ chế doanh thu, chi phí, funding, quyền, macro, rủi ro, câu hỏi và nguồn cho sáu demo. Demo tạo mới chưa biên soạn có thông báo trung thực.
- CSS được giới hạn bằng tiền tố `bi-`; không thay theme/shell toàn ứng dụng. Repository hiện có shell light, phần nghiên cứu dùng dark cards với purple/blue accents như yêu cầu.
- Router lazy-load theo convention hiện tại. Sidebar thêm một mục; giữ các mục cũ. Project cards thêm một liên kết nhỏ.
- Tab chi tiết dùng query `tab`; reload và back/forward giữ nội dung theo URL. Ngoài tab kinh tế, nội dung/action cũ giữ nguyên.

## Data model và bổ sung dữ liệu

`model.ts` định nghĩa Organization, BusinessCaseStudy, BusinessModel, RevenueStream, CostCategory, FinancialMetric, FinancialReport, SourceReference, FundingEvent, InvestorRight, EconomicFactor, RiskFactor, DemoEconomicProfile, LearningQuestion, EducationalLink. FinancialReport là interface mở rộng; bản đầu nhóm metrics theo case, không có backend.

Giá trị tài chính là chuỗi thập phân hoặc `null`; có entity, kỳ, tiền tệ, đơn vị, phạm vi, trang nguồn, ngày công bố, classification, trạng thái xác minh và lineage. `null` có nghĩa chưa biết, không thay bằng 0. Publication date chưa xác minh cũng là `null`, tách với ngày ký kiểm toán trong ghi chú.

Thêm doanh nghiệp: đọc tài liệu gốc → thêm SourceReference → đối chiếu từng dòng và chuẩn hóa đơn vị trong `cases.ts` → ghi interpretation/phạm vi → dùng engine khi tương thích → thêm section, links → chạy validation/tests và browser. Không nhúng số kinh doanh rải rác vào JSX. Local curated data vẫn là dữ liệu versioned trong code; mục tiêu là tách data khỏi UI, không phải cấm dữ liệu tĩnh.

Thêm demo: lấy ID thật từ source hiện có, thêm profile trong `profiles.ts`, mỗi milestone có một ý nghĩa kinh tế. Không sửa mock identity hoặc funding để khớp câu chuyện. `validateCatalog()` phát hiện demo thiếu hoặc links sai.

## Giới hạn và deployment

Không live-sync tài chính; dữ liệu là snapshot lịch sử đã kiểm tra ngày 08/10/2026. Không xác nhận toàn bộ báo cáo tài chính OpenAI, cấp cửa hàng Golden Gate hoặc cấp dự án Vinhomes. Không có phân chia lợi nhuận thật. Không có calculator số giả trên UI. Engine là module thuần; IRR chỉ chạy khi có dữ liệu phù hợp, hiện không dùng cho demo.

Build phục vụ SPA bằng Vite/Cloudflare Pages convention hiện có. Chưa deploy; cần review riêng toàn working tree và cấu hình production, do có nhiều thay đổi của người dùng ngoài phạm vi. Test local preview không đồng nghĩa xác minh rewrite của deployment production mới.
