import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Filter, Plus, Users, MessageSquare, Settings, Image as ImageIcon, Video, Mic, FolderKanban } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface AIProject {
  id: string;
  name: string;
  updated_at: string;
  preview_url: string | null;
  published_url?: string | null;
  thumbnail_url: string | null;
}

const timeAgoArabic = (iso: string) => {
  const diffMs = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diffMs / 60000);
  if (m < 1) return "الآن";
  if (m < 60) return `منذ ${m} دقيقة`;
  const h = Math.floor(m / 60);
  if (h < 24) return `منذ ${h} ساعة`;
  const d = Math.floor(h / 24);
  if (d === 1) return "منذ يوم";
  if (d === 2) return "منذ يومين";
  if (d < 30) return `منذ ${d} أيام`;
  const mo = Math.floor(d / 30);
  if (mo === 1) return "منذ شهر";
  if (mo === 2) return "منذ شهرين";
  if (mo < 12) return `منذ ${mo} أشهر`;
  const y = Math.floor(mo / 12);
  return y === 1 ? "منذ سنة" : `منذ ${y} سنوات`;
};

const gradientFor = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  const a = Math.abs(h) % 360;
  const b = (a + 60) % 360;
  return `linear-gradient(135deg, hsl(${a} 70% 55%), hsl(${b} 70% 45%))`;
};

function ProjectThumb({ project }: { project: AIProject }) {
  const src = project.thumbnail_url;
  const live = project.preview_url || project.published_url;
  if (src) {
    return <img src={src} alt="" className="w-12 h-12 rounded-xl object-cover" />;
  }
  if (live) {
    return (
      <div className="w-12 h-12 rounded-xl overflow-hidden bg-foreground/5 relative">
        <iframe
          src={live}
          title=""
          className="absolute top-0 left-0 pointer-events-none"
          style={{ width: 480, height: 480, transform: "scale(0.1)", transformOrigin: "0 0", border: 0 }}
        />
      </div>
    );
  }
  return (
    <div
      className="w-12 h-12 rounded-xl grid place-items-center text-white font-bold"
      style={{ background: gradientFor(project.id) }}
    >
      {(project.name || "?").charAt(0).toUpperCase()}
    </div>
  );
}

export default function BuildMobileSidebar({ open, onClose }: Props) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AIProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [credits, setCredits] = useState(0);
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) { setMainMenuOpen(false); return; }
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setProjects([]); setLoading(false); return; }
      setUserEmail(user.email || "");
      const [{ data: projRows }, { data: profile }] = await Promise.all([
        supabase
          .from("projects")
          .select("id, name, updated_at, preview_url, published_url, thumbnail_url")
          .eq("user_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(30),
        supabase.from("profiles").select("credits, avatar_url, display_name").eq("id", user.id).maybeSingle(),
      ]);
      setProjects((projRows ?? []) as AIProject[]);
      if (profile) {
        setCredits(Number((profile as any).credits) || 0);
        setAvatarUrl((profile as any).avatar_url ?? null);
        setUserName((profile as any).display_name ?? "");
      }
      setLoading(false);
    })();
  }, [open]);

  const go = (path: string) => { onClose(); setTimeout(() => navigate(path), 150); };

  const initial = useMemo(() => (userName || userEmail || "U").charAt(0).toUpperCase(), [userName, userEmail]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]" dir="rtl">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-[88%] max-w-sm bg-background border-l border-border flex flex-col overflow-hidden">
        {/* Top row */}
        <div className="flex items-center gap-2 px-4 pt-4">
          <button className="w-9 h-9 rounded-full grid place-items-center bg-foreground/5">
            <Search className="w-4 h-4" />
          </button>
          <button className="flex-1 h-9 rounded-full bg-foreground/5 text-xs font-medium text-foreground/80 flex items-center justify-center gap-1.5">
            <Filter className="w-3.5 h-3.5" />
            تم الإنشاء بواسطتي
          </button>
          <button
            onClick={() => setMainMenuOpen((v) => !v)}
            className="w-9 h-9 rounded-full grid place-items-center bg-foreground/5"
            aria-label="القائمة"
          >
            <FolderKanban className="w-4 h-4" />
          </button>
        </div>

        {/* Crossfade panel */}
        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            {mainMenuOpen ? (
              <motion.div
                key="main"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-0 flex flex-col px-3 pt-4 gap-1"
              >
                {[
                  { to: "/chat", label: "الشات", icon: MessageSquare },
                  { to: "/media", label: "الميديا", icon: ImageIcon },
                  { to: "/community", label: "المجتمع", icon: Users },
                  { to: "/settings", label: "الإعدادات", icon: Settings },
                ].map(({ to, label, icon: Icon }) => (
                  <button
                    key={label}
                    onClick={() => go(to)}
                    className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-foreground/5 text-foreground text-right"
                  >
                    <Icon className="h-5 w-5" />
                    <span className="text-sm font-medium">{label}</span>
                  </button>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="build"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="absolute inset-0 flex flex-col"
              >
                <div className="px-4 pt-4 flex flex-col gap-2">
                  <button
                    onClick={() => go("/community")}
                    className="w-full h-11 rounded-full bg-foreground/5 hover:bg-foreground/10 flex items-center justify-center gap-2 text-sm font-semibold"
                  >
                    <Users className="w-4 h-4" />
                    المجتمع
                  </button>
                  <button
                    onClick={() => go("/build")}
                    className="w-full h-11 rounded-full bg-foreground text-background flex items-center justify-center gap-2 text-sm font-semibold"
                  >
                    <Plus className="w-4 h-4" />
                    مشروع جديد
                  </button>
                </div>

                <div className="px-4 pt-5 pb-2 text-xs text-muted-foreground">المشاريع</div>

                <div className="flex-1 overflow-y-auto px-2 pb-4">
                  {loading ? (
                    <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">جاري التحميل…</div>
                  ) : projects.length === 0 ? (
                    <div className="text-center text-sm text-muted-foreground py-8">لا توجد مشاريع بعد</div>
                  ) : (
                    projects.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => go(`/build/${p.id}`)}
                        className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-foreground/5 text-right"
                      >
                        <ProjectThumb project={p} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{p.name || "بدون عنوان"}</div>
                          <div className="text-[11px] text-muted-foreground">{timeAgoArabic(p.updated_at)}</div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer: user box (non-clickable) */}
        <div className="border-t border-border p-4">
          <div className="flex items-center gap-3 mb-3">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
            ) : (
              <div className="w-9 h-9 rounded-full bg-foreground/10 grid place-items-center text-sm font-bold">{initial}</div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{userName || userEmail || "User"}</div>
              {userName && <div className="text-[11px] text-muted-foreground truncate">{userEmail}</div>}
            </div>
          </div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-foreground/70">MC Balance</span>
            <span className="text-foreground/60">{credits.toFixed(0)}</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-foreground/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
              style={{ width: `${Math.min((credits / 100) * 100, 100)}%` }}
            />
          </div>
        </div>
      </aside>
    </div>
  );
}
