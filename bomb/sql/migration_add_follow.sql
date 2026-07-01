-- =========================================================
-- BOMB — إضافة نظام المتابعة فقط
-- استخدم هذا الملف أنت تحديدًا، لأن مشروعك في Supabase يعمل بالفعل وفيه كل
-- الجداول الأخرى. هذا السكربت يضيف فقط ما يلزم لميزة "المتابعة" الجديدة،
-- ولا يلمس أي جدول أو سياسة موجودة مسبقًا، لذا الاتصال الحالي يبقى يعمل تمامًا
-- كما هو دون أي تغيير.
--
-- الخطوات: لوحة Supabase ← SQL Editor ← New query ← الصق كل هذا الملف ← Run
-- آمن لإعادة التشغيل أكثر من مرة دون أخطاء.
-- =========================================================

create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique (follower_id, following_id),
  check (follower_id <> following_id)
);

grant select, insert, update, delete on table public.follows to authenticated;

alter table public.follows enable row level security;

drop policy if exists "علاقات المتابعة تظهر للجميع" on public.follows;
create policy "علاقات المتابعة تظهر للجميع" on public.follows
  for select using (true);

drop policy if exists "المستخدم يتابع بنفسه فقط" on public.follows;
create policy "المستخدم يتابع بنفسه فقط" on public.follows
  for insert with check (auth.uid() = follower_id);

drop policy if exists "المستخدم يلغي متابعته بنفسه فقط" on public.follows;
create policy "المستخدم يلغي متابعته بنفسه فقط" on public.follows
  for delete using (auth.uid() = follower_id);

-- =========================================================
-- انتهى. الآن استبدل ملفات الموقع القديمة بملفات BOMB الجديدة وكل شيء سيعمل:
-- الصفحة الرئيسية ستعرض فقط منشورات من تتابعهم، وستظهر أزرار "متابعة" في كل مكان.
-- =========================================================
