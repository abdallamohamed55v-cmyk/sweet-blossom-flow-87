// Self-test: bundle preview, fetch resulting HTML, scan for runtime errors.
// Workers-safe (no puppeteer): does a static smoke test on the generated bundle.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Issue { level: "error" | "warn"; message: string; file?: string }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { projectId } = await req.json();
    if (!projectId) throw new Error("projectId required");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Fetch project files
    const filesRes = await fetch(
      `${SUPABASE_URL}/rest/v1/ai_project_files?select=path,content&project_id=eq.${projectId}`,
      { headers: { apikey: SR, Authorization: `Bearer ${SR}` } }
    );
    const rows = await filesRes.json() as Array<{ path: string; content: string }>;
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("No project files");

    const files: Record<string, string> = {};
    for (const r of rows) files[r.path] = r.content;

    const issues: Issue[] = [];

    // Static checks
    const requiredEntries = ["src/main.tsx", "src/App.tsx", "index.html"];
    for (const e of requiredEntries) {
      if (!files[e]) issues.push({ level: "warn", message: `Missing entry file: ${e}` });
    }
    for (const [path, content] of Object.entries(files)) {
      if (!/\.(tsx?|jsx?)$/.test(path)) continue;
      // Unmatched braces
      const open = (content.match(/\{/g) || []).length;
      const close = (content.match(/\}/g) || []).length;
      if (Math.abs(open - close) > 2) {
        issues.push({ level: "error", file: path, message: `Unbalanced braces (${open} vs ${close})` });
      }
      // Imports referencing non-existent local files
      const importRe = /import[^"']+["']([./@][^"']+)["']/g;
      let m: RegExpExecArray | null;
      while ((m = importRe.exec(content))) {
        let spec = m[1];
        if (spec.startsWith("@/")) spec = "src/" + spec.slice(2);
        else if (spec.startsWith("./") || spec.startsWith("../")) {
          const baseDir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
          spec = (baseDir + "/" + spec).split("/").reduce<string[]>((a, s) => {
            if (!s || s === ".") return a;
            if (s === "..") { a.pop(); return a; }
            a.push(s); return a;
          }, []).join("/");
        } else continue;
        const exts = ["", ".tsx", ".ts", ".jsx", ".js", ".json", "/index.tsx", "/index.ts"];
        const found = exts.some((x) => files[spec + x]);
        if (!found) issues.push({ level: "error", file: path, message: `Unresolved import: ${m[1]}` });
      }
    }

    // Live bundle check
    let bundleOk = false; let bundleError: string | null = null;
    try {
      const bundleRes = await fetch(`${SUPABASE_URL}/functions/v1/bundle-preview-fast`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SR}`, apikey: SR },
        body: JSON.stringify({ files }),
      });
      const bundleData = await bundleRes.json();
      if (bundleData.error) { bundleError = bundleData.error; issues.push({ level: "error", message: `Bundle: ${bundleData.error}` }); }
      else { bundleOk = true; }
    } catch (e) {
      bundleError = (e as Error).message;
      issues.push({ level: "error", message: `Bundle exception: ${bundleError}` });
    }

    const summary = {
      bundleOk,
      bundleError,
      fileCount: Object.keys(files).length,
      errors: issues.filter((i) => i.level === "error").length,
      warnings: issues.filter((i) => i.level === "warn").length,
      issues,
      ok: issues.filter((i) => i.level === "error").length === 0 && bundleOk,
    };
    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
