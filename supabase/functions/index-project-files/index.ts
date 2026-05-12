// Embed all project files using Lovable AI Gateway (Gemini text-embedding-004 → 768d).
// We pad/truncate to 1536 dims to match the schema column.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const TARGET_DIMS = 1536;

function pad(vec: number[], dims: number): number[] {
  if (vec.length === dims) return vec;
  if (vec.length > dims) return vec.slice(0, dims);
  return vec.concat(new Array(dims - vec.length).fill(0));
}

async function embedOne(text: string, apiKey: string): Promise<number[] | null> {
  // Lovable AI Gateway → OpenAI-compatible embeddings endpoint
  const res = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: "google/text-embedding-004", input: text.slice(0, 8000) }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const vec = data?.data?.[0]?.embedding;
  return Array.isArray(vec) ? pad(vec, TARGET_DIMS) : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { projectId, force } = await req.json();
    if (!projectId) throw new Error("projectId required");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    const filterEmbed = force ? "" : "&embedding=is.null";
    const filesRes = await fetch(
      `${SUPABASE_URL}/rest/v1/ai_project_files?select=id,path,content&project_id=eq.${projectId}${filterEmbed}`,
      { headers: { apikey: SR, Authorization: `Bearer ${SR}` } }
    );
    const rows = await filesRes.json() as Array<{ id: string; path: string; content: string }>;
    if (!Array.isArray(rows)) throw new Error("Failed to load files");

    let indexed = 0, failed = 0;
    for (const r of rows) {
      const text = `${r.path}\n\n${r.content || ""}`;
      const vec = await embedOne(text, LOVABLE_API_KEY);
      if (!vec) { failed++; continue; }
      const upd = await fetch(`${SUPABASE_URL}/rest/v1/ai_project_files?id=eq.${r.id}`, {
        method: "PATCH",
        headers: {
          apikey: SR,
          Authorization: `Bearer ${SR}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          embedding: `[${vec.join(",")}]`,
          embedding_updated_at: new Date().toISOString(),
        }),
      });
      if (upd.ok) indexed++; else failed++;
    }

    return new Response(JSON.stringify({ ok: true, indexed, failed, total: rows.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
