// Begins the Supabase OAuth flow so a user can link their Supabase account
// to Megsy. Returns an authorize URL that the client opens in a popup/tab.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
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
    const redirectTo: string = body.redirect_to ?? "";

    const clientId = Deno.env.get("SUPA_OAUTH_CLIENT_ID")!;
    // Callback edge function URL
    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/supabase-oauth-callback`;

    const state = crypto.randomUUID();
    // Use service role to insert state row (RLS would require auth context)
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    await admin.from("supabase_oauth_states").insert({
      state,
      user_id: user.id,
      redirect_to: redirectTo,
    });

    const url = new URL("https://api.supabase.com/v1/oauth/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", callbackUrl);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("state", state);
    url.searchParams.set(
      "scope",
      "all", // Management API: projects, db, etc.
    );

    return new Response(JSON.stringify({ authorize_url: url.toString() }), {
      headers: { ...cors, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message) }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
});