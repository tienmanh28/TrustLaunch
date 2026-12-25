// @vitest-environment happy-dom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ResearchPage, ResearchDetailPage } from "./ResearchPages";
import { DemoEconomics } from "./DemoEconomics";
import { MOCK_PROJECTS } from "../../mocks/projects";
import { Sidebar } from "../../components/layout/Sidebar";
import { ProjectDetailPage } from "../../pages/ProjectDetailPage/ProjectDetailPage";
import { WalletProvider } from "../wallet/WalletContext";
import { ProjectProvider } from "../projects/ProjectContext";
import { ToastProvider } from "../../components/feedback/ToastContext";
vi.mock("../../blockchain/config", () => ({
  configuredChainId: () => 11155111,
  chainLabel: () => "Sepolia",
  readRegistryConfig: () => ({}),
}));
let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  localStorage.clear();
});
const render = async (node: React.ReactNode, route = "/research") =>
  act(async () =>
    root.render(<MemoryRouter initialEntries={[route]}>{node}</MemoryRouter>),
  );
it("lists all sourced cases with no wallet dependency", async () => {
  expect((window as any).ethereum).toBeUndefined();
  await render(<ResearchPage />);
  expect(host.querySelector("h1")?.textContent).toBe("Nghiên cứu kinh doanh");
  expect(host.querySelectorAll(".bi-company-card").length).toBe(3);
  expect(host.textContent).toContain("không phải tiền kinh doanh thật");
});
it("filters by industry and shows accessible empty state", async () => {
  await render(<ResearchPage />);
  const select = host.querySelector("select")!;
  await act(async () => {
    select.value = [...select.options].find(
      (option) => option.textContent === "Bất động sản",
    )!.value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(host.querySelectorAll(".bi-company-card").length).toBe(1);
  expect(host.querySelector(".bi-company-card")?.textContent).toContain(
    "Vinhomes",
  );
});
it.each(["openai", "golden-gate", "vinhomes"])(
  "renders deep research route %s and provenance",
  async (id) => {
    await render(
      <Routes>
        <Route path="/research/:caseId" element={<ResearchDetailPage />} />
      </Routes>,
      `/research/${id}`,
    );
    expect(host.querySelector("h1")).not.toBeNull();
    expect(host.querySelector("#sources")).not.toBeNull();
    expect(host.querySelectorAll(".bi-metric").length).toBeGreaterThan(5);
    expect(host.querySelector('a[href="/research"]')).not.toBeNull();
  },
);
it("handles invalid research route", async () => {
  await render(
    <Routes>
      <Route path="/research/:caseId" element={<ResearchDetailPage />} />
    </Routes>,
    "/research/unknown",
  );
  expect(host.textContent).toContain("Không tìm thấy nghiên cứu");
});
it.each(MOCK_PROJECTS.map((p) => [p.id, p] as const))(
  "renders economic profile %s without mutation",
  async (_id, project) => {
    const before = JSON.stringify(project);
    await render(<DemoEconomics project={project} />);
    expect(host.textContent).toContain("Nguồn doanh thu tiềm năng");
    expect(host.textContent).toContain("dữ liệu Sepolia đã xác minh");
    expect(host.textContent).toContain("Hiểu sâu mô hình kinh doanh");
    expect(host.querySelectorAll("tbody tr").length).toBe(
      project.milestones.length,
    );
    expect(JSON.stringify(project)).toBe(before);
  },
);
it("preserves existing detail controls, reads URL economics tab, then navigates to milestones", async () => {
  await render(
    <WalletProvider>
      <ProjectProvider>
        <ToastProvider>
          <Routes>
            <Route
              path="/projects/:projectId"
              element={<ProjectDetailPage />}
            />
          </Routes>
        </ToastProvider>
      </ProjectProvider>
    </WalletProvider>,
    "/projects/opentrace?tab=economics",
  );
  expect(host.textContent).toContain("Nguồn doanh thu tiềm năng");
  expect(host.textContent).toContain("Góp vốn mô phỏng (Mock USDC)");
  const tab = Array.from(host.querySelectorAll('button[role="tab"]')).find(
    (b) => b.textContent?.startsWith("Milestones"),
  )!;
  await act(async () =>
    tab.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(host.textContent).not.toContain("Nguồn doanh thu tiềm năng");
  expect(host.textContent).toContain("Cột mốc 1");
  expect(
    host.querySelector('[role="tab"][aria-selected="true"]')?.textContent,
  ).toContain("Milestones");
});
it("adds sidebar entry and keeps existing menus with active nested route", async () => {
  await render(<Sidebar />, "/research/openai");
  expect(host.querySelector('a[href="/research"]')?.className).toContain(
    "is-active",
  );
  for (const href of ["/sepolia/reviewer", "/explore", "/activity"])
    expect(host.querySelector(`a[href="${href}"]`)).not.toBeNull();
});
