-- Cook with Shazia: shared recipe library (database first, AI second).
-- Additive only: no existing table is dropped or rewritten.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------- admins
alter table public.profiles add column if not exists is_admin boolean not null default false;
-- (profiles has column-level update grants, so people cannot set is_admin on themselves.)

-- ---------------------------------------------------------------- the library
-- One row per recipe. Curated recipes and approved AI recipes are 'published'.
-- AI discoveries wait in 'pending_review' until an admin approves or rejects them.
-- The search_* columns are filled by the app (src/lib/library/match.ts) on every write.
create table if not exists public.library_recipes (
  -- Lowercase slugs; the recipes that shipped with the app keep their original camelCase ids.
  id                 text primary key check (id ~ '^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$' and char_length(id) <= 90),
  name               text not null check (char_length(name) between 2 and 80),
  alt_names          text[] not null default '{}',
  name_key           text not null,
  search_keys        text[] not null default '{}',
  search_tokens      text[] not null default '{}',
  keys_text          text not null default '',
  region             text not null check (region in ('North', 'South', 'East', 'West', 'Central', 'North-East', 'Other')),
  state              text not null default '',
  cuisine            text not null default '',
  courses            text[] not null default '{}',
  tags               text[] not null default '{}',
  diet               text not null check (diet in ('veg', 'egg', 'nonveg')),
  description        text not null default '',
  prep_min           integer not null default 0 check (prep_min >= 0),
  cook_min           integer not null default 0 check (cook_min >= 0),
  servings           integer not null default 4 check (servings between 1 and 50),
  difficulty         text not null default 'Easy' check (difficulty in ('Easy', 'Medium', 'Advanced')),
  ingredients        jsonb not null default '[]'::jsonb,
  equipment          jsonb not null default '[]'::jsonb,
  steps              jsonb not null default '[]'::jsonb,
  tips               jsonb not null default '[]'::jsonb,
  nutrition          jsonb,
  sources            jsonb not null default '[]'::jsonb,
  photo_query        text not null default '',
  -- photograph and its attribution
  image_url          text,
  image_storage_path text,
  image_source       text,
  image_source_url   text,
  image_creator      text,
  image_license      text,
  image_license_url  text,
  image_attribution  text,
  -- provenance and review
  origin             text not null default 'curated' check (origin in ('curated', 'ai')),
  status             text not null default 'draft' check (status in ('draft', 'pending_review', 'published', 'unpublished', 'rejected')),
  requested_query    text,
  ai_model           text,
  review_note        text,
  created_by         uuid references auth.users (id) on delete set null,
  reviewed_by        uuid references auth.users (id) on delete set null,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists library_status_idx      on public.library_recipes (status, region, state);
create index if not exists library_name_key_idx    on public.library_recipes (name_key);
create index if not exists library_keys_idx        on public.library_recipes using gin (search_keys);
create index if not exists library_tokens_idx      on public.library_recipes using gin (search_tokens);
create index if not exists library_keys_trgm_idx   on public.library_recipes using gin (keys_text extensions.gin_trgm_ops);
create index if not exists library_courses_idx     on public.library_recipes using gin (courses);
create index if not exists library_tags_idx        on public.library_recipes using gin (tags);
create index if not exists library_review_idx      on public.library_recipes (created_at desc) where status = 'pending_review';

alter table public.library_recipes enable row level security;
-- Anyone may read what is published, and AI discoveries that are waiting for review
-- (the app labels those clearly). Every write goes through the server with the service key.
drop policy if exists "library: read published" on public.library_recipes;
create policy "library: read published" on public.library_recipes for select to anon, authenticated
  using (status = 'published' or (status = 'pending_review' and origin = 'ai'));
revoke insert, update, delete, truncate on public.library_recipes from anon, authenticated;

-- ---------------------------------------------------------------- search candidates
-- Index-backed shortlist for a search. p_key / p_tokens come from nameKeys() in the app, which
-- then applies the final ranking rules. Three ways in: the exact folded key (covers spelling
-- and transliteration variants), shared words, and trigram similarity (typos).
create or replace function public.library_candidates(p_key text, p_tokens text[], p_limit integer default 60)
returns setof public.library_recipes
language sql stable
set search_path = public, extensions
set pg_trgm.word_similarity_threshold = 0.5
as $$
  select r.*
  from public.library_recipes r
  where r.status in ('published', 'pending_review')
    and (r.search_keys @> array[p_key] or r.search_tokens && p_tokens or p_key <% r.keys_text)
  order by
    (r.search_keys @> array[p_key]) desc,
    (select count(*) from unnest(r.search_tokens) t where t = any (p_tokens)) desc,
    word_similarity(p_key, r.keys_text) desc,
    (r.status = 'published') desc,
    r.name
  limit greatest(1, least(p_limit, 200));
$$;

-- ---------------------------------------------------------------- one generation per dish at a time
create table if not exists public.ai_generations (
  key         text primary key,
  query       text not null,
  status      text not null check (status in ('running', 'done', 'failed')),
  recipe_id   text,
  error       text,
  started_at  timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.ai_generations enable row level security;
revoke all on public.ai_generations from anon, authenticated;

-- Returns true for exactly one caller per dish; everyone else waits for that caller's result.
-- A claim older than p_stale_seconds is treated as abandoned.
create or replace function public.claim_generation(p_key text, p_query text, p_stale_seconds integer default 180)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  claimed boolean;
begin
  insert into public.ai_generations as g (key, query, status, started_at)
  values (p_key, p_query, 'running', now())
  on conflict (key) do update
    set status = 'running', query = excluded.query, started_at = now(), finished_at = null, error = null, recipe_id = null
    where g.status <> 'running' or g.started_at < now() - make_interval(secs => p_stale_seconds)
  returning true into claimed;
  return coalesce(claimed, false);
end;
$$;
revoke execute on function public.claim_generation(text, text, integer) from public, anon, authenticated;

-- ---------------------------------------------------------------- AI usage detail (quota tracking)
alter table public.ai_usage add column if not exists model text;
alter table public.ai_usage add column if not exists prompt_tokens integer not null default 0;
alter table public.ai_usage add column if not exists completion_tokens integer not null default 0;
alter table public.ai_usage add column if not exists neurons numeric not null default 0;
alter table public.ai_usage add column if not exists ok boolean not null default true;
create index if not exists ai_usage_day_idx on public.ai_usage (created_at desc);

-- Estimated neurons used by the whole app since 00:00 UTC (when Cloudflare's daily allowance resets).
create or replace function public.ai_neurons_today()
returns numeric
language sql stable
set search_path = public
as $$
  select coalesce(sum(neurons), 0) from public.ai_usage where created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc';
$$;
revoke execute on function public.ai_neurons_today() from public, anon, authenticated;

-- ---------------------------------------------------------------- photographs
-- Public bucket for recipe photos we are allowed to store (openly licensed or uploaded in Recipe Studio).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('recipe-photos', 'recipe-photos', true, 6291456, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
