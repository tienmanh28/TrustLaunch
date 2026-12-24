import {isOwnerReview, isPortfolioPublic} from '../../app/presentation';
import {Link} from 'react-router-dom';
import {journeyProject as project, journeySteps} from './journey';
import './journey.css';
export function DemoJourneyPage() {
  return (
    <article className="journey-page tl-page-surface">
      <header className="journey-hero">
        <p className="journey-eyebrow">VÍ DỤ SEPOLIA · TOKEN THỬ NGHIỆM</p>
        <h1>Hành trình một dự án được tài trợ</h1>
        <p>Hiểu cách tiền được giữ, kiểm tra và giải ngân qua từng cột mốc.</p>
        <small>
          Lịch sử Project B đã đối chiếu receipt và trạng thái đến 03/10/2026.
          Không phải khoản đầu tư hay số dư hiện tại.
        </small>
      </header>
      <section className="journey-snapshot" aria-label="Dự án minh họa">
        <h2>Project B · thử nghiệm vòng đời escrow</h2>
        <p>
          Dự án kiểm chứng quy trình tài trợ bằng hai báo cáo nghiệm thu, từ góp
          vốn đến Creator rút token.
        </p>
        <dl>
          <div>
            <dt>Mục tiêu</dt>
            <dd>1.000 Mock USDC</dd>
          </div>
          <div>
            <dt>Cột mốc</dt>
            <dd>2 · 300 / 700</dd>
          </div>
          <div>
            <dt>Kết quả đã ghi nhận</dt>
            <dd>Hoàn tất · đã rút 1.000</dd>
          </div>
        </dl>
        <p className="journey-currency">
          Mock USDC có 6 chữ số thập phân, dùng cho thử nghiệm, không có giá trị
          tiền thật.
        </p>
      </section>
      <section aria-labelledby="journey-stages">
        <h2 id="journey-stages">Từ góp vốn đến nhận thanh toán</h2>
        <ol className="journey-timeline">
          {journeySteps.map((step, index) => (
            <li key={step.tx}>
              <span className="journey-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <small>{step.actor}{'call' in step && <> · <code className="journey-call">{step.call}</code></>}</small>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <details>
                  <summary>Bằng chứng Sepolia</summary>
                  <dl>
                    <div>
                      <dt>Sự kiện</dt>
                      <dd>{step.event}</dd>
                    </div>
                    <div>
                      <dt>Block</dt>
                      <dd>{step.block}</dd>
                    </div>
                    <div>
                      <dt>Giao dịch</dt>
                      <dd>{step.tx}</dd>
                    </div>
                  </dl>
                  <a
                    className="tl-link"
                    href={`https://sepolia.etherscan.io/tx/${step.tx}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Xem giao dịch trên Etherscan ↗
                  </a>
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="journey-refund">
        <p className="journey-eyebrow">
          TÌNH HUỐNG GIẢ ĐỊNH · KHÔNG XẢY RA Ở PROJECT B
        </p>
        <h2>Nếu cột mốc tiếp theo thất bại?</h2>
        <p>
          Sau lần từ chối đầu, Creator có một cơ hội sửa bằng chứng trong hạn.
          Hai lần từ chối hoặc hết hạn theo điều kiện hợp đồng có thể mở hoàn
          tiền.
        </p>
        <p>
          Ví dụ: đã finalize 300 trên tổng 1.000 Mock USDC, quỹ hoàn tiền còn
          700. Người góp vốn tự gọi claimRefund để nhận phần theo tỷ lệ đóng
          góp; có thể có làm tròn.
        </p>
        <p>
          <strong>
            Khoản đã ghi nhận cho Creator rút không thuộc quỹ hoàn tiền. Token
            Creator đã rút không tự động được thu hồi.
          </strong> TrustLaunch không bảo đảm hoàn lại toàn bộ vốn.
        </p>
      </section>
      <footer className="journey-links">
        <Link
          className="tl-action tl-action--secondary tl-link"
          to={`/sepolia/projects/${project.id}?registry=legacy`}
        >
          Xem dự án Sepolia · chỉ đọc
        </Link>
        {!isPortfolioPublic() && !isOwnerReview() && <Link className="tl-action tl-action--secondary tl-link" to="/activity">
          Nhật ký hoạt động mô phỏng
        </Link>}
        <details>
          <summary>Hợp đồng và nguồn kiểm chứng</summary>
          <p>
            Escrow: <code>{project.escrow}</code>
          </p>
          <p>
            Project ID: <code>{project.id}</code>
          </p>
          <p>
            Dữ liệu lưu trong hồ sơ của Project B; không truy vấn xác nhận
            mới khi mở trang.
          </p>
          <a
            className="tl-link"
            href={`https://sepolia.etherscan.io/address/${project.escrow}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Xem hợp đồng Sepolia ↗
          </a>
        </details>
      </footer>
    </article>
  );
}
