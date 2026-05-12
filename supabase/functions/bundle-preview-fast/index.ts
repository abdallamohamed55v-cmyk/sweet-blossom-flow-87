// deno-lint-ignore-file no-explicit-any
// Fast bundle-preview using esbuild-wasm. Bundles user React/TS files into a
// single IIFE script with React/ReactDOM provided via UMD globals (no esm.sh).
import * as esbuild from "https://deno.land/x/esbuild@v0.21.5/wasm.js";
import { APP_HELPERS } from "../_shared/app-helpers.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

let initialized = false;
async function ensureInit() {
  if (initialized) return;
  await esbuild.initialize({
    wasmURL: "https://deno.land/x/esbuild@v0.21.5/esbuild.wasm",
    worker: false,
  });
  initialized = true;
}

function normalizePath(p: string): string {
  return p.replace(/^\.\//, "").replace(/^\/+/, "");
}

function findEntry(files: Record<string, string>): string | null {
  const candidates = [
    "src/main.tsx", "src/main.ts", "src/main.jsx", "src/main.js",
    "src/index.tsx", "src/index.ts", "src/App.tsx", "src/App.jsx",
    "App.tsx", "index.tsx",
  ];
  for (const c of candidates) if (files[c]) return c;
  return Object.keys(files).find((k) => /\.(tsx|jsx|ts|js)$/.test(k)) || null;
}

function loaderFor(path: string): esbuild.Loader {
  if (path.endsWith(".tsx")) return "tsx";
  if (path.endsWith(".ts")) return "ts";
  if (path.endsWith(".jsx")) return "jsx";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".json")) return "json";
  return "js";
}

function virtualFsPlugin(files: Record<string, string>): esbuild.Plugin {
  const exts = ["", ".tsx", ".ts", ".jsx", ".js", ".json", ".css",
    "/index.tsx", "/index.ts", "/index.jsx", "/index.js"];
  const resolveIn = (base: string, spec: string): string | null => {
    let p = spec;
    if (spec.startsWith("@/")) p = "src/" + spec.slice(2);
    else if (spec.startsWith("./") || spec.startsWith("../")) {
      const baseDir = base.includes("/") ? base.slice(0, base.lastIndexOf("/")) : "";
      const parts = (baseDir + "/" + spec).split("/");
      const out: string[] = [];
      for (const seg of parts) {
        if (!seg || seg === ".") continue;
        if (seg === "..") out.pop();
        else out.push(seg);
      }
      p = out.join("/");
    } else if (spec.startsWith("/")) p = spec.slice(1);
    else return null;
    p = normalizePath(p);
    for (const ext of exts) if (files[p + ext]) return p + ext;
    return null;
  };
  // Pre-scan all source files to collect named imports per missing-spec, so the
  // generated stub can re-export those names and avoid esbuild "No matching export" errors.
  const namedImportsBySpec = new Map<string, Set<string>>();
  const importRe = /import\s*(?:type\s*)?(?:\{([^}]+)\}|[\w$*]+(?:\s*,\s*\{([^}]+)\})?)\s*from\s*['"]([^'"]+)['"]/g;
  for (const src of Object.values(files)) {
    let m: RegExpExecArray | null;
    while ((m = importRe.exec(src)) !== null) {
      const named = (m[1] || m[2] || "").trim();
      const spec = m[3];
      if (!named) continue;
      const set = namedImportsBySpec.get(spec) || new Set<string>();
      for (const part of named.split(",")) {
        const name = part.trim().split(/\s+as\s+/)[1] || part.trim().split(/\s+as\s+/)[0];
        if (name && /^[A-Za-z_$][\w$]*$/.test(name)) set.add(name);
      }
      namedImportsBySpec.set(spec, set);
    }
  }
  return {
    name: "virtual-fs",
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (args.kind === "entry-point") {
          return { path: normalizePath(args.path), namespace: "vfs" };
        }
        const resolved = resolveIn(args.importer, args.path);
        if (resolved) return { path: resolved, namespace: "vfs" };
        // Unresolved local-style imports → in-bundle stub (avoid runtime "Failed to resolve" crash)
        if (args.path.startsWith("@/") || args.path.startsWith("./") || args.path.startsWith("../") || args.path.startsWith("/")) {
          return { path: `stub:${args.path}`, namespace: "stub", pluginData: { spec: args.path } };
        }
        // Externalize bare imports — handled by importmap fallback
        return { path: args.path, external: true };
      });
      build.onLoad({ filter: /.*/, namespace: "stub" }, (args) => {
        const spec = (args.pluginData as { spec?: string } | undefined)?.spec || args.path;
        const names = Array.from(namedImportsBySpec.get(spec) || []);
        const exports = names.map((n) => `export const ${n} = __missing;`).join("\n");
        return {
          contents: `// Auto-stub for missing module: ${spec}\nconst __missing = new Proxy(function(){}, { get: () => __missing, apply: () => __missing, construct: () => ({}) });\nexport default __missing;\n${exports}\nexport const __isMissing = true;\n`,
          loader: "js",
        };
      });
      build.onLoad({ filter: /.*/, namespace: "vfs" }, (args) => {
        const contents = files[args.path];
        if (contents == null) return null;
        if (args.path.endsWith(".css")) {
          // Inject CSS as <style> at runtime to avoid needing an output path.
          const escaped = contents.replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
          return {
            contents: `(()=>{const s=document.createElement('style');s.textContent=\`${escaped}\`;document.head.appendChild(s);})();`,
            loader: "js",
          };
        }
        return { contents, loader: loaderFor(args.path) };
      });
    },
  };
}

