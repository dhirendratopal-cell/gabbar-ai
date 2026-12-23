export function onRequestGet({ env }) {
  return new Response(JSON.stringify({
    mockMode: env.MOCK_MODE === "true",
    supabaseUrl: env.SUPABASE_URL || "",
    supabaseAnonKey: env.SUPABASE_ANON_KEY || "",
    dailyAiLimit: Number(env.DAILY_AI_LIMIT || 5),
  }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
