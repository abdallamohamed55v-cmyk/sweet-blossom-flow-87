// OAuth callback for Supabase. Exchanges the authorization code for tokens
// and stores them in user_supabase_connections.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const html = (msg: string, ok: boolean) => new Response(
    `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>${ok ? "تم الربط" : "خطأ"}</title>
    <style>body{font-family:system-ui;background:#0a0a0f;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}
    .card{background:rgba(255,255,255,.05);padding:32px;border-radius:16px;text-align:center;max-width:420px}
    h1{margin:0 0 12px}p{opacity:.7;margin:0 0 16px}</style></head>
    <body><div class="card"><h1>${ok ? "✅ تم الربط بنجاح" : "❌ فشل الربط"}</h1>
    <p>${msg}</p><p style="font-size:12px">يمكنك إغلاق هذه الصفحة الآن.</p></div>
    <script>
      try { window.opener && window.opener.postMessage({ type: "supabase-oauth", ok: ${ok} }, "*"); } catch(e){}
      setTimeout(() => { try { window.close(); } catch(e){} }, 2000);
    </script></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

  try {
    if (error) return html(error, false);
    if (!code || !state) return html("معاملات ناقصة", false);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Validate state
    const { data: stateRow } = await admin
      .from("supabase_oauth_states")
      .select("user_id")
      .eq("state", state)
      .single();
    if (!stateRow) return html("State غير صالح", false);

    // Exchange code for tokens
    const callbackUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/supabase-oauth-callback`;
    const clientId = Deno.env.get("SUPA_OAUTH_CLIENT_ID")!;
    const clientSecret = Deno.env.get("SUPA_OAUTH_CLIENT_SECRET")!;
    const basic = btoa(`${clientId}:${clientSecret}`);

    const tokenRes = await fetch("https://api.supabase.com/v1/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Authorization": `Basic ${basic}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: callbackUrl,
      }),
    });

    if (!tokenRes.ok) {
      const txt = await tokenRes.text();
      console.error("token exchange failed:", txt);
      return html("فشل تبادل الـ token: " + txt.slice(0, 200), false);
    }
    const tokens = await tokenRes.json() as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
      token_type: string;
      scope?: string;
    };

    const expiresAt = new Date(Date.now() + (tokens.expires_in - 60) * 1000).toISOString();

    await admin.from("user_supabase_connections")
      .upsert({
        user_id: stateRow.user_id,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: expiresAt,
        scope: tokens.scope ?? null,
      }, { onConflict: "user_id" });

    // Clean up state
    await admin.from("supabase_oauth_states").delete().eq("state", state);

    return html("تم ربط حساب Supabase بنجاح", true);
  } catch (e) {
    console.error("oauth callback error:", e);
    return html(String((e as Error).message), false);
  }
});