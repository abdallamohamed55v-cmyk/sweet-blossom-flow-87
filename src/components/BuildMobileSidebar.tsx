import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Plus, FolderKanban, Users, Settings, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onClose: () => void;
}

interface AIProject {
  id: string;
  name: string;
  updated_at: string;
}

const navItems = [
  { to: "/build", label: "الرئيسية", icon: Home },
  { to: "/community", label: "المجتمع", icon: Users },
  { to: "/settings", label: "الإعدادات", icon: Settings },
];

export default function BuildMobileSidebar({ open, onClose }: Props) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<AIProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    (async () => {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setProjects([]); setLoading(false); return; }
      const { data } = await supabase
        .from("projects")
        .select("id, name, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(20);
      setProjects((data ?? []) as AIProject[]);
      setLoading(false);
    })();
  }, [open]);

  if (!open) return null;

  const go = (path: string) => { onClose(); navigate(path); };

  return (
    <div className="fixed inset-0 z-[60]" dir="rtl">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-[85%] max-w-sm bg-background border-l border-border flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <span className="font-display text-xl font-black">Megsy</span>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-muted" aria-label="إغلاق">
            <X className="h-5 w-5" />
          </button>
        </div>

        <button
          onClick={() => go("/build")}
          className="m-4 flex items-center justify-center gap-2 rounded-full bg-foreground text-background py-3 font-semibold"
        >
          <Plus className="h-4 w-4" />
          مشروع جديد
        </button>

        <nav className="px-2 flex flex-col gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <button
              key={label}
              onClick={() => go(to)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-muted text-foreground text-right"
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-4 px-4 pb-2 flex items-center gap-2 text-xs text-muted-foreground">
          <FolderKanban className="h-3.5 w-3.5" />
          مشاريعي
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-6">
          {loading ? (
            <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : projects.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-6">لا توجد مشاريع بعد</div>
          ) : (
            projects.map((p) => (
              <button
                key={p.id}
                onClick={() => go(`/build/${p.id}`)}
                className="w-full text-right px-3 py-2 rounded-lg hover:bg-muted text-sm truncate"
              >
                {p.name || "بدون عنوان"}
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
