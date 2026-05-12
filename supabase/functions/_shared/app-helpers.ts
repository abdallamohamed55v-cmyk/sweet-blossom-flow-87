// Shared helper files automatically injected into every generated app
// by both `bundle-preview-fast` (preview) and `cloudflare-deploy` (publish).
// The AI is told these exist — it should import them instead of re-implementing.

export const APP_HELPERS: Record<string, string> = {
  // -------- Safe image helper (uses picsum.photos — never blocked) --------
  "src/lib/img.ts": `// Image URL helper. Uses picsum.photos which is never blocked by firewalls.
// Usage: img("coffee", 800, 600)  ->  https://picsum.photos/seed/coffee/800/600
export function img(seed: string, w = 800, h = 600): string {
  const safe = encodeURIComponent(String(seed || "img").slice(0, 60));
  return \`https://picsum.photos/seed/\${safe}/\${w}/\${h}\`;
}
export function avatar(seed: string, size = 200): string {
  const safe = encodeURIComponent(String(seed || "u").slice(0, 60));
  return \`https://api.dicebear.com/7.x/avataaars/svg?seed=\${safe}&size=\${size}\`;
}
`,

  // -------- SafeImage component (auto-fallback if a URL fails) --------
  "src/components/SafeImage.tsx": `import { useState } from "react";
import { img } from "@/lib/img";
type Props = React.ImgHTMLAttributes<HTMLImageElement> & { fallbackSeed?: string };
export function SafeImage({ src, alt, fallbackSeed, ...rest }: Props) {
  const [err, setErr] = useState(false);
  const finalSrc = err || !src ? img(fallbackSeed || String(alt || "image"), 800, 600) : src;
  return <img {...rest} src={finalSrc} alt={alt} onError={() => setErr(true)} loading="lazy" />;
}
export default SafeImage;
`,

  // -------- ErrorBoundary (prevents white-screen on render errors) --------
  "src/components/ErrorBoundary.tsx": `import React from "react";
type State = { error: Error | null };
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 24, fontFamily: "system-ui", direction: "rtl", textAlign: "center" }}>
          <h2 style={{ color: "#dc2626", marginBottom: 8 }}>حدث خطأ غير متوقع</h2>
          <p style={{ color: "#64748b", marginBottom: 16 }}>{this.state.error.message}</p>
          <button onClick={() => this.setState({ error: null })}
            style={{ padding: "8px 16px", borderRadius: 8, background: "#0f172a", color: "#fff", border: 0, cursor: "pointer" }}>
            إعادة المحاولة
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
export default ErrorBoundary;
`,

  // -------- Safe Supabase client (works even if env vars missing) --------
  "src/lib/supabase.ts": `// Pre-wired Supabase client. Uses the linked project's URL + anon key
// injected at build time. Always import from here — never call createClient yourself.
import { createClient } from "@supabase/supabase-js";
const url = (import.meta.env?.VITE_SUPABASE_URL as string) || "";
const key = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string)
         || (import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY as string)
         || "";
export const supabase = createClient(url, key);
if (typeof window !== "undefined") (window as any).__SUPABASE__ = supabase;
`,

  // -------- Auth hook --------
  "src/lib/useAuth.ts": `import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
export function useAuth() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setLoading(false); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return {
    user, loading,
    signIn: (email: string, password: string) => supabase.auth.signInWithPassword({ email, password }),
    signUp: (email: string, password: string) => supabase.auth.signUp({ email, password }),
    signOut: () => supabase.auth.signOut(),
  };
}
`,

  // -------- Toast helper (window-level, no provider needed) --------
  "src/lib/toast.ts": `// Lightweight toast — no provider needed. Auto-injects a container.
let container: HTMLDivElement | null = null;
function ensure(): HTMLDivElement {
  if (container) return container;
  container = document.createElement("div");
  container.style.cssText = "position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;flex-direction:column;gap:8px;pointer-events:none;";
  document.body.appendChild(container);
  return container;
}
function show(msg: string, color: string) {
  const el = document.createElement("div");
  el.textContent = msg;
  el.style.cssText = \`background:\${color};color:#fff;padding:12px 20px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.15);font-family:system-ui;font-size:14px;pointer-events:auto;animation:slideDown .3s;\`;
  ensure().appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 300); }, 3000);
}
export const toast = {
  success: (m: string) => show(m, "#16a34a"),
  error: (m: string) => show(m, "#dc2626"),
  info: (m: string) => show(m, "#0f172a"),
};
`,

  // -------- Format helpers --------
  "src/lib/format.ts": `export const formatDate = (d: string | number | Date, locale = "ar-EG") =>
  new Date(d).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
export const formatTime = (d: string | number | Date, locale = "ar-EG") =>
  new Date(d).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
export const formatMoney = (n: number, currency = "USD", locale = "en-US") =>
  new Intl.NumberFormat(locale, { style: "currency", currency }).format(n);
export const formatNumber = (n: number, locale = "en-US") =>
  new Intl.NumberFormat(locale).format(n);
export const truncate = (s: string, max = 100) =>
  s.length > max ? s.slice(0, max - 1) + "…" : s;
`,

  // -------- localStorage hook --------
  "src/lib/useLocalStorage.ts": `import { useEffect, useState } from "react";
export function useLocalStorage<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) as T : initial; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, setV];
}
`,

  // -------- SEO helper (sets <title>, meta description) --------
  "src/lib/seo.ts": `import { useEffect } from "react";
export function useSEO(title: string, description?: string) {
  useEffect(() => {
    if (title) document.title = title;
    if (description) {
      let m = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (!m) { m = document.createElement("meta"); m.name = "description"; document.head.appendChild(m); }
      m.content = description;
    }
  }, [title, description]);
}
`,

  // -------- Section wrapper (consistent spacing + animation) --------
  "src/components/Section.tsx": `import { motion } from "framer-motion";
type Props = { id?: string; className?: string; children: React.ReactNode };
export function Section({ id, className = "", children }: Props) {
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6 }}
      className={\`py-16 md:py-24 px-4 md:px-8 \${className}\`}
    >
      <div className="max-w-6xl mx-auto">{children}</div>
    </motion.section>
  );
}
export default Section;
`,

  // -------- Container --------
  "src/components/Container.tsx": `type Props = { className?: string; children: React.ReactNode };
export function Container({ className = "", children }: Props) {
  return <div className={\`max-w-6xl mx-auto px-4 md:px-8 \${className}\`}>{children}</div>;
}
export default Container;
`,

  // -------- DeAPI image generation (high-quality alternative to picsum) --------
  "src/lib/deapi.ts": `// High-quality AI image generation via DeAPI proxy.
// Use this instead of picsum when you need a REAL custom image (hero, product, etc).
// Cost: ~0.5 MC per image. Falls back to picsum if generation fails.
import { img } from "@/lib/img";
const CFG = (window as any).__APP_IMAGE__;
const cache = new Map<string, string>();
export async function aiImage(prompt: string, opts: { w?: number; h?: number; seed?: string } = {}): Promise<string> {
  const key = prompt + ":" + (opts.w || 1024) + "x" + (opts.h || 768);
  if (cache.has(key)) return cache.get(key)!;
  if (!CFG?.url) return img(opts.seed || prompt, opts.w || 1024, opts.h || 768);
  try {
    const sb = (window as any).__SUPABASE__;
    let token = CFG.token;
    try { if (sb?.auth) { const { data } = await sb.auth.getSession(); token = data?.session?.access_token || token; } } catch {}
    const res = await fetch(CFG.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: \`Bearer \${token}\` },
      body: JSON.stringify({ project_id: CFG.projectId, prompt, provider: "deapi", width: opts.w || 1024, height: opts.h || 768 }),
    });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    const url = data?.images?.[0]?.url || (data?.images?.[0]?.b64 ? "data:image/png;base64," + data.images[0].b64 : null);
    if (!url) throw new Error("no image");
    cache.set(key, url);
    return url;
  } catch {
    return img(opts.seed || prompt, opts.w || 1024, opts.h || 768);
  }
}
`,
};