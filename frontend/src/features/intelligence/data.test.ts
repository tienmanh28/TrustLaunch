import { expect, it } from "vitest";
import { caseStudies } from "./cases";
import { profiles } from "./profiles";
import { sources } from "./sources";
import { validateMetric } from "./model";
import { validateCatalog } from "./validation";
import { MOCK_PROJECTS } from "../../mocks/projects";
import { calculate } from "./engine";
it("validates all provenance, schema, periods, links and six profiles", () =>
  expect(validateCatalog()).toEqual([]));
it("preserves demo funding and milestone baseline", () => {
  expect(profiles.map((p) => p.projectId)).toEqual(
    MOCK_PROJECTS.map((p) => p.id),
  );
  expect(
    MOCK_PROJECTS.map((p) => [
      p.id,
      p.status,
      p.fundingGoalUSDC,
      p.totalRaisedUSDC,
      p.totalReleasedUSDC,
      p.escrowBalanceUSDC,
      p.milestones.map((m) => m.status),
    ]),
  ).toEqual([
    [
      "opentrace",
      "VOTING",
      10000,
      7200,
      2000,
      5200,
      ["RELEASED", "VOTING", "NOT_STARTED"],
    ],
    [
      "desci-water-grid",
      "IN_PROGRESS",
      25000,
      25000,
      7500,
      17500,
      ["RELEASED", "IN_PROGRESS", "NOT_STARTED"],
    ],
    [
      "zk-id-vault",
      "FUNDING",
      40000,
      18400,
      0,
      18400,
      ["NOT_STARTED", "NOT_STARTED", "NOT_STARTED"],
    ],
    [
      "aurora-gas-profiler",
      "VOTING",
      12000,
      12000,
      4800,
      7200,
      ["RELEASED", "VOTING"],
    ],
    [
      "peer-tutor-guild",
      "TERMINATED",
      8000,
      8000,
      3200,
      4800,
      ["RELEASED", "REJECTED"],
    ],
    [
      "ecochain-regenerative",
      "COMPLETED",
      15000,
      15000,
      15000,
      0,
      ["RELEASED", "RELEASED", "RELEASED"],
    ],
  ]);
});
it("does not fabricate private financial performance or demo numeric results", () => {
  for (const code of [
    "REVENUE",
    "NET_INCOME",
    "OPERATING_CASH_FLOW",
    "CASH_INVESTED",
  ])
    expect(
      caseStudies[0].metrics.find((m) => m.metricCode === code)?.value,
    ).toBeNull();
  expect(
    profiles.every((p) => p.classification === "QUALITATIVE_ANALYSIS"),
  ).toBe(true);
  expect(
    caseStudies
      .flatMap((c) => c.metrics)
      .every((m) => m.dataClassification !== "TESTNET_VERIFIED"),
  ).toBe(true);
});
it("checks audited arithmetic and normalized units", () => {
  for (const c of caseStudies.slice(1)) {
    const m = (code: string) =>
      c.metrics.find(
        (m) => m.metricCode === code && m.periodEnd === "2025-12-31",
      )!;
    expect(calculate("GROSS_PROFIT", [m("REVENUE"), m("COGS")])).toMatchObject({
      ok: true,
      value: m("GROSS_PROFIT").value + ".00",
    });
  }
  expect(
    caseStudies[2].metrics.find((m) => m.metricCode === "REVENUE")?.value,
  ).toBe("153270923000000");
});
it("rejects missing provenance and wrong period lineage", () => {
  const c = caseStudies[1];
  expect(
    validateMetric({ ...c.metrics[0], sourceId: "unknown" }, sources),
  ).not.toEqual([]);
  const derived = c.metrics.find(
    (m) => m.dataClassification === "REAL_CALCULATED",
  )!;
  expect(
    validateMetric(
      derived,
      sources,
      c.metrics.map((x) =>
        x.id === derived.inputIds?.[0]
          ? { ...x, periodStart: "2024-01-01" }
          : x,
      ),
    ),
  ).not.toEqual([]);
});
it("has distinct sector analysis and investor learning", () => {
  expect(new Set(profiles.map((p) => p.problem)).size).toBe(6);
  expect(
    new Set(profiles.map((p) => p.factors.map((f) => f.name).join())).size,
  ).toBe(6);
  expect(
    profiles.every((p) =>
      p.questions.some((q) => q.question.includes("Nhà đầu tư")),
    ),
  ).toBe(true);
});
