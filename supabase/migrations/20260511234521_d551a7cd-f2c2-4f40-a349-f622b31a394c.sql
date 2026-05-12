
-- Delete Auth page
DELETE FROM public.ai_project_files
WHERE project_id = '74c3e90c-bab3-4413-81aa-dfd8dc2aa990' AND path = 'src/pages/Auth.tsx';

-- Update App.tsx: remove auth, add all new routes
UPDATE public.ai_project_files
SET content = $APP$
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import Reels from "./pages/Reels";
import Profile from "./pages/Profile";
import Create from "./pages/Create";
import Notifications from "./pages/Notifications";
import Messages from "./pages/Messages";
import PostDetail from "./pages/PostDetail";
import Stories from "./pages/Stories";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <BrowserRouter>
        <Routes>
          <Route path="/stories/:userId" element={<Stories />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/reels" element={<Reels />} />
            <Route path="/create" element={<Create />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/p/:postId" element={<PostDetail />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/:username" element={<Profile />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
$APP$, updated_at = now()
WHERE project_id = '74c3e90c-bab3-4413-81aa-dfd8dc2aa990' AND path = 'src/App.tsx';

-- Insert: Reels page
INSERT INTO public.ai_project_files (project_id, path, content) VALUES
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/Reels.tsx', $REELS$
import { MOCK_REELS } from "@/lib/mock";
import { Heart, MessageCircle, Send, MoreHorizontal, Music2 } from "lucide-react";

const Reels = () => {
  return (
    <div className="h-[calc(100vh-80px)] lg:h-screen overflow-y-scroll snap-y snap-mandatory -m-2 md:-m-4">
      {MOCK_REELS.map((r) => (
        <div key={r.id} className="snap-start h-[calc(100vh-80px)] lg:h-screen relative flex items-center justify-center bg-black">
          <img src={r.video_thumb} alt="" className="absolute inset-0 w-full h-full object-cover opacity-90" />
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent text-white">
            <div className="flex items-center gap-3 mb-2">
              <img src={r.user.avatar} className="w-10 h-10 rounded-full ring-2 ring-white" />
              <span className="font-semibold">{r.user.username}</span>
              <button className="text-xs border border-white px-3 py-1 rounded">متابعة</button>
            </div>
            <p className="text-sm mb-2">{r.caption}</p>
            <div className="flex items-center gap-2 text-xs"><Music2 size={14}/> صوت أصلي - {r.user.full_name}</div>
          </div>
          <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5 text-white">
            <button className="flex flex-col items-center"><Heart size={28}/><span className="text-xs mt-1">{r.likes}</span></button>
            <button className="flex flex-col items-center"><MessageCircle size={28}/><span className="text-xs mt-1">{r.comments}</span></button>
            <button><Send size={28}/></button>
            <button><MoreHorizontal size={28}/></button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Reels;
$REELS$),

-- Stories viewer
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/Stories.tsx', $STORIES$
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MOCK_USERS } from "@/lib/mock";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

const Stories = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const startIdx = Math.max(0, MOCK_USERS.findIndex(u => u.id === userId));
  const [idx, setIdx] = useState(startIdx);
  const [progress, setProgress] = useState(0);
  const user = MOCK_USERS[idx];

  useEffect(() => {
    setProgress(0);
    const t = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          if (idx < MOCK_USERS.length - 1) setIdx(idx + 1);
          else navigate(-1);
          return 0;
        }
        return p + 2;
      });
    }, 100);
    return () => clearInterval(t);
  }, [idx, navigate]);

  if (!user) return null;
  return (
    <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
      <div className="relative w-full max-w-md h-full md:h-[90vh] bg-zinc-900">
        <div className="absolute top-2 left-2 right-2 z-10 flex gap-1">
          {MOCK_USERS.map((_, i) => (
            <div key={i} className="flex-1 h-0.5 bg-white/30 rounded overflow-hidden">
              <div className="h-full bg-white" style={{ width: i < idx ? "100%" : i === idx ? `${progress}%` : "0%" }} />
            </div>
          ))}
        </div>
        <div className="absolute top-6 left-3 right-3 z-10 flex items-center justify-between text-white">
          <div className="flex items-center gap-2">
            <img src={user.avatar} className="w-8 h-8 rounded-full" />
            <span className="text-sm font-semibold">{user.username}</span>
            <span className="text-xs opacity-70">3س</span>
          </div>
          <button onClick={() => navigate(-1)}><X size={24}/></button>
        </div>
        <img src={user.avatar.replace("100","800")} alt="" className="w-full h-full object-cover" />
        <button onClick={() => idx > 0 && setIdx(idx-1)} className="absolute left-2 top-1/2 text-white/60"><ChevronLeft size={32}/></button>
        <button onClick={() => idx < MOCK_USERS.length-1 ? setIdx(idx+1) : navigate(-1)} className="absolute right-2 top-1/2 text-white/60"><ChevronRight size={32}/></button>
      </div>
    </div>
  );
};

