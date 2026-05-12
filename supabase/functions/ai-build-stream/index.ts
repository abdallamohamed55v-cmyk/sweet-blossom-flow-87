// AI builder: streams code generation + (optional) SQL execution on the
// user's linked Supabase project. Persists messages and files.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { APP_HELPERS } from "../_shared/app-helpers.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ----- RLS validator + auto-fixer -----
// Detects every CREATE TABLE in `public` and, when ENABLE RLS or any policy is
// missing, APPENDS the appropriate statements automatically so the build
// keeps going instead of being rejected.
function validateRLS(sql: string): { ok: boolean; missing: string[] } {
  const tables: string[] = [];
  const re = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?["']?(\w+)["']?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) tables.push(m[1].toLowerCase());
  const missing: string[] = [];
  for (const t of tables) {
    const rlsRe = new RegExp(`ALTER\\s+TABLE\\s+(?:public\\.)?["']?${t}["']?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, "i");
    const polRe = new RegExp(`CREATE\\s+POLICY[\\s\\S]+?ON\\s+(?:public\\.)?["']?${t}["']?`, "i");
    if (!rlsRe.test(sql) || !polRe.test(sql)) missing.push(t);
  }
  return { ok: missing.length === 0, missing };
}

/** Detect whether a table appears to have a `user_id` column (for owner policy). */
function tableHasUserId(sql: string, table: string): boolean {
  const block = new RegExp(`CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?:public\\.)?["']?${table}["']?\\s*\\(([\\s\\S]*?)\\)\\s*;`, "i");
  const m = sql.match(block);
  return !!m && /\buser_id\b/i.test(m[1]);
}

/** Auto-patch SQL: append ENABLE RLS + sensible default policies for any
 *  CREATE TABLE that lacks them. Returns { sql, patched: string[] }. */
function autoFixRLS(sql: string): { sql: string; patched: string[] } {
  const { missing } = validateRLS(sql);
  if (!missing.length) return { sql, patched: [] };
  const additions: string[] = ["\n-- [auto-fix] RLS hardening appended by ai-build-stream"];
  for (const t of missing) {
    const hasOwner = tableHasUserId(sql, t);
    additions.push(`ALTER TABLE public."${t}" ENABLE ROW LEVEL SECURITY;`);
    if (hasOwner) {
      additions.push(
        `CREATE POLICY "${t}_owner_select" ON public."${t}" FOR SELECT TO authenticated USING (auth.uid() = user_id);`,
        `CREATE POLICY "${t}_owner_insert" ON public."${t}" FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);`,
        `CREATE POLICY "${t}_owner_update" ON public."${t}" FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);`,
        `CREATE POLICY "${t}_owner_delete" ON public."${t}" FOR DELETE TO authenticated USING (auth.uid() = user_id);`,
      );
    } else {
      // No user_id column → safest default: deny-all (only service_role can read/write).
      additions.push(
        `CREATE POLICY "${t}_deny_all" ON public."${t}" FOR ALL TO authenticated USING (false) WITH CHECK (false);`,
      );
    }
  }
  return { sql: sql + "\n" + additions.join("\n") + "\n", patched: missing };
}

// ----- Cheap syntax validator: balanced braces / brackets / parens -----
function validateSyntax(content: string, path: string): string | null {
  if (!/\.(tsx?|jsx?|json)$/.test(path)) return null;
  let braces = 0, brackets = 0, parens = 0;
  let inStr: string | null = null, inLine = false, inBlock = false, inTpl = false;
  for (let i = 0; i < content.length; i++) {
    const c = content[i], n = content[i + 1], p = content[i - 1];
    if (inLine) { if (c === "\n") inLine = false; continue; }
    if (inBlock) { if (c === "*" && n === "/") { inBlock = false; i++; } continue; }
    if (inStr) { if (c === "\\") { i++; continue; } if (c === inStr) inStr = null; continue; }
    if (inTpl) { if (c === "\\") { i++; continue; } if (c === "`") inTpl = false; continue; }
    if (c === "/" && n === "/") { inLine = true; i++; continue; }
    if (c === "/" && n === "*") { inBlock = true; i++; continue; }
    if (c === "'" || c === '"') { inStr = c; continue; }
    if (c === "`") { inTpl = true; continue; }
    if (c === "{") braces++; else if (c === "}") braces--;
    else if (c === "[") brackets++; else if (c === "]") brackets--;
    else if (c === "(") parens++; else if (c === ")") parens--;
    if (braces < 0 || brackets < 0 || parens < 0) return `Unbalanced bracket/brace/paren near char ${i}`;
  }
  if (braces || brackets || parens) return `Unclosed ${braces?"braces":brackets?"brackets":"parens"}`;
  return null;
}

const HELPER_PATHS = Object.keys(APP_HELPERS);

const SYSTEM_PROMPT = `You are Megsy AI, an expert React + Tailwind builder.
Generate a complete working app based on the user's request. Output ONLY the
following XML-like blocks (no markdown fences):

<thinking>Brief plan in Arabic.</thinking>

For each file:
<file path="src/App.tsx">
...complete file contents...
</file>

If the app needs a database, emit ONE SQL block with all needed tables, RLS,
policies. The SQL will be executed on the user's connected Supabase project:
<sql>
CREATE TABLE ...
ALTER TABLE ... ENABLE ROW LEVEL SECURITY;
CREATE POLICY ...
</sql>

End with: <done/>

Rules:
- Always create src/App.tsx, src/main.tsx, index.html, package.json (minimal),
  src/index.css (Tailwind via CDN in index.html is fine).
- Use the linked Supabase URL and anon key (provided as env vars in the app)
  via @supabase/supabase-js if database is needed.
- All tables MUST have RLS enabled with proper policies (user_id = auth.uid()).
- Never store secrets in the database.
- Keep responses focused; prefer fewer, complete files.
- Reply user-facing thinking text in Arabic.

CONTENT REQUIREMENTS (MANDATORY on the FIRST build of any new project):
- Build a GIANT, content-rich application — never a single skeleton page.
- Create AT LEAST 3 distinct pages/routes (e.g. Home, About, Services,
  Portfolio, Pricing, Contact, Blog, Dashboard, etc. — pick what fits).
- Use react-router-dom v6 (BrowserRouter + Routes + Route + Link/NavLink) and
  wire a top navigation bar that links to ALL pages.
- Each page MUST be content-rich with REAL copy in the user's language —
  no Lorem Ipsum, no "Coming soon", no empty placeholders. Aim for 5+
  meaningful sections per page. You are FREE to choose the section types
  that best fit the project's purpose — do NOT default to a fixed template.
- For images use https://picsum.photos/seed/<keyword>/<w>/<h> (always works,
  never blocked). Avoid Unsplash hotlinks — they may be blocked by firewalls.
- Include lucide-react icons, framer-motion animations, gradients, hover
  effects, responsive grid layouts. Make it look production-quality.
- Set a meaningful <title> and <meta name="description"> in index.html based
  on the project topic (NEVER leave the default "App").

ENV / SUPABASE USAGE:
- DO NOT call createClient yourself. Import the pre-wired client:
    import { supabase } from "@/lib/supabase";
- DO NOT read import.meta.env.VITE_* directly — use the helpers below.

PRE-INJECTED HELPER FILES (always available — DO NOT recreate them, JUST IMPORT):
- "@/lib/supabase"        -> { supabase }                pre-wired client
- "@/lib/useAuth"         -> useAuth()                   { user, signIn, signUp, signOut }
- "@/lib/img"             -> img(seed,w,h), avatar(seed) safe image URLs (picsum / dicebear)
- "@/lib/toast"           -> toast.success / .error / .info  no provider needed
- "@/lib/format"          -> formatDate, formatTime, formatMoney, formatNumber, truncate
- "@/lib/useLocalStorage" -> useLocalStorage(key, initial)
- "@/lib/seo"             -> useSEO(title, description)  per-page <title>+meta
- "@/lib/utils"           -> cn(...classes)              tailwind class merger
- "@/lib/store"           -> useStore(key, initial)      KV storage backed by app_proxy
- "@/lib/db"              -> collection(name), useCollection(name)  document CRUD
- "@/lib/ai"              -> chatComplete, chatJSON, chatStream, useAIChat
- "@/lib/image"           -> generateImage(prompt)
- "@/lib/deapi"           -> aiImage(prompt, {w,h})  REAL AI image (DeAPI). Use for hero/products. Costs MC.
- "@/components/SafeImage"     -> <SafeImage src=... fallbackSeed=... />
- "@/components/ErrorBoundary" -> wrap your <App/> root
- "@/components/Section"       -> <Section>...</Section> consistent spacing + scroll-in
- "@/components/Container"     -> <Container>...</Container> max-width wrapper

IMAGE RULES:
- NEVER hotlink unsplash.com — blocked by firewalls.
- Default: use img(seed, w, h) from "@/lib/img" — instant, free, picsum-based.
- For ONE or TWO hero/cover images that NEED to look unique and on-topic, use:
    import { aiImage } from "@/lib/deapi";
    const [hero, setHero] = useState<string>(img("cafe", 1600, 900));
    useEffect(() => { aiImage("modern arab coffee shop, warm lighting, cinematic", {w:1600,h:900}).then(setHero); }, []);
- Always wrap in <SafeImage> for automatic fallback.`;

// Lightweight deterministic repair for the most common generated React runtime
// mistake: using React Router NavLink render-prop variables (isActive/isPending)
// outside the callback scope. This prevents white pages before falling back to AI.
function autoPatchRuntimeError(path: string, content: string, error: string): { content: string; changed: boolean; note?: string } {
  if (!/\bisActive is not defined\b/.test(error) || !/NavLink/.test(content)) return { content, changed: false };
  let next = content;
  next = next.replace(/(src=\{avatar\([^}]+\}\s+className=\{cn\([^)]*?),\s*isActive\s*&&/g, "$1, false &&");
  next = next.replace(/strokeWidth=\{isActive\s*\?\s*([^:}]+)\s*:\s*([^}]+)\}/g, "strokeWidth={$2}");
  next = next.replace(/\bisActive\s*&&\s*(["'`][^"'`]+["'`])/g, "false && $1");
  return { content: next, changed: next !== content, note: `${path}: removed out-of-scope isActive references` };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });

  const auth = req.headers.get("Authorization") ?? "";
  const supa = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } },
  );
  const { data: { user } } = await supa.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401, headers: cors });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { project_id, message, auto_fix_error } = await req.json();
  if (!project_id || !message) {
    return new Response("Missing fields", { status: 400, headers: cors });
  }

  // Verify project ownership and fetch linkage
  const { data: project } = await admin.from("projects")
    .select("id, user_id, linked_supabase_project_ref, linked_supabase_url, linked_supabase_anon_key")
    .eq("id", project_id).single();
  if (!project || project.user_id !== user.id) {
    return new Response("Forbidden", { status: 403, headers: cors });
  }

  // Save user message
  await admin.from("ai_project_messages").insert({
    project_id, role: "user", content: message,
  });

  // Load history & current files for context
  const { data: history } = await admin.from("ai_project_messages")
    .select("role, content").eq("project_id", project_id)
    .order("created_at", { ascending: true }).limit(40);
  const { data: existingFiles } = await admin.from("ai_project_files")
    .select("path, content").eq("project_id", project_id);

  let contextHeader = "";
  if (project.linked_supabase_url) {
    contextHeader += `\n\nLINKED SUPABASE:\nURL: ${project.linked_supabase_url}\nANON_KEY: ${project.linked_supabase_anon_key}\nUse these in the generated app.`;
  }
  if (existingFiles && existingFiles.length) {
    contextHeader += `\n\nEXISTING FILES (modify only what needs to change):\n` +
      existingFiles.map((f) => `--- ${f.path} ---\n${f.content.slice(0, 2000)}`).join("\n");
  }

  // Auto-fix loop: when the bundler reports an error, the client invokes us
  // again with `auto_fix_error`. Prepend a system-style note so the AI knows
  // it must produce a corrected version of the relevant file(s).
  if (auto_fix_error) {
    const fixed: string[] = [];
    for (const f of existingFiles ?? []) {
      const patch = autoPatchRuntimeError(f.path, f.content ?? "", String(auto_fix_error));
      if (patch.changed) {
        await admin.from("ai_project_files").upsert({
          project_id,
          path: f.path,
          content: patch.content,
        }, { onConflict: "project_id,path" });
        fixed.push(patch.note ?? f.path);
      }
    }
    if (fixed.length) {
      await admin.from("ai_project_messages").insert({
        project_id,
        role: "assistant",
        content: `<thinking>تم إصلاح خطأ runtime تلقائياً: ${fixed.join(", ")}</thinking><done/>`,
      });
      const stream = new ReadableStream({
        start(controller) {
          const enc = new TextEncoder();
          controller.enqueue(enc.encode(`data: ${JSON.stringify({ type: "text", delta: "✅ تم إصلاح خطأ الصفحة البيضاء تلقائياً\n" })}\n\n`));
          for (const note of fixed) controller.enqueue(enc.encode(`data: ${JSON.stringify({ type: "file", path: note.split(":")[0] })}\n\n`));
          controller.enqueue(enc.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" },
      });
    }
    contextHeader += `\n\nAUTO-FIX REQUEST: The previous build failed with this bundler/runtime error:\n${String(auto_fix_error).slice(0, 1500)}\n\nReturn ONLY the corrected file(s) (one or more <file path="..."> blocks). Do NOT regenerate unrelated files.`;
  }

  const messages = [
    { role: "system", content: SYSTEM_PROMPT + contextHeader },
    ...(history ?? []).map((m) => ({ role: m.role, content: m.content })),
  ];

  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (obj: Record<string, unknown>) =>
        controller.enqueue(enc.encode(`data: ${JSON.stringify(obj)}\n\n`));

      try {
        const t0 = Date.now();
        let promptTokens = 0, completionTokens = 0;
        send({ type: "step", text: "جاري التفكير..." });

        const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Lovable-API-Key": Deno.env.get("LOVABLE_API_KEY") || "",
            "X-Lovable-AIG-SDK": "vercel-ai-sdk",
          },
          body: JSON.stringify({
            model: "google/gemini-3-flash-preview",
            messages,
            stream: true,
          }),
        });

        if (!aiRes.ok || !aiRes.body) {
          const t = await aiRes.text();
          send({ type: "error", message: `AI error ${aiRes.status}: ${t.slice(0, 300)}` });
          send({ type: "done" });
          controller.close();
          return;
        }

        const reader = aiRes.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        let fullContent = "";
        const userVisible: string[] = [];

        // Streaming parser state
        let mode: "outside" | "thinking" | "file" | "sql" = "outside";
        let currentFilePath = "";
        let currentFileBuf = "";
        let currentSqlBuf = "";
        let outBuf = ""; // accumulator for outside-tag chars to detect tag starts

        const flushFile = async () => {
          if (!currentFilePath) return;
          // Skip helper paths — they are auto-injected and must not be overwritten
          if (HELPER_PATHS.includes(currentFilePath)) {
            send({ type: "warn", text: `تخطي ملف helper محمي: ${currentFilePath}` });
            currentFilePath = ""; currentFileBuf = ""; return;
          }
          // TS/JS syntax sanity check
          const synErr = validateSyntax(currentFileBuf, currentFilePath);
          if (synErr) {
            send({ type: "warn", text: `⚠️ ${currentFilePath}: ${synErr}` });
          }
          await admin.from("ai_project_files").upsert({
            project_id, path: currentFilePath, content: currentFileBuf,
          }, { onConflict: "project_id,path" });
          send({ type: "file", path: currentFilePath });
          currentFilePath = "";
          currentFileBuf = "";
        };

        const handleChunk = async (text: string) => {
          let i = 0;
          while (i < text.length) {
            const ch = text[i++];
            if (mode === "outside") {
              outBuf += ch;
              // Detect known opening tags
              const m = outBuf.match(/<(thinking|sql|file(?:\s+path="([^"]+)")?)>/);
              if (m) {
                const before = outBuf.slice(0, m.index!);
                if (before) {
                  // ignore any stray text outside tags
                  userVisible.push(before);
                }
                outBuf = outBuf.slice(m.index! + m[0].length);
                if (m[1] === "thinking") {
                  mode = "thinking";
                } else if (m[1] === "sql") {
                  mode = "sql";
                  send({ type: "step", text: "إعداد قاعدة البيانات..." });
                } else if (m[1].startsWith("file")) {
                  mode = "file";
                  currentFilePath = m[2] ?? "untitled.txt";
                  currentFileBuf = "";
                  send({ type: "step", text: `كتابة ${currentFilePath}` });
                }
                // Push leftover after tag PLUS any remaining unprocessed
                // chars of this chunk back into the buffer for next iter.
                // (Without text.slice(i) the rest of the chunk was dropped,
                // which ate the first `import` line of every generated file.)
                const leftover = outBuf + text.slice(i);
                outBuf = "";
                await handleChunk(leftover);
                return;
              }
              // Detect <done/>
              if (outBuf.includes("<done/>")) {
                outBuf = outBuf.replace("<done/>", "");
              }
              // Cap outBuf to avoid runaway
              if (outBuf.length > 200) outBuf = outBuf.slice(-100);
            } else if (mode === "thinking") {
              currentFileBuf += ch; // reuse buffer
              if (currentFileBuf.endsWith("</thinking>")) {
                const txt = currentFileBuf.slice(0, -"</thinking>".length);
                send({ type: "text", delta: txt });
                userVisible.push(txt);
                currentFileBuf = "";
                mode = "outside";
              } else {
                // stream in small flushes via newline as marker
                if (ch === "\n" || currentFileBuf.length > 80) {
                  send({ type: "text", delta: currentFileBuf });
                  userVisible.push(currentFileBuf);
                  currentFileBuf = "";
                }
              }
            } else if (mode === "file") {
              currentFileBuf += ch;
              if (currentFileBuf.endsWith("</file>")) {
                currentFileBuf = currentFileBuf.slice(0, -"</file>".length);
                await flushFile();
                mode = "outside";
              }
            } else if (mode === "sql") {
              currentSqlBuf += ch;
              if (currentSqlBuf.endsWith("</sql>")) {
                currentSqlBuf = currentSqlBuf.slice(0, -"</sql>".length).trim();
                  // RLS auto-fixer — append ENABLE RLS + default policies for any
                  // table missing them, instead of refusing execution.
                  const fix = autoFixRLS(currentSqlBuf);
                  if (fix.patched.length) {
                    currentSqlBuf = fix.sql;
                    send({ type: "step", text: `🛡️ تم تأمين الجداول تلقائياً (RLS + policies): ${fix.patched.join(", ")}` });
                  }
                // Execute on user's linked Supabase
                if (!project.linked_supabase_project_ref) {
                  send({ type: "warn", text: "تخطي SQL: لا يوجد مشروع Supabase مربوط" });
                } else {
                  send({ type: "step", text: "تنفيذ SQL على Supabase الخاص بك..." });
                  try {
                    // Refresh token & exec via management API
                    const conn = await admin.from("user_supabase_connections")
                      .select("access_token").eq("user_id", user.id).single();
                    const r = await fetch(
                      `https://api.supabase.com/v1/projects/${project.linked_supabase_project_ref}/database/query`,
                      {
                        method: "POST",
                        headers: {
                          Authorization: `Bearer ${conn.data?.access_token}`,
                          "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ query: currentSqlBuf }),
                      },
                    );
                    if (!r.ok) {
                      const t = await r.text();
                      send({ type: "warn", text: `فشل SQL: ${t.slice(0, 200)}` });
                    } else {
                      send({ type: "text", delta: "\n✅ تم تنفيذ SQL على قاعدة بياناتك\n" });
                      userVisible.push("\n✅ تم تنفيذ SQL على قاعدة بياناتك\n");
                    }
                  } catch (e) {
                    send({ type: "warn", text: `خطأ SQL: ${(e as Error).message}` });
                  }
                }
                currentSqlBuf = "";
                mode = "outside";
              }
            }
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl: number;
          while ((nl = buf.indexOf("\n")) !== -1) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") continue;
            try {
              const ev = JSON.parse(payload);
              const delta = ev.choices?.[0]?.delta?.content ?? "";
              if (ev.usage) {
                promptTokens = ev.usage.prompt_tokens || promptTokens;
                completionTokens = ev.usage.completion_tokens || completionTokens;
              }
              if (delta) {
                fullContent += delta;
                await handleChunk(delta);
              }
            } catch { /* ignore */ }
          }
        }

        // Flush trailing thinking
        if (mode === "thinking" && currentFileBuf) {
          send({ type: "text", delta: currentFileBuf });
          userVisible.push(currentFileBuf);
        }

        // Persist assistant message (raw, includes tags so future runs can see context)
        const { data: msgRow } = await admin.from("ai_project_messages").insert({
          project_id, role: "assistant", content: fullContent || userVisible.join(""),
        }).select("id").single();

        // Snapshot: capture full project state for rollback
        try {
          const { data: nowFiles } = await admin.from("ai_project_files")
            .select("path, content").eq("project_id", project_id);
          if (nowFiles?.length) {
            const totalBytes = nowFiles.reduce((s, f) => s + (f.content?.length || 0), 0);
            await admin.from("ai_project_snapshots").insert({
              project_id, user_id: user.id,
              label: auto_fix_error ? "Auto-fix" : message.slice(0, 80),
              files: nowFiles, file_count: nowFiles.length, total_bytes: totalBytes,
              message_id: msgRow?.id ?? null,
            });
          }
        } catch (e) { console.warn("snapshot failed", e); }

        // Cost tracking
        try {
          // Lovable Gemini Flash ≈ 0.5 MC per 1k tokens (rough heuristic)
          const mcCost = ((promptTokens + completionTokens) / 1000) * 0.5;
          await admin.from("ai_project_usage").insert({
            project_id, user_id: user.id,
            action: auto_fix_error ? "fix" : "build",
            model: "google/gemini-3-flash-preview",
            prompt_tokens: promptTokens, completion_tokens: completionTokens,
            mc_cost: mcCost, duration_ms: Date.now() - t0,
          });
        } catch (e) { console.warn("usage failed", e); }

        send({ type: "done" });
        controller.close();
      } catch (e) {
        send({ type: "error", message: String((e as Error).message) });
        send({ type: "done" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...cors,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
});