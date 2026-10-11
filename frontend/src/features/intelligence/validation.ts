import { caseStudies } from "./cases";
import { profiles } from "./profiles";
import { sources } from "./sources";
import { knowledge } from "./knowledge";
import { MOCK_PROJECTS } from "../../mocks/projects";
import { calculate, type Operation } from "./engine";
import { validDate, validateMetric } from "./model";
export function validateCatalog(): string[] {
  const errors: string[] = [];
  const unique = (values: string[], name: string) => {
    if (new Set(values).size !== values.length) errors.push(`Trùng ID ${name}`);
  };
  unique(
    sources.map((s) => s.id),
    "nguồn",
  );
  unique(
    caseStudies.map((c) => c.organization.id),
    "doanh nghiệp",
  );
  unique(
    profiles.map((p) => p.projectId),
    "demo",
  );
  const sourceIds = new Set(sources.map((s) => s.id)),
    caseIds = new Set(caseStudies.map((c) => c.organization.id)),
    demoIds = new Set(MOCK_PROJECTS.map((p) => p.id));
  const checkRefs = (ids: string[], where: string) => {
    for (const id of ids)
      if (!sourceIds.has(id))
        errors.push(`Nguồn không tồn tại: ${where}/${id}`);
  };
  for (const s of sources) {
    if (
      !/^https:\/\//.test(s.url) ||
      !s.title ||
      !s.publisher ||
      !s.section ||
      !s.reportingPeriod ||
      !validDate(s.verifiedAt) ||
      (s.publicationDate !== null && !validDate(s.publicationDate))
    )
      errors.push(`Nguồn không đủ metadata: ${s.id}`);
    if (s.documentSha256 && !/^[a-f0-9]{64}$/.test(s.documentSha256))
      errors.push(`Hash tài liệu sai: ${s.id}`);
  }
  for (const c of caseStudies) {
    checkRefs(c.sourceIds, c.organization.id);
    unique(
      c.metrics.map((m) => m.id),
      `chỉ số ${c.organization.id}`,
    );
    for (const m of c.metrics) {
      if (m.entityId !== c.organization.id) errors.push(`Sai entity: ${m.id}`);
      errors.push(
        ...validateMetric(m, sources, c.metrics).map((e) => `${m.id}: ${e}`),
      );
    }
    for (const m of c.metrics.filter(
      (m) => m.dataClassification === "REAL_CALCULATED",
    )) {
      const result = calculate(
        m.metricCode as Operation,
        (m.inputIds ?? []).map((id) =>
          c.metrics.find((input) => input.id === id),
        ),
      );
      if (
        !result.ok ||
        result.value !== m.value ||
        result.formula !== m.formula
      )
        errors.push(`Kết quả hoặc công thức không khớp: ${m.id}`);
    }
    for (const s of c.sections) {
      checkRefs(s.sourceIds, s.id);
      if (s.classification === "REAL_REPORTED" && !s.sourceIds.length)
        errors.push(`Claim thiếu nguồn: ${s.id}`);
    }
    for (const f of c.funding) {
      checkRefs([f.sourceId], f.title);
      if (!validDate(f.date)) errors.push(`Ngày funding sai: ${f.title}`);
    }
    for (const id of c.demoIds)
      if (!demoIds.has(id)) errors.push(`Liên kết demo sai: ${id}`);
  }
  for (const p of profiles) {
    if (!demoIds.has(p.projectId))
      errors.push(`Demo không tồn tại: ${p.projectId}`);
    if (p.classification !== "QUALITATIVE_ANALYSIS")
      errors.push(`Phân loại demo sai: ${p.projectId}`);
    const demo = MOCK_PROJECTS.find((d) => d.id === p.projectId);
    if (p.milestoneMeanings.length !== demo?.milestones.length)
      errors.push(`Thiếu phân tích cột mốc: ${p.projectId}`);
    checkRefs(p.sourceIds, p.projectId);
    for (const f of p.factors) checkRefs(f.sourceIds, p.projectId);
    if (
      p.questions.length < 7 ||
      p.risks.length < 6 ||
      !p.businessModel.revenueStreams.length
    )
      errors.push(`Hồ sơ demo thiếu nội dung: ${p.projectId}`);
    for (const l of p.links)
      if (!caseIds.has(l.caseId) || !l.reason)
        errors.push(`Liên kết giáo dục sai: ${p.projectId}`);
  }
  for (const id of demoIds)
    if (!profiles.some((p) => p.projectId === id))
      errors.push(`Thiếu hồ sơ: ${id}`);
  for (const term of knowledge)
    for (const id of term.caseIds)
      if (!caseIds.has(id)) errors.push(`Liên kết từ điển sai: ${term.id}`);
  return errors;
}
