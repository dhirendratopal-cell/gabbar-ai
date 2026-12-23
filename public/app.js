const $ = (id) => document.getElementById(id);
let config = { mockMode: true };
const token = () => sessionStorage.getItem("gabbar_token") || "";
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function loadConfig() {
  try { config = await (await fetch("/api/config")).json(); } catch { config = { mockMode: true }; }
  $("mode").textContent = config.mockMode ? "Mock mode: workflow test, no real AI call" : `Live mode: ${config.dailyAiLimit} AI plans/day`;
  $("session").textContent = token() ? "Logged in" : config.mockMode ? "Mock user" : "Not logged in";
}

async function auth(kind) {
  if (config.mockMode) { $("authStatus").textContent = "Mock mode: login is bypassed for local testing."; return; }
  const response = await fetch(`${config.supabaseUrl}/auth/v1/${kind === "signup" ? "signup" : "token?grant_type=password"}`, {
    method: "POST",
    headers: { apikey: config.supabaseAnonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email: $("email").value, password: $("password").value }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.msg || data.message || "Authentication failed");
  if (data.access_token) sessionStorage.setItem("gabbar_token", data.access_token);
  $("authStatus").textContent = data.access_token ? "Logged in." : "Check your email to confirm your account, then login.";
  await loadConfig(); await refresh();
}

$("login").onclick = () => auth("login").catch((e) => $("authStatus").textContent = e.message);
$("signup").onclick = () => auth("signup").catch((e) => $("authStatus").textContent = e.message);
$("logout").onclick = () => { sessionStorage.removeItem("gabbar_token"); loadConfig(); };

$("projectForm").onsubmit = async (event) => {
  event.preventDefault();
  $("status").textContent = "Generating brief and task plan…";
  const payload = Object.fromEntries(new FormData(event.target));
  try {
    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Project submission failed");
    $("status").textContent = `Done. AI plans remaining today: ${data.usage.remaining}`;
    $("result").hidden = false;
    $("result").innerHTML = `<h2>${esc(data.project.title)}</h2><p>${esc(data.plan.brief.summary)}</p>
      <h3>Departments</h3><p>${data.plan.departments.map(esc).join(" · ")}</p>
      <h3>Task plan</h3>${data.plan.tasks.map((task) => `<div class="task"><strong>${esc(task.title)}</strong><br><span class="muted">${esc(task.department)} · ${esc(task.priority)} · QA ${esc(task.qaStatus)}</span></div>`).join("")}
      <h3>Approval gates</h3><p>${data.plan.approvalGates.map(esc).join(" · ")}</p>`;
    await refresh();
  } catch (error) { $("status").textContent = error.message; }
};

async function refresh() {
  try {
    const response = await fetch("/api/projects", { headers: { Authorization: `Bearer ${token()}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load projects");
    $("projects").innerHTML = data.projects.length
      ? data.projects.map((p) => `<div class="task"><strong>${esc(p.title)}</strong><br><span class="muted">${esc(p.status)} · ${esc(p.created_at || "")}</span></div>`).join("")
      : "<p class='muted'>No saved projects yet.</p>";
  } catch (error) { $("projects").innerHTML = `<p>${esc(error.message)}</p>`; }
}
$("refresh").onclick = refresh;
await loadConfig(); await refresh();
