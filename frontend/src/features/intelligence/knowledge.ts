import { messages } from "../../i18n";
export interface KnowledgeTerm {
  id: string;
  label: string;
  explanation: string;
  example: string;
  caseIds: string[];
}
type TermId = keyof ReturnType<typeof messages<"research">>["knowledge"];
const terms: [TermId, string][] = [
  ["revenue", "vinhomes"],
  ["gross-profit", "golden-gate"],
  ["operating-profit", "golden-gate"],
  ["net-profit", "vinhomes"],
  ["cash-flow", "vinhomes"],
  ["capex", "golden-gate"],
  ["working-capital", "golden-gate"],
  ["debt", "vinhomes"],
  ["equity", "openai"],
  ["dividend", "golden-gate"],
  ["valuation", "openai"],
  ["roi", "vinhomes"],
  ["irr", "vinhomes"],
  ["inflation", "golden-gate"],
  ["interest", "vinhomes"],
  ["exchange", "openai"],
  ["liquidity", "vinhomes"],
  ["supply-demand", "golden-gate"],
  ["unit-economics", "golden-gate"],
  ["token", "openai"],
  ["milestone", "vinhomes"],
];
/** The words are read when they are shown, in the current language. */
export const knowledge: KnowledgeTerm[] = terms.map(([id, caseId]) => ({
  id,
  get label() {
    return messages("research").knowledge[id].label;
  },
  get explanation() {
    return messages("research").knowledge[id].explanation;
  },
  get example() {
    return messages("research").knowledge[id].example;
  },
  caseIds: [caseId],
}));