export default Stories;
$STORIES$),

-- Notifications page
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/Notifications.tsx', $NOTIF$
import { MOCK_NOTIFICATIONS } from "@/lib/mock";

const Notifications = () => {
  return (
    <div className="max-w-xl mx-auto p-2">
      <h1 className="text-xl font-bold mb-4 px-2">الإشعارات</h1>
      <h2 className="text-sm font-semibold text-muted-foreground px-2 mb-2">هذا الأسبوع</h2>
      <div className="space-y-1">
        {MOCK_NOTIFICATIONS.map(n => (
          <div key={n.id} className="flex items-center gap-3 p-2 hover:bg-accent rounded-lg">
            <img src={n.user.avatar} className="w-12 h-12 rounded-full" />
            <div className="flex-1 text-sm">
              <span className="font-semibold">{n.user.username}</span>{" "}
              <span>{n.content}</span>{" "}
              <span className="text-muted-foreground">{n.time}</span>
            </div>
            {n.post_thumb && <img src={n.post_thumb} className="w-12 h-12 rounded object-cover" />}
            {n.type === "follow" && <button className="text-xs bg-primary text-primary-foreground px-3 py-1.5 rounded font-semibold">متابعة</button>}
          </div>
        ))}
      </div>
    </div>
  );
};

export default Notifications;
$NOTIF$),

-- Messages (DM list + thread mock)
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/Messages.tsx', $MSG$
import { useState } from "react";
import { MOCK_MESSAGES } from "@/lib/mock";
import { Send, Phone, Video, Info, Edit } from "lucide-react";

const Messages = () => {
  const [selected, setSelected] = useState(MOCK_MESSAGES[0]);
  const thread = [
    { me: false, text: "أهلاً! كيف الحال؟" },
    { me: true, text: "تمام الحمد لله، إنت إيه أخبارك؟" },
    { me: false, text: "شفت آخر بوست لي؟" },
    { me: true, text: "آه عجبني جداً 🔥" },
    { me: false, text: selected.last_message },
  ];
  return (
    <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] h-[calc(100vh-80px)] lg:h-screen border rounded-lg overflow-hidden">
      <aside className="border-r overflow-y-auto">
        <div className="p-4 flex items-center justify-between border-b">
          <h2 className="font-bold">الرسائل</h2>
          <button><Edit size={20}/></button>
        </div>
        {MOCK_MESSAGES.map(m => (
          <button key={m.id} onClick={() => setSelected(m)} className={"w-full text-right flex items-center gap-3 p-3 hover:bg-accent " + (selected.id === m.id ? "bg-accent" : "")}>
            <img src={m.user.avatar} className="w-12 h-12 rounded-full" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm">{m.user.username}</div>
              <div className="text-xs text-muted-foreground truncate">{m.last_message} · {m.time}</div>
            </div>
            {m.unread && <span className="w-2 h-2 bg-primary rounded-full"/>}
          </button>
        ))}
      </aside>
      <section className="flex flex-col">
        <header className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-3">
            <img src={selected.user.avatar} className="w-10 h-10 rounded-full"/>
            <div>
              <div className="font-semibold text-sm">{selected.user.username}</div>
              <div className="text-xs text-muted-foreground">نشط الآن</div>
            </div>
          </div>
          <div className="flex gap-3 text-muted-foreground"><Phone size={20}/><Video size={20}/><Info size={20}/></div>
        </header>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {thread.map((t, i) => (
            <div key={i} className={"flex " + (t.me ? "justify-end" : "justify-start")}>
              <div className={"max-w-[70%] px-4 py-2 rounded-2xl text-sm " + (t.me ? "bg-primary text-primary-foreground" : "bg-accent")}>{t.text}</div>
            </div>
          ))}
        </div>
        <form onSubmit={(e)=>e.preventDefault()} className="p-3 border-t flex items-center gap-2">
          <input className="flex-1 bg-accent rounded-full px-4 py-2 text-sm outline-none" placeholder="اكتب رسالة..." />
          <button className="text-primary"><Send size={22}/></button>
        </form>
      </section>
    </div>
  );
};

export default Messages;
$MSG$),

-- PostDetail page
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/PostDetail.tsx', $PD$
import { useParams, Link } from "react-router-dom";
import { MOCK_POSTS } from "@/lib/mock";
import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal } from "lucide-react";

