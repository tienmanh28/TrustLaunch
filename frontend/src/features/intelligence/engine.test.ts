import { describe, it, expect } from "vitest";
import { Decimal } from "./decimal";
import {
  calculate,
  xirr,
  irr,
  type Operation,
  type DatedCashFlow,
} from "./engine";
import type { FinancialMetric } from "./model";
const metric = (
  metricCode: string,
  value: string | null,
  extra: Partial<FinancialMetric> = {},
): FinancialMetric => ({
  id: metricCode,
  entityId: "synthetic-test-only",
  metricCode,
  label: metricCode,
  value,
  currency: "VND",
  unit: "money",
  periodStart: "2025-01-01",
  periodEnd: "2025-12-31",
  publicationDate: "2026-03-01",
  reportingScope: "CONSOLIDATED",
  sourceId: "synthetic-test-source",
  sourcePage: "test",
  dataClassification: "REAL_REPORTED",
  verificationStatus: "VERIFIED",
  interpretation: "Dữ liệu synthetic chỉ dùng trong test",
  ...extra,
});
describe("exact decimal arithmetic", () => {
  it("retains values beyond Number safe integer", () =>
    expect(
      Decimal.parse("9007199254740993.12")
        .subtract(Decimal.parse("0.02"))
        .toString(),
    ).toBe("9007199254740993.10"));
  it("adds decimal fractions exactly", () =>
    expect(Decimal.parse("0.1").add(Decimal.parse("0.2")).toString()).toBe(
      "0.3",
    ));
  it.each([
    ["1.005", "1.01"],
    ["-1.005", "-1.01"],
    ["0.004", "0.00"],
  ])("rounds %s half away from zero", (input, want) =>
    expect(Decimal.parse(input).divide(Decimal.parse("1"), 2)).toBe(want),
  );
  it("protects division and malformed decimal", () => {
    expect(() => Decimal.parse("NaN")).toThrow();
    expect(() => Decimal.parse("1").divide(Decimal.parse("0"))).toThrow();
    expect(() => Decimal.parse("1").divide(Decimal.parse("2"), 19)).toThrow();
  });
});
describe("financial engine", () => {
  it.each([
    ["GROSS_PROFIT", "REVENUE", "1000", "COGS", "600", "400.00"],
    ["GROSS_MARGIN", "GROSS_PROFIT", "400", "REVENUE", "1000", "40.00"],
    ["OPERATING_MARGIN", "OPERATING_PROFIT", "50", "REVENUE", "1000", "5.00"],
    ["NET_MARGIN", "NET_INCOME", "-20", "REVENUE", "1000", "-2.00"],
    ["COST_RATIO", "COGS", "600", "REVENUE", "1000", "60.00"],
    ["NET_DEBT", "INTEREST_BEARING_DEBT", "200", "CASH", "300", "-100.00"],
    ["ROE", "NET_INCOME", "100", "AVERAGE_EQUITY", "500", "20.00"],
    ["ROA", "NET_INCOME", "100", "AVERAGE_ASSETS", "1000", "10.00"],
  ] as [Operation, string, string, string, string, string][])(
    "calculates %s",
    (op, a, av, b, bv, want) => {
      const r = calculate(op, [metric(a, av), metric(b, bv)]);
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(r.value).toBe(want);
        expect(r.inputIds).toEqual([a, b]);
        expect(r.formula).toBeTruthy();
      }
    },
  );
  it("calculates investor ROI only with investor scope", () => {
    expect(
      calculate("ROI", [
        metric("NET_INVESTMENT_GAIN", "20"),
        metric("INVESTMENT_COST", "100"),
      ]).ok,
    ).toBe(false);
    expect(
      calculate("ROI", [
        metric("NET_INVESTMENT_GAIN", "20", { reportingScope: "INVESTOR" }),
        metric("INVESTMENT_COST", "100", { reportingScope: "INVESTOR" }),
      ]),
    ).toMatchObject({ ok: true, value: "20.00" });
  });
  it("calculates explicit primary round valuation", () => {
    const extra = { reportingScope: "ANNOUNCEMENT" as const };
    expect(
      calculate("POST_MONEY", [
        metric("PRE_MONEY", "100", extra),
        metric("NEW_PRIMARY_CAPITAL", "25", extra),
      ]),
    ).toMatchObject({ ok: true, value: "125.00" });
    expect(
      calculate("OWNERSHIP", [
        metric("NEW_PRIMARY_CAPITAL", "25", extra),
        metric("POST_MONEY", "125", extra),
      ]),
    ).toMatchObject({ ok: true, value: "20.00" });
    expect(
      calculate("POST_MONEY", [
        metric("PRE_MONEY", "100", extra),
        metric("FUNDING_ANNOUNCED", "25", extra),
      ]).ok,
    ).toBe(false);
  });
  it("validates comparable historical periods", () => {
    expect(
      calculate("REVENUE_GROWTH", [
        metric("REVENUE", "120"),
        metric("REVENUE", "100", {
          periodStart: "2024-01-01",
          periodEnd: "2024-12-31",
        }),
      ]),
    ).toMatchObject({ ok: true, value: "20.00" });
    expect(
      calculate("REVENUE_GROWTH", [
        metric("REVENUE", "120"),
        metric("REVENUE", "100"),
      ]).ok,
    ).toBe(false);
  });
  it.each([
    { currency: "USD" },
    { entityId: "other" },
    { reportingScope: "SEPARATE" },
    { periodEnd: "2025-06-30" },
    { periodStart: "2025-02-30" },
    { periodStart: "2026-01-01" },
    { unit: "percent" },
    { dataClassification: "TESTNET_VERIFIED" },
    { verificationStatus: "UNAVAILABLE" },
    { sourceId: null },
    { value: null },
    { value: "NaN" },
  ] as Partial<FinancialMetric>[])(
    "rejects incompatible or missing inputs %j",
    (extra) =>
      expect(
        calculate("NET_MARGIN", [
          metric("NET_INCOME", "100", extra),
          metric("REVENUE", "1000"),
        ]).ok,
      ).toBe(false),
  );
  it("rejects runtime operation and unnormalized costs", () => {
    expect(xirr([flow("2025-01-01", "-100", {currency:"mUSDC"}),flow("2026-01-01", "110", {currency:"mUSDC"})]).ok).toBe(false);
    expect(calculate("UNKNOWN" as Operation, []).ok).toBe(false);
    expect(
      calculate("GROSS_PROFIT", [
        metric("REVENUE", "100"),
        metric("COGS", "-10"),
      ]).ok,
    ).toBe(false);
    expect(
      calculate("NET_DEBT", [
        metric("INTEREST_BEARING_DEBT", "-1"),
        metric("CASH", "10"),
      ]).ok,
    ).toBe(false);
  });
  it("rejects zero/negative denominator and incorrect metric codes", () => {
    expect(
      calculate("NET_MARGIN", [
        metric("NET_INCOME", "100"),
        metric("REVENUE", "0"),
      ]).ok,
    ).toBe(false);
    expect(
      calculate("NET_MARGIN", [
        metric("NET_INCOME", "100"),
        metric("REVENUE", "-100"),
      ]).ok,
    ).toBe(false);
    expect(
      calculate("NET_MARGIN", [
        metric("NET_INCOME", "100"),
        metric("COGS", "100"),
      ]).ok,
    ).toBe(false);
    expect(calculate("NET_MARGIN", []).ok).toBe(false);
  });
});
const flow = (
  date: string,
  amount: string,
  extra: Partial<DatedCashFlow> = {},
): DatedCashFlow => ({
  date,
  amount,
  currency: "VND",
  investorId: "test-investor",
  sourceId: "synthetic-test-only",
  verified: true,
  ...extra,
});
describe("IRR and XIRR", () => {
  it("finds dated annual return", () =>
    expect(
      xirr([flow("2025-01-01", "-100"), flow("2026-01-01", "110")]),
    ).toMatchObject({ ok: true, value: "10.0000" }));
  it("finds negative and zero returns", () => {
    expect(
      xirr([flow("2025-01-01", "-100"), flow("2026-01-01", "90")]),
    ).toMatchObject({ ok: true, value: "-10.0000" });
    expect(
      xirr([flow("2025-01-01", "-100"), flow("2026-01-01", "100")]),
    ).toMatchObject({ ok: true, value: "0.0000" });
  });
  it("respects actual dates, not array order", () =>
    expect(
      xirr([flow("2027-01-01", "121"), flow("2025-01-01", "-100")]),
    ).toMatchObject({ ok: true, value: "10.0000" }));
  it("aggregates simultaneous flows", () =>
    expect(
      xirr([
        flow("2025-01-01", "-100"),
        flow("2026-01-01", "60"),
        flow("2026-01-01", "50"),
      ]),
    ).toMatchObject({ ok: true, value: "10.0000" }));
  it("calculates periodic IRR", () =>
    expect(
      irr(
        [flow("2025-01-01", "-100"), flow("2026-01-01", "110")].map(
          ({ date, ...f }) => f,
        ),
      ),
    ).toMatchObject({ ok: true, value: "10.0000" }));
  it.each(
    [
      [],
      [flow("2025-01-01", "-100")],
      [flow("2025-01-01", "100"), flow("2026-01-01", "110")],
      [flow("2025-01-01", "-100"), flow("2025-01-01", "110")],
      [
        flow("2025-01-01", "-100"),
        flow("2026-01-01", "230"),
        flow("2027-01-01", "-132"),
      ],
      [
        flow("2025-01-01", "-100"),
        flow("2026-01-01", "110", { currency: "USD" }),
      ],
      [
        flow("2025-01-01", "-100"),
        flow("2026-01-01", "110", { verified: false }),
      ],
      [flow("2025-01-01", "-100"), flow("2026-01-01", "110", { sourceId: "" })],
      [flow("2025-01-01", "-100"), flow("2026-01-01", "NaN")],
      [flow("2025-01-01", "-100"), flow("2026-02-30", "110")],
      [
        flow("2025-01-01", "-100"),
        flow("2026-01-01", "110", { investorId: "other" }),
      ],
    ].map((flows) => ({ flows })),
  )("rejects incomplete/ambiguous flows %#", ({ flows }) =>
    expect(xirr(flows).ok).toBe(false),
  );
});
