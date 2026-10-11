/** Research data never supplies inputs to blockchain writes or demo state. */
export type DataClassification =
  | "REAL_REPORTED"
  | "REAL_CALCULATED"
  | "TESTNET_VERIFIED"
  | "QUALITATIVE_ANALYSIS"
  | "UNVERIFIED";
export type VerificationStatus = "VERIFIED" | "PARTIAL" | "UNAVAILABLE";
export type ReportingScope =
  | "CONSOLIDATED"
  | "SEPARATE"
  | "ANNOUNCEMENT"
  | "PROJECT"
  | "INVESTOR";
export interface SourceReference {
  id: string;
  title: string;
  publisher: string;
  url: string;
  publicationDate: string | null;
  reportingPeriod: string;
  section: string;
  verifiedAt: string;
  verificationStatus: VerificationStatus;
  audited: boolean;
  note: string;
  documentSha256?: string;
}
export interface FinancialMetric {
  id: string;
  entityId: string;
  metricCode: string;
  label: string;
  value: string | null;
  currency: "VND" | "USD" | null;
  unit: "money" | "percent";
  periodStart: string;
  periodEnd: string;
  publicationDate: string | null;
  reportingScope: ReportingScope;
  sourceId: string | null;
  sourcePage: string;
  dataClassification: DataClassification;
  verificationStatus: VerificationStatus;
  formula?: string;
  inputIds?: string[];
  interpretation: string;
}
export interface Organization {
  id: string;
  name: string;
  industry: string;
  country: string;
}
export interface ResearchSection {
  id: string;
  title: string;
  paragraphs: string[];
  sourceIds: string[];
  classification: "REAL_REPORTED" | "QUALITATIVE_ANALYSIS";
}
export interface RevenueStream {
  name: string;
  mechanism: string;
}
export interface CostCategory {
  name: string;
  mechanism: string;
  kind: "FIXED" | "VARIABLE" | "MIXED";
}
export interface BusinessModel {
  revenueStreams: RevenueStream[];
  costs: CostCategory[];
  acquisition: string;
  retention: string;
  workingCapital: string;
  capex: string;
  sustainability: string;
}
export interface FinancialReport {
  entityId: string;
  periodStart: string;
  periodEnd: string;
  reportingScope: ReportingScope;
  sourceId: string;
  metricIds: string[];
}
export interface FundingEvent {
  date: string;
  title: string;
  stage: "COMMITMENT" | "ANNOUNCEMENT" | "CLOSED";
  sourceId: string;
  description: string;
  cashReceived: string | null;
}
export interface InvestorRight {
  name: string;
  description: string;
  verified: boolean;
  sourceId?: string;
}
export interface EconomicFactor {
  name: string;
  mechanism: string;
  sourceIds: string[];
  jurisdiction?: string;
  effectiveDate?: string;
}
export interface RiskFactor {
  name: string;
  mechanism: string;
  mitigation: string;
}
export interface EducationalLink {
  caseId: string;
  reason: string;
}
export interface LearningQuestion {
  question: string;
  answer: string;
}
export interface BusinessCaseStudy {
  organization: Organization;
  summary: string;
  coverage: string;
  verifiedPeriod: string;
  sections: ResearchSection[];
  metrics: FinancialMetric[];
  funding: FundingEvent[];
  sourceIds: string[];
  demoIds: string[];
  cashFlow: string[];
}
export interface DemoEconomicProfile {
  projectId: string;
  classification: "QUALITATIVE_ANALYSIS";
  problem: string;
  marketValidation: string;
  customers: string;
  consequence: string;
  value: string;
  willingnessToPay: string;
  competitors: string;
  advantage: string;
  blockchain: string;
  web2: string;
  limitations: string;
  businessModel: BusinessModel;
  fundingPurpose: string;
  milestoneMeanings: string[];
  evidenceNeeded: string;
  failureCondition: string;
  factors: EconomicFactor[];
  risks: RiskFactor[];
  questions: LearningQuestion[];
  links: EducationalLink[];
  sourceIds: string[];
}
export const UNKNOWN = "Chưa có dữ liệu công khai được xác minh.";
export const classificationLabels: Record<DataClassification, string> = {
  REAL_REPORTED: "Dữ liệu doanh nghiệp công bố",
  REAL_CALCULATED: "Tính từ dữ liệu có nguồn",
  TESTNET_VERIFIED: "Dữ liệu testnet đã kiểm chứng",
  QUALITATIVE_ANALYSIS: "Phân tích giáo dục / giả thuyết",
  UNVERIFIED: "Chưa xác minh",
};
export const scopeLabels: Record<ReportingScope, string> = {
  CONSOLIDATED: "Hợp nhất",
  SEPARATE: "Riêng lẻ",
  ANNOUNCEMENT: "Thông báo giao dịch",
  PROJECT: "Dự án",
  INVESTOR: "Nhà đầu tư",
};
export function validDate(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  );
}
export function validateMetric(
  metric: FinancialMetric,
  sources: SourceReference[],
  allMetrics: FinancialMetric[] = [],
): string[] {
  const errors: string[] = [];
  if (
    !validDate(metric.periodStart) ||
    !validDate(metric.periodEnd) ||
    metric.periodStart > metric.periodEnd
  )
    errors.push("Kỳ dữ liệu không hợp lệ");
  if (metric.publicationDate && !validDate(metric.publicationDate))
    errors.push("Ngày công bố không hợp lệ");
  if (metric.value !== null && !/^-?\d+(\.\d+)?$/.test(metric.value))
    errors.push("Giá trị phải là chuỗi thập phân");
  if (
    ["UNVERIFIED", "QUALITATIVE_ANALYSIS"].includes(
      metric.dataClassification,
    ) &&
    metric.value !== null
  )
    errors.push("Thông tin chưa xác minh hoặc định tính không có KPI số");
  if (metric.value === null && metric.verificationStatus === "VERIFIED")
    errors.push("Giá trị thiếu không thể đã xác minh");
  if (metric.value !== null && metric.unit === "money" && !metric.currency)
    errors.push("Thiếu tiền tệ");
  if (metric.dataClassification === "REAL_REPORTED" && metric.value !== null) {
    const source = sources.find((s) => s.id === metric.sourceId);
    if (
      !source ||
      source.verificationStatus !== "VERIFIED" ||
      !metric.sourcePage ||
      metric.publicationDate !== source.publicationDate
    )
      errors.push("Thiếu nguồn hoặc vị trí đã xác minh");
  }
  if (metric.dataClassification === "REAL_CALCULATED") {
    if (metric.verificationStatus !== "VERIFIED")
      errors.push("Phép tính chưa đủ điều kiện xác minh");
    const inputs = (metric.inputIds ?? []).map((id) =>
      allMetrics.find((m) => m.id === id),
    );
    if (
      inputs.length &&
      inputs.some(
        (m) => m?.currency !== inputs[0]?.currency || m?.unit !== "money",
      )
    )
      errors.push("Tiền tệ hoặc đơn vị đầu vào khác nhau");
    if (!metric.formula || !metric.inputIds?.length)
      errors.push("Thiếu công thức hoặc đầu vào");
    for (const id of metric.inputIds ?? []) {
      const input = allMetrics.find((m) => m.id === id);
      if (
        !input ||
        input.dataClassification !== "REAL_REPORTED" ||
        input.verificationStatus !== "VERIFIED" ||
        input.value === null ||
        input.entityId !== metric.entityId ||
        input.reportingScope !== metric.reportingScope ||
        input.periodStart !== metric.periodStart ||
        input.periodEnd !== metric.periodEnd ||
        validateMetric(input, sources).length
      )
        errors.push("Đầu vào không tương thích hoặc chưa xác minh");
    }
  }
  return errors;
}
