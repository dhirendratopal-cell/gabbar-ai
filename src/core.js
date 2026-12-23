export const DEPARTMENTS = [
  "Research & Strategy",
  "Product & Delivery",
  "Marketing & Growth",
  "Sales & Partnerships",
  "Customer Success & Support",
  "Finance & Operations",
];

export function validateProject(input = {}) {
  const errors = [];
  const clean = {};
  for (const field of ["title", "objective", "scope", "audience", "format", "constraints", "successCriteria"]) {
    clean[field] = String(input[field] ?? "").trim().slice(0, 4000);
  }
  clean.deadline = String(input.deadline ?? "").trim().slice(0, 40);
  clean.budget = String(input.budget ?? "₹0").trim().slice(0, 80);
  if (clean.title.length < 3) errors.push("title is required (min 3 characters)");
  if (clean.objective.length < 10) errors.push("objective is required (min 10 characters)");
  return { ok: errors.length === 0, errors, value: clean };
}

export function relevantDepartments(project) {
  const text = `${project.title} ${project.objective} ${project.scope}`.toLowerCase();
  const picks = new Set(["Product & Delivery"]);
  if (/research|market|competitor|esg|report|data|analysis/.test(text)) picks.add("Research & Strategy");
  if (/marketing|launch|seo|content|brand|social/.test(text)) picks.add("Marketing & Growth");
  if (/sales|customer|client|lead|proposal|pricing|revenue/.test(text)) picks.add("Sales & Partnerships");
  if (/support|onboarding|faq|service/.test(text)) picks.add("Customer Success & Support");
  if (/budget|cost|finance|invoice|operations|process/.test(text)) picks.add("Finance & Operations");
  if (picks.size === 1) picks.add("Research & Strategy");
  return [...picks];
}

export function mockPlan(project) {
  const departments = relevantDepartments(project);
  const tasks = departments.map((department, index) => ({
    title: `${department}: ${index === 0 ? "define deliverable and acceptance criteria" : "prepare department work package"}`,
    department,
    status: index === 0 ? "in_progress" : "planned",
    priority: index === 0 ? "high" : "medium",
    dependsOn: index === 0 ? null : departments[0],
    qaStatus: "pending",
    evidence: "",
  }));
  tasks.push({
    title: "Independent QA check against brief and acceptance criteria",
    department: "Product & Delivery",
    status: "planned",
    priority: "high",
    dependsOn: departments[departments.length - 1],
    qaStatus: "pending",
    evidence: "",
  });
  return {
    mode: "mock",
    brief: {
      summary: project.objective,
      deliverables: [project.format || "Working deliverable defined in scope"],
      assumptions: ["Client-provided facts are accurate", "No spending, publishing or external sending without founder approval"],
      risks: ["Missing inputs may block execution", "Free-tier quotas may pause AI generation"],
      acceptanceCriteria: [project.successCriteria || "Deliverable matches objective and passes QA"],
    },
    departments,
    tasks,
    approvalGates: ["External messages", "Publishing", "Spending or paid services", "Contracts and refunds"],
  };
}

export function checkUsage(countToday, limit = 5) {
  return { allowed: countToday < limit, remaining: Math.max(0, limit - countToday), limit };
}

export function parseAiPlan(text, project) {
  try {
    const parsed = JSON.parse(text.replace(/^```json\s*|\s*```$/g, ""));
    if (!parsed.brief || !Array.isArray(parsed.tasks) || parsed.tasks.length === 0) throw new Error("invalid plan shape");
    parsed.tasks = parsed.tasks.slice(0, 20).map((task) => ({
      title: String(task.title || "Department task").slice(0, 300),
      department: DEPARTMENTS.includes(task.department) ? task.department : "Product & Delivery",
      status: "planned",
      priority: ["high", "medium", "low"].includes(task.priority) ? task.priority : "medium",
      dependsOn: task.dependsOn ? String(task.dependsOn).slice(0, 200) : null,
      qaStatus: "pending",
      evidence: "",
    }));
    parsed.departments = [...new Set(parsed.tasks.map((task) => task.department))];
    parsed.approvalGates = ["External messages", "Publishing", "Spending or paid services", "Contracts and refunds"];
    parsed.mode = "ai";
    return parsed;
  } catch {
    return { ...mockPlan(project), mode: "fallback", warning: "AI response could not be parsed; safe template plan used." };
  }
}
