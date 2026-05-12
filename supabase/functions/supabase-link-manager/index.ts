// Manages a user's Supabase connection: list projects, link a project to a
// build project, run SQL on the linked Supabase project, disconnect.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function refreshIfNeeded(admin: ReturnType<typeof createClient>, userId: string) {
  const { data: conn } = await admin
    .from("user_supabase_connections")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (!conn) return null;
  if (new Date(conn.expires_at).getTime() > Date.now() + 30_000) return conn;

  const clientId = Deno.env.get("SUPA_OAUTH_CLIENT_ID")!;
  const clientSecret = Deno.env.get("SUPA_OAUTH_CLIENT_SECRET")!;
  const basic = btoa(`${clientId}:${clientSecret}`);
  const r = await fetch("https://api.supabase.com/v1/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${basic}` },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: conn.refresh_token }),
  });
  if (!r.ok) throw new Error("refresh failed: " + await r.text());
  const t = await r.json();
  const expiresAt = new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString();
  await admin.from("user_supabase_connections").update({
    access_token: t.access_token,
    refresh_token: t.refresh_token ?? conn.refresh_token,
    expires_at: expiresAt,
  }).eq("user_id", userId);
  return { ...conn, access_token: t.access_token, expires_at: expiresAt };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const supa = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user } } = await supa.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = await req.json();
    const action: string = body.action;

    if (action === "status") {
      const conn = await refreshIfNeeded(admin, user.id);
      return json({ connected: !!conn });
    }

    if (action === "disconnect") {
      await admin.from("user_supabase_connections").delete().eq("user_id", user.id);
      return json({ ok: true });
    }

    const conn = await refreshIfNeeded(admin, user.id);
    if (!conn) return json({ error: "Not connected" }, 400);

    if (action === "list_projects") {
      const r = await fetch("https://api.supabase.com/v1/projects", {
        headers: { Authorization: `Bearer ${conn.access_token}` },
      });
      if (!r.ok) return json({ error: await r.text() }, r.status);
      return json({ projects: await r.json() });
    }

    if (action === "link_project") {
      const { project_id, ref, name } = body as { project_id: string; ref: string; name: string };
      // Fetch project API keys
      const keysRes = await fetch(`https://api.supabase.com/v1/projects/${ref}/api-keys`, {
        headers: { Authorization: `Bearer ${conn.access_token}` },
      });
      let anonKey: string | null = null;
      if (keysRes.ok) {
        const keys = await keysRes.json() as Array<{ name: string; api_key: string }>;
        anonKey = keys.find((k) => k.name === "anon")?.api_key ?? null;
      }
      const url = `https://${ref}.supabase.co`;
      await admin.from("projects")
        .update({
          linked_supabase_project_ref: ref,
          linked_supabase_project_name: name,
          linked_supabase_url: url,
          linked_supabase_anon_key: anonKey,
        })
        .eq("id", project_id)
        .eq("user_id", user.id);
      return json({ ok: true, url, anon_key: anonKey });
    }

    if (action === "unlink_project") {
      const { project_id } = body as { project_id: string };
      await admin.from("projects").update({
        linked_supabase_project_ref: null,
        linked_supabase_project_name: null,
        linked_supabase_url: null,
        linked_supabase_anon_key: null,
      }).eq("id", project_id).eq("user_id", user.id);
      return json({ ok: true });
    }

    if (action === "run_sql") {
      const { project_id, sql } = body as { project_id: string; sql: string };
      const { data: proj } = await admin.from("projects")
        .select("linked_supabase_project_ref")
        .eq("id", project_id).eq("user_id", user.id).single();
      const ref = proj?.linked_supabase_project_ref;
      if (!ref) return json({ error: "No linked Supabase project" }, 400);
      const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${conn.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: sql }),
      });
      const text = await r.text();
      if (!r.ok) return json({ error: text }, r.status);
      try { return json({ ok: true, result: JSON.parse(text) }); }
      catch { return json({ ok: true, result: text }); }
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: String((e as Error).message) }, 500);
  }
});