const PostDetail = () => {
  const { postId } = useParams();
  const post = MOCK_POSTS.find(p => p.id === postId) ?? MOCK_POSTS[0];
  const comments = Array.from({ length: 8 }).map((_, i) => ({
    user: post.user.username + "_" + i,
    text: ["تعليق رائع جداً!","ما شاء الله 🔥","شكراً للمشاركة","عمل مميز","أحببته","🌹🌹","مذهل","تابعت ✨"][i]
  }));
  return (
    <div className="max-w-5xl mx-auto md:my-6 grid md:grid-cols-[1.2fr_1fr] bg-card border rounded-lg overflow-hidden">
      <div className="bg-black flex items-center justify-center">
        <img src={post.image} className="w-full max-h-[80vh] object-contain"/>
      </div>
      <div className="flex flex-col">
        <header className="flex items-center justify-between p-3 border-b">
          <Link to={"/profile/"+post.user.username} className="flex items-center gap-3">
            <img src={post.user.avatar} className="w-9 h-9 rounded-full"/>
            <span className="font-semibold text-sm">{post.user.username}</span>
          </Link>
          <MoreHorizontal/>
        </header>
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex gap-3 text-sm"><img src={post.user.avatar} className="w-8 h-8 rounded-full"/><div><b>{post.user.username}</b> {post.caption}</div></div>
          {comments.map((c,i)=>(
            <div key={i} className="flex gap-3 text-sm"><div className="w-8 h-8 rounded-full bg-accent"/><div><b>{c.user}</b> {c.text}</div></div>
          ))}
        </div>
        <div className="border-t p-3">
          <div className="flex justify-between mb-2">
            <div className="flex gap-3"><Heart/> <MessageCircle/> <Send/></div>
            <Bookmark/>
          </div>
          <div className="text-sm font-semibold mb-1">{post.likes} إعجاب</div>
          <div className="text-xs text-muted-foreground">{post.time} مضت</div>
        </div>
        <form onSubmit={(e)=>e.preventDefault()} className="p-3 border-t flex items-center gap-2">
          <input className="flex-1 text-sm outline-none bg-transparent" placeholder="أضف تعليقاً..."/>
          <button className="text-primary text-sm font-semibold">نشر</button>
        </form>
      </div>
    </div>
  );
};

export default PostDetail;
$PD$),

-- Settings page
('74c3e90c-bab3-4413-81aa-dfd8dc2aa990', 'src/pages/Settings.tsx', $SET$
import { ChevronLeft, Bell, Lock, Eye, MessageSquare, Globe, HelpCircle, LogOut, User, Shield } from "lucide-react";

const sections = [
  { title: "الحساب", items: [
    { icon: User, label: "تعديل الملف الشخصي" },
    { icon: Lock, label: "كلمة المرور والأمان" },
    { icon: Shield, label: "الخصوصية" },
  ]},
  { title: "كيف تستخدم إنستجرام", items: [
    { icon: Bell, label: "الإشعارات" },
    { icon: Eye, label: "الوقت المستغرق" },
    { icon: MessageSquare, label: "الرسائل والقصص" },
  ]},
  { title: "للمحترفين", items: [
    { icon: Globe, label: "اللغة" },
    { icon: HelpCircle, label: "المساعدة" },
  ]},
];

const Settings = () => {
  return (
    <div className="max-w-2xl mx-auto p-4">
      <header className="flex items-center gap-3 mb-6">
        <button><ChevronLeft size={24}/></button>
        <h1 className="text-xl font-bold">الإعدادات</h1>
      </header>
      <div className="space-y-6">
        {sections.map(sec => (
          <div key={sec.title}>
            <h2 className="text-sm font-semibold text-muted-foreground mb-2 px-2">{sec.title}</h2>
            <div className="bg-card border rounded-xl divide-y">
              {sec.items.map(it => (
                <button key={it.label} className="w-full flex items-center gap-3 p-3 hover:bg-accent text-right">
                  <it.icon size={20} className="text-muted-foreground"/>
                  <span className="flex-1 text-sm">{it.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        <button className="w-full text-destructive font-semibold p-3 flex items-center justify-center gap-2"><LogOut size={18}/> تسجيل الخروج</button>
      </div>
    </div>
  );
};

export default Settings;
$SET$);

-- Bump updated_at on existing files referenced so preview rebuilds
UPDATE public.ai_project_files
SET updated_at = now()
WHERE project_id = '74c3e90c-bab3-4413-81aa-dfd8dc2aa990'
  AND path IN ('src/components/Layout.tsx','src/lib/mock.ts','src/pages/Home.tsx');
