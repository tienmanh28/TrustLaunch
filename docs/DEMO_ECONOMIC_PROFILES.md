# Hồ sơ kinh tế sáu demo

Nguồn identity: `frontend/src/mocks/projects.ts`; UI nhận object từ `ProjectContext`, kể cả thay đổi mô phỏng trong localStorage. Không tạo project mới, sửa tên, địa chỉ, metadata, funding hoặc milestone state.

| ID và route | Mô hình đề xuất | Vấn đề riêng / giới hạn |
|---|---|---|
| `/projects/opentrace?tab=economics` | Thuê bao truy xuất, tích hợp | Đối chiếu lô hàng; dữ liệu nhập sai vẫn có thể được ghi bất biến |
| `/projects/desci-water-grid?tab=economics` | Thiết bị, bảo trì, dịch vụ dữ liệu | Hiệu chuẩn và kiểm định; pH/TDS không thay toàn bộ xét nghiệm |
| `/projects/zk-id-vault?tab=economics` | API xác minh, tích hợp tổ chức | Issuer/verifier, thu hồi và khóa; ZK không tự xác nhận nguồn gốc danh tính |
| `/projects/aurora-gas-profiler?tab=economics` | Công cụ cho nhóm, hỗ trợ CI | Đo gas theo compiler/mạng; không chứng minh an toàn hợp đồng |
| `/projects/peer-tutor-guild?tab=economics` | Phí dịch vụ học, gói tổ chức | Chất lượng gia sư, ghép hai phía, dữ liệu học viên; chấm dứt là câu chuyện mô phỏng |
| `/projects/ecochain-regenerative?tab=economics` | MRV, quản lý chứng chỉ | Mẫu đất, đường cơ sở, đếm trùng; token mock không là tín chỉ thật |

`profiles.ts` chứa problem, marketValidation, customers, consequence, value, willingnessToPay, competitors, advantage, blockchain, web2, limitations, revenue/cost model, acquisition/retention, workingCapital/capex, fundingPurpose, ý nghĩa từng milestone, evidence, failureCondition, factors, risks, questions, links và sources.

Các phần đều QUALITATIVE_ANALYSIS: ý tưởng cần kiểm chứng, không tuyên bố demo có khách hàng/doanh thu thực. Claims nền tảng thị trường gắn GS1, WHO, W3C, Ethereum.org, UNESCO hoặc FAO. Các luật chỉ nêu quốc gia/thời điểm có nguồn và nhu cầu rà soát, không kết luận một demo đã tuân thủ.

UI ghi rõ nguồn demo/localStorage chưa được xác minh Sepolia. Không gắn TESTNET_VERIFIED cho mock. Dữ liệu Sepolia thật vẫn ở đường `/sepolia/...` qua read models hiện có; không nhân bản chúng vào curated research dataset.

Funding goal/milestones hiển thị từ object project, gắn Mock USDC. Phân tích không tự làm state transition. Refund chỉ là bảo vệ phần đủ điều kiện theo hệ thống hiện có, không bảo hiểm mọi mất mát. Reviewer/staking tăng động lực đánh giá, không tự kiểm định sự thật ngoài chuỗi.

Investor education tách tài trợ, cổ phần, khoản vay, token, chia doanh thu và chia lợi nhuận. Không cấp các quyền tài chính đó cho người góp demo. Founder nhận giải ngân không đồng nghĩa đã tạo lợi nhuận.

Thêm hồ sơ mới theo quy trình trong BUSINESS_INTELLIGENCE_DESIGN.md. Nếu localStorage có project mới chưa được biên soạn, UI ghi chưa có hồ sơ thay vì gán nhầm profile.
