import { mockPlan, parseAiPlan } from "../core.js";

const SYSTEM = `You are GABBAR AI, central project manager. Return ONLY valid JSON with keys brief {summary, deliverables[], assumptions[], risks[], acceptanceCriteria[]} and tasks [{title, department, priority, dependsOn}]. Departments must be exactly one of: Research & Strategy; Product & Delivery; Marketing & Growth; Sales & Partnerships; Customer Success & Support; Finance & Operations. Assign only relevant departments. Never invent revenue, clients, completion or sources. External sending, publishing and spending require founder approval.`;

export async function generatePlan(project, env = {}) {
  const provider = (env.AI_PROVIDER || "gemini").toLowerCase();
  if (env.MOCK_MODE === "true" || !env.GEMINI_API_KEY && provider === "gemini") {
    return mockPlan(project);
  }
  if (provider === "openai") {
    if (!env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OPENAI_API_KEY}` },
      body: JSON.stringify({
        model: env.OPENAI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: JSON.stringify(project) }],
      }),
    });
    if (!response.ok) throw new Error(`OpenAI request failed (${response.status})`);
    const data = await response.json();
    return parseAiPlan(data.choices?.[0]?.message?.content || "", project);
  }
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(project) }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
    }),
  });
  if (!response.ok) throw new Error(`Gemini request failed (${response.status})`);
  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
  return parseAiPlan(text, project);
}
