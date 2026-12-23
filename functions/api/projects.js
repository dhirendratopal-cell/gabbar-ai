import { validateProject, checkUsage } from "../../src/core.js";
import { generatePlan } from "../../src/ai/providers.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

async function requireUser(request, env) {
  if (env.MOCK_MODE === "true") return { id: "mock-user", email: "mock@example.invalid", role: "client" };
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) throw Object.assign(new Error("Login required"), { status: 401 });
  const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw Object.assign(new Error("Invalid or expired login"), { status: 401 });
  const user = await response.json();
  const profileResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=role`, {
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
  });
  const profiles = profileResponse.ok ? await profileResponse.json() : [];
  return { ...user, role: profiles[0]?.role || "client" };
}

async function supabase(env, path, options = {}) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`Database request failed (${response.status})`);
  return response.status === 204 ? null : response.json();
}

export async function onRequestPost({ request, env }) {
  try {
    const user = await requireUser(request, env);
    const { ok, errors, value: project } = validateProject(await request.json().catch(() => ({})));
    if (!ok) return json({ error: errors.join("; ") }, 400);
    const limit = Number(env.DAILY_AI_LIMIT || 5);
    let countToday = 0;
    if (env.MOCK_MODE !== "true") {
      const today = new Date().toISOString().slice(0, 10);
      const usage = await supabase(env, `ai_usage?user_id=eq.${user.id}&usage_date=eq.${today}&select=count`);
      countToday = usage[0]?.count || 0;
    }
    const usage = checkUsage(countToday, limit);
    if (!usage.allowed) return json({ error: "Daily AI limit reached. Try again tomorrow.", usage }, 429);
    const plan = await generatePlan(project, env);
    if (env.MOCK_MODE === "true") {
      return json({ project: { id: crypto.randomUUID(), ...project, status: "planned", ownerRole: user.role }, plan, usage: { ...usage, remaining: usage.remaining - 1 } }, 201);
    }
    const [saved] = await supabase(env, "projects", {
      method: "POST",
      body: JSON.stringify({
        owner_id: user.id, title: project.title, objective: project.objective, scope: project.scope,
        audience: project.audience, deadline: project.deadline || null, budget: project.budget,
        format: project.format, constraints: project.constraints, success_criteria: project.successCriteria,
        brief: plan.brief, status: "planned",
      }),
    });
    await supabase(env, "tasks", {
      method: "POST",
      body: JSON.stringify(plan.tasks.map((task) => ({
        project_id: saved.id, owner_id: user.id, title: task.title, department: task.department,
        status: task.status, priority: task.priority, depends_on: task.dependsOn, qa_status: task.qaStatus,
      }))),
    });
    await supabase(env, "approvals", {
      method: "POST",
      body: JSON.stringify(plan.approvalGates.map((action) => ({
        project_id: saved.id, owner_id: user.id, action, status: "pending_founder_approval",
      }))),
    });
    await supabase(env, "ai_usage", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: JSON.stringify({ user_id: user.id, usage_date: new Date().toISOString().slice(0, 10), count: countToday + 1 }),
    });
    await supabase(env, "audit_events", {
      method: "POST",
      body: JSON.stringify({ project_id: saved.id, actor_id: user.id, event: "project_created_with_ai_plan", detail: { mode: plan.mode, departments: plan.departments } }),
    });
    return json({ project: saved, plan, usage: { ...usage, remaining: usage.remaining - 1 } }, 201);
  } catch (error) {
    return json({ error: error.message || "Unexpected error" }, error.status || 500);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    const user = await requireUser(request, env);
    if (env.MOCK_MODE === "true") return json({ projects: [], role: user.role });
    const filter = user.role === "founder" ? "" : `owner_id=eq.${user.id}&`;
    const projects = await supabase(env, `projects?${filter}select=*&order=created_at.desc&limit=100`);
    return json({ projects, role: user.role });
  } catch (error) {
    return json({ error: error.message || "Unexpected error" }, error.status || 500);
  }
}
