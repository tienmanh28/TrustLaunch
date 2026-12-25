// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { applyLocaleForTest } from "../../i18n";
import { MOCK_PROJECTS } from "../../mocks/projects";
import { caseStudies } from "./cases";
import { EconomicsPage } from "./EconomicsPage";
import { formatMetric } from "./ResearchUI";
import { ResearchDetailPage, ResearchPage } from "./ResearchPages";

/** Vietnamese titles of the original documents; the page adds an English gloss after each. */
const SOURCE_TITLES = [
  "Quan hệ cổ đông — Báo cáo",
  "Báo cáo thường niên 2025 — BCTC hợp nhất đã kiểm toán",
  "Báo cáo thường niên Vinhomes 2025 — BCTC hợp nhất đã kiểm toán",
  "Báo cáo tài chính Vinhomes",
  "Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15",
];
const VIETNAMESE =
  /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  applyLocaleForTest("en");
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  applyLocaleForTest("vi");
});
async function open(path: string) {
  await act(async () =>
    root.render(
      <MemoryRouter key={path} initialEntries={[path]}>
        <Routes>
          <Route path="/research" element={<ResearchPage />} />
          <Route path="/research/:caseId" element={<ResearchDetailPage />} />
          <Route
            path="/research/mo-hinh/:projectId"
            element={<EconomicsPage />}
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
}
/** Every text node, and every attribute that is read out or shown. */
function vietnameseLeft(): string[] {
  const texts: string[] = [];
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? "");
  for (const element of host.querySelectorAll("*"))
    for (const name of ["aria-label", "title", "placeholder", "alt"])
      texts.push(element.getAttribute(name) ?? "");
  return texts.filter((text) =>
    VIETNAMESE.test(
      SOURCE_TITLES.reduce((rest, title) => rest.replace(title, ""), text),
    ),
  );
}

it("shows the research list in English", async () => {
  await open("/research");
  expect(host.querySelector("h1")?.textContent).toBe("Business research");
  expect(host.textContent).toContain("3 case studies");
  expect(vietnameseLeft()).toEqual([]);
});
it("filters the list by industry in English", async () => {
  await open("/research");
  const select = host.querySelector("select")!;
  await act(async () => {
    select.value = [...select.options].find(
      (option) => option.textContent === "Real estate",
    )!.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(host.querySelectorAll(".bi-company-card").length).toBe(1);
  expect(host.querySelector(".bi-company-card h2")?.textContent).toBe(
    "Vinhomes",
  );
});
it.each([
  ["openai", "There are sources for the products"],
  ["golden-gate", "Gross margin"],
  ["vinhomes", "Financial year 2025"],
])("shows the study %s in English", async (id, sentence) => {
  await open(`/research/${id}`);
  expect(host.textContent).toContain(sentence);
  expect(vietnameseLeft()).toEqual([]);
});
it.each(MOCK_PROJECTS.map((project) => project.id))(
  "shows the economics page of %s in English",
  async (id) => {
    await open(`/research/mo-hinh/${id}`);
    expect(host.querySelector("h1")?.textContent).toMatch(/^Business model: /);
    expect(host.textContent).toContain(
      "Revenue: No verified public data available.",
    );
    expect(vietnameseLeft()).toEqual([]);
  },
);
it("writes the same figures with the separators of each language", () => {
  const metrics = caseStudies.find((c) => c.organization.id === "golden-gate")!
    .metrics;
  const revenue = metrics.find((m) => m.metricCode === "REVENUE")!;
  const margin = metrics.find((m) => m.metricCode === "GROSS_MARGIN")!;
  expect([revenue, margin].map(formatMetric)).toEqual([
    "VND 7,690.511 billion",
    "61.25%",
  ]);
  applyLocaleForTest("vi");
  expect([revenue, margin].map(formatMetric)).toEqual([
    "7.690,511 tỷ VND",
    "61,25%",
  ]);
});
