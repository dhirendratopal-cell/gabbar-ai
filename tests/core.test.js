import test from "node:test";
import assert from "node:assert/strict";
import { validateProject, mockPlan, checkUsage, parseAiPlan } from "../src/core.js";
import { generatePlan } from "../src/ai/providers.js";
import { onRequestPost } from "../functions/api/projects.js";

const project = { title: "ESG toolkit launch", objective: "Research market and prepare sales launch plan", scope: "Competitor research, pricing and marketing", budget: "₹0" };

test("validation rejects incomplete project", () => {
  assert.equal(validateProject({ title: "x" }).ok, false);
  assert.equal(validateProject(project).ok, true);
});

test("mock plan assigns relevant departments and QA", () => {
  const plan = mockPlan(validateProject(project).value);
  assert.ok(plan.departments.includes("Research & Strategy"));
  assert.ok(plan.tasks.some((task) => task.title.includes("QA")));
  assert.ok(plan.approvalGates.includes("Spending or paid services"));
});

test("usage limit blocks after daily limit", () => {
  assert.equal(checkUsage(4, 5).allowed, true);
  assert.equal(checkUsage(5, 5).allowed, false);
});

test("invalid AI JSON falls back safely", () => {
  assert.equal(parseAiPlan("not json", validateProject(project).value).mode, "fallback");
});

test("mock provider needs no key", async () => {
  assert.equal((await generatePlan(validateProject(project).value, { MOCK_MODE: "true" })).mode, "mock");
});

test("API mock workflow returns brief and tasks", async () => {
  const request = new Request("http://localhost/api/projects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(project) });
  const response = await onRequestPost({ request, env: { MOCK_MODE: "true", DAILY_AI_LIMIT: "5" } });
  const data = await response.json();
  assert.equal(response.status, 201);
  assert.ok(data.plan.brief.summary);
  assert.ok(data.plan.tasks.length >= 3);
});
