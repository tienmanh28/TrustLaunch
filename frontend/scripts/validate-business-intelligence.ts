import { mkdirSync, writeFileSync } from "node:fs";
import { validateCatalog } from "../src/features/intelligence/validation";
import { caseStudies } from "../src/features/intelligence/cases";
import { profiles } from "../src/features/intelligence/profiles";
import { sources } from "../src/features/intelligence/sources";
const errors = validateCatalog();
const report = {
  status: errors.length ? "FAIL" : "PASS",
  dataCoverage: "PARTIAL DATA COVERAGE",
  verifiedAt: "2026-10-08",
  errors,
  organizations: caseStudies.map((c) => c.organization),
  demoIds: profiles.map((p) => p.projectId),
  sources,
  metrics: caseStudies.flatMap((c) => c.metrics),
  limitations: [
    "Không có kết quả kinh doanh thật hoặc ROI/IRR của demo.",
    "Không xác nhận doanh thu/lợi nhuận/dòng tiền OpenAI trong bộ nguồn.",
    "Số tài chính Golden Gate/Vinhomes là hợp nhất, không phải cửa hàng/dự án.",
    "Không phải đồng bộ tài chính hiện tại.",
  ],
};
if (process.argv.includes("--write-evidence")) {
  mkdirSync(new URL("../../docs/evidence/business-intelligence/", import.meta.url), { recursive: true });
  writeFileSync(
    new URL(
      "../../docs/evidence/business-intelligence/source-lineage.json",
      import.meta.url,
    ),
    JSON.stringify(report, null, 2) + "\n",
  );
}
console.log(
  JSON.stringify(
    {
      status: report.status,
      dataCoverage: report.dataCoverage,
      caseCount: report.organizations.length,
      demoCount: report.demoIds.length,
      sourceCount: sources.length,
      metricCount: report.metrics.length,
      errors,
    },
    null,
    2,
  ),
);
if (errors.length) process.exitCode = 1;
