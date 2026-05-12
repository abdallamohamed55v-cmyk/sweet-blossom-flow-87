// deno-lint-ignore-file no-explicit-any
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  try {
    const auth = req.headers.get("Authorization") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: auth } } },
    );
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response("Unauthorized", { status: 401, headers: cors });

    const body = await req.json().catch(() => ({}));
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages = rawMessages
      .filter((m: any) => m && ["system", "user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map((m: any) => ({ role: m.role, content: m.content }))
      .slice(-50);

    if (!messages.length) return new Response("Messages are required", { status: 400, headers: cors });

    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) return new Response("AI is not configured", { status: 500, headers: cors });

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": key,
        "X-Lovable-AIG-SDK": "vercel-ai-sdk",
      },
      body: JSON.stringify({
        model: body.model || "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "You are a helpful AI assistant. Answer clearly and support markdown formatting when useful." },
          ...messages,
        ],
        stream: body.stream !== false,
      }),
    });

    if (!aiRes.ok || !aiRes.body) {
      const text = await aiRes.text();
      const friendly = aiRes.status === 429
        ? "Rate limit exceeded. Please try again shortly."
        : aiRes.status === 402
          ? "AI credits are exhausted. Please add credits in workspace usage settings."
          : text;
      return new Response(friendly, { status: aiRes.status, headers: cors });
    }

    return new Response(aiRes.body, {
      headers: {
        ...cors,
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return new Response((error as Error).message || "Chat failed", { status: 500, headers: cors });
  }
});
