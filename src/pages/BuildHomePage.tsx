import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUp, Plus, Loader2, Menu, Paperclip, Palette, Database, ChevronRight, X,
  Image as ImageIcon, FileText, Check
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { BUILD_SEED_FILES } from "@/lib/buildSeedFiles";
import BuildMobileSidebar from "@/components/build/BuildMobileSidebar.tsx";
import UnicornBackground from "@/components/build/UnicornBackground.tsx";

const ROTATING_PROMPTS = [
  "Ask Megsy to build a portfolio site...",
  "Ask Megsy to create a dashboard...",
  "Ask Megsy to clone Instagram...",
  "Ask Megsy to make a landing page...",
  "Ask Megsy to design a SaaS app...",
];

const DESIGN_THEMES = [
  { id: "ios-ui", name: "iOS UI 26.5", gradient: "linear-gradient(135deg, #0A84FF 0%, #5E5CE6 55%, #FF375F 100%)" },
  { id: "megsy-ui", name: "Megsy UI", gradient: "linear-gradient(135deg, #A855F7 0%, #EC4899 55%, #F59E0B 100%)" },
  { id: "minimal", name: "Minimal Mono", gradient: "linear-gradient(135deg, #0F172A 0%, #475569 55%, #E2E8F0 100%)" },
  { id: "neon", name: "Neon Cyber", gradient: "linear-gradient(135deg, #22D3EE 0%, #A78BFA 55%, #F472B6 100%)" },
];

const GREETINGS = [
  "Ready to build", "Let's create something", "What's the vision", "Time to ship",
  "Dream it, build it", "What are we making", "Let's get started", "Ready to ship",
  "Let's build magic", "What's next", "Cook something amazing", "Let's craft it",
  "Bring an idea to life", "What shall we build", "Let's make it real",
  "Ready when you are", "Imagine and build", "Pick up where you left off",
  "Build something bold", "What sparks today", "Let's prototype", "Make it happen",
  "Time to create", "Let's dream up something", "Ready to invent", "What's brewing",
  "Let's design it", "From idea to app", "Build with intent", "Let's iterate",
  "What's the move", "Plan, build, ship", "Ready to launch", "Let's hack on it",
  "What if we built", "Build the future", "Let's spin it up", "Sketch an app",
  "Make something great", "Let's wire it up", "What's cooking", "Ready to roll",
  "Let's compose it", "Pixels to product", "Concept to code", "Let's tinker",
  "Build something delightful", "Whip up an app", "Let's draft it",
  "Bring it to life", "Make today productive", "Ready to ideate",
  "Let's craft something neat", "What's the spark", "Code something cool",
];

type AttachedFile = { name: string; type: string; url?: string };

