import { Link } from "react-router-dom";
import type { Project } from "../../types";
import { getProfile, investorEducation } from "./profiles";
import { getCase } from "./cases";
import { UNKNOWN } from "./model";
import {
  Classification,
  KnowledgeLibrary,
  SourceLinks,
  SourceViewer,
} from "./ResearchUI";
import "./intelligence.css";
export function DemoEconomics({ project }: { project: Project }) {
  const p = getProfile(project.id);
  if (!p)
    return (
      <section className="bi-panel">
        <h2>Kinh tế & Tác động</h2>
        <p>
          Dự án này chưa có hồ sơ kinh tế được biên soạn. Không suy ra hiệu quả
          kinh doanh từ số dư demo.
        </p>
      </section>
    );
  const card = (title: string, rows: [string, string][]) => (
    <section className="bi-panel">
      <h2>{title}</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <div className="bi-demo">
      <header className="bi-panel">
        <Classification kind="QUALITATIVE_ANALYSIS" />
        <h2>Kinh tế & Tác động — {project.title}</h2>
        <p>
          Mô hình đề xuất và câu hỏi kiểm chứng, chưa phải kết quả kinh doanh đã
          thực hiện.
        </p>
        <aside className="bi-notice">
          <strong>Dữ liệu mô phỏng từ demo/localStorage</strong>
          <p>
            Các số funding, địa chỉ và trạng thái dưới đây lấy từ trang demo
            hiện có, chưa được xác minh bằng RPC hoặc biên nhận Sepolia. Chúng
            không phải tiền USD thật và không chứng minh doanh thu.
          </p>
        </aside>
        <div className="bi-availability">
          <span>Doanh thu: {UNKNOWN}</span>
          <span>Lợi nhuận: {UNKNOWN}</span>
          <span>ROI / IRR người góp vốn: chưa đủ dữ liệu và quyền lợi</span>
        </div>
      </header>
      {card("Vấn đề và giải pháp", [
        ["Vấn đề", p.problem],
        ["Cơ sở thị trường và giới hạn", p.marketValidation],
        ["Nếu chưa giải quyết", p.consequence],
        ["Giá trị sản phẩm đề xuất", p.value],
      ])}
      {card("Khách hàng và thị trường", [
        ["Khách hàng mục tiêu", p.customers],
        ["Vì sao có thể trả tiền?", p.willingnessToPay],
        ["Giải pháp cạnh tranh", p.competitors],
        ["Lợi thế có thể hình thành", p.advantage],
      ])}
      {card("Blockchain có phù hợp không?", [
        ["Vai trò có thể có", p.blockchain],
        ["Phương án Web2", p.web2],
        ["Giới hạn", p.limitations],
      ])}
      <section className="bi-panel">
        <h2>Nguồn doanh thu tiềm năng</h2>
        <p>
          Chưa xác minh hoạt động bán hàng. Đây là các cơ chế cần thử nghiệm.
        </p>
        {p.businessModel.revenueStreams.map((r) => (
          <div key={r.name}>
            <h3>{r.name}</h3>
            <p>{r.mechanism}</p>
          </div>
        ))}
      </section>
      {card("Chi phí và khả năng bền vững", [
        ...p.businessModel.costs.map(
          (c) => [c.name, c.mechanism] as [string, string],
        ),
        ["Thu hút khách", p.businessModel.acquisition],
        ["Giữ khách", p.businessModel.retention],
        ["Vốn lưu động", p.businessModel.workingCapital],
        ["Chi đầu tư tài sản", p.businessModel.capex],
        ["Điều kiện bền vững", p.businessModel.sustainability],
      ])}
      <section className="bi-panel">
        <h2>Kinh tế gọi vốn theo cột mốc</h2>
        <p>{p.fundingPurpose}</p>
        <p>
          <strong>Mục tiêu mô phỏng:</strong>{" "}
          {project.fundingGoalUSDC.toLocaleString("vi-VN")} Mock USDC · Đã huy
          động mô phỏng: {project.totalRaisedUSDC.toLocaleString("vi-VN")} Mock
          USDC. Giá trị đang đọc từ cùng đối tượng dự án của trang chi tiết.
        </p>
        <div className="bi-table-wrap" tabIndex={0} role="group" aria-label="Bảng số liệu, cuộn ngang được">
          <table>
            <caption>
              Cột mốc hiện có và ý nghĩa kinh tế đề xuất · không phải dữ liệu
              Sepolia đã xác minh
            </caption>
            <thead>
              <tr>
                <th>Cột mốc</th>
                <th>Phân bổ mock</th>
                <th>Trạng thái demo</th>
                <th>Ý nghĩa kinh tế</th>
              </tr>
            </thead>
            <tbody>
              {project.milestones.map((m, i) => (
                <tr key={m.id}>
                  <th scope="row">{m.title}</th>
                  <td>
                    {m.amountUSDC.toLocaleString("vi-VN")} Mock USDC (
                    {m.releasePercentage}%)
                  </td>
                  <td>
                    {(
                      {
                        NOT_STARTED: "Chưa bắt đầu",
                        IN_PROGRESS: "Đang thực hiện",
                        SUBMITTED: "Đã nộp",
                        VOTING: "Đang biểu quyết",
                        APPROVED: "Đã thông qua",
                        REJECTED: "Bị từ chối",
                        RELEASED: "Đã giải ngân",
                        RESUBMISSION: "Nộp lại",
                        TERMINATED: "Đã chấm dứt",
                      } as Record<string, string>
                    )[m.status] ?? "Trạng thái khác"}
                  </td>
                  <td>
                    {p.milestoneMeanings[i] ??
                      "Cần kiểm tra lại tiêu chí nghiệm thu nếu nội dung demo đã thay đổi."}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Chia vốn giúp giảm số cấp trước; reviewer/evidence hỗ trợ quyết định
          nghiệm thu theo hệ thống hiện có. Hoàn tiền chỉ bảo vệ phần đủ điều
          kiện còn lại, không bảo đảm lấy lại vốn đã giải ngân hay bù thiệt hại
          kinh doanh.
        </p>
        <h3>Bằng chứng kinh tế cần thu thập</h3>
        <p>{p.evidenceNeeded}</p>
        <h3>Khi nào khó tồn tại?</h3>
        <p>{p.failureCondition}</p>
      </section>
      <section className="bi-panel">
        <h2>Quyền lợi và rủi ro người tài trợ</h2>
        <p>
          Người tài trợ có thể muốn hỗ trợ sản phẩm, hàng hóa công hoặc học quy
          trình funding. Quyền thực hiện trong demo khác quyền đầu tư vào doanh
          nghiệp.
        </p>
        {investorEducation.map((r) => (
          <details className="bi-disclosure" key={r.name}>
            <summary>{r.name}</summary>
            <p>{r.description}</p>
          </details>
        ))}
        <p>
          Founder có thể nhận phần giải ngân theo điều kiện; đó không phải lợi
          nhuận kinh doanh. Chưa chứng minh quyền sở hữu, thù lao hoặc phân phối
          của doanh nghiệp demo.
        </p>
      </section>
      <section className="bi-panel">
        <h2>Kinh tế vĩ mô, chính sách và xã hội</h2>
        <p>
          Các cơ chế có thể tác động; chưa đo quan hệ nhân quả hoặc kết luận
          pháp lý áp dụng cho dự án.
        </p>
        {p.factors.map((f) => (
          <div key={f.name}>
            <h3>{f.name}</h3>
            <p>{f.mechanism}</p>
            <SourceLinks ids={f.sourceIds} />
          </div>
        ))}
      </section>
      <section className="bi-panel">
        <h2>Rủi ro kinh tế</h2>
        {p.risks.map((r) => (
          <details key={r.name} className="bi-disclosure">
            <summary>{r.name}</summary>
            <p>{r.mechanism}</p>
            <p>
              <strong>Cần kiểm tra:</strong> {r.mitigation}
            </p>
          </details>
        ))}
      </section>
      <section className="bi-panel">
        <h2>Hiểu sâu mô hình kinh doanh</h2>
        <p>Câu hỏi học tập, không phải hệ thống chấm điểm đầu tư.</p>
        {p.questions.map((q) => (
          <details className="bi-disclosure" key={q.question}>
            <summary>{q.question}</summary>
            <p>{q.answer}</p>
          </details>
        ))}
      </section>
      <section className="bi-panel">
        <h2>Đọc doanh nghiệp thật để hiểu khái niệm</h2>
        {p.links.map((l) => (
          <div key={l.caseId}>
            <Link to={`/research/${l.caseId}`}>
              {getCase(l.caseId)?.organization.name} →
            </Link>
            <p>{l.reason}</p>
          </div>
        ))}
        <p>
          Không có bằng chứng các doanh nghiệp này dùng TrustLaunch; không gán
          kết quả của họ cho demo.
        </p>
      </section>
      <KnowledgeLibrary
        ids={[
          "revenue",
          "cash-flow",
          "unit-economics",
          "roi",
          "irr",
          "equity",
          "milestone",
        ]}
      />
      <SourceViewer ids={p.sourceIds} />
    </div>
  );
}
