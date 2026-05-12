
-- Smart context: vector embeddings
create extension if not exists vector;

alter table public.ai_project_files
  add column if not exists embedding vector(1536),
  add column if not exists embedding_updated_at timestamptz;

create index if not exists ai_project_files_embedding_idx
  on public.ai_project_files using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create or replace function public.match_project_files(
  p_project_id uuid,
  p_query_embedding vector(1536),
  p_match_count int default 8
)
returns table (path text, content text, similarity float)
language sql stable
security definer
set search_path = public
as $$
  select f.path, f.content, 1 - (f.embedding <=> p_query_embedding) as similarity
  from public.ai_project_files f
  where f.project_id = p_project_id and f.embedding is not null
  order by f.embedding <=> p_query_embedding
  limit p_match_count;
$$;

-- Visitor analytics
create table if not exists public.project_visits (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  path text not null default '/',
  referrer text,
  ua_hash text,
  country text,
  created_at timestamptz not null default now()
);

create index if not exists project_visits_project_created_idx
  on public.project_visits (project_id, created_at desc);

alter table public.project_visits enable row level security;

drop policy if exists "anyone can insert visits" on public.project_visits;
create policy "anyone can insert visits"
on public.project_visits for insert
to anon, authenticated
with check (true);

drop policy if exists "owners can read visits" on public.project_visits;
create policy "owners can read visits"
on public.project_visits for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_visits.project_id and p.user_id = auth.uid()
  )
);
