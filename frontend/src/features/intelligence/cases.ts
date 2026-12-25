import { messages } from "../../i18n";
import { calculate } from "./engine";
import { getSource } from "./sources";
import {
  unknownText,
  type FinancialMetric,
  type FundingEvent,
  type BusinessCaseStudy,
  type ResearchSection,
} from "./model";
/** Figures, dates, sources and structure live here. The words are read when they are shown, in the current language. */
const text = () => messages("research").cases;
type CaseTexts = ReturnType<typeof text>;
type StudyId = keyof CaseTexts["studies"];
type SectionId = keyof CaseTexts["sectionTitles"];
type MetricLabel = keyof CaseTexts["metricLabels"];
const metricLabel = (metricCode: string, prior = false) =>
  text().metricLabels[
    (prior ? `${metricCode}_PRIOR` : metricCode) as MetricLabel
  ];
function reported(
  entityId: string,
  metricCode: string,
  value: string,
  sourceId: string,
  year = "2025",
): FinancialMetric {
  const id = `${entityId}-${metricCode}-${year}`;
  return {
    id,
    entityId,
    metricCode,
    label: metricLabel(metricCode, year !== "2025"),
    value,
    currency: "VND",
    unit: "money",
    periodStart: `${year}-01-01`,
    periodEnd: `${year}-12-31`,
    publicationDate: getSource(sourceId)?.publicationDate ?? null,
    reportingScope: "CONSOLIDATED",
    sourceId,
    sourcePage: text().sourcePages[id as keyof CaseTexts["sourcePages"]],
    dataClassification: "REAL_REPORTED",
    verificationStatus: "VERIFIED",
    interpretation: text().consolidatedNote,
  };
}
function derived(metrics: FinancialMetric[]): FinancialMetric[] {
  const find = (code: string) =>
    metrics.find((m) => m.metricCode === code && m.periodEnd === "2025-12-31");
  const additions: FinancialMetric[] = [];
  for (const [operation, first, second] of [
    ["GROSS_MARGIN", "GROSS_PROFIT", "REVENUE"],
    ["NET_MARGIN", "NET_INCOME", "REVENUE"],
    ["OPERATING_MARGIN", "OPERATING_PROFIT", "REVENUE"],
    ["COST_RATIO", "COGS", "REVENUE"],
  ] as const) {
    const a = find(first),
      b = find(second);
    const result = calculate(operation, [a, b]);
    if (result.ok && a)
      additions.push({
        ...a,
        id: `${a.entityId}-${operation}-2025`,
        metricCode: operation,
        label: metricLabel(operation),
        value: result.value,
        currency: null,
        unit: "percent",
        dataClassification: "REAL_CALCULATED",
        formula: result.formula,
        inputIds: result.inputIds,
        interpretation: text().derivedNote(result.rounding),
      });
  }
  return [...metrics, ...additions];
}
const goldenGateMetrics = () =>
  derived([
    reported("golden-gate", "REVENUE", "7690510976578", "golden-gate-2025"),
    reported("golden-gate", "COGS", "2979838578497", "golden-gate-2025"),
    reported("golden-gate", "GROSS_PROFIT", "4710672398081", "golden-gate-2025"),
    reported("golden-gate", "OPERATING_PROFIT", "263359233601", "golden-gate-2025"),
    reported("golden-gate", "NET_INCOME", "213768494518", "golden-gate-2025"),
    reported("golden-gate", "OPERATING_CASH_FLOW", "408801421184", "golden-gate-2025"),
    reported("golden-gate", "REVENUE", "6633653937280", "golden-gate-2025", "2024"),
  ]);
const vinhomesMetrics = () =>
  derived([
    reported("vinhomes", "REVENUE", "153270923000000", "vinhomes-2025"),
    reported("vinhomes", "COGS", "106928352000000", "vinhomes-2025"),
    reported("vinhomes", "GROSS_PROFIT", "46342571000000", "vinhomes-2025"),
    reported("vinhomes", "OPERATING_PROFIT", "52437535000000", "vinhomes-2025"),
    reported("vinhomes", "NET_INCOME", "43334776000000", "vinhomes-2025"),
    reported("vinhomes", "PARENT_NET_INCOME", "41895255000000", "vinhomes-2025"),
    reported("vinhomes", "OPERATING_CASH_FLOW", "41189141000000", "vinhomes-2025"),
    reported("vinhomes", "REVENUE", "102323186000000", "vinhomes-2025", "2024"),
  ]);
