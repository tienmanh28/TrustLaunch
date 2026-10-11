import { calculate } from "./engine";
import { getSource } from "./sources";
import {
  UNKNOWN,
  type FinancialMetric,
  type BusinessCaseStudy,
  type ResearchSection,
} from "./model";
const section = (
  id: string,
  title: string,
  paragraphs: string[],
  sourceIds: string[] = [],
  reported = false,
): ResearchSection => ({
  id,
  title,
  paragraphs,
  sourceIds,
  classification: reported ? "REAL_REPORTED" : "QUALITATIVE_ANALYSIS",
});
function reported(
  entityId: string,
  metricCode: string,
  label: string,
  value: string,
  sourceId: string,
  sourcePage: string,
  year = "2025",
  interpretation = "Số liệu hợp nhất lịch sử; không đại diện từng dự án hoặc cửa hàng.",
): FinancialMetric {
  return {
    id: `${entityId}-${metricCode}-${year}`,
    entityId,
    metricCode,
    label,
    value,
    currency: "VND",
    unit: "money",
    periodStart: `${year}-01-01`,
    periodEnd: `${year}-12-31`,
    publicationDate: getSource(sourceId)?.publicationDate ?? null,
    reportingScope: "CONSOLIDATED",
    sourceId,
    sourcePage,
    dataClassification: "REAL_REPORTED",
    verificationStatus: "VERIFIED",
    interpretation,
  };
}
function derived(metrics: FinancialMetric[]): FinancialMetric[] {
  const find = (code: string) =>
    metrics.find((m) => m.metricCode === code && m.periodEnd === "2025-12-31");
  const additions: FinancialMetric[] = [];
  for (const [operation, label, first, second] of [
    ["GROSS_MARGIN", "Biên lợi nhuận gộp", "GROSS_PROFIT", "REVENUE"],
    ["NET_MARGIN", "Biên lợi nhuận ròng", "NET_INCOME", "REVENUE"],
    [
      "OPERATING_MARGIN",
      "Biên lợi nhuận hoạt động (B02 mã 30)",
      "OPERATING_PROFIT",
      "REVENUE",
    ],
    ["COST_RATIO", "Tỷ lệ giá vốn", "COGS", "REVENUE"],
  ] as const) {
    const a = find(first),
      b = find(second);
    const result = calculate(operation, [a, b]);
    if (result.ok && a)
      additions.push({
        ...a,
        id: `${a.entityId}-${operation}-2025`,
        metricCode: operation,
        label,
        value: result.value,
        currency: null,
        unit: "percent",
        dataClassification: "REAL_CALCULATED",
        formula: result.formula,
        inputIds: result.inputIds,
        interpretation: `${result.rounding}. Chỉ phản ánh báo cáo hợp nhất; không phải lợi suất nhà đầu tư. Mã 30 có thể bao gồm hoạt động tài chính theo báo cáo VAS.`,
      });
  }
  return [...metrics, ...additions];
}
const gg = derived([
  reported(
    "golden-gate",
    "REVENUE",
    "Doanh thu thuần",
    "7690510976578",
    "golden-gate-2025",
    "PDF 50 / trang in 98–99 / B02 mã 10",
  ),
  reported(
    "golden-gate",
    "COGS",
    "Giá vốn (chuẩn hóa số dương)",
    "2979838578497",
    "golden-gate-2025",
    "PDF 50 / B02 mã 11",
  ),
  reported(
    "golden-gate",
    "GROSS_PROFIT",
    "Lợi nhuận gộp",
    "4710672398081",
    "golden-gate-2025",
    "PDF 50 / B02 mã 20",
  ),
  reported(
    "golden-gate",
    "OPERATING_PROFIT",
    "Lợi nhuận thuần từ hoạt động kinh doanh",
    "263359233601",
    "golden-gate-2025",
    "PDF 50 / B02 mã 30",
  ),
  reported(
    "golden-gate",
    "NET_INCOME",
    "Lợi nhuận sau thuế hợp nhất",
    "213768494518",
    "golden-gate-2025",
    "PDF 50 / B02 mã 60",
  ),
  reported(
    "golden-gate",
    "OPERATING_CASH_FLOW",
    "Dòng tiền thuần hoạt động kinh doanh",
    "408801421184",
    "golden-gate-2025",
    "PDF 51 / trang in 100–101 / B03 mã 20",
  ),
  reported(
    "golden-gate",
    "REVENUE",
    "Doanh thu thuần (cột so sánh)",
    "6633653937280",
    "golden-gate-2025",
    "PDF 50 / B02 mã 10, cột năm trước",
    "2024",
  ),
]);
const vhm = derived([
  reported(
    "vinhomes",
    "REVENUE",
    "Doanh thu thuần",
    "153270923000000",
    "vinhomes-2025",
    "PDF 92 / trang in 182–183 / B02 mã 10; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "COGS",
    "Giá vốn (chuẩn hóa số dương)",
    "106928352000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 11; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "GROSS_PROFIT",
    "Lợi nhuận gộp",
    "46342571000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 20; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "OPERATING_PROFIT",
    "Lợi nhuận thuần từ hoạt động kinh doanh",
    "52437535000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 30; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "NET_INCOME",
    "Lợi nhuận sau thuế hợp nhất",
    "43334776000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 60; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "PARENT_NET_INCOME",
    "Lợi nhuận sau thuế thuộc công ty mẹ",
    "41895255000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 61; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "OPERATING_CASH_FLOW",
    "Dòng tiền thuần hoạt động kinh doanh",
    "41189141000000",
    "vinhomes-2025",
    "PDF 93 / trang in 184–185 / B03 mã 20; triệu VND × 1.000.000",
  ),
  reported(
    "vinhomes",
    "REVENUE",
    "Doanh thu thuần (cột so sánh)",
    "102323186000000",
    "vinhomes-2025",
    "PDF 92 / B02 mã 10, cột năm trước; triệu VND × 1.000.000",
    "2024",
  ),
]);
const openaiMetrics: FinancialMetric[] = [
  ...[
    ["FUNDING_ANNOUNCED", "Vốn mới được công bố", "110000000000"],
    ["PRE_MONEY", "Định giá trước vòng vốn", "730000000000"],
  ].map(
    ([metricCode, label, value]): FinancialMetric => ({
      id: `openai-${metricCode}`,
      entityId: "openai",
      metricCode,
      label,
      value,
      currency: "USD",
      unit: "money",
      periodStart: "2026-02-27",
      periodEnd: "2026-02-27",
      publicationDate: "2026-02-27",
      reportingScope: "ANNOUNCEMENT",
      sourceId: "openai-funding",
      sourcePage: "Đoạn thông báo vốn",
      dataClassification: "REAL_REPORTED",
      verificationStatus: "VERIFIED",
      interpretation:
        "Thông báo ngày 27/02/2026; không xác nhận tiền thực nhận, doanh thu hay lợi nhuận.",
    }),
  ),
  ...[
    ["REVENUE", "Doanh thu đã ghi nhận"],
    ["REVENUE_RUN_RATE", "Doanh thu quy đổi theo tốc độ hiện tại"],
    ["NET_INCOME", "Lợi nhuận ròng"],
    ["OPERATING_CASH_FLOW", "Dòng tiền hoạt động"],
    ["CASH_INVESTED", "Tiền đầu tư thực nhận"],
  ].map(
    ([metricCode, label]): FinancialMetric => ({
      id: `openai-${metricCode}`,
      entityId: "openai",
      metricCode,
      label,
      value: null,
      currency: "USD",
      unit: "money",
      periodStart: "2026-02-27",
      periodEnd: "2026-02-27",
      publicationDate: null,
      reportingScope: "ANNOUNCEMENT",
      sourceId: null,
      sourcePage: "",
      dataClassification: "UNVERIFIED",
      verificationStatus: "UNAVAILABLE",
      interpretation:
        UNKNOWN +
        " Bộ nguồn đang dùng không đủ để xác nhận chỉ tiêu này; không suy ra từ định giá hoặc số người đăng ký.",
    }),
  ),
];
export const caseStudies: BusinessCaseStudy[] = [
  {
    organization: {
      id: "openai",
      name: "OpenAI",
      industry: "AI & Phần mềm",
      country: "Hoa Kỳ",
    },
    summary:
      "Từ nghiên cứu AI đến sản phẩm thuê bao, API và hợp đồng doanh nghiệp: vốn lớn chưa chứng minh lợi nhuận.",
    coverage:
      "Có nguồn về sản phẩm, cơ cấu và thông báo vốn; thiếu bộ báo cáo tài chính đủ để kết luận lợi nhuận.",
    verifiedPeriod: "Thông báo 27/02/2026; cơ cấu lịch sử 28/10/2025",
    metrics: openaiMetrics,
    sections: [
      section(
        "overview",
        "Tổng quan",
        [
          "OpenAI được giới thiệu ngày 11/12/2015 dưới hình thức tổ chức nghiên cứu phi lợi nhuận. Năm 2019 có đơn vị vì lợi nhuận; cơ cấu công bố tháng 10/2025 gồm Foundation kiểm soát Group PBC.",
        ],
        ["openai-founding", "openai-structure"],
        true,
      ),
      section(
        "market",
        "Sản phẩm và thị trường",
        [
          "ChatGPT phục vụ người dùng và tổ chức; API phục vụ nhà phát triển tích hợp AI vào sản phẩm. Các gói doanh nghiệp có quản trị, hỗ trợ và điều khoản riêng.",
        ],
        ["openai-products"],
        true,
      ),
      section(
        "model",
        "Mô hình kiếm tiền",
        [
          "Phân tích cơ chế: thuê bao tạo doanh thu định kỳ; API gắn tiền thu với lượng sử dụng; hợp đồng doanh nghiệp kết hợp quyền truy cập, quản trị và hỗ trợ. Giá niêm yết không cho biết doanh thu đã thực hiện.",
          "Khách hàng có thể trả tiền nếu thời gian tiết kiệm và chất lượng đầu ra lớn hơn chi phí sử dụng, tích hợp và kiểm tra. Cần đo tỷ lệ tiếp tục dùng và chi phí phục vụ để kiểm chứng giả thuyết này.",
        ],
        ["openai-products"],
      ),
      section(
        "financial",
        "Doanh thu, chi phí, lợi nhuận",
        [
          "Phân tích chi phí: huấn luyện tạo năng lực mô hình trước khi bán; inference phát sinh khi xử lý yêu cầu. GPU, trung tâm dữ liệu, điện, nhân sự nghiên cứu và vận hành đều cần nguồn lực. Chi phí trên một yêu cầu phụ thuộc mô hình và tải, không thể tự điền số.",
          "Không tính lợi nhuận từ số người dùng hoặc định giá. Doanh thu là số ghi nhận trong kỳ; revenue run rate là phép ngoại suy tốc độ tại một thời điểm, không thay thế báo cáo cả năm.",
        ],
        [],
      ),
      section("cash", "Dòng tiền", [
        "Vốn đầu tư là dòng tiền tài chính. Khoản thu khách hàng thuộc chu kỳ bán dịch vụ; chi hạ tầng có thể ra tiền trước khi tạo doanh thu. Thiếu báo cáo dòng tiền nên chưa kết luận dòng tiền hoạt động dương.",
      ]),
      section(
        "capital",
        "Cấu trúc vốn",
        [
          "Tại tái cấu trúc 28/10/2025, công bố nêu Foundation 26%, Microsoft khoảng 27%, còn lại 47% thuộc nhân viên và nhà đầu tư. Đây là tỷ lệ tại thời điểm đó, không được dùng làm bảng sở hữu hiện tại sau vòng vốn khác.",
        ],
        ["openai-structure"],
        true,
      ),
      section(
        "investor",
        "Gọi vốn và quyền lợi nhà đầu tư",
        [
          "Cần tách thông báo, cam kết và tiền thực nhận. Thông báo 27/02/2026 nêu vốn 110 tỷ USD, định giá trước vốn 730 tỷ USD và các bên SoftBank, NVIDIA, Amazon; bộ dữ liệu không xác nhận lịch chuyển tiền.",
          "Về cơ chế, cổ đông có thể thu tiền khi bán cổ phần hoặc nhận phân phối được phê duyệt; tăng định giá chỉ là tăng giá trị trên giấy nếu chưa có giao dịch thực hiện. Không biết điều khoản thì không kết luận quyền thoái vốn hay lợi suất.",
        ],
        ["openai-funding"],
      ),
      section(
        "macro",
        "Yếu tố kinh tế và xã hội",
        [
          "Kịch bản rủi ro: hạn chế xuất khẩu chip của Hoa Kỳ có thể tác động khả năng mua thiết bị theo quốc gia và thời điểm. Cần kiểm tra quy định đang có hiệu lực trước mỗi quyết định; trang này không xác nhận một lệnh cấm cụ thể đang áp dụng.",
          "Ví dụ lịch sử Hoa Kỳ: PDF BIS tháng 05/2025 thông báo khởi động rút AI Diffusion Rule và không thực thi quy tắc đó. Điều này cho thấy phải kiểm tra đúng phiên bản chính sách, không lấy tin cũ làm lệnh cấm hiện tại.",
          "EU: GDPR áp dụng từ 25/05/2018. Việt Nam: Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15 có hiệu lực 01/01/2026. Đây là bối cảnh cần rà soát nếu triển khai dịch vụ ở phạm vi tương ứng; chưa kết luận OpenAI tuân thủ hoặc vi phạm.",
          "Nguồn cung tính toán, giá điện, lãi suất và tỷ giá có thể thay đổi chi phí vốn. Quyền dữ liệu, bản quyền, bảo mật và thói quen dùng AI của tổ chức có thể làm tăng thời gian tích hợp hoặc hạn chế khách hàng; đây là phân tích điều kiện, không phải kết luận nhân quả đã đo lường.",
        ],
        ["bis-chips", "gdpr", "vn-personal-data"],
      ),
      section(
        "risk",
        "Rủi ro",
        [
          "Claude của Anthropic và Gemini của Google là các sản phẩm AI được công bố chính thức; đây là lựa chọn để khảo sát cạnh tranh, không phải kết luận thị phần. Đối thủ cần đối chiếu theo sản phẩm: công cụ AI trả phí khác, mô hình mở và giải pháp nội bộ có thể tạo áp lực giá. Chất lượng mô hình, phân phối và hệ sinh thái tích hợp là lợi thế có thể hình thành, không bảo đảm giữ khách.",
          "Sai đầu ra, yêu cầu pháp lý theo thị trường, chi phí tính toán, phụ thuộc đối tác hạ tầng và cạnh tranh có thể làm mô hình kinh doanh kém bền vững. Không dùng huy động vốn thành công làm bằng chứng sản phẩm có lãi.",
        ],
        ["claude", "gemini"],
      ),
    ],
    funding: [
      {
        date: "2015-12-11",
        title: "Cam kết hỗ trợ nghiên cứu ban đầu",
        stage: "COMMITMENT",
        sourceId: "openai-founding",
        description:
          "Cam kết hỗ trợ 1 tỷ USD được công bố; không phải xác nhận đã chi đủ.",
        cashReceived: null,
      },
      {
        date: "2025-03-31",
        title: "Thông báo vòng vốn cùng SoftBank",
        stage: "ANNOUNCEMENT",
        sourceId: "openai-2025-funding",
        description:
          "40 tỷ USD vốn mới công bố, định giá sau vốn 300 tỷ USD; không coi là tiền đã chuyển hoặc lợi nhuận.",
        cashReceived: null,
      },
      {
        date: "2026-02-27",
        title: "Thông báo vốn và đối tác chiến lược",
        stage: "ANNOUNCEMENT",
        sourceId: "openai-funding",
        description:
          "110 tỷ USD vốn mới được công bố; định giá trước vốn 730 tỷ USD. Chưa xác minh tiền thực nhận.",
        cashReceived: null,
      },
    ],
    sourceIds: [
      "openai-founding",
      "openai-products",
      "openai-structure",
      "openai-2025-funding",
      "openai-funding",
      "claude",
      "gemini",
      "bis-chips",
      "gdpr",
      "vn-personal-data",
    ],
    demoIds: ["aurora-gas-profiler", "zk-id-vault"],
    cashFlow: [
      "Khách hàng → thuê bao / sử dụng API",
      "Doanh nghiệp → vận hành / inference",
      "Nhà đầu tư → vốn tài chính",
      "Doanh nghiệp → nghiên cứu / năng lực tính toán",
    ],
  },
  {
    organization: {
      id: "golden-gate",
      name: "Golden Gate",
      industry: "Nhà hàng & F&B",
      country: "Việt Nam",
    },
    summary:
      "Vì sao quán đông khách vẫn có thể lỗ? Đọc báo cáo hợp nhất và kinh tế của một cửa hàng riêng.",
    coverage:
      "BCTC hợp nhất 2025 trong báo cáo thường niên đã kiểm toán; chưa có số liệu từng cửa hàng hoặc Vuvuzela.",
    verifiedPeriod: "Năm tài chính 2025; cột so sánh 2024",
    metrics: gg,
    sections: [
      section(
        "overview",
        "Tổng quan",
        [
          "Nghiên cứu chuỗi nhà hàng với số liệu hợp nhất Golden Gate. Mọi KPI ở đây thuộc nhóm công ty; không gán cho thương hiệu Vuvuzela hoặc cho một quán riêng.",
        ],
        ["golden-gate-2025"],
        true,
      ),
      section("market", "Sản phẩm và thị trường", [
        "Ở góc nhìn giáo dục, nhà hàng bán bữa ăn, dịch vụ và không gian gặp gỡ. Beer club như Vuvuzela là ví dụ để thảo luận nhu cầu tụ họp và đồ uống, không phải một báo cáo tài chính riêng.",
        "Khách mục tiêu phụ thuộc menu, mức chi trả, vị trí và dịp ăn uống. Văn hóa ăn theo nhóm, du lịch và mùa vụ là giả thuyết cần đo bằng dữ liệu khách hàng từng địa điểm; không kết luận mọi quán có cùng nhu cầu.",
      ]),
      section("model", "Mô hình kiếm tiền", [
        "Chuỗi có thể dùng thương hiệu, quy trình và mua hàng chung để phục vụ nhiều địa điểm. Doanh thu cửa hàng phụ thuộc số khách thực trả, hóa đơn bình quân và tần suất quay lại.",
        "Một quán riêng cần theo dõi từng ca: số bàn, vòng quay bàn, hóa đơn sau giảm giá và hoàn trả. Công thức doanh thu = số hóa đơn thực thanh toán × giá trị bình quân sau giảm trừ; thiếu dữ liệu hóa đơn thì không điền số.",
      ]),
      section(
        "financial",
        "Doanh thu, chi phí, lợi nhuận",
        [
          "Giá vốn được trình bày riêng với chi phí bán hàng, quản lý, tài chính và thuế trong B02. Biên gộp chưa phải biên ròng; mã 30 theo báo cáo VAS có thành phần tài chính, không coi là EBIT thuần nhà hàng.",
        ],
        ["golden-gate-2025"],
        true,
      ),
      section("unit", "Một quán đông khách vẫn có thể thua lỗ", [
        "Nguyên liệu, đồ uống, hao hụt, nhân viên, thuê nhà, marketing và khấu hao bếp đều ảnh hưởng kết quả. Khách đến vì giảm giá có thể làm phần đóng góp mỗi đơn quá thấp để bù tiền thuê và nhân sự.",
        "Lãi cửa hàng = doanh thu thuần − giá vốn − chi phí vận hành phân bổ hợp lý − khấu hao − lãi vay − thuế. Cần hóa đơn POS, tồn kho, lịch ca, hợp đồng thuê, hóa đơn điện và sổ kế toán. Không lấy doanh thu tập đoàn chia số quán gọi là doanh thu thực tế mỗi quán.",
      ]),
      section(
        "cash",
        "Dòng tiền",
        [
          "Tiền thu bán hàng, tồn kho, công nợ nhà cung cấp và thanh toán chi phí tạo dòng tiền vận hành. B03 2025 có dòng tiền hoạt động được dẫn nguồn trong bảng; không dùng lợi nhuận thay cho dòng tiền.",
        ],
        ["golden-gate-2025"],
      ),
      section(
        "capital",
        "Cấu trúc vốn",
        [
          "Mở chuỗi cần chi đầu tư bếp, nội thất, đặt cọc mặt bằng và vốn lưu động trước khi cửa hàng ổn định. Vay tạo nghĩa vụ gốc/lãi; vốn cổ phần pha loãng quyền sở hữu theo điều khoản.",
          "Bảng cân đối hợp nhất công bố vay ngắn hạn, vay dài hạn và vốn chủ sở hữu. Chưa phân bổ vốn này cho từng quán.",
        ],
        ["golden-gate-2025"],
      ),
      section("investor", "Gọi vốn và quyền lợi nhà đầu tư", [
        "Cổ đông, bên cho vay và người góp tiền theo hợp đồng kinh doanh có quyền khác nhau. Phải đọc điều khoản và nghị quyết phân phối trước khi khẳng định cổ tức; chưa xác minh cổ tức trong bộ dữ liệu này.",
        "Founder có thể hưởng lương hoặc phần lợi ích sở hữu theo điều khoản, đồng thời chịu rủi ro vốn và nghĩa vụ. Quán chưa có dữ liệu thu/chi đầy đủ thì chưa tính được lợi suất của chủ quán.",
      ]),
      section("macro", "Yếu tố kinh tế và xã hội", [
        "Lạm phát thực phẩm có thể tăng giá vốn; sức mua và thu nhập ảnh hưởng khả năng giữ giá bán. Mùa du lịch và văn hóa tụ họp có thể thay đổi lượng khách theo khu vực; cần dữ liệu để kiểm chứng.",
        "Với đồ uống có cồn tại Việt Nam, cần rà soát quy định bán hàng, tuổi người mua, quảng cáo và giao thông theo hiệu lực tại thời điểm vận hành. Trang này không nêu mức phạt hoặc thuế suất chưa được xác minh.",
      ]),
      section("risk", "Rủi ro", [
        "Rủi ro gồm an toàn thực phẩm, mặt bằng đắt, nhân sự thiếu ổn định, cạnh tranh menu và mở rộng quá nhanh. Chuỗi có doanh thu lớn vẫn có thể thiếu tiền nếu đầu tư và trả nợ vượt tiền thu.",
        "Blockchain có thể ghi dấu chứng từ hoặc tiến độ tài trợ; không tự kiểm tra vệ sinh bếp, chất lượng món ăn hoặc tính hợp lệ của hóa đơn.",
      ]),
    ],
    funding: [],
    sourceIds: ["golden-gate-ir", "golden-gate-2025"],
    demoIds: ["opentrace", "peer-tutor-guild"],
    cashFlow: [
      "Khách ăn → thanh toán hóa đơn",
      "Cửa hàng → nguyên liệu / lương / thuê nhà",
      "Chuỗi → đầu tư địa điểm mới",
      "Chủ sở hữu / ngân hàng → vốn và nghĩa vụ hoàn trả",
    ],
  },
  {
    organization: {
      id: "vinhomes",
      name: "Vinhomes",
      industry: "Bất động sản",
      country: "Việt Nam",
    },
    summary:
      "Theo dõi tiền từ đất, pháp lý và xây dựng đến bàn giao; tách lợi nhuận chủ đầu tư với lợi ích người mua.",
    coverage:
      "BCTC hợp nhất đã kiểm toán 2025 trong PDF thường niên; chưa có chuỗi dòng tiền từng dự án hoặc người mua.",
    verifiedPeriod: "Năm tài chính 2025; cột so sánh 2024",
    metrics: vhm,
    sections: [
      section(
        "overview",
        "Tổng quan",
        [
          "Báo cáo thường niên bao gồm báo cáo tài chính hợp nhất đã kiểm toán. Hoạt động công bố gồm phát triển, kinh doanh bất động sản và dịch vụ liên quan; KPI không thuộc một dự án cụ thể.",
        ],
        ["vinhomes-2025"],
        true,
      ),
      section("market", "Sản phẩm và thị trường", [
        "Người mua để ở tìm giá trị sử dụng: vị trí, tiện ích, quyền hợp lệ và chất lượng bàn giao. Người mua đầu tư cần đánh giá khả năng cho thuê hoặc bán lại sau chi phí; giá chào bán chưa phải giá giao dịch thực hiện.",
      ]),
      section("model", "Mô hình kiếm tiền", [
        "Chủ đầu tư phát triển dự án từ tìm quỹ đất, quyền sử dụng đất, quy hoạch và hoàn thiện pháp lý đến hạ tầng, thiết kế, xây dựng rồi bán và bàn giao. Đây là chuỗi kinh tế khái quát; điều kiện bán từng loại đất/căn hộ cần kiểm tra theo dự án và pháp luật hiện hành.",
        "Nguồn lợi nhuận chủ đầu tư là phần còn lại sau giá vốn, chi phí bán hàng, quản lý, tài chính và thuế. Lợi nhuận hợp nhất có thể gồm hoạt động khác, không được gán cho riêng một khu đô thị.",
      ]),
      section(
        "financial",
        "Doanh thu, chi phí, lợi nhuận",
        [
          "B02 tách doanh thu, giá vốn, thu nhập/chi phí tài chính và lợi nhuận sau thuế. Lợi nhuận sau thuế hợp nhất khác phần thuộc công ty mẹ. Dữ liệu gốc triệu VND được chuẩn hóa về VND và giữ vị trí từng dòng.",
        ],
        ["vinhomes-2025"],
        true,
      ),
      section(
        "cash",
        "Dòng tiền",
        [
          "Bán hàng, khách hàng trả trước, công nợ và bàn giao xảy ra ở các thời điểm khác nhau. Tiền nhận trước có thể tạo nghĩa vụ thực hiện, chưa đồng nghĩa doanh thu hay lãi. Hàng tồn kho và khoản phải thu có thể giữ vốn trong thời gian dài.",
          "Đọc B03 song song B02; không dùng lợi nhuận kế toán để kết luận đã có đủ tiền trả nợ.",
        ],
        ["vinhomes-2025"],
      ),
      section("capital", "Cấu trúc vốn", [
        "Vốn chủ sở hữu, vay ngân hàng, trái phiếu nếu có điều khoản phù hợp và tiền khách hàng trả trước là các nguồn cần phân biệt. Khoản khách ứng trước đi kèm nghĩa vụ bàn giao; trái phiếu và vay đi kèm hạn trả, tài sản bảo đảm hoặc cam kết.",
        "Chu kỳ phát triển kéo dài làm phát sinh vốn lưu động và rủi ro thanh khoản. Cần bảng cân đối, lịch đáo hạn và tài liệu pháp lý để phân tích sâu; không suy ra khả năng trả nợ từ một KPI lợi nhuận.",
      ]),
      section("investor", "Gọi vốn và quyền lợi nhà đầu tư", [
        "Người mua để ở hưởng dịch vụ nhà ở và có chi phí bảo trì, tài chính. Người đầu tư thu lợi từ tiền thuê ròng và/hoặc bán lại thực hiện sau phí, thuế và lãi vay; không coi kỳ vọng tăng giá là lợi nhuận đã nhận.",
        "ROI chỉ tính khi đủ vốn và lợi ích ròng của chính người mua. IRR/XIRR cần ngày và chuỗi dòng tiền hai chiều; thiếu dữ liệu thì không có kết quả. Cổ đông Vinhomes có quyền theo cổ phần, khác quyền của người mua nhà và người tài trợ demo.",
      ]),
      section("macro", "Yếu tố kinh tế và xã hội", [
        "Lãi suất có thể ảnh hưởng chi phí xây dựng và khả năng vay mua nhà; tỷ giá có thể tác động chi phí nhập thiết bị và vốn ngoại tệ. Thu nhập, di cư và nhu cầu ở thật là yếu tố cần đo theo địa bàn.",
        "Tại Việt Nam, phải kiểm tra quyền sử dụng đất, quy hoạch, điều kiện bán và nghĩa vụ hợp đồng theo văn bản hiệu lực và hồ sơ dự án. Chưa xác minh kết luận pháp lý từng dự án; không coi trạng thái on-chain là giấy phép xây dựng.",
      ]),
      section("risk", "Rủi ro", [
        "Chậm pháp lý hoặc xây dựng có thể trì hoãn bàn giao và dòng tiền. Đòn bẩy, hàng tồn kho và thanh khoản thị trường có thể gây khó khăn dù có lợi nhuận kế toán.",
        "Milestone escrow giúp chia giải ngân theo đầu ra nhưng không thay cơ quan cấp phép, kiểm định công trình hay khả năng bán sản phẩm. Không có bằng chứng doanh nghiệp này sử dụng TrustLaunch.",
      ]),
    ],
    funding: [],
    sourceIds: ["vinhomes-2025", "vinhomes-ir"],
    demoIds: ["desci-water-grid", "ecochain-regenerative"],
    cashFlow: [
      "Vốn chủ sở hữu / vay / ứng trước → dự án",
      "Dự án → đất / hạ tầng / xây dựng",
      "Bàn giao → doanh thu theo chính sách kế toán",
      "Thu tiền → trả nợ / tái đầu tư / phân phối hợp lệ",
    ],
  },
];
export const getCase = (id: string) =>
  caseStudies.find((c) => c.organization.id === id);
