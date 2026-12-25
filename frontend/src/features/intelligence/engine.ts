import { Decimal } from "./decimal";
import { validDate, type FinancialMetric } from "./model";
import {messages} from '../../i18n';

const t = () => messages('research').engine;
export type CalculationResult =
  | {
      ok: true;
      value: string;
      formula: string;
      inputIds: string[];
      rounding: string;
    }
  | { ok: false; reason: string };
export type Operation =
  | "GROSS_PROFIT"
  | "GROSS_MARGIN"
  | "OPERATING_MARGIN"
  | "NET_MARGIN"
  | "REVENUE_GROWTH"
  | "COST_RATIO"
  | "NET_DEBT"
  | "ROE"
  | "ROA"
  | "ROI"
  | "POST_MONEY"
  | "OWNERSHIP";
const codes: Record<Operation, string[]> = {
  GROSS_PROFIT: ["REVENUE", "COGS"],
  GROSS_MARGIN: ["GROSS_PROFIT", "REVENUE"],
  OPERATING_MARGIN: ["OPERATING_PROFIT", "REVENUE"],
  NET_MARGIN: ["NET_INCOME", "REVENUE"],
  REVENUE_GROWTH: ["REVENUE", "REVENUE"],
  COST_RATIO: ["COGS", "REVENUE"],
  NET_DEBT: ["INTEREST_BEARING_DEBT", "CASH"],
  ROE: ["NET_INCOME", "AVERAGE_EQUITY"],
  ROA: ["NET_INCOME", "AVERAGE_ASSETS"],
  ROI: ["NET_INVESTMENT_GAIN", "INVESTMENT_COST"],
  POST_MONEY: ["PRE_MONEY", "NEW_PRIMARY_CAPITAL"],
  OWNERSHIP: ["NEW_PRIMARY_CAPITAL", "POST_MONEY"],
};
export const formulas: Record<Operation, string> = {
  get GROSS_PROFIT() {return t().formula_GROSS_PROFIT;},
  get GROSS_MARGIN() {return t().formula_GROSS_MARGIN;},
  get OPERATING_MARGIN() {return t().formula_OPERATING_MARGIN;},
  get NET_MARGIN() {return t().formula_NET_MARGIN;},
  get REVENUE_GROWTH() {return t().formula_REVENUE_GROWTH;},
  get COST_RATIO() {return t().formula_COST_RATIO;},
  get NET_DEBT() {return t().formula_NET_DEBT;},
  get ROE() {return t().formula_ROE;},
  get ROA() {return t().formula_ROA;},
  get ROI() {return t().formula_ROI;},
  get POST_MONEY() {return t().formula_POST_MONEY;},
  get OWNERSHIP() {return t().formula_OWNERSHIP;},
};
const fail = (reason: string): CalculationResult => ({ ok: false, reason });
export function calculate(
  operation: Operation,
  inputs: (FinancialMetric | undefined)[],
  digits = 2,
): CalculationResult {
  if (!Object.prototype.hasOwnProperty.call(codes, operation))
    return fail(t().unsupported);
  if (inputs.length !== 2 || inputs.some((m) => !m || m.value === null))
    return fail(t().missingInput);
  const [a, b] = inputs as FinancialMetric[];
  if (
    [a, b].some(
      (m) =>
        m.verificationStatus !== "VERIFIED" ||
        !["REAL_REPORTED", "REAL_CALCULATED"].includes(m.dataClassification),
    )
  )
    return fail(t().inputNotVerified);
  if (
    [a, b].some((m) =>
      m.dataClassification === "REAL_REPORTED"
        ? !m.sourceId || !m.sourcePage
        : !m.formula || !m.inputIds?.length,
    )
  )
    return fail(t().missingSource);
  if (
    a.metricCode !== codes[operation][0] ||
    b.metricCode !== codes[operation][1]
  )
    return fail(t().wrongMetric);
  if (
    !a.currency ||
    !["VND", "USD"].includes(a.currency) ||
    a.currency !== b.currency ||
    a.unit !== "money" ||
    b.unit !== "money"
  )
    return fail(t().incompatibleUnits);
  if (a.entityId !== b.entityId || a.reportingScope !== b.reportingScope)
    return fail(t().differentScope);
  if (
    [a, b].some(
      (m) =>
        !validDate(m.periodStart) ||
        !validDate(m.periodEnd) ||
        m.periodStart > m.periodEnd,
    )
  )
    return fail(t().invalidPeriod);
  if (operation === "REVENUE_GROWTH") {
    const duration = (m: FinancialMetric) =>
      Date.parse(m.periodEnd) - Date.parse(m.periodStart);
    if (
      b.periodEnd >= a.periodStart ||
      Math.abs(duration(a) - duration(b)) > 86400000 ||
      a.periodStart.slice(5) !== b.periodStart.slice(5) ||
      a.periodEnd.slice(5) !== b.periodEnd.slice(5)
    )
      return fail(t().incomparablePeriods);
  } else if (a.periodStart !== b.periodStart || a.periodEnd !== b.periodEnd)
    return fail(t().differentPeriods);
  if (operation === "ROI" && a.reportingScope !== "INVESTOR")
    return fail(t().roiNeedsInvestor);
  if (
    ["POST_MONEY", "OWNERSHIP"].includes(operation) &&
    a.reportingScope !== "ANNOUNCEMENT"
  )
    return fail(t().needsRoundScope);
  try {
    const av = Decimal.parse(a.value!),
      bv = Decimal.parse(b.value!);
    const monetary = ["GROSS_PROFIT", "NET_DEBT", "POST_MONEY"].includes(
      operation,
    );
    if (!monetary && bv.coefficient <= 0n) return fail(t().denominatorPositive);
    if (
      (operation === "GROSS_PROFIT" && bv.coefficient < 0n) ||
      (operation === "COST_RATIO" && av.coefficient < 0n) ||
      (["NET_DEBT", "POST_MONEY"].includes(operation) &&
        (av.coefficient < 0n || bv.coefficient < 0n))
    )
      return fail(t().mustBeNonNegative);
    if (operation === "OWNERSHIP" && av.subtract(bv).coefficient > 0n)
      return fail(t().capitalAboveValuation);
    if (["POST_MONEY", "OWNERSHIP"].includes(operation) && av.coefficient < 0n)
      return fail(t().negativeValuation);
    let result: Decimal;
    if (operation === "POST_MONEY") result = av.add(bv);
    else if (monetary) result = av.subtract(bv);
    else
      result = (operation === "REVENUE_GROWTH" ? av.subtract(bv) : av).multiply(
        Decimal.parse("100"),
      );
    return {
      ok: true,
      value: result.divide(monetary ? Decimal.parse("1") : bv, digits),
      formula: formulas[operation],
      inputIds: [a.id, b.id],
      rounding: t().rounding(digits),
    };
  } catch (error) {
    return fail(
      error instanceof Error ? error.message : t().invalidData,
    );
  }
}
export interface DatedCashFlow {
  date: string;
  amount: string;
  currency: string;
  investorId: string;
  sourceId: string;
  verified: boolean;
}
/** Numerical root finding only: decimal amounts remain exact until evaluating discount powers. */
export function xirr(flows: DatedCashFlow[], digits = 4): CalculationResult {
  if (
    flows.length < 2 ||
    flows.some((f) => !validDate(f.date) || !f.verified || !f.sourceId)
  )
    return fail(t().flowsNeedDates);
  if (flows.some((f) => !["VND", "USD"].includes(f.currency) || !f.investorId))
    return fail(t().missingCurrencyOrInvestor);
  if (
    flows.some(
      (f) =>
        f.currency !== flows[0].currency ||
        f.investorId !== flows[0].investorId,
    )
  )
    return fail(t().flowsDiffer);
  if (!Number.isInteger(digits) || digits < 0 || digits > 8)
    return fail(t().invalidPrecision);
  let sorted: (DatedCashFlow & { amountNumber: number })[];
  try {
    sorted = flows
      .map((f) => ({
        ...f,
        amountNumber: Number(Decimal.parse(f.amount).toString()),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return fail(t().invalidAmount);
  }
  if (
    sorted.some(
      (f) =>
        !Number.isFinite(f.amountNumber) ||
        Math.abs(f.amountNumber) > Number.MAX_SAFE_INTEGER,
    )
  )
    return fail(t().beyondPrecision);
  // Aggregate simultaneous flows, then reject multiple sign changes to avoid selecting a misleading root.
  const grouped = new Map<string, number>();
  for (const f of sorted)
    grouped.set(f.date, (grouped.get(f.date) ?? 0) + f.amountNumber);
  const sequence = [...grouped].filter(([, v]) => v !== 0);
  const changes = sequence
    .slice(1)
    .filter(([, v], i) => Math.sign(v) !== Math.sign(sequence[i][1])).length;
  if (sequence.length < 2 || sequence[0][1] >= 0 || changes !== 1)
    return fail(t().multipleRoots);
  const start = Date.parse(sequence[0][0]);
  const npv = (rate: number) =>
    sequence.reduce(
      (sum, [date, amount]) =>
        sum +
        amount /
          Math.pow(1 + rate, (Date.parse(date) - start) / (365 * 86400000)),
      0,
    );
  let low = -0.999999,
    high = 1;
  while (Math.sign(npv(low)) === Math.sign(npv(high)) && high < 1e6)
    high = high * 2 + 1;
  if (
    !Number.isFinite(npv(low)) ||
    Math.sign(npv(low)) === Math.sign(npv(high))
  )
    return fail(t().noRoot);
  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    if (Math.sign(npv(mid)) === Math.sign(npv(low))) low = mid;
    else high = mid;
  }
  const rate = (low + high) / 2;
  return {
    ok: true,
    value: Decimal.parse((rate * 100).toFixed(10)).divide(
      Decimal.parse("1"),
      digits,
    ),
    formula: t().xirrFormula,
    inputIds: flows.map((f) => f.sourceId),
    rounding: t().xirrRounding(digits),
  };
}
export function irr(
  flows: Omit<DatedCashFlow, "date">[],
  start = "2001-01-01",
): CalculationResult {
  if (!validDate(start)) return fail(t().invalidStart);
  return xirr(
    flows.map((f, i) => ({
      ...f,
      date: new Date(Date.parse(start) + i * 365 * 86400000)
        .toISOString()
        .slice(0, 10),
    })),
  );
}