function buildHtml(js: string, css: string): string {
  const importmap = {
    imports: {
      "react": "https://esm.sh/react@18.3.1",
      "react/": "https://esm.sh/react@18.3.1/",
      "react-dom": "https://esm.sh/react-dom@18.3.1",
      "react-dom/": "https://esm.sh/react-dom@18.3.1/",
      "react-dom/client": "https://esm.sh/react-dom@18.3.1/client",
      "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
      "react/jsx-dev-runtime": "https://esm.sh/react@18.3.1/jsx-dev-runtime",
      "react-router-dom": "https://esm.sh/react-router-dom@6.30.0?external=react,react-dom",
      "react-router": "https://esm.sh/react-router@6.30.0?external=react",
      "framer-motion": "https://esm.sh/framer-motion@11.18.2?external=react,react-dom",
      "lucide-react": "https://esm.sh/lucide-react@0.462.0?external=react",
      "sonner": "https://esm.sh/sonner@1.7.4?external=react,react-dom",
      "clsx": "https://esm.sh/clsx@2.1.1",
      "tailwind-merge": "https://esm.sh/tailwind-merge@2.6.0",
      "class-variance-authority": "https://esm.sh/class-variance-authority@0.7.1",
      "@tanstack/react-query": "https://esm.sh/@tanstack/react-query@5.83.0?external=react",
      "@radix-ui/": "https://esm.sh/*@radix-ui/",
      "@floating-ui/react-dom": "https://esm.sh/@floating-ui/react-dom@2.1.2?external=react,react-dom",
      "@floating-ui/react": "https://esm.sh/@floating-ui/react@0.26.28?external=react,react-dom",
      "@floating-ui/dom": "https://esm.sh/@floating-ui/dom@1.6.12",
      "@floating-ui/core": "https://esm.sh/@floating-ui/core@1.6.8",
      "@floating-ui/utils": "https://esm.sh/@floating-ui/utils@0.2.8",
      "@floating-ui/utils/": "https://esm.sh/@floating-ui/utils@0.2.8/",
      "aria-hidden": "https://esm.sh/aria-hidden@1.2.4?external=react",
      "react-remove-scroll": "https://esm.sh/react-remove-scroll@2.6.0?external=react",
      "react-remove-scroll-bar": "https://esm.sh/react-remove-scroll-bar@2.3.6?external=react",
      "react-style-singleton": "https://esm.sh/react-style-singleton@2.2.1?external=react",
      "use-callback-ref": "https://esm.sh/use-callback-ref@1.3.2?external=react",
      "use-sidecar": "https://esm.sh/use-sidecar@1.1.2?external=react",
      "use-sync-external-store": "https://esm.sh/use-sync-external-store@1.2.2?external=react",
      "use-sync-external-store/": "https://esm.sh/use-sync-external-store@1.2.2/",
      "get-nonce": "https://esm.sh/get-nonce@1.0.1",
      "detect-node-es": "https://esm.sh/detect-node-es@1.1.0",
      "tslib": "https://esm.sh/tslib@2.8.1",
      "scheduler": "https://esm.sh/scheduler@0.23.2",
      "date-fns": "https://esm.sh/date-fns@3.6.0",
      "zod": "https://esm.sh/zod@3.25.76",
      "react-hook-form": "https://esm.sh/react-hook-form@7.61.1?external=react",
      "@hookform/resolvers/": "https://esm.sh/@hookform/resolvers@3.10.0/",
      "recharts": "https://esm.sh/recharts@2.15.4?external=react,react-dom",
      "embla-carousel-react": "https://esm.sh/embla-carousel-react@8.6.0?external=react",
      "cmdk": "https://esm.sh/cmdk@1.1.1?external=react",
      "input-otp": "https://esm.sh/input-otp@1.4.2?external=react",
      "vaul": "https://esm.sh/vaul@0.9.9?external=react,react-dom",
      "next-themes": "https://esm.sh/next-themes@0.3.0?external=react",
      "@supabase/supabase-js": "https://esm.sh/@supabase/supabase-js@2.45.0",
      "@supabase/supabase-js/": "https://esm.sh/@supabase/supabase-js@2.45.0/",
      "@supabase/auth-helpers-react": "https://esm.sh/@supabase/auth-helpers-react@0.5.0?external=react",
      "@supabase/auth-ui-react": "https://esm.sh/@supabase/auth-ui-react@0.4.7?external=react",
    },
  };
  return `<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<script src="https://cdn.tailwindcss.com"></script>
<script type="importmap">${JSON.stringify(importmap)}</script>
<style>${css}</style>
</head><body>
<div id="root"></div>
<script>
(function(){
  function showRuntimeError(message, stack){
    try{
      var root=document.getElementById('root')||document.body;
      if(!root || root.__runtimeErrorShown) return;
      root.__runtimeErrorShown=true;
      root.innerHTML='<div style="min-height:100vh;display:grid;place-items:center;background:#fff;color:#111;font-family:system-ui;padding:24px;box-sizing:border-box"><div style="max-width:720px;width:100%;border:1px solid #fecaca;background:#fff7f7;border-radius:12px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.08)"><h1 style="margin:0 0 8px;color:#991b1b;font-size:20px">Preview runtime error</h1><p style="margin:0 0 12px;color:#7f1d1d">The app hit a JavaScript error instead of showing a blank page.</p><pre style="white-space:pre-wrap;word-break:break-word;margin:0;background:#fff;border:1px solid #fee2e2;border-radius:8px;padding:12px;color:#450a0a;font-size:12px">'+String(message||'Unknown error').replace(/[<>&]/g,function(c){return {'<':'&lt;','>':'&gt;','&':'&amp;'}[c]})+'\n\n'+String(stack||'').replace(/[<>&]/g,function(c){return {'<':'&lt;','>':'&gt;','&':'&amp;'}[c]})+'</pre></div></div>';
    }catch(e){}
  }
  var send=function(type,payload){try{parent.postMessage(Object.assign({},payload,{[type]:true}),'*')}catch(e){}};
  ['log','warn','error','info'].forEach(function(m){
    var orig=console[m];console[m]=function(){
      try{send('__lov_console',{level:m,args:Array.from(arguments).map(function(a){try{return typeof a==='string'?a:JSON.stringify(a)}catch(e){return String(a)}})})}catch(e){}
      orig.apply(console,arguments);
    };
  });
  window.addEventListener('error',function(e){showRuntimeError(e.message,e.error&&e.error.stack);send('__lov_error',{message:e.message,stack:e.error&&e.error.stack});});
  window.addEventListener('unhandledrejection',function(e){var m=String(e.reason&&e.reason.message||e.reason);showRuntimeError(m,e.reason&&e.reason.stack);send('__lov_error',{message:m,stack:e.reason&&e.reason.stack});});

  // Visual editor: click→edit. Activated by parent posting {__lov_visual_edit:true,enabled:bool}
  var visualEnabled=false, hovered=null, outlineEl=null;
  function makeOutline(){
    if(outlineEl) return outlineEl;
    outlineEl=document.createElement('div');
    outlineEl.style.cssText='position:fixed;pointer-events:none;border:2px solid #3b82f6;background:rgba(59,130,246,0.08);z-index:2147483646;border-radius:4px;transition:all .08s';
    document.body.appendChild(outlineEl);
    return outlineEl;
  }
  function moveOutline(el){
    if(!el){ if(outlineEl) outlineEl.style.display='none'; return; }
    var r=el.getBoundingClientRect(); var o=makeOutline();
    o.style.display='block'; o.style.top=r.top+'px'; o.style.left=r.left+'px';
    o.style.width=r.width+'px'; o.style.height=r.height+'px';
  }
  function pathOf(el){
    var parts=[]; var cur=el;
    while(cur && cur.nodeType===1 && parts.length<6){
      var seg=cur.tagName.toLowerCase();
      if(cur.id) seg+='#'+cur.id;
      else if(cur.className && typeof cur.className==='string'){
        var cls=cur.className.trim().split(/\s+/).slice(0,2).join('.');
        if(cls) seg+='.'+cls;
      }
      parts.unshift(seg); cur=cur.parentElement;
    }
    return parts.join(' > ');
  }
  document.addEventListener('mousemove',function(e){
    if(!visualEnabled) return;
    var t=e.target; if(!t||t===outlineEl) return;
    hovered=t; moveOutline(t);
  },true);
  document.addEventListener('click',function(e){
    if(!visualEnabled) return;
    e.preventDefault(); e.stopPropagation();
    var t=e.target; if(!t) return;
    send('__lov_visual_pick',{
      selector: pathOf(t),
      text: (t.innerText||'').slice(0,500),
      tag: t.tagName.toLowerCase()
    });
  },true);
  window.addEventListener('message',function(e){
    var d=e.data||{};
    if(d.__lov_visual_edit){
      visualEnabled=!!d.enabled;
      if(!visualEnabled){ moveOutline(null); }
      document.body.style.cursor=visualEnabled?'crosshair':'';
    }
  });
})();
</script>
<script type="module">
${js}
</script>
</body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { files } = await req.json() as { files: Record<string, string> };
    if (!files || typeof files !== "object") {
      return new Response(JSON.stringify({ error: "files required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const norm: Record<string, string> = {};
    for (const k of Object.keys(files)) norm[normalizePath(k)] = files[k];
    // Inject helper files when missing — guarantees imports like
    // "@/lib/img", "@/components/SafeImage" always resolve.
    for (const [p, c] of Object.entries(APP_HELPERS)) if (!norm[p]) norm[p] = c;
    const entry = findEntry(norm);
    if (!entry) {
      return new Response(JSON.stringify({ error: "No entry file found (expected src/main.tsx)" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    await ensureInit();
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const result = await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      format: "esm",
      target: "es2020",
      jsx: "automatic",
      jsxDev: false,
      write: false,
      plugins: [virtualFsPlugin(norm)],
      logLevel: "silent",
      sourcemap: false,
      minify: false,
      define: {
        "process.env.NODE_ENV": '"development"',
        "import.meta.env.MODE": '"development"',
        "import.meta.env.DEV": "true",
        "import.meta.env.PROD": "false",
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
        "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(supabaseAnonKey),
        "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(supabaseAnonKey),
      },
    });
    let js = "";
    let css = "";
    for (const out of result.outputFiles) {
      if (out.path.endsWith(".css")) css += out.text;
      else js += out.text;
    }
    const html = buildHtml(js, css);
    return new Response(JSON.stringify({ html }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = (e as Error).message || String(e);
    // Return 200 with an error-preview HTML so the workspace doesn't show a generic
    // "Edge Function returned a non-2xx status code" toast on every AI iteration.
    // The AI/UI can still read `error` from the JSON to react to build failures.
    const safe = msg.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<!doctype html><html><head><meta charset="utf-8"/><style>body{margin:0;font:13px ui-monospace,monospace;background:#fff7f7;color:#7f1d1d;padding:16px;white-space:pre-wrap;word-break:break-word}h3{margin:0 0 8px;font-size:14px;color:#991b1b}</style></head><body><h3>⚠️ Build error (preview)</h3>${safe}</body></html>`;
    return new Response(JSON.stringify({ html, error: msg }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
