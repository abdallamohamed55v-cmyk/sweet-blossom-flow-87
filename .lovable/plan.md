# Lovable Clone — خطة البناء على مراحل

## نظرة عامة

منصة تشبه Lovable: المستخدم يسجل دخول، يربط حساب Supabase الخاص بيه عبر OAuth، يكتب وصف لتطبيق، الـ AI يولّد الكود ويعمل migrations على Supabase بتاعه، ويشوف preview للنتيجة.

> **تنبيه واقعي:** Lovable نفسها تطوير سنوات بفريق كامل. اللي هنبنيه هنا MVP محترم، مش نسخة طبق الأصل. جودة توليد الكود والـ preview الحي والـ sandbox هتاخد تكرارات كتير.

---

## المرحلة 1 — الأساس والمصادقة (الجلسة الحالية)

ده اللي هنبنيه دلوقتي:

1. **تنظيف المشروع الحالي** — حذف الكود القديم (شات GPT) والبدء من جديد بـ TanStack Start.
2. **Auth بسيط** — Supabase Auth (email/password + Google OAuth اختياري) على *مشروع Supabase بتاعنا* (الـ`ltgampdtawuefwwayncx` المربوط حالياً).
3. **جدول `profiles`** — بيانات المستخدم الأساسية + `supabase_connection` JSON (هيتعبّى في المرحلة 2).
4. **جدول `user_projects`** — مشاريع المستخدم (name, description, status, supabase_project_ref).
5. **جدول `chat_messages`** — محادثات المستخدم مع الـ AI بتاع البنّاء.
6. **Dashboard** — قائمة مشاريع المستخدم + زر "New Project".
7. **شاشة Project** — chat interface فاضي (هيتربط بالـ AI في المرحلة 3).

## المرحلة 2 — ربط Supabase OAuth

1. Edge function `supabase-oauth-start` — تبدأ OAuth flow مع Supabase (نستخدم `SUPA_OAUTH_CLIENT_ID/SECRET` اللي عندنا).
2. Edge function `supabase-oauth-callback` — تستقبل الـ code، تبدّله بـ access/refresh tokens، تخزّنهم مشفّرين في `profiles.supabase_connection`.
3. شاشة "Connect Supabase" بعد تسجيل الدخول.
4. زر "اختر مشروع Supabase" — جلب قائمة مشاريعه عبر Supabase Management API.
5. تخزين الـ project_ref المختار في `user_projects.supabase_project_ref`.

## المرحلة 3 — توليد الكود بالـ AI

1. Edge function `ai-builder` — يستخدم Lovable AI Gateway (Gemini أو GPT) مع system prompt مهيكل.
2. Streaming chat interface — المستخدم يكتب طلب، الـ AI يرد ومعاه structured output (ملفات، migrations).
3. عرض الملفات المولّدة في tree view.
4. تخزين الكود المولّد في storage bucket (`generated-projects/<project_id>/`).

## المرحلة 4 — تنفيذ الـ migrations على Supabase الخاص بالمستخدم

1. لما الـ AI يولّد SQL migration، نستخدم Supabase Management API + الـ access_token المخزّن للمستخدم.
2. تنفيذ الـ SQL على مشروع Supabase الخاص بيه.
3. عرض نتيجة التنفيذ (success/error) في الشات.

## المرحلة 5 — Preview (الأصعب)

اختيارات (هنناقشها وقتها):
- **A) Download فقط:** المستخدم ينزّل الكود ويشغّله محلياً. الأبسط.
- **B) StackBlitz/CodeSandbox embed:** preview في iframe عبر WebContainers. متوسط الصعوبة.
- **C) Deploy على Cloudflare Pages تلقائي:** زي Lovable نفسها. الأصعب، يحتاج Cloudflare API integration.

## المرحلة 6 — Publish (لاحقاً)

ربط بـ Cloudflare Pages API لنشر مشروع المستخدم على subdomain.

---

## التقنيات

- **Frontend:** TanStack Start + Tailwind v4 + shadcn/ui
- **Backend:** Supabase (DB + Auth + Edge Functions + Storage)
- **AI:** Lovable AI Gateway (`google/gemini-3-flash-preview` افتراضي)
- **OAuth:** Supabase OAuth (المفاتيح موجودة في secrets)
- **Code editor:** Monaco Editor للعرض

---

## اللي محتاج موافقتك عليه قبل ما أبدأ

ابدأ بالمرحلة 1 دلوقتي (تنظيف + auth + dashboard فاضي + جداول)؟ بعد ما تخلص ونتأكد إنها شغالة، نروح للمرحلة 2 في الرد التالي.