export default function BuildHomePage() {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [creating, setCreating] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<null | "design" | "database">(null);
  const [userName, setUserName] = useState<string>("");
  const [greeting] = useState(() => GREETINGS[Math.floor(Math.random() * GREETINGS.length)]);

  const [selectedTheme, setSelectedTheme] = useState<string | null>(null);
  const [files, setFiles] = useState<AttachedFile[]>([]);
  const [linkedProject, setLinkedProject] = useState<{ ref: string; name: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  // Close plus menu when clicking outside
  useEffect(() => {
    if (!plusOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (composerRef.current && !composerRef.current.contains(e.target as Node)) {
        setPlusOpen(false);
        setActivePanel(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [plusOpen]);

  // Animated typing placeholder
  const [phIdx, setPhIdx] = useState(0);
  const [phText, setPhText] = useState("");
  useEffect(() => {
    if (input) return;
    const target = ROTATING_PROMPTS[phIdx];
    let i = 0;
    setPhText("");
    const typer = setInterval(() => {
      i++;
      setPhText(target.slice(0, i));
      if (i >= target.length) {
        clearInterval(typer);
        setTimeout(() => setPhIdx((v) => (v + 1) % ROTATING_PROMPTS.length), 1800);
      }
    }, 55);
    return () => clearInterval(typer);
  }, [phIdx, input]);

  // Load user name
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: prof } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
      setUserName(prof?.display_name || (user.user_metadata?.full_name as string) || (user.email?.split("@")[0] ?? "there"));
    })();

    // Detect Supabase return
    const ref = localStorage.getItem("megsy_pending_supabase_ref");
    const name = localStorage.getItem("megsy_pending_supabase_name");
    if (ref && name) {
      setLinkedProject({ ref, name });
      localStorage.removeItem("megsy_pending_supabase_ref");
      localStorage.removeItem("megsy_pending_supabase_name");
    }
  }, []);

  // Auto-load Supabase projects when opening database panel (if account already linked)
  useEffect(() => {
    if (activePanel !== "database" || linkedProject || supabaseProjects !== null) return;
    (async () => {
      const { data } = await supabase.functions.invoke("supabase-link-manager", { body: { action: "status" } });
      if (data?.connected) await fetchProjects();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePanel]);

  const handleAttachFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const next: AttachedFile[] = Array.from(fileList).map((f) => ({
      name: f.name, type: f.type, url: URL.createObjectURL(f),
    }));
    setFiles((prev) => [...prev, ...next]);
    setPlusOpen(false);
    setActivePanel(null);
  };

  const [connectingSupabase, setConnectingSupabase] = useState(false);
  const [supabaseProjects, setSupabaseProjects] = useState<Array<{ id: string; name: string }> | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(false);

  const fetchProjects = async (): Promise<boolean> => {
    setLoadingProjects(true);
    try {
      const { data, error } = await supabase.functions.invoke("supabase-link-manager", {
        body: { action: "list_projects" },
      });
      if (error || data?.error) return false;
      const projects = (data?.projects || []) as Array<{ id: string; name: string }>;
      setSupabaseProjects(projects);
      if (projects.length === 0) toast.message("No Supabase projects found in your account");
      return true;
    } finally {
      setLoadingProjects(false);
    }
  };

  const connectSupabase = async () => {
    if (connectingSupabase) return;
    setConnectingSupabase(true);
    try {
      // 1) If account is already linked, just pick a project.
      const { data: statusData } = await supabase.functions.invoke("supabase-link-manager", {
        body: { action: "status" },
      });
      if (statusData?.connected) {
        const ok = await fetchProjects();
        if (ok) toast.success("Supabase connected");
        return;
      }

      // 2) Otherwise start OAuth using our stored keys.
      const { data, error } = await supabase.functions.invoke("supabase-oauth-start", {
        body: { redirect_to: window.location.href },
      });
      if (error) throw error;
      const authorizeUrl = data?.authorize_url;
      if (!authorizeUrl) throw new Error("Missing authorize URL");

      const popup = window.open(authorizeUrl, "supabase-oauth", "width=600,height=750");
      if (!popup) { window.location.href = authorizeUrl; return; }
      toast.success("Opening Supabase authorization...");

      const cleanup = (timer: number, listener: (e: MessageEvent) => void) => {
        clearInterval(timer);
        window.removeEventListener("message", listener);
        setConnectingSupabase(false);
      };

      const listener = async (ev: MessageEvent) => {
        if (ev.data?.type !== "supabase-oauth") return;
        if (ev.data.ok) {
          const ok = await fetchProjects();
          if (ok) toast.success("Supabase connected");
        } else {
          toast.error("Failed to connect Supabase");
        }
        cleanup(poll, listener);
        try { popup.close(); } catch {}
      };
      window.addEventListener("message", listener);

      const poll = window.setInterval(async () => {
        if (popup.closed) {
          // Popup closed without postMessage — verify status as a fallback
          const { data: s } = await supabase.functions.invoke("supabase-link-manager", {
            body: { action: "status" },
          });
          if (s?.connected) {
            const ok = await fetchProjects();
            if (ok) toast.success("Supabase connected");
          }
          cleanup(poll, listener);
        }
      }, 1500);

      window.setTimeout(() => cleanup(poll, listener), 120000);
    } catch (e) {
      toast.error("Failed to connect Supabase");
      setConnectingSupabase(false);
    }
  };


  const startNew = async () => {
    const prompt = input.trim();
    if (!prompt || creating) return;
    setCreating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error("Please sign in"); navigate("/auth"); return; }

      let fullPrompt = prompt;
      const hidden: string[] = [];
      if (selectedTheme) {
        const t = DESIGN_THEMES.find((x) => x.id === selectedTheme);
        if (t) hidden.push(`[Design preference: ${t.name}]`);
      }
      if (linkedProject) {
        hidden.push(`[Supabase project linked: ${linkedProject.name} (${linkedProject.ref}) — write backend code from start]`);
      }
      if (files.length) {
        hidden.push(`[Attachments: ${files.map((f) => f.name).join(", ")}]`);
      }
      if (hidden.length) fullPrompt = `${prompt}\n\n${hidden.join("\n")}`;

      const insertPayload: any = {
        user_id: user.id, name: prompt.slice(0, 60), description: prompt, status: "active",
      };
      if (linkedProject) {
        insertPayload.linked_supabase_project_ref = linkedProject.ref;
        insertPayload.linked_supabase_project_name = linkedProject.name;
      }
      const { data, error } = await supabase
        .from("projects").insert(insertPayload).select("id").single();
      if (error || !data) throw new Error(error?.message ?? "Failed to create");

      const seedRows = BUILD_SEED_FILES.map((f) => ({
        project_id: data.id, path: f.path, content: f.content,
      }));
      for (let i = 0; i < seedRows.length; i += 25) {
        const { error: seedErr } = await supabase
          .from("ai_project_files").insert(seedRows.slice(i, i + 25));
        if (seedErr) throw new Error(`Seed failed: ${seedErr.message}`);
      }

      navigate(`/build/${data.id}?prompt=${encodeURIComponent(fullPrompt)}`);
    } catch (e) {
      toast.error(String((e as Error).message));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative isolate min-h-[100dvh] text-foreground overflow-hidden bg-white dark:bg-black">

      <UnicornBackground />
      <BuildMobileSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Header */}
      <header className="relative z-10 px-5 pt-4 pb-3 flex items-center justify-between">
        <button
          onClick={() => setSidebarOpen(true)}
          className="w-10 h-10 rounded-full grid place-items-center border border-foreground/10 bg-background/40 backdrop-blur-md"
          aria-label="Menu"
        >
          <Menu className="w-4.5 h-4.5" />
        </button>
        <div className="flex items-center gap-1.5">
          <span className="font-display text-2xl font-black tracking-tight text-foreground">Megsy</span>
        </div>
        <div className="w-10 h-10" />
      </header>

      {/* Greeting + Input centered */}
      <main className="relative z-10 flex flex-col items-center justify-start min-h-[calc(100dvh-120px)] px-4 pt-[18vh]">

      <div ref={composerRef} className="relative w-full max-w-xl z-20">

        <div
          className="rounded-[28px] p-4 border border-foreground/10"
          style={{
            background: "color-mix(in oklab, #FBF7EE 88%, transparent)",
            backdropFilter: "blur(28px) saturate(180%)",
            WebkitBackdropFilter: "blur(28px) saturate(180%)",
            boxShadow: "0 8px 32px -10px rgba(0,0,0,0.12)",
          }}
        >
          {/* Pills */}
          {(selectedTheme || linkedProject || files.length > 0) && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {selectedTheme && (
                <Pill
                  label={DESIGN_THEMES.find((t) => t.id === selectedTheme)?.name ?? "Design"}
                  icon={<Palette className="w-3 h-3" />}
                  onRemove={() => setSelectedTheme(null)}
                />
              )}
              {linkedProject && (
                <Pill
                  label={`Supabase · ${linkedProject.name}`}
                  icon={<Database className="w-3 h-3" />}
                  onRemove={() => setLinkedProject(null)}
                />
              )}
              {files.map((f, i) => (
                <Pill
                  key={i}
                  label={f.name}
                  icon={f.type.startsWith("image") ? <ImageIcon className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                  onRemove={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                />
              ))}
            </div>
          )}

          {/* Textarea with animated placeholder */}
          <div className="relative min-h-[44px]">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  startNew();
                }
              }}
              rows={1}
              className="w-full bg-transparent resize-none text-[15px] outline-none placeholder:text-transparent leading-relaxed"
            />
            {!input && (
              <div className="absolute inset-0 pointer-events-none text-[15px] text-muted-foreground leading-relaxed">
                {phText}
              </div>
            )}
          </div>

          {/* Bottom controls */}
          <div className="flex items-center justify-between mt-2">
            <button
              onClick={() => { setPlusOpen((v) => !v); setActivePanel(null); }}
              className="w-9 h-9 rounded-full grid place-items-center hover:bg-foreground/5 transition"
              aria-label="More"
            >
              <Plus className={`w-5 h-5 transition-transform ${plusOpen ? "rotate-45" : ""}`} />
            </button>

            <button
              onClick={startNew}
              disabled={!input.trim() || creating}
              className="w-9 h-9 rounded-full grid place-items-center bg-foreground/85 text-background disabled:opacity-30 disabled:cursor-not-allowed transition"
              aria-label="Send"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Plus menu — matches input bar style */}
        <AnimatePresence>
          {plusOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className="absolute left-0 right-0 top-full mt-2 rounded-[28px] border border-foreground/10 overflow-hidden z-30"
              style={{
                background: "color-mix(in oklab, #FBF7EE 88%, transparent)",
                backdropFilter: "blur(28px) saturate(180%)",
                WebkitBackdropFilter: "blur(28px) saturate(180%)",
                boxShadow: "0 8px 32px -10px rgba(0,0,0,0.12)",
              }}
            >
              <AnimatePresence mode="wait" initial={false}>
                {!activePanel && (
                  <motion.div
                    key="root"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="p-2"
                  >
                    <PlusItem icon={<Paperclip className="w-4 h-4" />} label="Attach" hideArrow onClick={() => { fileInputRef.current?.click(); setPlusOpen(false); }} />
                    <PlusItem icon={<Palette className="w-4 h-4" />} label="Design" onClick={() => setActivePanel("design")} />
                    <PlusItem icon={<Database className="w-4 h-4" />} label="Database" onClick={() => setActivePanel("database")} />
                  </motion.div>
                )}

                {activePanel === "design" && (
                  <motion.div
                    key="design"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="p-4"
                  >
                    <button onClick={() => setActivePanel(null)} className="text-xs text-muted-foreground mb-3 flex items-center gap-1 hover:text-foreground transition">
                      ‹ Back
                    </button>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Choose a design</p>
                    <div className="grid grid-cols-2 gap-2">
                      {DESIGN_THEMES.map((t, i) => (
                        <motion.button
                          key={t.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.04 * i, duration: 0.2 }}
                          onClick={() => { setSelectedTheme(t.id); setPlusOpen(false); setActivePanel(null); }}
                          className={`rounded-2xl p-3 text-start transition border ${
                            selectedTheme === t.id ? "border-foreground/40 bg-foreground/5" : "border-foreground/10 hover:bg-foreground/5"
                          }`}
                        >
                          <div
                            className="w-full aspect-[4/3] rounded-xl mb-2 border border-foreground/10 shadow-inner"
                            style={{ background: t.gradient }}
                          />
                          <p className="text-xs font-semibold">{t.name}</p>
                        </motion.button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {activePanel === "database" && (
                  <motion.div
                    key="database"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="p-4"
                  >
                    <button onClick={() => setActivePanel(null)} className="text-xs text-muted-foreground mb-3 flex items-center gap-1 hover:text-foreground transition">
                      ‹ Back
                    </button>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">Database</p>
                    {linkedProject ? (
                      <div className="rounded-2xl p-3 border border-foreground/10 flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-500/15 grid place-items-center text-green-600">
                          <Check className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{linkedProject.name}</p>
                          <p className="text-[11px] text-muted-foreground">Connected · context will be sent</p>
                        </div>
                        <button
                          onClick={() => { setLinkedProject(null); fetchProjects(); }}
                          className="text-[11px] text-muted-foreground hover:text-foreground transition"
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={connectSupabase}
                          disabled={connectingSupabase}
                          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-foreground/5 transition text-start disabled:opacity-60"
                        >
                          <span className="text-foreground/70">
                            {connectingSupabase ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
                          </span>
                          <span className="flex-1 text-sm font-medium">
                            {connectingSupabase ? "Connecting..." : supabaseProjects ? "Reconnect Supabase" : "Connect to Supabase"}
                          </span>
                        </button>

                        {supabaseProjects && supabaseProjects.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <p className="text-[11px] uppercase tracking-wider text-muted-foreground px-1 mb-1">Your projects</p>
                            {supabaseProjects.map((p, i) => (
                              <motion.div
                                key={p.id}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.03 * i, duration: 0.18 }}
                                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-foreground/10"
                              >
                                <Database className="w-4 h-4 text-foreground/60" />
                                <span className="flex-1 text-sm font-medium truncate">{p.name}</span>
                                <button
                                  onClick={() => {
                                    setLinkedProject({ ref: p.id, name: p.name });
                                    toast.success(`Connected to ${p.name}`);
                                  }}
                                  className="text-xs font-semibold px-3 py-1 rounded-full bg-foreground text-background hover:opacity-90 transition"
                                >
                                  Connect
                                </button>
                              </motion.div>
                            ))}
                          </div>
                        )}
                        {loadingProjects && (
                          <div className="mt-2 flex items-center justify-center py-2 text-muted-foreground">
                            <Loader2 className="w-4 h-4 animate-spin" />
                          </div>
                        )}
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          hidden
          onChange={(e) => handleAttachFiles(e.target.files)}
        />
      </div>
      </main>
    </div>
  );
}

function MegsyLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="megsy-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#A855F7" />
          <stop offset="0.5" stopColor="#EC4899" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M12 21s-7.5-4.6-9.5-9.5C1 7.5 4 4 7.5 4c2 0 3.6 1.1 4.5 2.6C12.9 5.1 14.5 4 16.5 4c3.5 0 6.5 3.5 5 7.5C19.5 16.4 12 21 12 21z"
        fill="url(#megsy-grad)"
      />
    </svg>
  );
}

function PlusItem({ icon, label, onClick, hideArrow }: { icon: React.ReactNode; label: string; onClick: () => void; hideArrow?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-foreground/5 transition text-start"
    >
      <span className="text-foreground/70">{icon}</span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      {!hideArrow && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function Pill({ label, onRemove, icon }: { label: string; onRemove: () => void; icon?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 max-w-[200px] h-7 px-2.5 rounded-full text-xs font-medium border border-foreground/10 bg-background/60">
      {icon}
      <span className="truncate">{label}</span>
      <button onClick={onRemove} className="opacity-50 hover:opacity-100">
        <X className="w-3 h-3" />
      </button>
    </span>
  );
}
