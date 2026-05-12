// Deploy an AI project's files to Cloudflare Pages via Direct Upload API.
// Falls back to Supabase Storage `published-sites` bucket when CF creds are missing
// or any step fails — the user always gets a working public URL.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import * as esbuild from "https://deno.land/x/esbuild@v0.21.5/wasm.js";
import { APP_HELPERS } from "../_shared/app-helpers.ts";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
const json = (body, status = 200)=>new Response(JSON.stringify(body), {
    status,
    headers: {
      ...cors,
      "Content-Type": "application/json"
    }
  });
const FALLBACK_INDEX = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"/><title>قريباً</title>
<script src="https://cdn.tailwindcss.com"></script></head>
<body class="min-h-screen bg-gradient-to-br from-slate-950 to-purple-950 text-white grid place-items-center font-sans">
<div class="text-center p-8"><div class="text-6xl mb-4">🚀</div>
<h1 class="text-3xl font-bold mb-2">موقعك جاهز قريباً</h1>
<p class="text-slate-400">عُد للمحرر وأكمل البناء.</p></div></body></html>`;
let esbuildInitialized = false;
async function ensureEsbuild() {
  if (esbuildInitialized) return;
  await esbuild.initialize({
    wasmURL: "https://deno.land/x/esbuild@v0.21.5/esbuild.wasm",
    worker: false
  });
  esbuildInitialized = true;
}
const RX = "?external=react,react-dom";
const RXD = "?external=react,react-dom&deps=react@18.3.1,react-dom@18.3.1";
const EXTERNALS_IMPORTMAP = {
  imports: {
    "react": "https://esm.sh/react@18.3.1",
    "react/": "https://esm.sh/react@18.3.1/",
    "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
    "react/jsx-dev-runtime": "https://esm.sh/react@18.3.1/jsx-dev-runtime",
    "react-dom": "https://esm.sh/react-dom@18.3.1?external=react",
    "react-dom/": "https://esm.sh/react-dom@18.3.1/",
    "react-dom/client": "https://esm.sh/react-dom@18.3.1/client?external=react",
    "@tanstack/react-router": `https://esm.sh/@tanstack/react-router@1.95.0${RXD}`,
    "@tanstack/react-start": `https://esm.sh/@tanstack/react-router@1.95.0${RXD}`,
    "@tanstack/router-devtools": `https://esm.sh/@tanstack/router-devtools@1.95.0${RXD}`,
    "@tanstack/react-query": `https://esm.sh/@tanstack/react-query@5.59.0${RXD}`,
    "framer-motion": `https://esm.sh/framer-motion@11.18.2${RXD}`,
    "lucide-react": `https://esm.sh/lucide-react@0.462.0${RX}`,
    "clsx": "https://esm.sh/clsx@2.1.1",
    "tailwind-merge": "https://esm.sh/tailwind-merge@2.6.0",
    "sonner": `https://esm.sh/sonner@1.7.0${RXD}`,
    "zod": "https://esm.sh/zod@3.23.8",
    "@supabase/supabase-js": "https://esm.sh/@supabase/supabase-js@2.45.0",
    "react-hook-form": `https://esm.sh/react-hook-form@7.53.0${RXD}`,
    "@hookform/resolvers": `https://esm.sh/@hookform/resolvers@3.9.0${RXD}`,
    "@hookform/resolvers/zod": `https://esm.sh/@hookform/resolvers@3.9.0/zod${RXD}`,
    "date-fns": "https://esm.sh/date-fns@3.6.0",
    "recharts": `https://esm.sh/recharts@2.13.0${RXD}`,
    "react-router-dom": `https://esm.sh/react-router-dom@6.26.0${RXD}`,
    "react-router": `https://esm.sh/react-router@6.26.0${RXD}`,
    "class-variance-authority": "https://esm.sh/class-variance-authority@0.7.1",
    "next-themes": `https://esm.sh/next-themes@0.3.0${RXD}`,
    "cmdk": `https://esm.sh/cmdk@1.0.0${RXD}`,
    "vaul": `https://esm.sh/vaul@0.9.3${RXD}`,
    "embla-carousel-react": `https://esm.sh/embla-carousel-react@8.3.0${RXD}`,
    "react-day-picker": `https://esm.sh/react-day-picker@8.10.1${RXD}`,
    "react-resizable-panels": `https://esm.sh/react-resizable-panels@2.1.3${RXD}`,
    "input-otp": `https://esm.sh/input-otp@1.2.4${RXD}`,
    "tailwindcss-animate": "https://esm.sh/tailwindcss-animate@1.0.7",
    "@radix-ui/": `https://esm.sh/*@radix-ui/`,
    "@hookform/": `https://esm.sh/*@hookform/`,
    "@tanstack/": `https://esm.sh/*@tanstack/`,
    "@supabase/": `https://esm.sh/*@supabase/`,
    "@floating-ui/dom": `https://esm.sh/*@floating-ui/dom@1.6.12`,
    "@floating-ui/react-dom": `https://esm.sh/*@floating-ui/react-dom@2.1.2`,
    "@floating-ui/react": `https://esm.sh/*@floating-ui/react@0.26.24`,
    "@floating-ui/": `https://esm.sh/*@floating-ui/`,
    "aria-hidden": `https://esm.sh/aria-hidden@1.2.4?external=react`,
    "react-remove-scroll": `https://esm.sh/react-remove-scroll@2.5.10?external=react`,
    "react-remove-scroll-bar": `https://esm.sh/react-remove-scroll-bar@2.3.6?external=react`,
    "react-style-singleton": `https://esm.sh/react-style-singleton@2.2.1?external=react`,
    "use-callback-ref": `https://esm.sh/use-callback-ref@1.3.2?external=react`,
    "use-sidecar": `https://esm.sh/use-sidecar@1.1.2?external=react`,
    "get-nonce": `https://esm.sh/get-nonce@1.0.1`,
    "detect-node-es": `https://esm.sh/detect-node-es@1.1.0`,
    "tslib": `https://esm.sh/tslib@2.7.0`,
    "scheduler": `https://esm.sh/scheduler@0.23.2`
  }
};
const EXTERNAL_PREFIXES = [
  "react",
  "react-dom",
  "react/",
  "react-dom/",
  "@tanstack/",
  "framer-motion",
  "lucide-react",
  "clsx",
  "tailwind-merge",
  "sonner",
  "zod",
  "@supabase/",
  "@hookform/",
  "react-hook-form",
  "date-fns",
  "recharts",
  "@radix-ui/",
  "react-router",
  "react-router-dom",
  "class-variance-authority",
  "next-themes",
  "vaul",
  "cmdk",
  "embla-carousel-react",
  "react-day-picker",
  "react-resizable-panels",
  "input-otp",
  "tailwindcss-animate",
  "@floating-ui/",
  "aria-hidden",
  "react-remove-scroll",
  "react-remove-scroll-bar",
  "react-style-singleton",
  "use-callback-ref",
  "use-sidecar"
];
function isExternal(spec) {
  if (spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("@/")) return false;
  return EXTERNAL_PREFIXES.some((p)=>spec === p.replace(/\/$/, "") || spec.startsWith(p));
}
function runtimeErrorGuardScript() {
  return `<script>(function(){function esc(s){return String(s||"").replace(/[<>&]/g,function(c){return {"<":"&lt;",">":"&gt;","&":"&amp;"}[c]})}function show(m,st){try{var r=document.getElementById("root")||document.body;if(!r||r.__runtimeErrorShown)return;r.__runtimeErrorShown=true;r.innerHTML='<div style="min-height:100vh;display:grid;place-items:center;background:#fff;color:#111;font-family:system-ui;padding:24px;box-sizing:border-box"><div style="max-width:760px;width:100%;border:1px solid #fecaca;background:#fff7f7;border-radius:12px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.08)"><h1 style="margin:0 0 8px;color:#991b1b;font-size:20px">حدث خطأ في تشغيل الموقع</h1><p style="margin:0 0 12px;color:#7f1d1d">تم منع الصفحة البيضاء وعرض الخطأ حتى يتم إصلاحه من المحرر.</p><pre style="white-space:pre-wrap;word-break:break-word;margin:0;background:#fff;border:1px solid #fee2e2;border-radius:8px;padding:12px;color:#450a0a;font-size:12px">'+esc(m)+'\n\n'+esc(st)+'</pre></div></div>'}catch(e){}}window.addEventListener("error",function(e){show(e.message,e.error&&e.error.stack)});window.addEventListener("unhandledrejection",function(e){show(e.reason&&e.reason.message||e.reason,e.reason&&e.reason.stack)});})();</script>`;
}
// For React projects: bundle all local source files into a single deployable index.html.
// This avoids publishing raw TSX, which is the main reason Pages links appeared blank.
function isReactProject(files) {
  return "src/main.tsx" in files || "src/main.jsx" in files;
}
async function buildReactStaticHtml(files, projectId, supabaseUrl) {
  await ensureEsbuild();
  const fileMap = new Map();
  for (const [path, content] of Object.entries(files)){
    fileMap.set(path.replace(/^\.?\//, "").replace(/\\/g, "/"), content ?? "");
  }
  if (!fileMap.has("src/lib/utils.ts")) {
    fileMap.set("src/lib/utils.ts", `import { clsx, type ClassValue } from "clsx";\nimport { twMerge } from "tailwind-merge";\nexport function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }`);
  }
  // Inject shared app helpers (img, SafeImage, ErrorBoundary, supabase client,
  // useAuth, toast, format, useLocalStorage, seo, Section, Container)
  for (const [p, c] of Object.entries(APP_HELPERS)) {
    if (!fileMap.has(p)) fileMap.set(p, c);
  }
  if (!fileMap.has("src/lib/store.ts")) {
    fileMap.set("src/lib/store.ts", `import { useEffect, useState, useCallback } from "react";
const PROXY = (window as any).__APP_PROXY__;
async function call(method: string, key: string, value?: unknown) {
  if (!PROXY?.url) return null;
  const url = new URL(PROXY.url);
  url.searchParams.set("project_id", PROXY.projectId);
  if (key) url.searchParams.set("key", key);
  const res = await fetch(url.toString(), { method, headers: { "Content-Type": "application/json", Authorization: \`Bearer \${PROXY.token}\` }, body: method === "POST" ? JSON.stringify({ project_id: PROXY.projectId, key, value }) : undefined });
  return res.ok ? res.json() : null;
}
export function useStore<T>(key: string, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  useEffect(() => { (async () => { const r = await call("GET", key); if (r?.data?.value !== undefined) setData(r.data.value); setLoading(false); })(); }, [key]);
  const set = useCallback(async (v: T) => { setData(v); await call("POST", key, v); }, [key]);
  const remove = useCallback(async () => { setData(undefined as T); await call("DELETE", key); }, [key]);
  return { data, set, remove, loading };
}`);
  }
  if (!fileMap.has("src/lib/db.ts")) {
    fileMap.set("src/lib/db.ts", `// High-level collections API on top of app_kv. Auto-IDs, list/insert/update/remove.
import { useEffect, useState, useCallback } from "react";
const PROXY = (window as any).__APP_PROXY__;
async function rawCall(method: string, key: string, value?: unknown) {
  if (!PROXY?.url) return null;
  const sb = (window as any).__SUPABASE__;
  let token = PROXY.token;
  try { if (sb?.auth) { const { data } = await sb.auth.getSession(); token = data?.session?.access_token || token; } } catch {}
  const url = new URL(PROXY.url);
  url.searchParams.set("project_id", PROXY.projectId);
  if (key) url.searchParams.set("key", key);
  const res = await fetch(url.toString(), { method, headers: { "Content-Type": "application/json", Authorization: \`Bearer \${token}\` }, body: method === "POST" ? JSON.stringify({ project_id: PROXY.projectId, key, value }) : undefined });
  return res.ok ? res.json() : null;
}
export type Doc<T = any> = T & { id: string; createdAt: number; updatedAt: number };
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
export function collection<T = any>(name: string) {
  const key = "col:" + name;
  const load = async (): Promise<Doc<T>[]> => {
    const r = await rawCall("GET", key);
    const v = r?.data?.value;
    return Array.isArray(v) ? v : [];
  };
  const save = async (items: Doc<T>[]) => { await rawCall("POST", key, items); };
  return {
    list: load,
    async insert(data: Partial<T>): Promise<Doc<T>> {
      const items = await load();
      const doc = { ...(data as any), id: uid(), createdAt: Date.now(), updatedAt: Date.now() } as Doc<T>;
      await save([doc, ...items]);
      return doc;
    },
    async update(id: string, patch: Partial<T>): Promise<Doc<T> | null> {
      const items = await load();
      const idx = items.findIndex((d) => d.id === id);
      if (idx < 0) return null;
      items[idx] = { ...items[idx], ...patch, updatedAt: Date.now() };
      await save(items);
      return items[idx];
    },
    async remove(id: string) {
      const items = await load();
      await save(items.filter((d) => d.id !== id));
    },
    async clear() { await save([]); },
  };
}
export function useCollection<T = any>(name: string) {
  const col = collection<T>(name);
  const [items, setItems] = useState<Doc<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => { setItems(await col.list()); setLoading(false); }, [name]);
  useEffect(() => { reload(); }, [name]);
  return {
    items, loading, reload,
    insert: async (d: Partial<T>) => { const x = await col.insert(d); await reload(); return x; },
    update: async (id: string, p: Partial<T>) => { const x = await col.update(id, p); await reload(); return x; },
    remove: async (id: string) => { await col.remove(id); await reload(); },
  };
}
`);
  }
  if (!fileMap.has("src/lib/image.ts")) {
    fileMap.set("src/lib/image.ts", `// Image generation helper for generated apps (Lovable AI gateway).
const CFG = (window as any).__APP_IMAGE__;
async function tok(): Promise<string> {
  try {
    const sb = (window as any).__SUPABASE__;
    if (sb?.auth) { const { data } = await sb.auth.getSession(); return data?.session?.access_token || CFG?.token || ""; }
  } catch {}
  return CFG?.token || "";
}
export async function generateImage(prompt: string, opts: { model?: string } = {}): Promise<string> {
  if (!CFG?.url) throw new Error("Image API not configured");
  const t = await tok();
  const res = await fetch(CFG.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: \`Bearer \${t}\` },
    body: JSON.stringify({ project_id: CFG.projectId, prompt, model: opts.model }),
  });
  if (!res.ok) throw new Error(\`Image \${res.status}: \${await res.text()}\`);
  const data = await res.json();
  const im = data?.images?.[0];
  if (im?.url) return im.url;
  if (im?.b64) return "data:image/png;base64," + im.b64;
  throw new Error("No image returned");
}
`);
  }
  if (!fileMap.has("src/lib/ai.ts")) {
    fileMap.set("src/lib/ai.ts", `// Lovable AI helper for generated apps. Calls the platform AI gateway via app-ai proxy.
// Auto-uses the visitor's Supabase auth token. Owner pays in MC credits per call.
import { useState, useCallback } from "react";
const CFG = (window as any).__APP_AI__;
async function authToken(): Promise<string> {
  try {
    const sb = (window as any).__SUPABASE__;
    if (sb?.auth) {
      const { data } = await sb.auth.getSession();
      return data?.session?.access_token || CFG?.token || "";
    }
  } catch {}
  return CFG?.token || "";
}
export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type AIOptions = { model?: string; temperature?: number; max_tokens?: number; response_format?: any };
export async function chatComplete(messages: ChatMessage[], opts: AIOptions = {}): Promise<string> {
  if (!CFG?.url) throw new Error("AI not configured");
  const tok = await authToken();
  const res = await fetch(CFG.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: \`Bearer \${tok}\` },
    body: JSON.stringify({ project_id: CFG.projectId, messages, ...opts }),
  });
  if (!res.ok) throw new Error(\`AI \${res.status}: \${await res.text()}\`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}
export async function chatJSON<T = any>(messages: ChatMessage[], opts: AIOptions = {}): Promise<T> {
  const text = await chatComplete(messages, { ...opts, response_format: { type: "json_object" } });
  return JSON.parse(text);
}
export async function* chatStream(messages: ChatMessage[], opts: AIOptions = {}): AsyncGenerator<string> {
  if (!CFG?.url) throw new Error("AI not configured");
  const tok = await authToken();
  const res = await fetch(CFG.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: \`Bearer \${tok}\` },
    body: JSON.stringify({ project_id: CFG.projectId, messages, stream: true, ...opts }),
  });
  if (!res.ok || !res.body) throw new Error(\`AI \${res.status}\`);
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\\n")) !== -1) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const obj = JSON.parse(payload);
        const delta = obj?.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      } catch {}
    }
  }
}
export function useAIChat(opts: AIOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = useCallback(async (userText: string, system?: string) => {
    setError(null); setLoading(true);
    const next: ChatMessage[] = [...(system ? [{ role: "system" as const, content: system }] : []), ...messages, { role: "user" as const, content: userText }];
    setMessages((m) => [...m, { role: "user", content: userText }, { role: "assistant", content: "" }]);
    try {
      let acc = "";
      for await (const chunk of chatStream(next, opts)) {
        acc += chunk;
        setMessages((m) => { const cp = [...m]; cp[cp.length - 1] = { role: "assistant", content: acc }; return cp; });
      }
    } catch (e: any) {
      setError(e.message || "AI error");
      setMessages((m) => m.slice(0, -1));
    } finally { setLoading(false); }
  }, [messages, opts]);
  const reset = useCallback(() => setMessages([]), []);
  return { messages, send, reset, loading, error };
}
`);
  }
  const resolvePlugin = {
    name: "lovable-publish-resolve",
    setup (build) {
      build.onResolve({
        filter: /.*/
      }, (args)=>{
        const spec = args.path.replace(/[?#].*$/, "");
        // Entry point or any spec that already maps to a project file must
        // be resolved as a project file BEFORE the external check —
        // otherwise esbuild rejects marking the entry point as external.
        if (args.kind === "entry-point" || fileMap.has(spec.replace(/^\//, ""))) {
          const target = spec.replace(/^\//, "");
          for (const ext of [
            "",
            ".tsx",
            ".ts",
            ".jsx",
            ".js",
            ".css",
            ".json",
            "/index.tsx",
            "/index.ts",
            "/index.jsx",
            "/index.js"
          ]){
            if (fileMap.has(target + ext)) return {
              path: "/" + target + ext,
              namespace: "project"
            };
          }
        }
        if (isExternal(spec)) return {
          path: spec,
          external: true
        };
        let target = spec;
        if (spec.startsWith("@/")) target = "src/" + spec.slice(2);
        else if (spec.startsWith(".")) {
          const dir = args.importer.replace(/^\/?/, "").replace(/[^/]+$/, "");
          target = (dir + spec).split("/").reduce((acc, part)=>{
            if (!part || part === ".") return acc;
            if (part === "..") {
              acc.pop();
              return acc;
            }
            acc.push(part);
            return acc;
          }, []).join("/");
        } else return {
          path: spec,
          external: true
        };
        for (const ext of [
          "",
          ".tsx",
          ".ts",
          ".jsx",
          ".js",
          ".css",
          ".json",
          "/index.tsx",
          "/index.ts",
          "/index.jsx",
          "/index.js"
        ]){
          if (fileMap.has(target + ext)) return {
            path: "/" + target + ext,
            namespace: "project"
          };
        }
        return {
          errors: [
            {
              text: `Cannot resolve "${spec}" from "${args.importer}"`
            }
          ]
        };
      });
      build.onLoad({
        filter: /.*/,
        namespace: "project"
      }, (args)=>{
        const path = args.path.replace(/^\//, "");
        const contents = fileMap.get(path);
        if (contents === undefined) return {
          errors: [
            {
              text: `File not found: ${path}`
            }
          ]
        };
        const ext = path.split(".").pop() || "";
        const loader = ext === "css" ? "css" : ext === "json" ? "json" : ext === "ts" ? "ts" : ext === "js" ? "js" : "tsx";
        return {
          contents,
          loader: loader
        };
      });
    }
  };
  const entry = fileMap.has("src/main.tsx") ? "src/main.tsx" : "src/main.jsx";
  const result = await esbuild.build({
    entryPoints: [
      entry
    ],
    bundle: true,
    write: false,
    format: "esm",
    target: "es2020",
    jsx: "automatic",
    plugins: [
      resolvePlugin
    ],
    logLevel: "silent",
    minify: false,
    sourcemap: false,
    outdir: "out",
    loader: {
      ".css": "css"
    },
    define: {
      "process.env.NODE_ENV": '"production"',
      "import.meta.env.MODE": '"production"',
      "import.meta.env.DEV": "false",
      "import.meta.env.PROD": "true",
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(Deno.env.get("SUPABASE_ANON_KEY") || ""),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(Deno.env.get("SUPABASE_ANON_KEY") || "")
    }
  });
  let js = "";
  let css = "";
  for (const f of result.outputFiles ?? []){
    if (f.path.endsWith(".css")) css += f.text;
    else js += f.text;
  }
  const proxyCfg = `<script>window.__APP_PROXY__=${JSON.stringify({
    url: `${supabaseUrl}/functions/v1/app-proxy`,
    token: "",
    projectId
  })};window.__APP_AI__=${JSON.stringify({
    url: `${supabaseUrl}/functions/v1/app-ai`,
    token: "",
    projectId
  })};window.__APP_IMAGE__=${JSON.stringify({
    url: `${supabaseUrl}/functions/v1/app-image`,
    token: "",
    projectId
  })};</script>`;
  return `<!DOCTYPE html><html lang="ar" dir="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>App</title><script src="https://cdn.tailwindcss.com?plugins=forms,typography"></script><script type="importmap">${JSON.stringify(EXTERNALS_IMPORTMAP)}</script><style>html,body,#root{height:100%;margin:0}body{font-family:ui-sans-serif,system-ui,-apple-system,sans-serif}</style>${css ? `<style>${css}</style>` : ""}</head><body>${proxyCfg}<div id="root"></div>${runtimeErrorGuardScript()}<script type="module">${js.replace(/<\/script>/g, "<\\/script>")}</script></body></html>`;
}
async function flattenForPublish(files, projectId, supabaseUrl) {
  if (!isReactProject(files)) return files;
  const html = await buildReactStaticHtml(files, projectId, supabaseUrl);
  return {
    "index.html": html
  };
}

// ----- Auto-SEO: extract title/description from project & build SEO assets -----
function extractSEO(rawFiles, projectName, deployUrl) {
  // Try to read meaningful title from index.html or seed title in package.json
  let title = projectName || "App";
  let description = "";
  const html = rawFiles["index.html"] || "";
  const tMatch = html.match(/<title>([^<]+)<\/title>/i);
  if (tMatch && tMatch[1].trim() && tMatch[1].trim() !== "App") title = tMatch[1].trim();
  const dMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
  if (dMatch) description = dMatch[1];
  if (!description) description = `${title} — built with Megsy AI`;
  return { title: title.slice(0, 60), description: description.slice(0, 160) };
}

function buildSeoHead(seo, deployUrl) {
  const ogImg = `https://og.megsyai.com/api/og?title=${encodeURIComponent(seo.title)}`;
  return `<title>${escapeHtml(seo.title)}</title>
<meta name="description" content="${escapeAttr(seo.description)}"/>
<meta property="og:title" content="${escapeAttr(seo.title)}"/>
<meta property="og:description" content="${escapeAttr(seo.description)}"/>
<meta property="og:type" content="website"/>
<meta property="og:url" content="${deployUrl}"/>
<meta property="og:image" content="${ogImg}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${escapeAttr(seo.title)}"/>
<meta name="twitter:description" content="${escapeAttr(seo.description)}"/>
<meta name="twitter:image" content="${ogImg}"/>
<link rel="canonical" href="${deployUrl}"/>
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: seo.title,
  description: seo.description,
  url: deployUrl,
})}</script>`;
}

function escapeHtml(s) { return String(s).replace(/[<>&]/g, c => ({"<":"&lt;",">":"&gt;","&":"&amp;"}[c])); }
function escapeAttr(s) { return String(s).replace(/["<>&]/g, c => ({'"':"&quot;","<":"&lt;",">":"&gt;","&":"&amp;"}[c])); }

function injectSeoIntoHtml(html, seoHead) {
  // Replace default <title>App</title> + insert meta block before </head>
  const stripped = html.replace(/<title>[^<]*<\/title>/i, "");
  return stripped.replace(/<\/head>/i, `${seoHead}</head>`);
}

function buildSitemapXml(deployUrl) {
  const u = deployUrl.replace(/\/$/, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${u}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>`;
}

function buildRobotsTxt(deployUrl) {
  const u = deployUrl.replace(/\/$/, "");
  return `User-agent: *
Allow: /
Sitemap: ${u}/sitemap.xml
`;
}
const mimeOf = (p)=>{
  const ext = p.split(".").pop()?.toLowerCase() || "";
  return ({
    html: "text/html; charset=utf-8",
    css: "text/css",
    js: "application/javascript",
    json: "application/json",
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    ico: "image/x-icon",
    txt: "text/plain",
    xml: "application/xml"
  })[ext] || "text/plain";
};
async function publishToStorage(supabase, projectId, files, branch = "main") {
  const slug = projectId.toLowerCase().replace(/[^a-z0-9-]/g, "") || "site";
  const slugWithBranch = branch === "main" ? slug : `${slug}-${branch}`;
  const base = `sites/${slugWithBranch}`;
  const tasks = [];
  let hasIndex = false;
  for (const [path, content] of Object.entries(files)){
    if (typeof content !== "string") continue;
    const clean = path.replace(/^\//, "") || "index.html";
    if (clean === "index.html") hasIndex = true;
    tasks.push(supabase.storage.from("published-sites").upload(`${base}/${clean}`, new Blob([
      content
    ], {
      type: mimeOf(clean)
    }), {
      contentType: mimeOf(clean),
      upsert: true
    }));
  }
  if (!hasIndex) {
    tasks.push(supabase.storage.from("published-sites").upload(`${base}/index.html`, new Blob([
      FALLBACK_INDEX
    ], {
      type: "text/html"
    }), {
      contentType: "text/html",
      upsert: true
    }));
  }
  await Promise.allSettled(tasks);
  // Serve via edge function so HTML actually renders (Storage public URLs send text/plain + sandbox CSP).
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  return `${supabaseUrl}/functions/v1/serve-site/${slugWithBranch}`;
}
// Encode string to base64 (Deno-safe)
function b64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}
async function pushToGithubOrg(projectId, projectName, files) {
  const pat = Deno.env.get("GITHUB_ORG_PAT") || Deno.env.get("GITHUB_PAT");
  const org = Deno.env.get("GITHUB_ORG_NAME");
  if (!pat || !org) return null;
  const safe = (projectName || "").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const base = safe || `proj`;
  const repoName = `${base}-${projectId.slice(0, 8)}`;
  const headers = {
    Authorization: `Bearer ${pat}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json"
  };
  // Check if repo exists
  let exists = false;
  try {
    const r = await fetch(`https://api.github.com/repos/${org}/${repoName}`, {
      headers
    });
    exists = r.ok;
  } catch  {}
  // Create repo in org if missing
  if (!exists) {
    const r = await fetch(`https://api.github.com/orgs/${org}/repos`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: repoName,
        private: false,
        auto_init: true,
        description: `Lovable AI project ${projectId}`
      })
    });
    if (!r.ok) {
      console.error("GitHub create repo failed:", await r.text());
      return null;
    }
    // tiny delay so default branch is ready
    await new Promise((res)=>setTimeout(res, 800));
  }
  // Upload/update each file via Contents API
  let hasIndex = false;
  for (const [path, content] of Object.entries(files)){
    if (typeof content !== "string") continue;
    const clean = path.replace(/^\//, "") || "index.html";
    if (clean === "index.html") hasIndex = true;
    try {
      // Get existing SHA if file exists
      let sha;
      const head = await fetch(`https://api.github.com/repos/${org}/${repoName}/contents/${encodeURIComponent(clean)}`, {
        headers
      });
      if (head.ok) {
        const j = await head.json();
        sha = j?.sha;
      }
      await fetch(`https://api.github.com/repos/${org}/${repoName}/contents/${encodeURIComponent(clean)}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: `Update ${clean}`,
          content: b64(content),
          ...sha ? {
            sha
          } : {}
        })
      });
    } catch (e) {
      console.error(`GitHub upload ${clean} failed:`, e);
    }
  }
  if (!hasIndex) {
    try {
      await fetch(`https://api.github.com/repos/${org}/${repoName}/contents/index.html`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: "Add fallback index",
          content: b64(FALLBACK_INDEX)
        })
      });
    } catch  {}
  }
  return `https://github.com/${org}/${repoName}`;
}
// CF Pages Direct Upload uses blake3(base64(content) + extension)[:32].
// We use @noble/hashes for a pure-JS blake3 that runs in Deno.
import { blake3 } from "https://esm.sh/@noble/hashes@1.4.0/blake3";
function bytesToHex(bytes) {
  return Array.from(bytes).map((b)=>b.toString(16).padStart(2, "0")).join("");
}
function hashAsset(content, ext) {
  const bytes = new TextEncoder().encode(content);
  // base64 encode
  let bin = "";
  for(let i = 0; i < bytes.length; i++)bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin);
  const hashInput = new TextEncoder().encode(b64 + ext);
  const digest = blake3(hashInput);
  return {
    hash: bytesToHex(digest).slice(0, 32),
    b64
  };
}
async function deployToCloudflare(projectId, files, branch = "main") {
  const token = Deno.env.get("CLOUDFLARE_API_TOKEN");
  const accountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  if (!token || !accountId) return null;
  const projectName = `lov-${projectId.replace(/[^a-z0-9-]/gi, "").toLowerCase().slice(0, 50)}`;
  const cfBase = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects`;
  const auth = {
    Authorization: `Bearer ${token}`
  };
  // 1) Ensure project exists
  let projectExists = false;
  try {
    const r = await fetch(`${cfBase}/${projectName}`, {
      headers: auth
    });
    projectExists = r.ok;
  } catch  {}
  if (!projectExists) {
    const r = await fetch(cfBase, {
      method: "POST",
      headers: {
        ...auth,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        name: projectName,
        production_branch: "main"
      })
    });
    if (!r.ok) {
      console.error("CF create project failed:", await r.text());
      return null;
    }
  }
  // 2) Build manifest + asset payloads
  let hasIndex = false;
  const allFiles = {
    ...files
  };
  for (const p of Object.keys(allFiles))if (p.replace(/^\//, "") === "index.html") hasIndex = true;
  if (!hasIndex) allFiles["index.html"] = FALLBACK_INDEX;
  const assets = [];
  for (const [path, content] of Object.entries(allFiles)){
    if (typeof content !== "string") continue;
    const clean = "/" + path.replace(/^\//, "");
    const ext = (clean.split(".").pop() || "").toLowerCase();
    const { hash, b64 } = hashAsset(content, ext);
    assets.push({
      path: clean,
      hash,
      b64,
      contentType: mimeOf(clean)
    });
  }
  const manifest = {};
  for (const a of assets)manifest[a.path] = a.hash;
  // 3) Get upload JWT
  const tokRes = await fetch(`${cfBase}/${projectName}/upload-token`, {
    headers: auth
  });
  if (!tokRes.ok) {
    console.error("CF upload-token failed:", await tokRes.text());
    return null;
  }
  const tokJson = await tokRes.json();
  const jwt = tokJson?.result?.jwt;
  if (!jwt) {
    console.error("CF upload-token: no jwt in response");
    return null;
  }
  const jwtAuth = {
    Authorization: `Bearer ${jwt}`
  };
  // 4) Check missing
  const allHashes = assets.map((a)=>a.hash);
  const checkRes = await fetch("https://api.cloudflare.com/client/v4/pages/assets/check-missing", {
    method: "POST",
    headers: {
      ...jwtAuth,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      hashes: allHashes
    })
  });
  if (!checkRes.ok) {
    console.error("CF check-missing failed:", await checkRes.text());
    return null;
  }
  const checkJson = await checkRes.json();
  const missing = checkJson?.result || allHashes;
  const missingSet = new Set(missing);
  const toUpload = assets.filter((a)=>missingSet.has(a.hash));
  // 5) Upload missing in batches (max ~5 MiB / 5000 files per request; we use small batches)
  const BATCH = 50;
  for(let i = 0; i < toUpload.length; i += BATCH){
    const slice = toUpload.slice(i, i + BATCH);
    const payload = slice.map((a)=>({
        key: a.hash,
        value: a.b64,
        metadata: {
          contentType: a.contentType
        },
        base64: true
      }));
    const upRes = await fetch("https://api.cloudflare.com/client/v4/pages/assets/upload", {
      method: "POST",
      headers: {
        ...jwtAuth,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    if (!upRes.ok) {
      console.error("CF upload batch failed:", await upRes.text());
      return null;
    }
  }
  // 6) Create deployment with manifest
  const form = new FormData();
  form.append("manifest", JSON.stringify(manifest));
  form.append("branch", branch);
  const dep = await fetch(`${cfBase}/${projectName}/deployments`, {
    method: "POST",
    headers: auth,
    body: form
  });
  if (!dep.ok) {
    console.error("CF deploy failed:", await dep.text());
    return null;
  }
  await dep.json().catch(() => null);
  // Always return stable alias URLs (not per-deployment hashed URLs).
  // Production (main) → https://{projectName}.pages.dev
  // Preview branch    → https://preview.{projectName}.pages.dev
  if (branch === "main") {
    return `https://${projectName}.pages.dev`;
  }
  return `https://${branch}.${projectName}.pages.dev`;
}
Deno.serve(async (req)=>{
  if (req.method === "OPTIONS") return new Response(null, {
    headers: cors
  });
  try {
    const { project_id, mode: requestedMode = "publish" } = await req.json();
    if (!project_id) return json({
      error: "Missing project_id"
    }, 400);
    const isPreview = requestedMode === "preview";
    const supabase = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
    // Auth
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: userRes } = await supabase.auth.getUser(token);
    if (!userRes?.user) return json({
      error: "Unauthorized"
    }, 401);
    // Verify ownership and load files
    const { data: proj } = await supabase.from("projects").select("id, user_id, name").eq("id", project_id).single();
    if (!proj || proj.user_id !== userRes.user.id) return json({
      error: "Forbidden"
    }, 403);
    const { data: rows } = await supabase.from("ai_project_files").select("path, content").eq("project_id", project_id);
    const rawFiles = {};
    for (const r of rows ?? [])rawFiles[r.path] = r.content;
    // GitHub push: keep raw source files (so the repo is editable)
    const githubUrl = await pushToGithubOrg(project_id, proj.name || "project", rawFiles).catch((e)=>{
      console.error("GitHub push failed:", e);
      return null;
    });
    // For deployment, flatten React projects to a single self-contained index.html
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const files = await flattenForPublish(rawFiles, project_id, supabaseUrl);
    // Cloudflare deploy: preview branch for preview mode, main for publish
    const branch = isPreview ? "preview" : "main";
    // Compute provisional URL for SEO meta + sitemap
    const provisionalProjectName = `lov-${project_id.replace(/[^a-z0-9-]/gi, "").toLowerCase().slice(0, 50)}`;
    const provisionalUrl = `https://${provisionalProjectName}.pages.dev`;
    const seo = extractSEO(rawFiles, proj.name, provisionalUrl);
    const seoHead = buildSeoHead(seo, provisionalUrl);
    if (files["index.html"]) files["index.html"] = injectSeoIntoHtml(files["index.html"], seoHead);
    files["sitemap.xml"] = buildSitemapXml(provisionalUrl);
    files["robots.txt"] = buildRobotsTxt(provisionalUrl);
    let url = await deployToCloudflare(project_id, files, branch);
    let deployMode = "cloudflare";
    if (!url) {
      url = await publishToStorage(supabase, project_id, files, branch);
      deployMode = "storage";
    }
    // Update only the relevant URL column
    const updates = {
      ...githubUrl ? {
        github_url: githubUrl
      } : {}
    };
    if (isPreview) {
      updates.preview_url = url;
    } else {
      updates.cloudflare_url = url;
      updates.published_url = url;
      updates.published_at = new Date().toISOString();
    }
    await supabase.from("projects").update(updates).eq("id", project_id);
    return json({
      ok: true,
      url,
      mode: deployMode,
      deployment: isPreview ? "preview" : "publish",
      github_url: githubUrl
    });
  } catch (e) {
    return json({
      error: String(e.message)
    }, 500);
  }
});