const openaiMetrics = (): FinancialMetric[] => [
  ...(
    [
      ["FUNDING_ANNOUNCED", "110000000000"],
      ["PRE_MONEY", "730000000000"],
    ] as const
  ).map(
    ([metricCode, value]): FinancialMetric => ({
      id: `openai-${metricCode}`,
      entityId: "openai",
      metricCode,
      label: text().openaiLabels[metricCode],
      value,
      currency: "USD",
      unit: "money",
      periodStart: "2026-02-27",
      periodEnd: "2026-02-27",
      publicationDate: "2026-02-27",
      reportingScope: "ANNOUNCEMENT",
      sourceId: "openai-funding",
      sourcePage: text().announcementPage,
      dataClassification: "REAL_REPORTED",
      verificationStatus: "VERIFIED",
      interpretation: text().announcementNote,
    }),
  ),
  ...(
    [
      "REVENUE",
      "REVENUE_RUN_RATE",
      "NET_INCOME",
      "OPERATING_CASH_FLOW",
      "CASH_INVESTED",
    ] as const
  ).map(
    (metricCode): FinancialMetric => ({
      id: `openai-${metricCode}`,
      entityId: "openai",
      metricCode,
      label: text().openaiLabels[metricCode],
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
      interpretation: text().missingNote(unknownText()),
    }),
  ),
];
interface StudyFacts {
  id: StudyId;
  name: string;
  industryId: keyof CaseTexts["industries"];
  countryId: keyof CaseTexts["countries"];
  metrics: () => FinancialMetric[];
  /** Id, sources, and "REPORTED" where the section retells what the company published. */
  sections: [SectionId, string[]?, "REPORTED"?][];
  funding?: Pick<FundingEvent, "date" | "stage" | "sourceId">[];
  sourceIds: string[];
  demoIds: string[];
}
function study(facts: StudyFacts): BusinessCaseStudy {
  const own = () => text().studies[facts.id];
  return {
    organization: {
      id: facts.id,
      name: facts.name,
      industryId: facts.industryId,
      get industry() {
        return text().industries[facts.industryId];
      },
      get country() {
        return text().countries[facts.countryId];
      },
    },
    get summary() {
      return own().summary;
    },
    get coverage() {
      return own().coverage;
    },
    get verifiedPeriod() {
      return own().verifiedPeriod;
    },
    get metrics() {
      return facts.metrics();
    },
    sections: facts.sections.map(
      ([id, sourceIds = [], kind]): ResearchSection => ({
        id,
        get title() {
          return text().sectionTitles[id];
        },
        get paragraphs() {
          const sections: Partial<Record<SectionId, string[]>> = own().sections;
          return sections[id] ?? [];
        },
        sourceIds,
        classification: kind ? "REAL_REPORTED" : "QUALITATIVE_ANALYSIS",
      }),
    ),
    funding: (facts.funding ?? []).map(
      (event, index): FundingEvent => ({
        ...event,
        get title() {
          return own().funding[index].title;
        },
        get description() {
          return own().funding[index].description;
        },
        cashReceived: null,
      }),
    ),
    sourceIds: facts.sourceIds,
    demoIds: facts.demoIds,
    get cashFlow() {
      return own().cashFlow;
    },
  };
}
export const caseStudies: BusinessCaseStudy[] = [
  study({
    id: "openai",
    name: "OpenAI",
    industryId: "ai-software",
    countryId: "us",
    metrics: openaiMetrics,
    sections: [
      ["overview", ["openai-founding", "openai-structure"], "REPORTED"],
      ["market", ["openai-products"], "REPORTED"],
      ["model", ["openai-products"]],
      ["financial"],
      ["cash"],
      ["capital", ["openai-structure"], "REPORTED"],
      ["investor", ["openai-funding"]],
      ["macro", ["bis-chips", "gdpr", "vn-personal-data"]],
      ["risk", ["claude", "gemini"]],
    ],
    funding: [
      {
        date: "2015-12-11",
        stage: "COMMITMENT",
        sourceId: "openai-founding",
      },
      {
        date: "2025-03-31",
        stage: "ANNOUNCEMENT",
        sourceId: "openai-2025-funding",
      },
      {
        date: "2026-02-27",
        stage: "ANNOUNCEMENT",
        sourceId: "openai-funding",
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
  }),
  study({
    id: "golden-gate",
    name: "Golden Gate",
    industryId: "restaurants",
    countryId: "vietnam",
    metrics: goldenGateMetrics,
    sections: [
      ["overview", ["golden-gate-2025"], "REPORTED"],
      ["market"],
      ["model"],
      ["financial", ["golden-gate-2025"], "REPORTED"],
      ["unit"],
      ["cash", ["golden-gate-2025"]],
      ["capital", ["golden-gate-2025"]],
      ["investor"],
      ["macro"],
      ["risk"],
    ],
    sourceIds: ["golden-gate-ir", "golden-gate-2025"],
    demoIds: ["opentrace", "peer-tutor-guild"],
  }),
  study({
    id: "vinhomes",
    name: "Vinhomes",
    industryId: "real-estate",
    countryId: "vietnam",
    metrics: vinhomesMetrics,
    sections: [
      ["overview", ["vinhomes-2025"], "REPORTED"],
      ["market"],
      ["model"],
      ["financial", ["vinhomes-2025"], "REPORTED"],
      ["cash", ["vinhomes-2025"]],
      ["capital"],
      ["investor"],
      ["macro"],
      ["risk"],
    ],
    sourceIds: ["vinhomes-2025", "vinhomes-ir"],
    demoIds: ["desci-water-grid", "ecochain-regenerative"],
  }),
];
export const getCase = (id: string) =>
  caseStudies.find((c) => c.organization.id === id);
