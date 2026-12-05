-- The parts of a Supabase project that the migrations and the app rely on, for a plain Postgres:
-- the three API roles, auth.users / auth.uid(), and the storage.buckets table.
-- Used only by the local test stack (tests/local-supabase/start.sh). Never run on a real project.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit password 'matrix'; end if;
end $$;
alter role service_role bypassrls;
grant anon, authenticated, service_role to authenticator;

create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid());
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;

create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);

-- Like a new Supabase project: the API roles get NO read or write access to tables in "public"
-- unless a migration grants it. (Older projects granted everything by default, which hid
-- missing grants; the migrations must not rely on that.) Functions keep Postgres's default.

-- Supabase keeps extensions in their own schema, which the API roles may use.
create schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
