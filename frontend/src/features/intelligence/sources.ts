import { messages } from "../../i18n";
import type { SourceReference } from "./model";
type SourceTexts = ReturnType<typeof messages<"research">>["sources"];
type SourceId = Exclude<keyof SourceTexts, "titleGlosses">;
/** Identity, address and dates are data. The words around them are read when they are shown, in the current language. */
const source = (
  id: SourceId,
  title: string,
  url: string,
  publicationDate: string | null,
  extra: Partial<
    Pick<
      SourceReference,
      "audited" | "verificationStatus" | "documentSha256"
    >
  > = {},
): SourceReference => ({
  id,
  title,
  get titleGloss() {
    const glosses: Partial<Record<SourceId, string>> =
      messages("research").sources.titleGlosses;
    return glosses[id];
  },
  get publisher() {
    return messages("research").sources[id].publisher;
  },
  url,
  publicationDate,
  get reportingPeriod() {
    return messages("research").sources[id].reportingPeriod;
  },
  get section() {
    return messages("research").sources[id].section;
  },
  audited: false,
  get note() {
    return messages("research").sources[id].note;
  },
  verifiedAt: "2026-10-08",
  verificationStatus: "VERIFIED",
  ...extra,
});
export const sources: SourceReference[] = [
  source(
    "openai-founding",
    "Introducing OpenAI",
    "https://openai.com/index/introducing-openai/",
    "2015-12-11",
  ),
  source(
    "openai-funding",
    "Scaling AI for everyone",
    "https://openai.com/index/scaling-ai-for-everyone/",
    "2026-02-27",
  ),
  source(
    "openai-structure",
    "Our structure",
    "https://openai.com/our-structure/",
    "2025-10-28",
  ),
  source(
    "openai-products",
    "Business pricing",
    "https://openai.com/business/pricing/",
    null,
  ),
  source(
    "golden-gate-ir",
    "Quan hệ cổ đông — Báo cáo",
    "https://ggg.com.vn/quan-he-co-dong/",
    null,
  ),
  source(
    "golden-gate-2025",
    "Báo cáo thường niên 2025 — BCTC hợp nhất đã kiểm toán",
    "https://ggg.com.vn/wp-content/uploads/2026/04/Bao-cao-thuong-nien-2025-Updated_signed.pdf",
    "2026-04-20",
    {
      audited: true,
      documentSha256:
        "3ae889c64cf71d77599fc941c92796a6be38306fb1330693477723667b488f63",
    },
  ),
  source(
    "vinhomes-2025",
    "Báo cáo thường niên Vinhomes 2025 — BCTC hợp nhất đã kiểm toán",
    "https://storage.googleapis.com/vinhomes-data-02/VIE_Vinhomes%20AR%202025%201-6_260411_Compressed_compressed.pdf",
    null,
    {
      audited: true,
      documentSha256:
        "58e21026c1f68d1474b7cebc5602910e3cb74b85ba7fdb6f13215205e7708771",
    },
  ),
  source(
    "vinhomes-ir",
    "Báo cáo tài chính Vinhomes",
    "https://vinhomes.vn/vi/bao-cao-tai-chinh",
    null,
    { verificationStatus: "UNAVAILABLE" },
  ),
  source(
    "who-water",
    "Drinking-water",
    "https://www.who.int/news-room/fact-sheets/detail/drinking-water",
    "2023-09-13",
  ),
  source(
    "gs1",
    "EPCIS and CBV Implementation Guideline 2.0",
    "https://ref.gs1.org/guidelines/epcis-cbv/2.0.0/",
    null,
  ),
  source(
    "w3c-vc",
    "Verifiable Credentials Data Model v2.0",
    "https://www.w3.org/TR/2025/REC-vc-data-model-2.0-20250515/",
    "2025-05-15",
  ),
  source(
    "ethereum-gas",
    "Gas and fees",
    "https://ethereum.org/developers/docs/gas/",
    null,
  ),
  source(
    "unesco",
    "Technology in education: A tool on whose terms?",
    "https://www.unesco.org/gem-report/en/publication/technology",
    null,
  ),
  source(
    "fao-soil",
    "Global Assessment of Soil Carbon in Grasslands",
    "https://www.fao.org/newsroom/detail/fao-publishes-its-first-global-assessment-of-soil-carbon-in-grasslands/en",
    "2023-02-14",
  ),
  source(
    "openai-2025-funding",
    "New funding to build towards AGI",
    "https://openai.com/index/march-funding-updates/",
    "2025-03-31",
  ),
  source(
    "claude",
    "Claude product overview",
    "https://claude.com/product/overview",
    null,
  ),
  source(
    "gemini",
    "Gemini — AI assistant",
    "https://gemini.google/about/",
    null,
  ),
  source(
    "gdpr",
    "The general data protection regulation",
    "https://www.consilium.europa.eu/en/policies/data-protection-regulation/",
    "2026-05-22",
  ),
  source(
    "vn-personal-data",
    "Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15",
    "https://bocongan.gov.vn/chinh-sach-phap-luat/co-so-du-lieu-van-ban/luat-bao-ve-du-lieu-ca-nhan-1753688803",
    null,
  ),
  source(
    "bis-chips",
    "Rescission of AI Diffusion Rule; chip-related controls",
    "https://media.bis.gov/sites/default/files/documents/05.07%20Recission%20of%20AI%20Diffusion%20Press%20Release%20(1)_0.pdf",
    "2025-05-12",
  ),
];
export const getSource = (id: string) => sources.find((s) => s.id === id);
