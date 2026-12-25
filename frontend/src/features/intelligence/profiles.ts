import { messages } from "../../i18n";
import type {
  CostCategory,
  DemoEconomicProfile,
  EconomicFactor,
  InvestorRight,
  LearningQuestion,
  RevenueStream,
  RiskFactor,
} from "./model";
/** Ids, sources and structure live here. The words are read when they are shown, in the current language. */
const text = () => messages("research").profiles;
type ProfileId = keyof ReturnType<typeof text>["studies"];
const indexes = (length: number) => Array.from({ length }, (_, i) => i);
const risk = (read: () => RiskFactor): RiskFactor => ({
  get name() {
    return read().name;
  },
  get mechanism() {
    return read().mechanism;
  },
  get mitigation() {
    return read().mitigation;
  },
});
const question = (read: () => LearningQuestion): LearningQuestion => ({
  get question() {
    return read().question;
  },
  get answer() {
    return read().answer;
  },
});
export const investorEducation: InvestorRight[] = indexes(5).map((i) => ({
  get name() {
    return text().investorEducation[i].name;
  },
  get description() {
    return text().investorEducation[i].description;
  },
  verified: false,
}));
const commonRisks = indexes(3).map((i) => risk(() => text().commonRisks[i]));
const commonQuestions = indexes(4).map((i) =>
  question(() => text().commonQuestions[i]),
);
interface ProfileFacts {
  projectId: ProfileId;
  /** The real study to read next. */
  caseId: string;
  sourceIds: string[];
  factors: [EconomicFactorFacts, EconomicFactorFacts, EconomicFactorFacts];
}
interface EconomicFactorFacts {
  sourceIds: string[];
  /** The factor cites a law: where it applies, and from when. */
  law?: { effectiveDate: string };
}
function profile(facts: ProfileFacts): DemoEconomicProfile {
  const own = () => text().studies[facts.projectId];
  return {
    projectId: facts.projectId,
    classification: "QUALITATIVE_ANALYSIS",
    get problem() {
      return own().problem;
    },
    get marketValidation() {
      return own().marketValidation;
    },
    get customers() {
      return own().customers;
    },
    get consequence() {
      return own().consequence;
    },
    get value() {
      return own().value;
    },
    get willingnessToPay() {
      return own().willingnessToPay;
    },
    get competitors() {
      return own().competitors;
    },
    get advantage() {
      return own().advantage;
    },
    get blockchain() {
      return own().blockchain;
    },
    get web2() {
      return own().web2;
    },
    get limitations() {
      return own().limitations;
    },
    businessModel: {
      revenueStreams: indexes(2).map(
        (i): RevenueStream => ({
          get name() {
            return own().revenueStreams[i].name;
          },
          get mechanism() {
            return own().revenueStreams[i].mechanism;
          },
        }),
      ),
      get costs(): CostCategory[] {
        const { costs } = text();
        return [
          { name: costs.fixed, mechanism: own().fixedCosts, kind: "FIXED" },
          {
            name: costs.variable,
            mechanism: own().variableCosts,
            kind: "VARIABLE",
          },
          {
            name: costs.operating,
            mechanism: costs.operatingMechanism,
            kind: "MIXED",
          },
        ];
      },
      get acquisition() {
        return own().acquisition;
      },
      get retention() {
        return own().retention;
      },
      get workingCapital() {
        return own().workingCapital;
      },
      get capex() {
        return own().capex;
      },
      get sustainability() {
        return own().sustainability;
      },
    },
    get fundingPurpose() {
      return own().fundingPurpose;
    },
    get milestoneMeanings() {
      return own().milestoneMeanings;
    },
    get evidenceNeeded() {
      return own().evidenceNeeded;
    },
    get failureCondition() {
      return own().failureCondition;
    },
    factors: facts.factors.map(
      ({ sourceIds, law }, i): EconomicFactor => ({
        get name() {
          return own().factors[i].name;
        },
        get mechanism() {
          return own().factors[i].mechanism;
        },
        sourceIds,
        // Not spread in from a second object: spreading reads the getter, and the texts may not be there yet.
        get jurisdiction() {
          return law && text().dataLawJurisdiction;
        },
        effectiveDate: law?.effectiveDate,
      }),
    ),
    risks: [
      ...indexes(3).map((i) => risk(() => own().risks[i])),
      ...commonRisks,
    ],
    questions: [
      ...indexes(3).map((i) => question(() => own().questions[i])),
      ...commonQuestions,
    ],
    links: [
      {
        caseId: facts.caseId,
        get reason() {
          return own().linkReasons[0];
        },
      },
    ],
    sourceIds: facts.sourceIds,
  };
}
export const profiles: DemoEconomicProfile[] = [
  profile({
    projectId: "opentrace",
    caseId: "golden-gate",
    sourceIds: ["gs1"],
    factors: [
      { sourceIds: ["gs1"] },
      { sourceIds: [] },
      { sourceIds: [] },
    ],
  }),
  profile({
    projectId: "desci-water-grid",
    caseId: "vinhomes",
    sourceIds: ["who-water"],
    factors: [
      { sourceIds: ["who-water"] },
      { sourceIds: [] },
      { sourceIds: [] },
    ],
  }),
  profile({
    projectId: "zk-id-vault",
    caseId: "openai",
    sourceIds: ["w3c-vc", "vn-personal-data", "gdpr"],
    factors: [
      {
        sourceIds: ["w3c-vc", "vn-personal-data", "gdpr"],
        law: { effectiveDate: "2026-01-01" },
      },
      { sourceIds: [] },
      { sourceIds: [] },
    ],
  }),
  profile({
    projectId: "aurora-gas-profiler",
    caseId: "openai",
    sourceIds: ["ethereum-gas"],
    factors: [
      { sourceIds: ["ethereum-gas"] },
      { sourceIds: [] },
      { sourceIds: [] },
    ],
  }),
  profile({
    projectId: "peer-tutor-guild",
    caseId: "golden-gate",
    sourceIds: ["unesco"],
    factors: [
      { sourceIds: [] },
      { sourceIds: ["unesco"] },
      { sourceIds: [] },
    ],
  }),
  profile({
    projectId: "ecochain-regenerative",
    caseId: "vinhomes",
    sourceIds: ["fao-soil"],
    factors: [
      { sourceIds: ["fao-soil"] },
      { sourceIds: [] },
      { sourceIds: [] },
    ],
  }),
];
export const getProfile = (id: string) =>
  profiles.find((p) => p.projectId === id);
